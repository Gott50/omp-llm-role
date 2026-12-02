import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { RefreshProgress } from "../src/progress.ts";
import { runUpdater } from "../src/updater.ts";
import { fakeDeps, makeModel, runInTempDir, setupAgentDir } from "./helpers.ts";

// Spec #160: the updater's progress channel. These tests assert the observable
// event sequence a host receives through `Deps.progress`, not the internal call
// graph. The day-gated no-op must paint nothing; every abort must end in one
// terminal `aborted`; a broken renderer must never cost the config write.

const MODELS = [makeModel("model-a", 90, 1, 100), makeModel("model-b", 80, 5, 60), makeModel("model-c", 70, 10, 30)];

/** Opt every shipped role out except the ones a test names. */
const OPT_OUT = Object.fromEntries(
  ["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]),
);

function onlyDefault(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const { roles, ...rest } = extra;
  return { ...rest, roles: { ...OPT_OUT, ...(roles as Record<string, unknown> | undefined) } };
}

test("a full run emits the phase sequence with per-provider and per-role counters", async () => {
  const dir = setupAgentDir("other: 1\n");
  const events: RefreshProgress[] = [];
  const deps = fakeDeps(MODELS, onlyDefault(), {
    providerIds: () => ["alpha", "beta"],
    refreshProviderCatalog: async (provider) => ({ provider, ok: true }),
    getProviderCatalog: async () => [],
    providerCatalogCachePath: join(dir, "provider-catalog-cache.json"),
    progress: (event) => events.push(event),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(result.wrote, true);

  const phases = events.map((e) => e.phase);
  const first = (phase: RefreshProgress["phase"]) => phases.indexOf(phase);
  // Phase boundaries in order. The roles phase repeats (initial, sub-steps,
  // completion), so compare first occurrences.
  assert.ok(first("rankings") >= 0);
  assert.ok(first("rankings") < first("key"));
  assert.ok(first("key") < first("provider-catalog"));
  assert.ok(first("provider-catalog") < first("availability"));
  assert.ok(first("availability") < first("whitelist"));
  assert.ok(first("whitelist") < first("roles"));
  assert.ok(first("roles") < first("chains"));
  assert.ok(first("chains") < first("write"));
  assert.ok(first("write") < first("done"));

  // One provider-catalog event per provider, done advancing to the total.
  const catalog = events.filter((e) => e.phase === "provider-catalog");
  assert.deepEqual(
    catalog.map((e) => [e.detail, e.done, e.total]),
    [
      ["alpha", 1, 2],
      ["beta", 2, 2],
    ],
  );

  // The roles phase opens with a zeroed counter over the non-locked roles.
  const initial = events.find((e) => e.phase === "roles");
  assert.deepEqual(initial, { phase: "roles", done: 0, total: 1 });

  // One completion per processed role, done advancing, role named.
  const completions = events.filter((e) => e.phase === "roles" && e.role !== undefined && e.done !== undefined);
  assert.deepEqual(
    completions.map((e) => [e.role, e.done, e.total]),
    [["default", 1, 1]],
  );

  // The per-role sub-steps name the role and the step.
  const details = events.filter((e) => e.phase === "roles" && e.role === "default").map((e) => e.detail);
  assert.ok(details.includes("probing candidates"));
  assert.ok(details.includes("pinning route"));
  assert.ok(details.includes("building chain"));

  // Exactly one terminal event, and it is `done` with the write reflected.
  const terminal = events.filter((e) => e.phase === "done" || e.phase === "aborted");
  assert.equal(terminal.length, 1);
  assert.equal(terminal[0]?.phase, "done");
  assert.match(terminal[0]?.detail ?? "", /^wrote /);
});

test("a day-gated run emits nothing", async () => {
  const dir = setupAgentDir("other: 1\n", {
    lastRunDay: "2026-09-22",
    managedRoles: [],
    roleLastSelector: {},
    pluginWrittenChainKeys: [],
    previousModelRoles: null,
  });
  const events: RefreshProgress[] = [];
  const deps = fakeDeps(MODELS, onlyDefault(), { progress: (event) => events.push(event) });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps));
  assert.equal(result.aborted, undefined);
  assert.deepEqual(events, []);
});

test("an abort emits a terminal aborted event and no done", async () => {
  const dir = setupAgentDir("other: 1\n");
  const events: RefreshProgress[] = [];
  const deps = fakeDeps(MODELS, onlyDefault(), {
    getKeyMeta: async () => ({ isFreeTier: false, limitRemaining: 0, freeRemaining: 0, creditsRemaining: 0 }),
    progress: (event) => events.push(event),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.ok(result.aborted);
  const terminal = events.filter((e) => e.phase === "done" || e.phase === "aborted");
  assert.equal(terminal.length, 1);
  assert.equal(terminal[0]?.phase, "aborted");
  assert.match(terminal[0]?.detail ?? "", /no usable budget/);
});

test("a locked role is excluded from the roles total", async () => {
  const dir = setupAgentDir("other: 1\n");
  const events: RefreshProgress[] = [];
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { slow: { locked: true } } }), {
    progress: (event) => events.push(event),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);

  const initial = events.find((e) => e.phase === "roles");
  assert.equal(initial?.total, 1);
  const completions = events.filter((e) => e.phase === "roles" && e.role !== undefined && e.done !== undefined);
  assert.deepEqual(completions.map((e) => e.role), ["default"]);
  assert.equal(events.some((e) => e.role === "slow"), false);
});

test("a throwing progress callback does not abort the run and the run still writes", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault(), {
    progress: () => {
      throw new Error("renderer boom");
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(result.wrote, true);
  assert.match(readFileSync(join(dir, "config.yml"), "utf8"), /modelRoles:/);
});
