import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { Model, OpenRouterEndpointRecord } from "../src/engine.ts";
import { loadState } from "../src/state.ts";
import { runUpdater } from "../src/updater.ts";
import { fakeDeps, makeModel, runInTempDir, setupAgentDir } from "./helpers.ts";

// Issue #165: route verdicts persist across runs in `llm-role-state.json`, so a
// deep fallback chain makes progress instead of re-probing the same prefix every
// day. `ok`/`blocked` live for 24h; `unknown` is never persisted. The cache is
// pruned to the current catalog's `catalogId@slug` keys and capped.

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

function routed(id: string, general: number, price: number, tput: number, slugs: string[]): Model {
  const m = makeModel(id, general, price, tput);
  m.routes = slugs.map((slug, i) => route({ id: `${id}-${slug}`, providerSlug: slug, price: price + i, tput }));
  return m;
}

const ONLY_DEFAULT = Object.fromEntries(
  ["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { enabled: false }]),
);

function onlyDefault(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const { roles, ...rest } = extra;
  return { ...rest, roles: { ...ONLY_DEFAULT, ...(roles as Record<string, unknown> | undefined) } };
}

function deepModels(): Model[] {
  const slugs = Array.from({ length: 40 }, (_, i) => `p${i}`);
  return [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
}

function readState(dir: string): { routeVerdicts: { key: string; verdict: string; at: number }[] } {
  return JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8")) as {
    routeVerdicts: { key: string; verdict: string; at: number }[];
  };
}

test("a second run probes entries the first run left unverified", async () => {
  const dir = setupAgentDir("other: 1\n");
  const first: string[] = [];
  const second: string[] = [];
  const settings = onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } });
  let clock = 0;
  const deps1 = fakeDeps(deepModels(), settings, {
    now: () => clock,
    probeRoute: async (_token, id, slug) => {
      first.push(`${id}@${slug}`);
      clock += 10_000;
      return "ok";
    },
  });
  // The wall clock stops the first run after one probe, leaving the deeper
  // entries unverified; the second run reaches them.
  await runInTempDir(dir, () => runUpdater("session-start", deps1, { budgetMs: 5_000, force: true }));
  const deps2 = fakeDeps(deepModels(), settings, {
    now: () => clock,
    probeRoute: async (_token, id, slug) => {
      second.push(`${id}@${slug}`);
      return "ok";
    },
  });
  await runInTempDir(dir, () => runUpdater("session-start", deps2, { budgetMs: 20_000, force: true }));

  assert.ok(first.length > 0);
  assert.ok(second.length > 0);
  // The second run reuses the first run's verdicts and probes new entries.
  assert.deepEqual(
    second.filter((k) => first.includes(k)),
    [],
    `second run re-probed ${second.filter((k) => first.includes(k)).join(", ")}`,
  );
});

test("a verdict older than 24h is re-probed", async () => {
  const dir = setupAgentDir("other: 1\n");
  const settings = onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } });
  const first: string[] = [];
  const deps1 = fakeDeps(deepModels(), settings, {
    now: () => 0,
    probeRoute: async (_token, id, slug) => {
      first.push(`${id}@${slug}`);
      return "ok";
    },
  });
  await runInTempDir(dir, () => runUpdater("manual", deps1, { force: true }));
  assert.ok(first.includes("org/model-a@p0"));

  const second: string[] = [];
  const deps2 = fakeDeps(deepModels(), settings, {
    now: () => 25 * 60 * 60 * 1000,
    probeRoute: async (_token, id, slug) => {
      second.push(`${id}@${slug}`);
      return "ok";
    },
  });
  await runInTempDir(dir, () => runUpdater("manual", deps2, { force: true }));
  // The stale rows were pruned, so the first route is probed again.
  assert.ok(second.includes("org/model-a@p0"), second.join(", "));
});

test("an unknown verdict is not persisted and is retried", async () => {
  const dir = setupAgentDir("other: 1\n");
  const settings = onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } });
  const deps1 = fakeDeps(deepModels(), settings, { probeRoute: async () => "unknown" });
  await runInTempDir(dir, () => runUpdater("manual", deps1, { force: true }));
  assert.deepEqual(readState(dir).routeVerdicts, []);

  const second: string[] = [];
  const deps2 = fakeDeps(deepModels(), settings, {
    probeRoute: async (_token, id, slug) => {
      second.push(`${id}@${slug}`);
      return "ok";
    },
  });
  await runInTempDir(dir, () => runUpdater("manual", deps2, { force: true }));
  assert.ok(second.includes("org/model-a@p0"), second.join(", "));
});

test("a stale verdict re-probed as unknown is not persisted", async () => {
  const dir = setupAgentDir("other: 1\n");
  const settings = onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } });
  const deps1 = fakeDeps(deepModels(), settings, { now: () => 0, probeRoute: async () => "ok" });
  await runInTempDir(dir, () => runUpdater("manual", deps1, { force: true }));
  assert.ok(readState(dir).routeVerdicts.some((r) => r.key === "org/model-a@p0"));

  // The row is stale, so it is re-probed; the re-probe is `unknown`, which is
  // never persisted, so the old row is gone.
  const deps2 = fakeDeps(deepModels(), settings, { now: () => 25 * 60 * 60 * 1000, probeRoute: async () => "unknown" });
  await runInTempDir(dir, () => runUpdater("manual", deps2, { force: true }));
  assert.deepEqual(readState(dir).routeVerdicts, []);
});

test("the persisted route-verdict cache is capped at 500 rows", async () => {
  const slugs = Array.from({ length: 600 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  // Seed 600 fresh verdicts for the catalog's routes; the persisted slice is
  // capped at 500.
  const seeded = slugs.map((slug, i) => ({ key: `org/model-a@${slug}`, verdict: "ok", at: 1_000 + i }));
  writeFileSync(join(dir, "llm-role-state.json"), JSON.stringify({ ...loadState(dir), routeVerdicts: seeded }));
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } }), {
    now: () => 1_000,
    probeRoute: async () => "ok",
  });
  await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(readState(dir).routeVerdicts.length, 500);
});

test("an old state file without the new fields loads with empty defaults", () => {
  const dir = setupAgentDir(null, {
    lastRunDay: "2026-09-22",
    managedRoles: [],
    roleLastSelector: {},
    pluginWrittenChainKeys: [],
    managedDisabledAgents: [],
    previousModelRoles: null,
  });
  const state = loadState(dir);
  assert.deepEqual(state.routeVerdicts, []);
  assert.deepEqual(state.notedStaticProviders, []);
  assert.equal(state.notedKeyedCatalog, null);
  assert.equal(state.notedWhitelist, null);
});

test("a verdict for a model no longer in the catalog is pruned", async () => {
  const dir = setupAgentDir("other: 1\n");
  const settings = onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } });
  const deps1 = fakeDeps(deepModels(), settings, { probeRoute: async () => "ok" });
  await runInTempDir(dir, () => runUpdater("manual", deps1, { force: true }));
  assert.ok(readState(dir).routeVerdicts.some((r) => r.key.startsWith("org/model-a@")));

  // The second run's catalog no longer contains model-a.
  const models = [routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const deps2 = fakeDeps(models, settings, { probeRoute: async () => "ok" });
  await runInTempDir(dir, () => runUpdater("manual", deps2, { force: true }));
  assert.deepEqual(
    readState(dir).routeVerdicts.filter((r) => r.key.startsWith("org/model-a@")),
    [],
  );
});
