/**
 * Plugin state, history, and the refresh lock — all under the omp agent dir,
 * next to the config.yml they describe.
 *
 * - `llm-role-state.json` — day gate, managed roles, last selectors, chain keys
 *   the plugin owns, and the pre-write `modelRoles` snapshot (manual rollback aid).
 * - `llm-role-history.jsonl` — append-only decision log, one row per completed run.
 * - `.llm-role-refresh.lock` — O_EXCL create holding an owner token; serializes
 *   concurrent session starts. A stale (> 60 s) lock is broken only after its
 *   token is re-read and confirmed, and a release deletes only this run's lock;
 *   an uncontended failure makes the caller no-op.
 */

import { randomUUID } from "node:crypto";
import { appendFileSync, closeSync, linkSync, mkdirSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { isRecord } from "./guards.ts";

/** A persisted route-probe verdict (`catalogId@slug`). `unknown` is never
 *  persisted: a transient 500/429 must be retried, not cached. */
export type RouteVerdictRow = { key: string; verdict: "ok" | "blocked"; at: number };

export type PluginState = {
  lastRunDay: string | null;
  managedRoles: string[];
  roleLastSelector: Record<string, string>;
  pluginWrittenChainKeys: string[];
  /** Agent names the plugin added to `task.disabledAgents`; lets a later run
   *  remove an entry whose agent file is gone (e.g. `/remove-agent`). */
  managedDisabledAgents: string[];
  previousModelRoles: Record<string, string> | null;
  /** Route-probe verdicts persisted across runs (issue #165), so a deep
   *  fallback chain makes progress instead of re-probing the same prefix. */
  routeVerdicts: RouteVerdictRow[];
  /** Providers whose static-catalog note has already been emitted (issue #166),
   *  so the discovery snippet is not repeated every day. Pruned to the current
   *  `providerIds()` on load. */
  notedStaticProviders: string[];
  /** Stable signature of the last-noted keyed-catalog state (issue #169), so the
   *  informational note is not repeated every session. `null` = never noted. */
  notedKeyedCatalog: string | null;
  /** Stable signature of the last-noted allowed-providers whitelist (issue
   *  #169). `null` = never noted. */
  notedWhitelist: string | null;
};

export function freshState(): PluginState {
  return {
    lastRunDay: null,
    managedRoles: [],
    roleLastSelector: {},
    pluginWrittenChainKeys: [],
    managedDisabledAgents: [],
    previousModelRoles: null,
    routeVerdicts: [],
    notedStaticProviders: [],
    notedKeyedCatalog: null,
    notedWhitelist: null,
  };
}

/**
 * Agent dir resolution (decision D4): test override, then `PI_CODING_AGENT_DIR`,
 * then a non-default `OMP_PROFILE` -> `~/.omp/profiles/<name>/agent`, else the
 * default `~/.omp/agent`.
 */
export function agentDir(): string {
  const override = process.env.OMP_LLM_ROLE_AGENT_DIR;
  if (override) return override;
  const pi = process.env.PI_CODING_AGENT_DIR;
  if (pi) return pi;
  const profile = process.env.OMP_PROFILE;
  if (profile && profile !== "default") return join(homedir(), ".omp", "profiles", profile, "agent");
  return join(homedir(), ".omp", "agent");
}

function stringRecord(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (isRecord(v)) for (const [k, val] of Object.entries(v)) if (typeof val === "string") out[k] = val;
  return out;
}

function stringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];
}

function routeVerdictRows(v: unknown): RouteVerdictRow[] {
  if (!Array.isArray(v)) return [];
  const out: RouteVerdictRow[] = [];
  for (const row of v) {
    if (!isRecord(row)) continue;
    if (typeof row.key !== "string" || typeof row.at !== "number") continue;
    if (row.verdict !== "ok" && row.verdict !== "blocked") continue;
    out.push({ key: row.key, verdict: row.verdict, at: row.at });
  }
  return out;
}

export function loadState(dir = agentDir()): PluginState {
  const path = join(dir, "llm-role-state.json");
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    if (statSyncSafe(path) !== null) console.error(`omp-llm-role: ${path} unreadable (${err instanceof Error ? err.message : err}); starting fresh`);
    return freshState();
  }
  if (!isRecord(parsed)) {
    console.error(`omp-llm-role: ${path} has unexpected shape; starting fresh`);
    return freshState();
  }
  return {
    lastRunDay: typeof parsed.lastRunDay === "string" ? parsed.lastRunDay : null,
    managedRoles: stringArray(parsed.managedRoles),
    roleLastSelector: stringRecord(parsed.roleLastSelector),
    pluginWrittenChainKeys: stringArray(parsed.pluginWrittenChainKeys),
    managedDisabledAgents: stringArray(parsed.managedDisabledAgents),
    previousModelRoles: isRecord(parsed.previousModelRoles) ? stringRecord(parsed.previousModelRoles) : null,
    routeVerdicts: routeVerdictRows(parsed.routeVerdicts),
    notedStaticProviders: stringArray(parsed.notedStaticProviders),
    notedKeyedCatalog: typeof parsed.notedKeyedCatalog === "string" ? parsed.notedKeyedCatalog : null,
    notedWhitelist: typeof parsed.notedWhitelist === "string" ? parsed.notedWhitelist : null,
  };
}

export function saveState(state: PluginState, dir = agentDir()): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "llm-role-state.json"), `${JSON.stringify(state, null, 2)}\n`);
}

export function appendHistory(dir: string, row: object): void {
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, "llm-role-history.jsonl"), `${JSON.stringify(row)}\n`);
}

function statSyncSafe(path: string): number | null {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return null;
  }
}

/**
 * O_EXCL lock create; stale (> 60 s) locks are broken and retried once.
 * Returns the owner token (pid + per-run nonce) on success, `null` when another
 * run holds the lock. The token is the lock's content: `releaseLock` and the
 * stale break both verify it, so a run that outlives the handler can neither
 * delete a newer run's lock nor break a live one.
 */
export function acquireLock(dir: string, token: string = `${process.pid} ${randomUUID()}`): string | null {
  const path = join(dir, ".llm-role-refresh.lock");
  const attempt = (): boolean => {
    try {
      const fd = openSync(path, "wx");
      try {
        writeFileSync(fd, token);
      } finally {
        closeSync(fd);
      }
      return true;
    } catch {
      return false;
    }
  };
  if (attempt()) return token;
  const mtime = statSyncSafe(path);
  if (mtime === null || Date.now() - mtime <= 60_000) return null;
  // Stale: move the lock aside atomically, then confirm it is still the one we
  // observed. A newer run that replaced it between the stat and the rename is
  // put back untouched.
  let observed: string;
  try {
    observed = readFileSync(path, "utf8");
  } catch {
    return null;
  }
  const aside = `${path}.${token.replace(/\s+/g, "-")}.stale`;
  try {
    renameSync(path, aside);
  } catch {
    return null; // someone else broke it first
  }
  let moved: string;
  try {
    moved = readFileSync(aside, "utf8");
  } catch {
    moved = "";
  }
  if (moved !== observed) {
    // A newer lock was renamed aside: restore it without clobbering a lock that
    // appeared at the path meanwhile.
    try {
      linkSync(aside, path);
    } catch {
      // path already re-created — leave the newer lock in place
    }
    try {
      unlinkSync(aside);
    } catch {
      // already gone
    }
    return null;
  }
  try {
    unlinkSync(aside);
  } catch {
    // already gone
  }
  return attempt() ? token : null;
}

/** Release the lock only when it is still ours: a newer run's lock is never deleted. */
export function releaseLock(dir: string, token: string): void {
  const path = join(dir, ".llm-role-refresh.lock");
  try {
    if (readFileSync(path, "utf8") !== token) return;
  } catch {
    return; // already gone
  }
  try {
    unlinkSync(path);
  } catch {
    // already gone
  }
}
