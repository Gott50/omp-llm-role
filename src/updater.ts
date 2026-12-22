/**
 * Orchestration: rank today's models -> tier gate + catalog
 * resolution -> per-role hysteresis -> fallback chains -> surgical config patch.
 *
 * When the account's OpenRouter keyed catalog is active it is the
 * availability source: allowed candidates skip the probe, key-blocked ones are
 * pruned from the walk order, and only candidates in neither catalog are probed.
 *
 * Every abort path notifies and returns `aborted` without touching config.yml.
 * A run with zero changes writes nothing (config mtime untouched) but still
 * stamps the day gate and appends a history row. Both entry points (the omp
 * extension and the Node CLI shim) drive this through injected Deps, so they
 * share one code path.
 */

import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { autoPinApplies, effectiveThinkingLevel, endpointFilterDrops, loadRankData, providerPinDrops, rankedRoutes, rankPaths, type Model, type RankData, type RoleDef } from "./engine.ts";
import { providerOf } from "./provider-priority.ts";
import { currentRankingId, enrichCatalogData, fetchAllowedProviders, fetchKeyAvailability, fetchKeyMeta, filterCatalog, probeModel, probeRoute, pruneRoutesToAllowed, resolveProviderVariant, splitThinkingSuffix, tierGate, type CatalogEntry, type KeyAvailability, type KeyMeta, type ProbeVerdict } from "./availability.ts";
import { getProviderCatalog, providerCatalogCachePath, providerDiscovery, providerIds, readProviderCatalogCache, refreshProviderCatalog, writeProviderCatalogCache, type ProviderRefresh } from "./provider-catalog.ts";
import { ConfigEditError, parseConfig, patchConfig, writeConfigAtomic, type ConfigPatch } from "./config-edit.ts";
import { PLUGIN_SETTINGS_PATH, legacyProviderKeys, projectLockPath, readPluginSettingsMap, resolveSettings, type ResolvedSettings } from "./settings.ts";
import { discoverAgentPins } from "./agent-pins.ts";
import { registerProject } from "./project-registry.ts";
import { agentDir, acquireLock, appendHistory, loadState, releaseLock, saveState, type RouteVerdictRow } from "./state.ts";
import { agentDisablePatch, buildChains, chainPlanFor, cheapestOrder, decide, incumbentCandidate, keptParts, ladderInputs, matchesCurrentPath, pathSelector, PROBE_BUDGET_CEILING, probeBudget, safetyNetSelector, selectorFor, type Candidate, type ChainPlan, type Decision, type DecisionReason } from "./selection.ts";
import type { RefreshProgress } from "./progress.ts";

// The decision core lives in `src/selection.ts` (spec #109) so the explorer's
// preview and the run share one implementation; re-exported here so every
// existing importer keeps working.
export type { Decision, DecisionReason };

export type RunResult = {
  decisions: Decision[];
  wrote: boolean;
  /** Final selector the run chose for the `default` role, when that role was decided. */
  defaultSelector?: string;
  aborted?: string;
  /**
   * Set only on an unexpected exception abort (a bug): the `ConfigEditError` /
   * catch-all path. Unset on every enumerated environment abort (settings
   * invalid, ranking data unavailable, tier `none`, lock, conflict, key-fetch
   * failure) — those are conditions, not defects. The extension reads this to
   * decide whether to file a report.
   */
  defect?: string;
  /**
   * The config patch the run computed (the same object `writePatch` receives).
   * Present whenever the run reached the patch construction — including a dry
   * run, which writes no `config.yml` to read the chains from. Absent on an
   * abort.
   */
  patch?: ConfigPatch;
};

export type Trigger = "session-start" | "manual";

export type Deps = {
  getToken(): Promise<string>;
  getCatalog(): Promise<CatalogEntry[]>;
  notify(lines: string[]): void;
  nowUtcDay(): string;
  /**
   * Clock (ms) for the run budget. Production defaults to `Date.now`; tests
   * advance it deterministically so a slow probe can exhaust the budget without
   * real time passing.
   */
  now?(): number;
  /** DI seams for tests; production defaults to the engine and the lock-file settings. */
  getRankData?(): Promise<RankData>;
  getSettings?(): Promise<Record<string, unknown>>;
  getKeyMeta?(token: string): Promise<KeyMeta>;
  probeModel?(token: string, catalogId: string): Promise<ProbeVerdict>;
  /**
   * DI seam like `probeModel`; production defaults to the real `probeRoute`.
   * One-token completion bound to a single provider route (`provider.only`), the
   * auto-pin's routability gate: OpenRouter's routing table can exclude a route
   * its endpoints API still lists as healthy.
   */
  probeRoute?(token: string, catalogId: string, providerSlug: string): Promise<ProbeVerdict>;
  /** DI seam like `getKeyMeta`/`probeModel`; production defaults to `fetchKeyAvailability` (never throws). */
  getKeyAvailability?(token: string): Promise<KeyAvailability>;
  /**
   * DI seam like `getKeyAvailability`; production defaults to
   * `fetchAllowedProviders` (never throws). Returns the account's
   * allowed-providers privacy whitelist, or null when there is none (or the
   * harvest failed) — a null result leaves every route pool untouched.
   */
  getAllowedProviders?(token: string, modelId: string): Promise<Set<string> | null>;
  /**
   * Host coupling (extension only): apply a concrete selector to the live
   * session model. Receives the final `default` selector (with thinking
   * suffix) plus the previously written `default` selector (null when the
   * role was unset); the host decides whether the session still qualifies.
   */
  applySessionModel?(selector: string, previous: string | null): Promise<void>;
  /**
   * DI seam like `probeModel`; production defaults to the real
   * `refreshProviderCatalog` (`omp models refresh <provider>`, best-effort).
   * The daily run refreshes each non-OpenRouter provider once per
   * UTC day (spec #116).
   */
  refreshProviderCatalog?(provider: string): Promise<ProviderRefresh>;
  /**
   * DI seam like `refreshProviderCatalog`; production defaults to the real
   * `getProviderCatalog` (`omp models ls --json`, filtered to the provider).
   * `null` degrades to the session catalog; `[]` means the provider has no rows.
   */
  getProviderCatalog?(provider: string): Promise<CatalogEntry[] | null>;
  /**
   * DI seam: the set-up provider ids the daily catalog refresh walks. Production
   * defaults to `providerIds()` (every provider in `models.yml`); tests inject a
   * controlled list so the refresh set is hermetic.
   */
  providerIds?(): string[];
  /**
   * DI seam: the daily provider-catalog cache path. Production uses the
   * repo-root `cache/provider-catalog-fetched-data.json`; tests point it at a
   * temp dir so parallel test files never share the cache file.
   */
  providerCatalogCachePath?: string;
  /**
   * Best-effort progress channel (spec #160): phase boundaries and per-role
   * sub-steps. The updater never awaits it and swallows a throw, so a broken
   * renderer can never abort the refresh.
   */
  progress?(event: RefreshProgress): void;
};

const CONFLICT_RETRIES = 3;

/** Base per-role cap on route-probe requests for the auto-pin walk (budget
 * against a pathological route pool: a fully blocked model with dozens of
 * routes must not turn the daily update into a long probe walk). The effective
 * cap is `probeBudget(fallbackChainDepth)` (issue #164), which is never below
 * this base and never above `PROBE_BUDGET_CEILING`. Hitting the cap with no
 * clean candidate drops the pin, exactly as an all-blocked pool does. */
export const ROUTE_PROBE_BUDGET = 12;

/** Route probes are ~0.7s each and the handler has a 30s budget; run a batch
 * with at most this many in flight. The batch is the remaining need (see the
 * chain walk), so this only bounds how many probes are in flight at once: it
 * reduces, but does not guarantee, fitting the 20s session-start window. */
const ROUTE_PROBE_CONCURRENCY = 12;

/** Persisted route verdicts live for 24h; a stale verdict is re-probed. */
const ROUTE_VERDICT_TTL_MS = 24 * 60 * 60 * 1000;

/** Hard cap on the persisted route-verdict cache. The current catalog's keys
 * are the real bound; this keeps a pathological catalog from growing the state
 * file without limit. */
const ROUTE_VERDICT_CAP = 500;

/** Run `fn` over `items` with at most `limit` in flight. */
async function mapLimit<T>(items: readonly T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

function mtimeOf(path: string): number {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0; // file absent — writeConfigAtomic accepts a create when it is still absent
  }
}

/**
 * The probe-verdict cache key. A non-OpenRouter candidate is keyed by
 * `<provider>/<catalog-id>`: its catalog id is often the same string as the
 * OpenRouter catalog id of the same model (`org/model-a`), so a bare key would
 * let one role's provider pre-seed mark — or overwrite a real "blocked" verdict
 * for — another role's OpenRouter candidate. OpenRouter keeps the bare catalog
 * id (the probe's own identity).
 */
function verdictKey(c: Candidate): string {
  const provider = c.ranked.provider ?? "openrouter";
  return provider === "openrouter" ? c.catalogId : `${provider}/${c.catalogId}`;
}

/** Cap on the endpoint-blocked ids rendered on a decision line (issue #167):
 * with `features.endpointCeilings` every role gets the same ~40-model list. The
 * full list stays in the decision object (history/state). */
const ENDPOINT_BLOCKED_CAP = 5;

function cappedIds(ids: readonly string[]): string {
  return ids.length <= ENDPOINT_BLOCKED_CAP
    ? ids.join(", ")
    : `${ids.slice(0, ENDPOINT_BLOCKED_CAP).join(", ")} … +${ids.length - ENDPOINT_BLOCKED_CAP} more`;
}

function decisionLine(d: Decision, omitEndpoint = false): string {
  const from = d.from ?? "(unset)";
  const scores = `value ${d.value.toFixed(3)}, best ${d.bestValue.toFixed(3)}${d.currentValue == null ? "" : `, was ${d.currentValue.toFixed(3)}`}`;
  const blocked = d.blocked.length > 0 ? `; blocked: ${d.blocked.join(", ")}` : "";
  const endpoint = !omitEndpoint && d.endpointBlocked.length > 0 ? `; endpoint-blocked: ${cappedIds(d.endpointBlocked)}` : "";
  const pin = d.pinBlocked.length > 0 ? `; pin-blocked: ${d.pinBlocked.join(", ")}` : "";
  const routes = d.routeBlockedSlugs.length > 0 ? `; route-blocked: ${d.routeBlockedSlugs.join(", ")}` : "";
  const dropped = d.pinDropped ? "; pin dropped (no routable route)" : "";
  return d.from === d.to
    ? `@${d.role}: kept ${d.to} (${d.reason}; ${scores}${blocked}${endpoint}${pin}${routes}${dropped})`
    : `@${d.role}: ${from} -> ${d.to} (${d.reason}; ${scores}${blocked}${endpoint}${pin}${routes}${dropped})`;
}

/** Abort lines for the two write-path failures (shared by the full run and the
 * settings-derived agent sync). */
const LOCK_ABORT = "omp-llm-role: could not acquire the refresh lock (concurrent run?) — no write";
const CONFLICT_ABORT = `omp-llm-role: config.yml kept changing underneath (${CONFLICT_RETRIES} mtime conflicts) — no write`;

/**
 * Read → patch → atomic write under the refresh lock, with mtime-conflict
 * retries. `before` is the pre-write text when a write landed. `patchConfig`
 * throws ConfigEditError (caller aborts) on a structural surprise.
 */
export function writePatch(configPath: string, dir: string, patch: ConfigPatch): { status: "written" | "noop" | "conflict" | "locked"; before: string | null } {
  const token = acquireLock(dir);
  if (token === null) return { status: "locked", before: null };
  try {
    for (let attempt = 0; attempt < CONFLICT_RETRIES; attempt++) {
      let text: string;
      try {
        text = readFileSync(configPath, "utf8");
      } catch {
        text = "";
      }
      const mtime = mtimeOf(configPath);
      const patched = patchConfig(text, patch);
      if (patched === text) return { status: "noop", before: text };
      if (writeConfigAtomic(configPath, patched, mtime) === "written") return { status: "written", before: text };
    }
    return { status: "conflict", before: null };
  } finally {
    releaseLock(dir, token);
  }
}

/**
 * The project dir omp reads for the current session (`<cwd>/.omp`), or null when
 * the project carries no `omp-llm-role` settings entry — then the global
 * behavior applies. omp resolves the project dir as `<cwd>/.omp` with no
 * walk-up, so the plugin's project-scope read must use the same dir (not the
 * walk-up anchor `findProjectAnchor` returns).
 *
 * Exported as the one home for "where this session's plugin state lives": the
 * updater scopes config/state/history/lock to it, and the extension records the
 * usage ledger there too, so a project's usage is separate from the user-level
 * profile.
 */
export function resolveProjectDir(): string | null {
  const projectDir = join(process.cwd(), ".omp");
  const raw = readPluginSettingsMap({ global: join(projectDir, "plugins", "omp-plugins.lock.json"), project: null });
  return Object.keys(raw).length > 0 ? projectDir : null;
}

/**
 * The run's catalog: the session catalog with each set-up non-OpenRouter
 * provider's rows replaced by the daily fresh read (spec #116, #151).
 *
 * Best-effort: a failed refresh or read keeps the session rows and notes why;
 * nothing here aborts the run. The fresh rows are cached per UTC day, so a
 * later `/refresh-roles` the same day skips the subprocess. A provider whose
 * `models.yml` entry has no `discovery` block is static: both subprocesses are
 * skipped, the session rows are used, and the exact snippet to add is noted
 * once (issue #166; the plugin never writes `models.yml`).
 */
async function providerMergedCatalog(
  providers: readonly string[],
  today: string,
  deps: Deps,
  notes: string[],
  notedStatic: Set<string>,
  onProvider?: (provider: string, done: number, total: number) => void,
  stop?: () => boolean,
): Promise<CatalogEntry[]> {
  const catalog = await deps.getCatalog();
  if (providers.length === 0) return catalog;
  const cachePath = deps.providerCatalogCachePath ?? providerCatalogCachePath();
  const cached = readProviderCatalogCache(today, cachePath) ?? {};
  let fetched = false;
  for (const [index, provider] of providers.entries()) {
    if (providerDiscovery(provider) === "static") {
      // A static provider's `models.yml` list is the only source: the refresh
      // can only re-read it, so skip both subprocesses and use the session
      // rows. A stale cached entry is dropped so the session rows win.
      if (provider in cached) {
        delete cached[provider];
        fetched = true;
      }
      const rows = catalog.filter((c) => c.provider === provider);
      if (rows.length === 0) {
        notes.push(`@${provider}: no catalog rows — the provider is not used`);
      } else if (!notedStatic.has(provider)) {
        notes.push(
          `@${provider}: catalog is static (${rows.length} models from models.yml) — if the endpoint serves a models list, add discovery: { type: openai-models-list } to its models.yml entry`,
        );
        notedStatic.add(provider);
      }
      onProvider?.(provider, index + 1, providers.length);
      continue;
    }
    if (!(provider in cached)) {
      // The refresh is optional: a slow `omp models refresh` subprocess must not
      // consume the whole run budget. Cached providers are free and still used.
      if (stop?.() === true) break;
      const refresh = await (deps.refreshProviderCatalog ?? refreshProviderCatalog)(provider);
      const rows = await (deps.getProviderCatalog ?? getProviderCatalog)(provider);
      if (rows !== null) {
        cached[provider] = rows;
        fetched = true;
        notes.push(`@${provider}: catalog refreshed (${rows.length} models)`);
        if (rows.length === 0) notes.push(`@${provider}: no catalog rows — the provider is not used`);
      } else {
        const reason = refresh.ok ? "catalog read failed" : (refresh.reason ?? "unknown");
        notes.push(`@${provider}: catalog refresh failed (${reason}) — using the session catalog`);
      }
    }
    onProvider?.(provider, index + 1, providers.length);
  }
  if (fetched) {
    try {
      writeProviderCatalogCache(today, cached, cachePath);
    } catch (err) {
      // The cache write must never abort the run: the fresh rows are already in
      // memory and are used for this run; the next run re-fetches.
      notes.push(`provider catalog cache write failed (${err instanceof Error ? err.message : String(err)}) — using the fresh rows for this run`);
    }
  }
  // The fresh rows replace the session catalog's rows for that provider; every
  // other provider's session rows stay.
  const fresh = new Set(Object.keys(cached));
  return [...catalog.filter((c) => !fresh.has(c.provider)), ...Object.values(cached).flat()];
}

/** True when every existing chain entry's level matches the level the current
 * def assigns to that entry's model (issue #137). An unknown model or a
 * differing level is false, so a stale chain (e.g. after a thinking-pin change)
 * is rewritten rather than frozen. */
function chainLevelsCurrent(existing: readonly string[], def: RoleDef, models: readonly Model[], providers: ReadonlySet<string>): boolean {
  for (const entry of existing) {
    const { base, level } = splitThinkingSuffix(entry);
    const provider = providerOf(base);
    const model = models.find((m) => m.id === currentRankingId(base, providers));
    if (model === undefined) return false;
    const levels = provider === "openrouter" ? model.thinkingLevels : model.providerOffers?.[provider]?.thinking;
    // A bare entry (no `:level`) means "no reasoning parameter", i.e. `off` for
    // a non-thinking model — the same level the plugin writes bare.
    const actual = level ?? "off";
    if (def.thinking === undefined) {
      // A bare role writes no level; a leveled entry is stale.
      if (level !== null) return false;
      continue;
    }
    if (effectiveThinkingLevel(def.thinking, levels, model.thinking) !== actual) return false;
  }
  return true;
}

export async function runUpdater(
  trigger: Trigger,
  deps: Deps,
  opts?: { force?: boolean; dryRun?: boolean; switchMargin?: number; budgetMs?: number },
): Promise<RunResult> {
  const notifyAll = trigger !== "session-start" || opts?.dryRun === true;
  // Best-effort: a throwing renderer must never abort the refresh.
  const emit = (event: RefreshProgress): void => {
    try {
      deps.progress?.(event);
    } catch {
      // swallowed by design
    }
  };
  const abort = (lines: string[]): RunResult => {
    emit({ phase: "aborted", detail: lines[0] });
    deps.notify(lines);
    return { decisions: [], wrote: false, aborted: lines[0] };
  };
  try {
    const notes: string[] = [];
    // Wall-clock budget (issue #163): omp's session_start handler has a 30s
    // budget that is not configurable, and the probe/verification phases can
    // outlast it on a cold run. The run stops issuing new probes at the
    // deadline, keeps the entries it could not verify (an `undefined` verdict is
    // usable), notes the exhausted phase, and still writes the decision. Cached
    // verdicts are free and are never blocked. The deadline starts at the run
    // start, so the fetch and the write are inside the same budget.
    const now = deps.now ?? Date.now;
    const budgetMs = opts?.budgetMs;
    const deadline = budgetMs !== undefined && Number.isFinite(budgetMs) && budgetMs > 0 ? now() + budgetMs : null;
    const budgetNotes = new Set<string>();
    // Set after the settings resolve: the manual trigger has no wall-clock
    // deadline and no ceiling, so its budget is larger only when the chain
    // depth exceeds the session-start ceiling. The advice is truthful only then.
    let manualBudgetLarger = false;
    const budgetStop = (phase: string, role?: string): boolean => {
      if (deadline === null || now() < deadline) return false;
      if (!budgetNotes.has(phase)) {
        budgetNotes.add(phase);
        notes.push(
          `omp-llm-role: ${phase}${role !== undefined ? ` (@${role})` : ""} stopped at the ${budgetMs}ms budget — unverified entries kept${manualBudgetLarger ? "; run /refresh-roles for full verification" : ""}`,
        );
      }
      return true;
    };
    // Project-aware resolution (issue #27): when the project has its own role
    // config, the whole run — config, state, history, lock — is scoped to
    // `<cwd>/.omp`; otherwise the global agent dir is used exactly as before.
    const projectDir = resolveProjectDir();
    // Register the project in the global registry (issue #28) immediately after
    // resolution and before any early return, so a day-stamped no-op session
    // start still records it. Dry runs register nothing. The registry lives in
    // the global agent dir, never the project's `.omp`.
    if (projectDir !== null && opts?.dryRun !== true) registerProject(dirname(projectDir));
    const dir = projectDir ?? agentDir();
    const state = loadState(dir);
    const today = deps.nowUtcDay();
    // The static-catalog note is emitted once per provider; prune the set to
    // the providers that are currently static (issue #166). A provider whose
    // `discovery` block was added then removed drops out of the set, so the
    // note reappears (user story 4).
    const allProviderIds = deps.providerIds?.() ?? providerIds();
    state.notedStaticProviders = state.notedStaticProviders.filter(
      (p) => allProviderIds.includes(p) && providerDiscovery(p) === "static",
    );
    const raw = (await deps.getSettings?.()) ?? readPluginSettingsMap(projectDir !== null ? { global: PLUGIN_SETTINGS_PATH, project: projectLockPath() } : undefined);
    const { settings, errors } = resolveSettings(raw);
    if (errors.length > 0) return abort([`omp-llm-role settings invalid, no write:`, ...errors.map((e) => `  ${e}`)]);
    // The per-role probe budget derives from the configured chain depth (issue
    // #164): the probe window is `1 + fallbackChainDepth`, so a fixed cap would
    // silently truncate a deep chain. The ceiling protects the session-start
    // wall-clock budget only; a manual run (no deadline) is uncapped, so
    // `/refresh-roles` can verify the full chain. The same budget bounds the
    // model walk and both route walks, so one phase cannot starve the other
    // silently: a starved phase is reported by the budget-exhausted note.
    const roleProbeBudget = probeBudget(settings.fallbackChainDepth, deadline !== null ? PROBE_BUDGET_CEILING : null);
    manualBudgetLarger = probeBudget(settings.fallbackChainDepth, null) > roleProbeBudget;

    // Locked roles are ranked (they stay in the universe and their sources are
    // fetched) but excluded from every mutation: no selector write, no chain
    // upsert, no probe budget, no removal. They remain tracked in managedRoles.
    const lockedRoles = new Set(
      Object.entries(settings.roles)
        .filter(([, d]) => d.locked === true)
        .map(([n]) => n),
    );

    const configPath = join(dir, "config.yml");
    // The agent pins are a filesystem scan, harvested once here and passed in so
    // the same pins can be handed to the explorer's preview (spec #109).
    const agentDisables = agentDisablePatch(raw, settings, state.managedDisabledAgents, discoverAgentPins());
    const nextManagedDisabled = agentDisables.agentDisableAdds;

    // The settings-derived agent sync is not day-gated: enabling/disabling a
    // shipped role must take effect on the next session, not the next day.
    if (!opts?.force && state.lastRunDay === today) {
      if (opts?.dryRun) return { decisions: [], wrote: false };
      const patch: ConfigPatch = { roleSelectors: {}, roleRemovals: [], chainUpserts: {}, chainPrunes: [], ...agentDisables };
      const res = writePatch(configPath, dir, patch);
      if (res.status === "locked") return { decisions: [], wrote: false }; // another session is syncing — benign
      if (res.status === "conflict") return abort([CONFLICT_ABORT]);
      if (res.status === "written") {
        state.managedDisabledAgents = nextManagedDisabled;
        saveState(state, dir);
        if (notifyAll) deps.notify(["omp-llm-role: task.disabledAgents updated"]);
      }
      return { decisions: [], wrote: res.status === "written", patch };
    }

    emit({ phase: "rankings" });
    let rank: RankData;
    try {
      rank =
        (await deps.getRankData?.()) ??
        (await loadRankData({
          roles: settings.roles,
          onProgress: (step) => emit({ phase: "rankings", detail: step.label, done: step.done, total: step.total }),
        }));
    } catch (err) {
      return abort([`omp-llm-role: ranking data unavailable, no write: ${err instanceof Error ? err.message : err}`]);
    }

    // A key-fetch failure (a missing/expired token, an OpenRouter outage) is an
    // enumerated environment abort, not a defect: notify-only, `defect` unset.
    // The message text is unchanged from the catch-all it used to reach.
    emit({ phase: "key" });
    let token: string;
    let keyMeta: KeyMeta;
    try {
      token = await deps.getToken();
      keyMeta = (await deps.getKeyMeta?.(token)) ?? (await fetchKeyMeta(token));
    } catch (err) {
      return abort([`omp-llm-role: aborted, no write: ${err instanceof Error ? err.message : String(err)}`]);
    }
    const tier = tierGate(keyMeta);
    if (tier === "none") {
      return abort([
        `omp-llm-role: OpenRouter key has no usable budget ` +
          `(daily limit left ${keyMeta.limitRemaining}, credits ${keyMeta.creditsRemaining}, free requests ${keyMeta.freeRemaining}) — no write`,
      ]);
    }

    // Legacy provider-preference keys (spec #116) are replaced by
    // `providerDiscounts`: warn on load; the next settings write strips them.
    const legacy = legacyProviderKeys(raw);
    if (legacy.length > 0) {
      notes.push(`legacy provider settings ignored: ${legacy.join(", ")} — use providerDiscounts instead (stripped on the next write)`);
    }
    // Every provider omp has set up (not the discount keys): each non-OpenRouter
    // provider's catalog is refreshed once per UTC day and its fresh rows
    // replace the session catalog's rows for that provider. Best-effort — a
    // failed refresh or read degrades to the session catalog with a note.
    const refreshProviders = allProviderIds.filter((p) => p !== "openrouter");
    const notedStatic = new Set(state.notedStaticProviders);
    const mergedCatalog = await providerMergedCatalog(
      refreshProviders,
      today,
      deps,
      notes,
      notedStatic,
      (provider, done, total) => emit({ phase: "provider-catalog", detail: provider, done, total }),
      () => budgetStop("provider-catalog refresh"),
    );
    state.notedStaticProviders = [...notedStatic];
    const eligible = filterCatalog(mergedCatalog, tier);
    // Keyed-catalog availability: fetched once per run and shared
    // across roles. Never throws — an unavailable allowlist degrades to the
    // probe walk with no abort path.
    emit({ phase: "availability" });
    const availability = await (deps.getKeyAvailability?.(token) ?? fetchKeyAvailability(token));
    const rowById = new Map(eligible.map((c) => [c.id, c]));
    enrichCatalogData(rank.models, mergedCatalog);

    let configText = "";
    try {
      configText = readFileSync(configPath, "utf8");
    } catch {
      // no config yet (first run) — patchConfig will create the blocks
    }
    const current = parseConfig(configText);

    // Per-role selection: rank -> tier/catalog filter -> availability gate ->
    // hysteresis -> suffix. When the keyed catalog is active it classifies
    // candidates without a request (allowed -> clean, key-blocked -> pruned);
    // the probe walk still verifies candidates in neither catalog with
    // one-token completions, because the key's allowed-providers privacy
    // whitelist is otherwise invisible to /api/v1/key and the catalog
    // endpoints.
    const decisions: Decision[] = [];
    // Per-run `switchMargin` override (spec #99, `/refresh-roles --no-margin`):
    // it never reaches the lock file, the state or `resolveSettings` (which still
    // validates the configured value). A non-finite override is ignored, so the
    // configured margin applies (fail closed) instead of `>= NaN` degrading every
    // role to `kept-margin`.
    const marginOverride = typeof opts?.switchMargin === "number" && Number.isFinite(opts.switchMargin) ? opts.switchMargin : undefined;
    // The hysteresis ladder reads the run's effective margin: the resolved setting,
    // unless a per-run override replaced it. A copy, so every other consumer of
    // `settings` keeps the configured value.
    const hysteresis = marginOverride !== undefined ? { ...settings, switchMargin: marginOverride } : settings;
    if (marginOverride !== undefined) notes.push("switchMargin ignored for this run (--no-margin)");
    // Emit the informational note only when its stable signature changes (issue
    // #169): the public model count is re-fetched daily and drifts, so it is
    // deliberately excluded from the change test — only the filter state and the
    // keyed count matter. The "not filtering"/"unavailable" states are
    // transitions too, not a per-run repeat.
    const keyedSignature = availability.active
      ? `active:${availability.keyedCount}`
      : availability.reason === "no-filter"
        ? "no-filter"
        : "unavailable";
    if (state.notedKeyedCatalog !== keyedSignature) {
      if (availability.active) {
        notes.push(
          `omp-llm-role: OpenRouter keyed catalog active — ${availability.keyedCount}/${availability.publicCount} models allowed; key-blocked candidates are pruned from the probe walk (probe walk capped at ${roleProbeBudget}/role)`,
        );
      } else {
        notes.push(
          `omp-llm-role: OpenRouter keyed catalog ${availability.reason === "no-filter" ? "not filtering" : "unavailable"} — enable OpenRouter → Settings → "Filter the model catalog for API keys" to skip probing key-blocked models; the probe walk is still in use`,
        );
      }
      state.notedKeyedCatalog = keyedSignature;
    }

    // Allowed-providers privacy whitelist (spec #65): harvested once per run
    // with a valid catalog model id (the canary 404s, so it bills no tokens).
    // The whitelist is invisible to /api/v1/key and the catalog endpoints, so a
    // route on a provider outside it would be written into config.yml and 404
    // at request time. Pruning every model's route pool to allowed providers
    // before ranking makes the soft basis, the auto-pin and the fallback chains
    // whitelist-aware through the single `m.routes` seam. A null result (no
    // whitelist set / harvest failed) leaves the pools untouched.
    emit({ phase: "whitelist" });
    const canaryModelId = eligible[0]?.id;
    const allowed =
      canaryModelId === undefined
        ? null
        : await (deps.getAllowedProviders ? deps.getAllowedProviders(token, canaryModelId) : fetchAllowedProviders(token, canaryModelId));
    if (allowed !== null) {
      const totalRoutes = rank.models.reduce((n, m) => n + (m.routes?.length ?? 0), 0);
      const { models, pruned: prunedCount } = pruneRoutesToAllowed(rank.models, allowed);
      rank = { ...rank, models };
      // Emit only when the provider set or the pruned/non-pruned state changes
      // (issue #169). The total route count is re-fetched daily and drifts, so
      // it is deliberately excluded from the change test; the note still prints
      // the current denominator when it does fire.
      const whitelistSignature = `providers:${[...allowed].sort().join(",")}:pruned:${prunedCount > 0 ? 1 : 0}`;
      if (state.notedWhitelist !== whitelistSignature) {
        notes.push(
          `omp-llm-role: OpenRouter allowed-providers whitelist active — ${allowed.size} providers; ${prunedCount}/${totalRoutes} routes pruned`,
        );
        state.notedWhitelist = whitelistSignature;
      }
    } else if (state.notedWhitelist !== "none") {
      notes.push(`omp-llm-role: OpenRouter allowed-providers whitelist: no whitelist`);
      state.notedWhitelist = "none";
    }
    const chainPlanByRole: Record<string, ChainPlan> = {};
    /** Roles whose `providerPin` matched no route: left unchanged, their current chain preserved. */
    const pinUnmatched: string[] = [];
    const probe = deps.probeModel ?? probeModel;
    const probeVerdicts = new Map<string, ProbeVerdict>();
    const routeProbe = deps.probeRoute ?? probeRoute;
    // Persisted route verdicts (issue #165): a deep chain re-probed the same
    // prefix every run. Load the cache, prune it to the current catalog's
    // `catalogId@slug` keys and the 24h TTL, and seed the per-run map. Cached
    // verdicts are free, so the walk reaches new entries each run.
    const validRouteKeys = new Set<string>();
    for (const m of rank.models) {
      const catalogId = resolveProviderVariant(m.id, "openrouter", mergedCatalog, tier);
      if (catalogId === null) continue;
      for (const r of m.routes ?? []) validRouteKeys.add(`${catalogId}@${r.providerSlug}`);
    }
    const nowMs = now();
    const persistedRouteVerdicts = state.routeVerdicts
      .filter((r) => validRouteKeys.has(r.key) && nowMs - r.at <= ROUTE_VERDICT_TTL_MS)
      .sort((a, b) => b.at - a.at)
      .slice(0, ROUTE_VERDICT_CAP);
    /** Route verdicts, cached by `catalogId@slug` across roles: a route shared by
     * several roles is probed once per run. Seeded from the persisted cache. */
    const routeVerdicts = new Map<string, ProbeVerdict>(persistedRouteVerdicts.map((r) => [r.key, r.verdict]));
    /** Verdicts newly probed this run, persisted after the run (never `unknown`). */
    const newRouteVerdicts = new Map<string, RouteVerdictRow>();
    /** Keys re-probed this run: a re-probe that returns `unknown` drops the old
     * persisted row instead of keeping a stale verdict. */
    const touchedRouteKeys = new Set<string>();
    const probeRouteCached = async (catalogId: string, slug: string): Promise<ProbeVerdict> => {
      const key = `${catalogId}@${slug}`;
      const verdict = await routeProbe(token, catalogId, slug);
      routeVerdicts.set(key, verdict);
      touchedRouteKeys.add(key);
      if (verdict !== "unknown") newRouteVerdicts.set(key, { key, verdict, at: now() });
      return verdict;
    };
    const roleTotal = Object.keys(settings.roles).filter((r) => !lockedRoles.has(r)).length;
    emit({ phase: "roles", done: 0, total: roleTotal });
    let rolesDone = 0;
    const finishRole = (role: string): void => {
      rolesDone++;
      emit({ phase: "roles", role, done: rolesDone, total: roleTotal });
    };
    for (const [role, def] of Object.entries(settings.roles)) {
      // Locked: no ranking, no probe, no decision, no selector/chain write.
      if (lockedRoles.has(role)) continue;
      emit({ phase: "roles", role, detail: "probing candidates" });
      // Per-path candidates (issue #153): one per (model, serving path), in the
      // real per-path ranking's order. Each row carries its own q/value.
      const candidates: Candidate[] = [];
      for (const p of rankPaths(def, rank.models, settings.providerDiscounts)) {
        const catalogId = resolveProviderVariant(p.model.id, p.provider, mergedCatalog, tier);
        if (catalogId === null) continue;
        candidates.push({
          ranked: { model: p.model, value: p.value, q: p.q, priceEff: p.priceEff, parts: p.parts, provider: p.provider, priceSource: p.priceSource, discount: p.discount, basePrice: p.basePrice, routeSlug: p.routeSlug },
          catalogId,
          path: p.path,
          routeSlug: p.routeSlug,
          selector: pathSelector(p, def, catalogId),
        });
      }
      // A non-OpenRouter candidate is availability-verified by catalog
      // membership (the daily snapshot), not by a probe: the probe walk and the
      // route probe are OpenRouter-only. Pre-seeding "ok" keeps it out of the
      // probe request path while the walk still sees it as clean.
      for (const c of candidates) {
        if ((c.ranked.provider ?? "openrouter") !== "openrouter") probeVerdicts.set(verdictKey(c), "ok");
      }
      if (candidates.length === 0) {
        // A pin that matches no route must never silently unpin: leave the role
        // unchanged (no selector write, no chain write) and say so. The ranking
        // already drops route-less models for a pinned role, so an empty pool
        // here means the pin matched nothing.
        if (def.providerPin !== undefined) {
          notes.push(`@${role}: providerPin "${def.providerPin}" matches no route — role untouched`);
          pinUnmatched.push(role);
        }
        finishRole(role);
        continue; // nothing eligible — role untouched
      }

      const currentSelector = current.modelRoles[role] ?? null;
      const currentId = currentSelector === null ? null : currentRankingId(currentSelector, new Set(mergedCatalog.map((c) => c.provider)));
      const currentIdx = currentId === null || currentSelector === null ? -1 : candidates.findIndex((c) => matchesCurrentPath(c, currentSelector, currentId));

      // Keyed-catalog fast path: when the account's OpenRouter
      // filter is on, membership in the keyed catalog is authoritative — an
      // allowed candidate is clean without a probe, and a key-blocked one is
      // pruned from the walk order entirely. Pruning (not pre-seeding a
      // "blocked" verdict) is load-bearing: the budget counts candidates
      // *examined*, so a pre-seeded blocked candidate would still consume it
      // and reproduce the all-blocked-pool failure this path exists to fix.
      // The keyed-catalog prune is OpenRouter-only: `availability.blocked` is
      // the OpenRouter keyed set, so a model offered by a non-OpenRouter
      // provider must not be pruned by it (spec #116).
      const keyBlocked = (c: Candidate) => (c.ranked.provider ?? "openrouter") === "openrouter" && availability.active && availability.blocked.has(c.ranked.model.id);
      if (availability.active) {
        for (const c of candidates) {
          // `availability.allowed` is the OpenRouter keyed set: a non-OpenRouter
          // candidate is not classified by it (and its bare catalog id could
          // collide with an OpenRouter candidate's).
          if ((c.ranked.provider ?? "openrouter") === "openrouter" && availability.allowed.has(c.ranked.model.id)) probeVerdicts.set(verdictKey(c), "ok");
        }
      }
      const keyBlockedCount = candidates.filter(keyBlocked).length;
      // A key-blocked current candidate is not the walk's current: it will
      // never be kept, so the stop condition must not demand extra clean
      // candidates beyond it.
      const currentWalkIdx = currentIdx >= 0 && !keyBlocked(candidates[currentIdx]) ? currentIdx : -1;

      // Probe walk: current candidate first (hysteresis must see it), then rank
      // order. It stops only when 1 + chain depth clean candidates exist AND —
      // when the current candidate is clean — `fallbackChainDepth` clean
      // candidates lie beyond the current rank, so a kept role's written chain
      // is filled with probe-verified entries. Budget-capped (a short chain is
      // the graceful degradation); verdicts cached across roles.
      const target = 1 + settings.fallbackChainDepth;
      const order: number[] = [];
      if (currentWalkIdx >= 0) order.push(currentWalkIdx);
      for (let i = 0; i < candidates.length; i++) {
        if (i !== currentWalkIdx && !keyBlocked(candidates[i])) order.push(i);
      }
      const probed: number[] = [];
      const blockedForRole: string[] = [];
      let cleanCount = 0;
      let cleanAfterCurrent = 0;
      for (const idx of order) {
        if (probed.length >= roleProbeBudget) break;
        const candidate = candidates[idx];
        const id = candidate.catalogId;
        const key = verdictKey(candidate);
        let verdict = probeVerdicts.get(key);
        if (verdict === undefined) {
          if (budgetStop("model probe walk", role)) break;
          verdict = await probe(token, id);
          probeVerdicts.set(key, verdict);
        }
        probed.push(idx);
        if (verdict === "blocked") {
          blockedForRole.push(id);
        } else {
          cleanCount++;
          if (currentWalkIdx >= 0 && idx > currentWalkIdx) cleanAfterCurrent++;
        }
        const currentClean = currentWalkIdx >= 0 && probeVerdicts.get(verdictKey(candidates[currentWalkIdx])) !== "blocked";
        if (cleanCount >= target && (!currentClean || cleanAfterCurrent >= settings.fallbackChainDepth)) break;
      }
      const pool = probed
        .filter((idx) => probeVerdicts.get(verdictKey(candidates[idx])) !== "blocked")
        .sort((a, b) => a - b)
        .map((idx) => candidates[idx]);
      if (pool.length === 0) {
        const keyed = availability.active ? `key-blocked: ${keyBlockedCount}, ` : "";
        notes.push(`@${role}: no probe-clean candidate among ${probed.length} probed (${keyed}blocked: ${blockedForRole.join(", ")}) — role untouched`);
        finishRole(role);
        continue;
      }
      const best = pool[0];
      const mode = def.selection ?? settings.selection;
      // The rule's pool is the role's usable candidate set: the catalog/tier
      // gate and the allowed-providers prune are already baked into
      // `rank.models`, and the keyed-catalog prune is `keyBlocked`. NOT `pool`
      // — that is only the probe window (the top few value-ranked candidates),
      // and a cheap model ranks low by value, so the cheapest bar-clearing
      // candidate usually sits outside it.
      const usable = candidates.filter((c) => !keyBlocked(c));
      let ordered: Candidate[] = [];
      let pick: Candidate | null = null;
      if (mode === "cheapest") {
        if (usable.length === 0) {
          notes.push(`@${role}: no usable candidate (key-blocked: ${keyBlockedCount}) — role untouched`);
          finishRole(role);
          continue;
        }
        ordered = cheapestOrder(usable, def.qualityFloor ?? settings.qualityFloor);
        // The pick may be a candidate the walk never examined: probe it on
        // demand (verdicts are cached by catalog id and shared across roles) and
        // fall through to the next-cheapest bar-clearing candidate when it is
        // blocked. The bar stays fixed — the anchor is a quality statement over
        // the usable pool, not over the probe-clean subset. Budgeted like the
        // walk: a pathological all-blocked `good` set must not cost one request
        // per candidate. Cached verdicts are free, so only newly-issued probes
        // count.
        let probesSpent = 0;
        for (const c of ordered) {
          const key = verdictKey(c);
          let verdict = probeVerdicts.get(key);
          if (verdict === undefined) {
            if (probesSpent >= roleProbeBudget) break;
            if (budgetStop("cheapest-mode probe", role)) break;
            verdict = await probe(token, c.catalogId);
            probeVerdicts.set(key, verdict);
            probesSpent++;
          }
          if (verdict !== "blocked") {
            pick = c;
            break;
          }
        }
      }
      // The incumbent on the provider its current selector names: the pool row
      // when the provider matches (and the probe accepts it — a probe-blocked
      // incumbent must not be kept), else the model re-ranked on the selector's
      // provider so a provider change is a normal switch (US 29). A key-blocked
      // OpenRouter incumbent is not kept.
      const currentEntry = incumbentCandidate({
        currentSelector,
        currentId,
        usable,
        def,
        catalog: mergedCatalog,
        tier,
        discounts: settings.providerDiscounts,
        // The run's verdict: a key-blocked OpenRouter incumbent is not kept, and
        // a probe-blocked incumbent is not kept.
        clean: (c) => {
          const p = c.ranked.provider ?? "openrouter";
          if (p === "openrouter" && availability.active && availability.blocked.has(c.ranked.model.id)) return false;
          return probeVerdicts.get(verdictKey(c)) !== "blocked";
        },
      });
      const inputs = ladderInputs({ mode, settings: hysteresis, pool, currentEntry, ordered, pick });
      if (inputs === null) {
        notes.push(`@${role}: no probe-clean candidate at or above the bar (key-blocked: ${keyBlockedCount}) — role untouched`);
        finishRole(role);
        continue;
      }
      // The six-arm decision ladder, shared by both modes (see `decide`).
      const { chosen, reason } = decide({ currentSelector, currentEntry: inputs.currentEntry, challenger: inputs.challenger, switched: inputs.switched, costEscape: inputs.costEscape });

      // A provider pin rides as the selector's `@<slug>` suffix, before the
      // thinking level (`openrouter/<id>@<slug>:<level>`) — omp's
      // `splitUpstreamRouting` parses the trailing `@<slug>` and applies
      // `compat.openRouterRouting = { only: [slug] }`.
      //
      // Auto-pin (spec #58, routability-verified by spec #90): with the soft
      // `preferOwnProvider` capability on and no manual pin, the best route the
      // probe accepts rides as that suffix. That candidate is the route the role
      // was priced on, so the price the ranking assumed is the price the request
      // pays — but only while the walk does not skip the candidate; a skipped
      // candidate means the route that replaced it pays, at its own price. A
      // manual `providerPin` is a hard gate and always wins; a model with no
      // gate-passing route keeps default routing (bare selector).
      //
      // The route order is the one the fallback chain already uses
      // (`rankedRoutes`). Every candidate is probed with `provider: { only:
      // [slug] }`, because OpenRouter's endpoints API can list a route as
      // healthy while its routing table excludes it — the failure the endpoints
      // data cannot see. A `blocked` route is skipped, `unknown` counts as
      // usable (a transient blip must never unpin a role), and a pool with no
      // clean candidate drops the pin: the selector stays bare and OpenRouter
      // routes the request itself instead of 404ing on an unroutable `@<slug>`.
      // A non-OpenRouter provider IS the route: no `@<slug>`, no auto-pin.
      const chosenProvider = chosen.ranked.provider ?? "openrouter";
      const chosenRouteSlug = chosen.routeSlug;
      // A kept decision preserves the incumbent's current selector — but only
      // after re-verifying its route. A provider regression after the pin was
      // written must not leave a 400-ing route pinned forever (the kept-
      // incumbent boundary spec #159 originally left open). One cached probe
      // per kept role per run; a 500/429/transport stays "unknown" (usable), so
      // only a real rejection unpins.
      emit({ phase: "roles", role, detail: "pinning route" });
      let kept = (reason === "kept-eligible" || reason === "kept-margin") && currentSelector !== null && currentId !== null && matchesCurrentPath(chosen, currentSelector, currentId);
      const routeBlockedSlugs: string[] = [];
      let routeProbesSpent = 0;
      if (kept && autoPinApplies(def) && chosenProvider === "openrouter" && chosenRouteSlug !== null) {
        const key = `${chosen.catalogId}@${chosenRouteSlug}`;
        let verdict = routeVerdicts.get(key);
        if (verdict === undefined && routeProbesSpent < roleProbeBudget && !budgetStop("kept-route re-verify", role)) {
          verdict = await probeRouteCached(chosen.catalogId, chosenRouteSlug);
          routeProbesSpent++;
        }
        if (verdict === "blocked") {
          kept = false;
          routeBlockedSlugs.push(chosenRouteSlug);
        }
      }
      // The per-path primary is a specific OpenRouter route: probe it (and the
      // other gate-passing routes as fallbacks) regardless of the soft
      // `preferOwnProvider` write policy. A manual `providerPin` is a hard gate
      // and is never probed.
      const autoRoutes = !kept && chosenProvider === "openrouter" && autoPinApplies(def) ? rankedRoutes(chosen.ranked.model, def) : [];
      // No gate-passing route means nothing to pin and nothing to drop: the bare
      // selector is default routing, not a dropped pin.
      const hasAutoRoutes = autoRoutes.length > 0;
      let autoSlug: string | undefined;
      // Probe the chosen path's route first, then the other gate-passing routes.
      const orderedRoutes =
        chosenRouteSlug !== null
          ? [...autoRoutes.filter((r) => r.providerSlug === chosenRouteSlug), ...autoRoutes.filter((r) => r.providerSlug !== chosenRouteSlug)]
          : autoRoutes;
      for (const r of orderedRoutes) {
        const key = `${chosen.catalogId}@${r.providerSlug}`;
        let verdict = routeVerdicts.get(key);
        if (verdict === undefined) {
          if (routeProbesSpent >= roleProbeBudget) break;
          if (budgetStop("auto-pin route walk", role)) {
            // Unverified is usable: pin the route rather than dropping the pin.
            autoSlug = r.providerSlug;
            break;
          }
          verdict = await probeRouteCached(chosen.catalogId, r.providerSlug);
          routeProbesSpent++;
        }
        if (verdict === "blocked") {
          // Deduped: two routes can share a provider slug (the chain collapses
          // them too), and the decision line should not list one slug twice.
          if (!routeBlockedSlugs.includes(r.providerSlug)) routeBlockedSlugs.push(r.providerSlug);
          continue;
        }
        autoSlug = r.providerSlug;
        break;
      }
      // The per-path selector is the chosen path's own selector. An OpenRouter
      // path whose route probe blocked it falls back to the auto-pin's next
      // clean route (or a bare selector when none is clean).
      const parts =
        kept && currentSelector !== null
          ? keptParts(currentSelector, def, chosen, rowById)
          : chosen.selector !== undefined && (chosenProvider !== "openrouter" || autoSlug === chosenRouteSlug)
            ? (() => {
                const levels = chosenProvider === "openrouter" ? chosen.ranked.model.thinkingLevels : chosen.ranked.model.providerOffers?.[chosenProvider]?.thinking;
                const level = def.thinking === undefined ? undefined : effectiveThinkingLevel(def.thinking, levels, chosen.ranked.model.thinking);
                const suffix = level === undefined ? "" : `:${level}`;
                const key = suffix !== "" && chosen.selector.endsWith(suffix) ? chosen.selector.slice(0, -suffix.length) : chosen.selector;
                return { selector: chosen.selector, key, pin: "", suffix: def.thinking, pinnedSlug: chosenRouteSlug ?? undefined, autoPin: false };
              })()
            : selectorFor({ chosen, def, rowById, autoPin: hasAutoRoutes, autoSlug });
      decisions.push({
        role,
        from: currentSelector,
        to: parts.selector,
        reason,
        value: chosen.ranked.value,
        // Value mode's challenger is the effective-value leader; cheapest mode's
        // challenger is the pick, so the log keeps the value walk's leader there
        // for comparability. Mirrors `previewSelection`.
        bestValue: mode === "value" ? inputs.challenger.ranked.value : best.ranked.value,
        currentValue: inputs.currentEntry?.ranked.value ?? null,
        blocked: blockedForRole,
        endpointBlocked: endpointFilterDrops(def, rank.models),
        pinBlocked: providerPinDrops(def, rank.models),
        routeBlockedSlugs,
        pinDropped: hasAutoRoutes && autoSlug === undefined,
        availabilitySource: availability.active ? "keyed-catalog" : "probe",
        keyBlockedCount,
        chainKey: parts.key,
      });

      // Fallback chain inputs for every managed role: the bare key (a chain key
      // matches the active model id, never a level) plus the candidate list the
      // chain's fallback models are drawn from. Values are built after the loop,
      // once every key claim is known. The chain's fallback models come from the
      // role's whole ranked candidate list, so a path ranked
      // below the probe window can be chained. Only the candidates the probe
      // walk would never accept are dropped — key-blocked (the account's key
      // cannot use them) and probe-verdict-blocked (present in the public
      // catalog but not for this key). An unprobed candidate stays: the chain's
      // deeper entries are no longer required to be probe-verified.
      if (settings.writeFallbackChains) {
        emit({ phase: "roles", role, detail: "building chain" });
        // Verify the chain entries' routes before the chain is built (spec
        // #159): a chain must never name a route the provider rejects. The
        // chain's fallback paths are the candidates after the chosen one; probe
        // each OpenRouter route, reusing the auto-pin's `catalogId@slug` verdict
        // cache and the same `ROUTE_PROBE_BUDGET` (cached verdicts are free).
        //
        // Probe lazily: the chain only needs `fallbackChainDepth` entries that
        // can actually be written, so stop at the first `fallbackChainDepth`
        // candidates that pass the keep predicate AND the quality floor. A
        // candidate beyond that is never written, so probing it is wasted work
        // — and the session-start handler has a 30s budget, so probing every
        // remaining candidate (up to the shared budget per role) can time the
        // whole refresh out. The floor must be part of the stop condition: the
        // chain builder drops a below-floor candidate, so counting it would let
        // the window end before the chain's real entries and write them
        // unverified.
        const keep = (c: Candidate) =>
          !keyBlocked(c) &&
          probeVerdicts.get(verdictKey(c)) !== "blocked" &&
          ((c.ranked.provider ?? "openrouter") !== "openrouter" || c.routeSlug === null || routeVerdicts.get(`${c.catalogId}@${c.routeSlug}`) !== "blocked");
        // The chain builder inserts a chosen candidate that is not in the pool
        // at its value-rank position (`chainPlanFor`), so the probe window must
        // start where the chain's `after` set does.
        const chosenIdx = candidates.indexOf(chosen);
        const afterStart =
          chosenIdx >= 0
            ? chosenIdx + 1
            : (() => {
                const i = candidates.findIndex((c) => c.ranked.value < chosen.ranked.value);
                return i === -1 ? candidates.length : i;
              })();
        const floor = chosen.ranked.q * settings.fallbackQualityFloor;
        let chainProbeBudgetExhausted = false;
        let keptCount = 0;
        let unverifiedKept = 0;
        const window = candidates.slice(afterStart);
        const routeUnverified = (c: Candidate): boolean =>
          (c.ranked.provider ?? "openrouter") === "openrouter" && c.routeSlug !== null && !routeVerdicts.has(`${c.catalogId}@${c.routeSlug}`);
        for (let i = 0; i < window.length; i++) {
          if (keptCount >= settings.fallbackChainDepth) break;
          const c = window[i];
          // A below-floor or non-route-blocked candidate can never be chained:
          // skip it without spending a route probe.
          if (c.ranked.q < floor || keyBlocked(c) || probeVerdicts.get(verdictKey(c)) === "blocked") continue;
          if ((c.ranked.provider ?? "openrouter") === "openrouter" && c.routeSlug !== null) {
            const key = `${c.catalogId}@${c.routeSlug}`;
            if (!routeVerdicts.has(key)) {
              if (routeProbesSpent >= roleProbeBudget) {
                // The budget is shared with the auto-pin walk. A candidate left
                // unprobed keeps its `undefined` verdict, which the keep
                // predicate treats as usable — so the chain is written with an
                // unverified entry. Keep walking (without probing) so the note
                // can name how many entries stayed unverified.
                chainProbeBudgetExhausted = true;
              } else if (budgetStop("fallback-chain route verification", role)) {
                // The wall-clock budget is an additional bound: stop issuing
                // new route probes, keep the unverified entries, and let the
                // run write. `budgetStop` already recorded the exhausted phase.
                break;
              } else {
                // Probe this candidate and the next few probe-needing ones in
                // parallel: a sequential walk costs ~0.7s per route and the
                // handler has a 30s budget. The batch is exactly the remaining
                // need (capped by the shared budget), so a shallow chain does not
                // over-probe; `ROUTE_PROBE_CONCURRENCY` only bounds how many of
                // the batch are in flight at once.
                const need = settings.fallbackChainDepth - keptCount;
                const batchSize = Math.min(need, roleProbeBudget - routeProbesSpent);
                const batch: Candidate[] = [c];
                for (let j = i + 1; j < window.length && batch.length < batchSize; j++) {
                  const c2 = window[j];
                  if (c2.ranked.q < floor || keyBlocked(c2) || probeVerdicts.get(verdictKey(c2)) === "blocked") continue;
                  if ((c2.ranked.provider ?? "openrouter") !== "openrouter" || c2.routeSlug === null) continue;
                  if (routeVerdicts.has(`${c2.catalogId}@${c2.routeSlug}`)) continue;
                  batch.push(c2);
                }
                let issued = 0;
                await mapLimit(batch, ROUTE_PROBE_CONCURRENCY, async (b) => {
                  const slug = b.routeSlug;
                  if (slug === null) return;
                  // The batch is issued in parallel, but each worker still checks
                  // the deadline before its own probe: a batch set up just before
                  // the deadline must not issue every probe.
                  if (budgetStop("fallback-chain route verification", role)) return;
                  issued++;
                  await probeRouteCached(b.catalogId, slug);
                });
                // Count only the probes actually issued (issue #170): a worker
                // that skipped its probe because the deadline passed must not
                // consume the per-role budget, or the "budget exhausted" number
                // overstates the work done and the chain is left with more
                // unverified entries than the budget would allow.
                routeProbesSpent += issued;
              }
            }
          }
          if (keep(c)) {
            keptCount++;
            if (routeUnverified(c)) unverifiedKept++;
          }
        }
        if (chainProbeBudgetExhausted) {
          // Name the binding cap (issue #168): the session-start ceiling when it
          // is the smaller one, the configured budget otherwise. The manual
          // budget and the `/refresh-roles` advice appear only when a manual run
          // would actually verify more. Persisted route verdicts (issue #165)
          // let later runs continue, so the note is not a failure report.
          const manualBudget = probeBudget(settings.fallbackChainDepth, null);
          const cap = manualBudgetLarger
            ? `${roleProbeBudget} at session start, the binding cap; ${manualBudget} on /refresh-roles`
            : `${roleProbeBudget}`;
          notes.push(
            `@${role}: route-verification budget exhausted (${cap}); ${unverifiedKept} unverified chain entries kept — persisted route verdicts let later runs continue${manualBudgetLarger ? "; run /refresh-roles for full verification" : ""}`,
          );
        }
        chainPlanByRole[role] = chainPlanFor({
          role,
          chosen,
          candidates,
          selector: parts,
          def,
          keep,
        }).plan;
      }
      finishRole(role);
    }

    const roleSelectors: Record<string, string> = {};
    for (const d of decisions) roleSelectors[d.role] = d.to;
    const defaultSelector = roleSelectors["default"];
    // Locked roles keep their current chain: the plugin neither rewrites nor
    // prunes it, so its key must count as referenced. A role whose pin matched
    // no route is likewise left unchanged, so its current chain must survive the
    // prune. A chain key is the current selector minus a trailing `:level`
    // (chain keys are level-free).
    const keepKeys: string[] = [];
    for (const role of [...lockedRoles, ...pinUnmatched]) {
      const sel = current.modelRoles[role];
      if (sel === undefined) continue;
      keepKeys.push(splitThinkingSuffix(sel).base);
    }
    emit({ phase: "chains" });
    const plans = settings.writeFallbackChains ? decisions.map((d) => ({ role: d.role, plan: chainPlanByRole[d.role] })) : [];
    const { chainUpserts, chainPrunes } = buildChains({ plans, settings, rowById, keepKeys, writtenKeys: state.pluginWrittenChainKeys, tier });
    // Preserve, never revert (issue #137): a role whose primary selector is
    // unchanged keeps its existing chain. The explorer's Export can write
    // per-path chains the updater did not choose; the updater must not clobber
    // them. A role with no existing chain (or a changed selector) is written as
    // today, so a fresh kept role still gets its chain.
    //
    // "Unchanged" is the decision reason, not `from === to`: `from` is the raw
    // config selector (a bare `openrouter/org/kept`) while `to` is the
    // normalized one (`openrouter/org/kept:off`), so a kept role whose line is
    // bare would otherwise trip a string compare and lose its chain.
    //
    // The chain is preserved only when its entries' levels are still current
    // (a thinking-pin change rewrites a stale chain) and no other role's plan
    // claims the same key (a shared key belongs to the other role's chain).
    const claims: Record<string, number> = {};
    for (const p of plans) claims[p.plan.key] = (claims[p.plan.key] ?? 0) + 1;
    const providers = new Set(mergedCatalog.map((c) => c.provider));
    for (const d of decisions) {
      if (d.reason !== "kept-eligible" && d.reason !== "kept-margin") continue;
      // A kept reason no longer implies an unchanged selector: a kept route
      // that failed re-verification is re-pinned (or dropped), so the chain key
      // moved. Preserve only when the selector's model+pin is unchanged.
      if (d.from === null || splitThinkingSuffix(d.from).base !== d.chainKey) continue;
      if ((claims[d.chainKey] ?? 0) > 1) continue;
      const existing = current.chainValues[d.chainKey];
      if (existing === undefined || existing.length === 0) continue;
      // A pinned primary always writes at least the safety net (spec #172): a
      // preserved chain that predates it would leave the pin with no unpinned
      // fallback, so let `buildChains`'s chain win instead. The loop already
      // skipped shared keys, so the safety net is level-bearing.
      const safetyNet = safetyNetSelector(d.chainKey, d.to, false);
      if (safetyNet !== null && existing[existing.length - 1] !== safetyNet) continue;
      const def = settings.roles[d.role];
      if (def === undefined || !chainLevelsCurrent(existing, def, rank.models, providers)) continue;
      delete chainUpserts[d.chainKey];
    }
    // The chain keys the plugin now owns: every written chain key plus the keys
    // of the roles it left untouched — the same set `buildChains` prunes against.
    const referenced = new Set<string>([...plans.map((p) => p.plan.key), ...keepKeys]);
    // Roles the plugin managed on a previous run but no longer does (disabled via
    // `enabled: false` / `weights: null`, or removed from settings): delete their
    // `modelRoles.<role>` line so a stale pin cannot keep routing `@<role>`.
    const roleRemovals = state.managedRoles.filter((r) => !(r in settings.roles));
    const patch: ConfigPatch = { roleSelectors, roleRemovals, chainUpserts, chainPrunes, ...agentDisables };

    let wrote = false;
    // Dry runs stop here: decisions are reported, but nothing is written, no
    // day gate is stamped, and no history row is appended.
    if (!opts?.dryRun) {
      emit({ phase: "write" });
      const res = writePatch(configPath, dir, patch); // throws ConfigEditError -> abort, no write
      if (res.status === "locked") return abort([LOCK_ABORT]);
      if (res.status === "conflict") return abort([CONFLICT_ABORT]);
      wrote = res.status === "written";
      const previousRoles = res.status === "written" && res.before !== null ? parseConfig(res.before).modelRoles : null;

      state.lastRunDay = today;
      state.managedRoles = [...decisions.map((d) => d.role), ...lockedRoles, ...pinUnmatched];
      state.managedDisabledAgents = nextManagedDisabled;
      // Persist the route verdicts: the still-valid cached rows plus the ones
      // probed this run (a re-probed key takes the new `at`; a re-probe that
      // returned `unknown` drops the old row). `unknown` is never persisted.
      const mergedVerdicts = new Map(persistedRouteVerdicts.filter((r) => !touchedRouteKeys.has(r.key)).map((r) => [r.key, r]));
      for (const [key, row] of newRouteVerdicts) mergedVerdicts.set(key, row);
      state.routeVerdicts = [...mergedVerdicts.values()].sort((a, b) => b.at - a.at).slice(0, ROUTE_VERDICT_CAP);
      for (const d of decisions) state.roleLastSelector[d.role] = d.to;
      if (settings.writeFallbackChains) state.pluginWrittenChainKeys = [...referenced];
      if (wrote) state.previousModelRoles = previousRoles;
      saveState(state, dir);

      appendHistory(dir, {
        ts: new Date().toISOString(),
        trigger,
        keyMeta: { isFreeTier: keyMeta.isFreeTier, limitRemaining: keyMeta.limitRemaining, creditsRemaining: keyMeta.creditsRemaining } satisfies Pick<KeyMeta, "isFreeTier" | "limitRemaining" | "creditsRemaining">,
        decisions,
        // Present only when the per-run override was active (spec #99), so the
        // append-only log records which runs ignored the configured margin.
        ...(marginOverride !== undefined ? { switchMargin: marginOverride } : {}),
      });
    }

    // Live-session coupling: after a real write, hand the new default selector
    // to the host so an empty conversation starts on the freshly ranked pick.
    // Only a real change applies (kept/default roles would append a pointless
    // model_change every run); the hook decides host-side qualification. Hook
    // failures never fail the run — the config write already succeeded.
    const defaultDecision = decisions.find((d) => d.role === "default");
    if (
      defaultSelector !== undefined &&
      defaultDecision !== undefined &&
      defaultDecision.from !== defaultDecision.to &&
      wrote &&
      settings.activateDefaultOnEmptySession &&
      deps.applySessionModel
    ) {
      try {
        await deps.applySessionModel(defaultSelector, defaultDecision.from);
      } catch (err) {
        deps.notify([`omp-llm-role: could not update the session model: ${err instanceof Error ? err.message : String(err)}`]);
      }
    }

    // Dedupe identical endpoint-blocked lists at the run level (issue #167):
    // with `features.endpointCeilings` every role gets the same ~40-model list.
    // The full list stays in each decision; the notification shows it once and
    // the per-role lines omit the redundant part.
    const endpointGroups = new Map<string, string[]>();
    for (const d of decisions) {
      if (d.endpointBlocked.length === 0) continue;
      const key = JSON.stringify(d.endpointBlocked);
      const roles = endpointGroups.get(key) ?? [];
      roles.push(d.role);
      endpointGroups.set(key, roles);
    }
    const sharedEndpointRoles = new Set<string>();
    const dedupeNotes: string[] = [];
    for (const [key, roles] of endpointGroups) {
      if (roles.length < 2) continue;
      dedupeNotes.push(`endpoint-blocked (same for ${roles.map((r) => `@${r}`).join(", ")}): ${cappedIds(JSON.parse(key) as string[])}`);
      for (const r of roles) sharedEndpointRoles.add(r);
    }

    const lines: string[] = [];
    if (notifyAll) {
      lines.push(...notes, ...dedupeNotes);
      for (const d of decisions) lines.push(decisionLine(d, sharedEndpointRoles.has(d.role)));
      lines.push(wrote ? `wrote ${configPath}` : `no changes to ${configPath}${opts?.dryRun ? " (dry run)" : ""}`);
      deps.notify(lines);
    } else {
      for (const d of decisions) {
        if (d.from !== d.to) lines.push(decisionLine(d, sharedEndpointRoles.has(d.role)));
      }
      if (lines.length > 0 || notes.length > 0) deps.notify([...notes, ...(lines.length > 0 ? dedupeNotes : []), ...lines]);
    }
    emit({ phase: "done", detail: wrote ? `wrote ${configPath}` : "no changes" });
    return { decisions, wrote, defaultSelector, patch };
  } catch (err) {
    const message = err instanceof ConfigEditError ? `config edit refused: ${err.message}` : err instanceof Error ? err.message : String(err);
    emit({ phase: "aborted", detail: message });
    deps.notify([`omp-llm-role: aborted, no write: ${message}`]);
    // An exception escaping the run is a defect (a bug), unlike the enumerated
    // environment aborts above: mark it so the extension can report it.
    return { decisions: [], wrote: false, aborted: message, defect: message };
  }
}

export type { ResolvedSettings };
