import assert from "node:assert/strict";
import { readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { Model, OpenRouterEndpointRecord } from "../src/engine.ts";
import { acquireLock, releaseLock } from "../src/state.ts";
import { runUpdater, writePatch } from "../src/updater.ts";
import { fakeDeps, makeModel, runInTempDir, setupAgentDir } from "./helpers.ts";

// Issue #163: the session-start refresh gets a wall-clock budget so it never
// outlives omp's 30s handler budget, and the refresh lock records an owner token
// so a run that outlives the handler cannot break or delete a newer run's lock.

const MODELS = [makeModel("model-a", 90, 1, 100), makeModel("model-b", 80, 5, 60), makeModel("model-c", 70, 10, 30)];

/** Opt every shipped role out except the ones a test names. */
const OPT_OUT = Object.fromEntries(
  ["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]),
);

function onlyDefault(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const { roles, ...rest } = extra;
  return { ...rest, roles: { ...OPT_OUT, ...(roles as Record<string, unknown> | undefined) } };
}

test("a slow probe exhausts the budget, notes the phase, and the run still writes", async () => {
  const dir = setupAgentDir("other: 1\n");
  let clock = 0;
  const probes: string[] = [];
  const lines: string[] = [];
  const deps = fakeDeps(MODELS, onlyDefault(), {
    now: () => clock,
    notify: (out) => lines.push(...out),
    probeModel: async (_token, id) => {
      probes.push(id);
      clock += 10_000;
      return "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, budgetMs: 15_000 }));

  assert.equal(result.aborted, undefined);
  assert.equal(result.wrote, true);
  assert.ok(result.decisions.length > 0);
  // The third candidate's probe is never issued: the second probe pushed the
  // clock past the 15s deadline.
  assert.equal(probes.length, 2);
  assert.ok(lines.some((line) => line.includes("model probe walk (@default) stopped at the 15000ms budget")));

  // The day gate and the history row are still stamped.
  const state = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8")) as { lastRunDay: string };
  assert.equal(state.lastRunDay, "2026-09-22");
  const history = readFileSync(join(dir, "llm-role-history.jsonl"), "utf8").trim().split("\n");
  assert.equal(history.length, 1);
});

test("a session-start run still notifies the budget note", async () => {
  const dir = setupAgentDir("other: 1\n");
  let clock = 0;
  const lines: string[] = [];
  const deps = fakeDeps(MODELS, onlyDefault(), {
    now: () => clock,
    notify: (out) => lines.push(...out),
    probeModel: async () => {
      clock += 10_000;
      return "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { budgetMs: 15_000 }));

  assert.equal(result.wrote, true);
  assert.ok(lines.some((line) => line.includes("model probe walk (@default) stopped at the 15000ms budget")));
});

test("cached probe verdicts are free: a second role still decides after the budget is spent", async () => {
  const dir = setupAgentDir("other: 1\n");
  let clock = 0;
  const probes: string[] = [];
  const deps = fakeDeps(
    MODELS,
    onlyDefault({ roles: { custom: { weights: { general: 1 } } } }),
    {
      now: () => clock,
      probeModel: async (_token, id) => {
        probes.push(id);
        clock += 10_000;
        return "ok";
      },
    },
  );
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, budgetMs: 15_000 }));

  assert.equal(result.wrote, true);
  // Both roles decided: the second role reused the first role's verdicts and
  // only stopped at the one candidate neither had probed.
  assert.deepEqual(result.decisions.map((d) => d.role).sort(), ["custom", "default"]);
  assert.equal(probes.length, 2);
});

test("the provider-catalog refresh is skipped under the budget and the session catalog is used", async () => {
  const dir = setupAgentDir("other: 1\n");
  let clock = 0;
  let refreshed = 0;
  const lines: string[] = [];
  const deps = fakeDeps(MODELS, onlyDefault(), {
    now: () => clock,
    notify: (out) => lines.push(...out),
    providerIds: () => ["p1"],
    getKeyMeta: async () => {
      clock = 20_000;
      return { isFreeTier: false, limitRemaining: 10, freeRemaining: 1000, creditsRemaining: 500 };
    },
    // The budget is exhausted for the provider-catalog phase only; the roles
    // phase runs on the session catalog.
    progress: (event) => {
      if (event.phase === "availability") clock = 0;
    },
    refreshProviderCatalog: async (provider) => {
      refreshed++;
      return { provider, ok: true };
    },
    getProviderCatalog: async () => [],
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, budgetMs: 15_000 }));

  assert.equal(refreshed, 0);
  assert.equal(result.wrote, true);
  // The session catalog still produced a decision.
  assert.ok(result.decisions.length > 0);
  assert.ok(lines.some((line) => line.includes("provider-catalog refresh stopped at the 15000ms budget")));
});

function route(over: Partial<OpenRouterEndpointRecord> = {}): OpenRouterEndpointRecord {
  return {
    id: "r",
    providerSlug: "prov",
    serviceTier: null,
    status: 0,
    free: false,
    variant: "org/m-1",
    price: 1,
    weightPrice: 1,
    cacheReadPrice: null,
    tput: 10,
    latency: null,
    contextLength: null,
    maxCompletionTokens: null,
    supportsTools: null,
    ...over,
  };
}

/** A model whose routes are `slugs`, each priced at the model's own price plus
 * its position, so the first slug is the best route by value. */
function routed(id: string, general: number, price: number, tput: number, slugs: string[]): Model {
  const m = makeModel(id, general, price, tput);
  m.routes = slugs.map((slug, i) => route({ id: `${id}-${slug}`, providerSlug: slug, price: price + i, tput }));
  return m;
}

test("a deadline-skipped batch counts only the probes it issued", async () => {
  // Issue #170: the chain walk issues a batch of route probes in parallel. When
  // the wall-clock deadline trips mid-batch, the workers that skip their probe
  // must not consume the per-role budget. The batch is set up with the full
  // session-start budget (24), but the first probe pushes the clock past the 5s
  // deadline, so the other workers skip.
  const slugs = Array.from({ length: 40 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  let clock = 0;
  const probes: string[] = [];
  const lines: string[] = [];
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 20, fallbackQualityFloor: 0 }), {
    now: () => clock,
    notify: (out) => lines.push(...out),
    probeRoute: async (_token, id, slug) => {
      probes.push(`${id}@${slug}`);
      clock += 10_000;
      return "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { force: true, budgetMs: 5_000 }));

  assert.equal(result.aborted, undefined);
  assert.equal(result.wrote, true);
  // Only the first worker issued its probe; the rest skipped at the deadline.
  assert.equal(probes.length, 1);
  // The skipped probes did not consume the budget: the walk stops at the
  // wall-clock deadline instead of emitting a spurious "budget exhausted" count
  // note (the overcount would have pushed the spent count to the 24 cap).
  assert.ok(!lines.some((l) => l.includes("route-verification budget exhausted")), lines.join("\n"));
  assert.ok(lines.some((l) => l.includes("fallback-chain route verification (@default) stopped at the 5000ms budget")), lines.join("\n"));
  // The run still writes and stamps the day gate.
  const state = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8")) as { lastRunDay: string };
  assert.equal(state.lastRunDay, "2026-09-22");
});

/** A model with `n` routes, so the chain walk has more candidates than the
 * per-role budget and the count note fires. */
function deepModels(n: number): Model[] {
  const slugs = Array.from({ length: n }, (_, i) => `p${i}`);
  return [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
}

test("a session-start count note names both caps and the persistence path", async () => {
  // Issue #168: a depth-20 chain is capped at 24 at session start but 29 on a
  // manual run. The count note must name both and say cached verdicts persist.
  // Every route is blocked, so the auto-pin walk spends the budget and the
  // chain keeps its unverified entries.
  const dir = setupAgentDir("other: 1\n");
  const lines: string[] = [];
  const deps = fakeDeps(deepModels(40), onlyDefault({ fallbackChainDepth: 20, fallbackQualityFloor: 0 }), {
    notify: (out) => lines.push(...out),
    probeRoute: async () => "blocked",
  });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { force: true, budgetMs: 20_000 }));

  assert.equal(result.wrote, true);
  const note = lines.find((l) => l.includes("route-verification budget exhausted"));
  assert.ok(note, lines.join("\n"));
  assert.ok(note.includes("24 at session start, the binding cap; 29 on /refresh-roles"), note);
  assert.ok(note.includes("persisted route verdicts let later runs continue"), note);
  assert.ok(note.includes("run /refresh-roles for full verification"), note);
});

test("a session-start count note omits the manual advice when the manual budget is not larger", async () => {
  // Depth 5: the configured budget (14) is below the session-start ceiling, so a
  // manual run would not verify more and the advice would be false. Every route
  // is blocked, so the budget exhausts before the chain fills.
  const dir = setupAgentDir("other: 1\n");
  const lines: string[] = [];
  const deps = fakeDeps(deepModels(40), onlyDefault({ fallbackChainDepth: 5, fallbackQualityFloor: 0 }), {
    notify: (out) => lines.push(...out),
    probeRoute: async () => "blocked",
  });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { force: true, budgetMs: 20_000 }));

  assert.equal(result.wrote, true);
  const note = lines.find((l) => l.includes("route-verification budget exhausted"));
  assert.ok(note, lines.join("\n"));
  assert.ok(note.includes("(14)"), note);
  assert.ok(note.includes("persisted route verdicts let later runs continue"), note);
  assert.ok(!note.includes("/refresh-roles"), note);
});

test("a manual run already has the larger budget, so its count note omits the advice", async () => {
  const dir = setupAgentDir("other: 1\n");
  const lines: string[] = [];
  const deps = fakeDeps(deepModels(60), onlyDefault({ fallbackChainDepth: 20, fallbackQualityFloor: 0 }), {
    notify: (out) => lines.push(...out),
    probeRoute: async () => "blocked",
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));

  assert.equal(result.wrote, true);
  const note = lines.find((l) => l.includes("route-verification budget exhausted"));
  assert.ok(note, lines.join("\n"));
  assert.ok(note.includes("(29)"), note);
  assert.ok(!note.includes("/refresh-roles"), note);
});

test("a wall-clock stop names the role whose walk it stopped", async () => {
  const dir = setupAgentDir("other: 1\n");
  let clock = 0;
  const lines: string[] = [];
  const deps = fakeDeps(deepModels(40), onlyDefault({ fallbackChainDepth: 20, fallbackQualityFloor: 0 }), {
    now: () => clock,
    notify: (out) => lines.push(...out),
    probeRoute: async () => {
      clock += 10_000;
      return "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { force: true, budgetMs: 5_000 }));

  assert.equal(result.wrote, true);
  assert.ok(
    lines.some((l) => l.includes("fallback-chain route verification (@default) stopped at the 5000ms budget")),
    lines.join("\n"),
  );
});

test("a lock older than 60s is broken after its token is re-read; a fresh lock is not", async () => {
  const dir = setupAgentDir(null);
  const path = join(dir, ".llm-role-refresh.lock");
  writeFileSync(path, "old-owner");
  const old = new Date(Date.now() - 120_000);
  utimesSync(path, old, old);

  const token = acquireLock(dir, "new-owner");
  assert.equal(token, "new-owner");
  assert.equal(readFileSync(path, "utf8"), "new-owner");
  releaseLock(dir, "new-owner");
});

test("a live lock is not broken", async () => {
  const dir = setupAgentDir(null);
  const first = acquireLock(dir, "first");
  assert.equal(first, "first");
  assert.equal(acquireLock(dir, "second"), null);
  releaseLock(dir, "first");
});

test("releasing a lock never deletes a newer run's lock", async () => {
  const dir = setupAgentDir(null);
  const path = join(dir, ".llm-role-refresh.lock");
  assert.equal(acquireLock(dir, "first"), "first");
  // A newer run replaced the lock (the stale break path).
  writeFileSync(path, "second");
  releaseLock(dir, "first");
  assert.equal(readFileSync(path, "utf8"), "second");
  releaseLock(dir, "second");
});

test("a run that cannot acquire the lock does not write", async () => {
  const dir = setupAgentDir("other: 1\n");
  const configPath = join(dir, "config.yml");
  const before = readFileSync(configPath, "utf8");
  assert.equal(acquireLock(dir, "other-run"), "other-run");
  const result = writePatch(configPath, dir, { roleSelectors: { default: "openrouter/org/model-a" }, roleRemovals: [], chainUpserts: {}, chainPrunes: [] });
  assert.equal(result.status, "locked");
  assert.equal(readFileSync(configPath, "utf8"), before);
  releaseLock(dir, "other-run");
});
