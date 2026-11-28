/**
 * Shared in-process launcher for the ranking explorer. Both entry points feed
 * it today's ranking data, the key-availability overlay, plus an omp catalog
 * and get back a loopback server:
 *
 *   - the omp extension's `/explore-roles` command (catalog via the session's
 *     model registry, so no subprocess)
 *
 * All ranking math stays in `src/engine.ts` and the HTTP surface in
 * `server.ts`; this module only owns process-level concerns (bind, port
 * fallback, browser launch, shutdown) so the two hosts cannot drift.
 */

import { execFile } from "node:child_process";
import type { Server } from "node:http";
import { join } from "node:path";
import { projectAgentsDir } from "../agent-file.ts";
import { discoverAgentPins } from "../agent-pins.ts";
import { enrichCatalogData, type CatalogEntry, type KeyAvailability, type Tier } from "../availability.ts";
import type { RankData } from "../engine.ts";
import { providerCatalogCachePath, readProviderCatalogCache } from "../provider-catalog.ts";
import { DEFAULT_ROLES, PLUGIN_SETTINGS_PATH } from "../settings.ts";
import { agentDir, loadState } from "../state.ts";
import { readUsageRows, type TokenProfile } from "../usage-ledger.ts";
import type { PoolInputs } from "./pool.ts";
import { poolProviderPriority, readScopeConfig, readScopeRoles, resolveScope, resolveScopes, scopeDir, type Scope, type ScopeInputs } from "./scopes.ts";
import { createExplorerServer } from "./server.ts";

/** Preferred loopback port; a busy port falls back to an OS-assigned one. */
export const EXPLORER_DEFAULT_PORT = 5177;

export type ExplorerHandle = {
  url: string;
  port: number;
  /** Stop accepting connections and release the port. */
  close(): Promise<void>;
};

export type ExplorerBootOpts = {
  /** Directory holding the SPA (`web/`). */
  webDir: string;
  /** User-level lock file (the user scope's read/export target; default: the plugin lock file). */
  lockPath?: string;
  /** Session cwd; its project joins the scope list when it has a project role config. */
  cwd?: string;
  /** Agent dir holding the project registry (default: `agentDir()`). */
  registryDir?: string;
  /** Today's ranking data, already fetched. */
  rank: RankData;
  /** omp catalog rows gating the thinking price factor (empty = OR-flag fallback). */
  catalog: CatalogEntry[];
  /** Today's key-availability overlay (key-usable vs key-blocked models). */
  availability: KeyAvailability;
  /** Refetch for `POST /api/refresh`. */
  reload(refresh: boolean): Promise<RankData>;
  /** Re-derive the key-availability overlay for `POST /api/refresh` (best-effort). */
  reloadAvailability?: () => Promise<KeyAvailability>;
  /**
   * The as-written pool's inputs (spec #81; keyed-catalog prune: spec #103):
   * the key's tier, the account's allowed-providers whitelist, and the
   * keyed-catalog availability (the `availability` field above, re-derived on
   * refresh). The tier and whitelist are best-effort — an absent tier reads as
   * `billed` (the ordinary account), and an absent/null whitelist leaves every
   * route in place, so a failed harvest degrades to the raw pool instead of
   * breaking the explorer.
   */
  tier?: Tier;
  allowedProviders?: ReadonlySet<string> | null;
  /** Re-derive the whitelist for `POST /api/refresh` (best-effort: a throw or a
   *  null result degrades the as-written pool to no route pruning). */
  reloadAllowedProviders?: () => Promise<ReadonlySet<string> | null>;
  /** The user-set token profile the per-task price falls back to (the
   *  `tokenProfile` setting); absent = unset. */
  tokenProfile?: TokenProfile | null;
  /**
   * The daily provider-catalog cache the run wrote (default:
   * `providerCatalogCachePath()`). The explorer merges its fresh rows for the
   * prioritized providers into the session catalog, so a model the run's daily
   * refresh discovered is visible in the preview without a new session. A
   * missing/stale cache leaves the session catalog untouched.
   */
  providerCatalogCachePath?: string;
  /**
   * The user-level agent dir holding the user scope's `config.yml`, state and
   * history (default: `agentDir()`). A project scope reads its own `<root>/.omp`
   * instead. Distinct from `usageDir`: the two coincide only because both
   * default to `agentDir()`.
   */
  agentDir?: string;
  /** Dir holding the user-level usage ledger the per-task price resolves its
   * profile from (default: `agentDir()`, beside the plugin's other state). A
   * project scope reads its own `<root>/.omp` ledger instead. */
  usageDir?: string;
  port?: number;
  /** Open the URL in the default browser (macOS only). */
  open?: boolean;
  /**
   * Detach the server from the event loop. The omp extension sets this so a
   * short-lived `omp -p` run cannot hang on the server.
   */
  unref?: boolean;
  onLog?(line: string): void;
};

/**
 * Bind `server` and resolve the actual port. The permanent `error` listener is
 * attached before `listen`, so a post-listen socket error is logged instead of
 * becoming an uncaughtException — which would tear down the whole omp session.
 */
function listen(server: Server, port: number, onLog: (line: string) => void): Promise<number> {
  const { promise, resolve, reject } = Promise.withResolvers<number>();
  let settled = false;
  server.on("error", (err: NodeJS.ErrnoException) => {
    if (settled) {
      onLog(`explorer server error: ${err.message}`);
      return;
    }
    settled = true;
    reject(err);
  });
  server.listen(port, "127.0.0.1", () => {
    settled = true;
    const address = server.address();
    resolve(typeof address === "object" && address !== null ? address.port : port);
  });
  return promise;
}

/** Boot the explorer server for one host. Callers own the returned handle and
 * must `close()` it on shutdown (the extension does so in `session_shutdown`). */
export async function startExplorer(opts: ExplorerBootOpts): Promise<ExplorerHandle> {
  const onLog = opts.onLog ?? (() => {});
  const userLockPath = opts.lockPath ?? PLUGIN_SETTINGS_PATH;
  const cwd = opts.cwd ?? process.cwd();
  const scopeInputs: ScopeInputs = { userLockPath, cwd, registryDir: opts.registryDir };
  let rank = opts.rank;
  let availability = opts.availability;
  // The as-written pool's mutable half: the whitelist and the keyed-catalog
  // availability are re-derived on refresh, the catalog and tier are boot-time
  // facts. `null` = no pruning.
  let allowed = opts.allowedProviders ?? null;
  const tier = opts.tier ?? "billed";
  const userAgentDir = opts.agentDir ?? agentDir();
  const usageDir = opts.usageDir ?? agentDir();

  // Scope resolution is boot's job: the user-level scope, the registry's
  // projects, and the session's project. Re-resolved on every request so a
  // project registered by another session appears without a restart, and the
  // active scope's roles/universe are re-read from its lock file so a page
  // reload after Export reflects the write (the lock file is the source of
  // truth). A project scope merges the project lock over the user-level lock —
  // the exact read the updater performs.
  const listScopes = (): Scope[] => resolveScopes(scopeInputs);

  /** The catalog the explorer enriches and gates with: the session catalog plus
   * the daily provider cache for every prioritized provider (the run's own
   * merge, minus the subprocess). The prioritized set is the union across
   * scopes, so a project's priority is covered too. A missing/stale cache
   * leaves the session catalog untouched. */
  const mergedCatalog = (): CatalogEntry[] => {
    const today = new Date().toISOString().slice(0, 10);
    const cached = readProviderCatalogCache(today, opts.providerCatalogCachePath ?? providerCatalogCachePath()) ?? {};
    const prioritized = new Set<string>();
    for (const scope of listScopes()) {
      const { settings, roles } = readScopeRoles(scope, userLockPath);
      for (const provider of poolProviderPriority(settings.resolved.providerPriority, roles)) prioritized.add(provider);
    }
    const fresh = new Set([...prioritized].filter((provider) => provider in cached));
    if (fresh.size === 0) return opts.catalog;
    return [...opts.catalog.filter((c) => !fresh.has(c.provider)), ...[...fresh].flatMap((provider) => cached[provider])];
  };
  let catalog = mergedCatalog();
  enrichCatalogData(rank.models, catalog);

  const server = createExplorerServer({
    webDir: opts.webDir,
    listScopes,
    resolveScope: (requestedId) => resolveScope(listScopes(), requestedId, cwd),
    getState: (scope) => {
      const { roles, universe, features, selection, settings, raw, errors } = readScopeRoles(scope, userLockPath);
      for (const e of errors) onLog(`settings warning: ${e}`);
      return { rank, roles, universe, defaults: DEFAULT_ROLES, availability, features, selection, settings, raw };
    },
    // The preview's scope-side inputs, re-read per call: the scope's own
    // `config.yml` (the hysteresis incumbent), its plugin state (the managed
    // roles and the chain keys the plugin owns), and the agent pins the
    // `task.disabledAgents` sync reads. A project scope reads its own
    // `<root>/.omp` state and its own `.omp/agents`; the user scope reads the
    // user-level agent dir and the SESSION cwd's project agents dir — the same
    // pins the run's `discoverAgentPins()` (no args) harvests, so the preview's
    // agent-disable sync cannot differ from the run's.
    getPreviewInputs: (scope) => {
      const state = loadState(scopeDir(scope, userAgentDir));
      return {
        currentSelectors: readScopeConfig(scope, userAgentDir).modelRoles,
        pluginState: {
          managedRoles: state.managedRoles,
          pluginWrittenChainKeys: state.pluginWrittenChainKeys,
          managedDisabledAgents: state.managedDisabledAgents,
        },
        agentPins: discoverAgentPins({ projectDir: scope.kind === "project" && scope.root !== undefined ? projectAgentsDir(scope.root) : projectAgentsDir(cwd) }),
      };
    },
    refresh: async () => {
      rank = await opts.reload(true);
      catalog = mergedCatalog();
      enrichCatalogData(rank.models, catalog);
      if (opts.reloadAvailability) availability = await opts.reloadAvailability();
      // Best-effort: the whitelist is account state, so a failed re-harvest must
      // leave the explorer usable (routes unpruned) rather than fail the refresh.
      if (opts.reloadAllowedProviders) {
        try {
          allowed = await opts.reloadAllowedProviders();
        } catch {
          allowed = null;
        }
      }
    },
    // The scope's provider priority (spec #116) rides with the pool inputs, so
    // the as-written pool keeps a provider-only model and the keyed prune stays
    // OpenRouter-only. The list is the union of the global and every role's
    // per-role override — a model only a role's priority offers must stay in the
    // pool. Re-read per call, like the whitelist.
    getPoolInputs: (scope): PoolInputs => {
      const { settings, roles } = readScopeRoles(scope, userLockPath);
      return {
        catalog,
        tier,
        allowed,
        availability,
        providerPriority: poolProviderPriority(settings.resolved.providerPriority, roles),
      };
    },
    // The scope's `config.yml` — the file an unmerged Export writes the per-path
    // chains into (issue #137), the same file the updater patches.
    getConfigPath: (scope) => join(scopeDir(scope, userAgentDir), "config.yml"),
    // The ledger follows the plugin's state location: a project scope keeps its
    // usage in its own `<root>/.omp`, so its per-task column never mixes with
    // the user-level profile.
    getUsageRows: (scope) => readUsageRows(scope.kind === "project" && scope.root !== undefined ? join(scope.root, ".omp") : usageDir),
    tokenProfile: opts.tokenProfile ?? null,
  });
  // Optional detach (extension only): never hold the host process open on the
  // server's account, so a short-lived `omp -p` run cannot hang.
  if (opts.unref === true && typeof server.unref === "function") server.unref();

  let port: number;
  try {
    port = await listen(server, opts.port ?? EXPLORER_DEFAULT_PORT, onLog);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EADDRINUSE") throw err;
    port = await listen(server, 0, onLog);
  }

  const url = `http://127.0.0.1:${port}`;
  onLog(`explorer: ${url}  (models: ${rank.models.length}, fetched: ${rank.fetchedAt.slice(0, 10)}, scopes: ${listScopes().length}, user lock: ${userLockPath})`);
  if (opts.open === true && process.platform === "darwin") execFile("open", [url], () => {});

  return {
    url,
    port,
    close: () =>
      new Promise<void>((resolve) => {
        if (typeof server.closeAllConnections === "function") server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
