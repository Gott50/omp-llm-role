import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse as parseYaml } from "yaml";
import { parseConfig } from "../src/config-edit.ts";
import type { Ranked } from "../src/engine.ts";
import { buildChains, type Candidate, type ChainPlan } from "../src/selection.ts";
import { DEFAULT_ROLES, DEFAULT_SETTINGS } from "../src/settings.ts";
import { runUpdater } from "../src/updater.ts";
import { fakeDeps, makeCatalog, makeModel, runInTempDir, setupAgentDir } from "./helpers.ts";

const MODELS = [makeModel("model-a", 90, 1, 100), makeModel("model-b", 80, 5, 60), makeModel("model-c", 70, 10, 30)];

const CONFIG = `modelRoles:
  default: openrouter/org/model-b
retry:
  fallbackChains:
    openrouter/~owner/owner-model-latest:
      - openrouter/org/model-x
    openrouter/org/model-stale:
      - openrouter/org/model-a
    openrouter/org/model-a:
      - openrouter/org/model-b
`;

const STATE = {
  lastRunDay: null,
  managedRoles: [],
  roleLastSelector: {},
  pluginWrittenChainKeys: ["openrouter/org/model-stale", "openrouter/org/model-a"],
  previousModelRoles: null,
};

test("chain maintenance: prune stale plugin keys, preserve owner keys, replace must-write keys in place", async () => {
  const dir = setupAgentDir(CONFIG, STATE);
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS), { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(result.wrote, true);

  const text = readFileSync(join(dir, "config.yml"), "utf8");
  const parsed = parseConfig(text);
  // default switched to model-a (margin 0.5 > default 0.02)
  assert.equal(parsed.modelRoles.default, "openrouter/org/model-a:off");

  // Stale plugin-written key removed; owner-written unreferenced key preserved;
  // the key the plugin must write exists exactly once (replaced, not duplicated).
  assert.deepEqual(parsed.chainKeys.sort(), ["openrouter/org/model-a", "openrouter/~owner/owner-model-latest"]);
  const keyLineCount = text.split("\n").filter((l) => l.trim() === "openrouter/org/model-a:").length;
  assert.equal(keyLineCount, 1);

  const doc = parseYaml(text) as {
    retry: { fallbackChains: Record<string, string[]> };
  };
  // Refreshed chain for the chosen model: the next path that clears the floor.
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a"], ["openrouter/org/model-b"]);
  // Owner chain values untouched.
  assert.deepEqual(doc.retry.fallbackChains["openrouter/~owner/owner-model-latest"], ["openrouter/org/model-x"]);

  // State: plugin now owns exactly the referenced key; day stamped; pre-write snapshot kept.
  const state = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8"));
  assert.deepEqual(state.pluginWrittenChainKeys, ["openrouter/org/model-a"]);
  assert.equal(state.lastRunDay, "2026-09-22");
  assert.deepEqual(state.previousModelRoles, { default: "openrouter/org/model-b" });

  // History: exactly one row for this run.
  const history = readFileSync(join(dir, "llm-role-history.jsonl"), "utf8").trim().split("\n");
  assert.equal(history.length, 1);
  assert.equal(JSON.parse(history[0]).trigger, "manual");
});
test("zero-change run writes nothing and leaves no mtime trace", async () => {
  // Config already matches today's best (model-a, bare selector for the suffix-less role)
  // and already carries the opt-in agent's disabled entry, so the run is a true no-op.
  const config = "modelRoles:\n  default: openrouter/org/model-a:off\ntask:\n  disabledAgents:\n    - \"designer\"\nretry:\n  fallbackChains:\n    openrouter/org/model-a:\n      - openrouter/org/model-b:off\n      - openrouter/org/model-c:off\n";
  const dir = setupAgentDir(config, {
    lastRunDay: null,
    managedRoles: [],
    roleLastSelector: {},
    pluginWrittenChainKeys: ["openrouter/org/model-a"],
    previousModelRoles: null,
  });
  // Restrict the run to the default role (opt the shipped defaults out) so the
  // pre-set config is genuinely a zero-change match.
  const optOut = Object.fromEntries(
    ["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]),
  );
  const before = readFileSync(join(dir, "config.yml"), "utf8");
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS, { roles: optOut }), { force: true }));
  assert.equal(result.wrote, false);
  assert.equal(result.decisions[0].reason, "kept-eligible");
  assert.equal(readFileSync(join(dir, "config.yml"), "utf8"), before);
  // Day still stamped so the next session-start no-ops.
  const state = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8"));
  assert.equal(state.lastRunDay, "2026-09-22");
});

test("a kept role's existing chain is preserved, never reverted (issue #137)", async () => {
  // The primary selector is unchanged (kept-eligible) and the config carries a
  // per-path chain the updater did not choose. The updater must not clobber it.
  const config = 'modelRoles:\n  default: openrouter/org/model-a:off\nretry:\n  fallbackChains:\n    openrouter/org/model-a:\n      - "openrouter/org/model-a@r1"\n      - "flocta/org/model-a"\n';
  const dir = setupAgentDir(config, { lastRunDay: null, managedRoles: [], roleLastSelector: {}, pluginWrittenChainKeys: ["openrouter/org/model-a"], previousModelRoles: null });
  const optOut = Object.fromEntries(["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]));
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS, { roles: optOut }), { force: true }));
  assert.equal(result.decisions[0].reason, "kept-eligible");
  const doc = parseYaml(readFileSync(join(dir, "config.yml"), "utf8")) as { retry: { fallbackChains: Record<string, string[]> } };
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a"], ["openrouter/org/model-a@r1", "flocta/org/model-a"]);
});

test("a kept role whose config line is bare still preserves its chain (issue #137)", async () => {
  // The config line is bare (`openrouter/org/model-a`), so `from !== to`
  // (`to` carries `:off`). The preserve rule keys on the decision reason, not a
  // string compare, so the chain survives.
  const config = 'modelRoles:\n  default: openrouter/org/model-a\nretry:\n  fallbackChains:\n    openrouter/org/model-a:\n      - "openrouter/org/model-a@r1"\n      - "flocta/org/model-a"\n';
  const dir = setupAgentDir(config, { lastRunDay: null, managedRoles: [], roleLastSelector: {}, pluginWrittenChainKeys: ["openrouter/org/model-a"], previousModelRoles: null });
  const optOut = Object.fromEntries(["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]));
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS, { roles: optOut }), { force: true }));
  assert.equal(result.decisions[0].reason, "kept-eligible");
  assert.notEqual(result.decisions[0].from, result.decisions[0].to);
  const doc = parseYaml(readFileSync(join(dir, "config.yml"), "utf8")) as { retry: { fallbackChains: Record<string, string[]> } };
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a"], ["openrouter/org/model-a@r1", "flocta/org/model-a"]);
});

test("a kept role's stale chain is rewritten when the thinking pin changes (issue #137)", async () => {
  // The primary model is unchanged, but the role now pins `high` and the
  // existing chain entry carries `:medium` — a stale level, so the chain is
  // rewritten rather than preserved.
  const config = 'modelRoles:\n  default: openrouter/org/model-a:off\nretry:\n  fallbackChains:\n    openrouter/org/model-a:\n      - "openrouter/org/model-b:medium"\n';
  const dir = setupAgentDir(config, { lastRunDay: null, managedRoles: [], roleLastSelector: {}, pluginWrittenChainKeys: ["openrouter/org/model-a"], previousModelRoles: null });
  const optOut = Object.fromEntries(["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]));
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS, { roles: { ...optOut, default: { thinking: "high" } } }), { force: true }));
  assert.equal(result.decisions[0].reason, "kept-eligible");
  const doc = parseYaml(readFileSync(join(dir, "config.yml"), "utf8")) as { retry: { fallbackChains: Record<string, string[]> } };
  assert.notDeepEqual(doc.retry.fallbackChains["openrouter/org/model-a"], ["openrouter/org/model-b:medium"]);
  assert.ok(doc.retry.fallbackChains["openrouter/org/model-a"].every((v) => v.endsWith(":off")));
});

test("an off role's per-path chain survives a run (issue #137)", async () => {
  // The role pins `off`; the existing chain entries are bare (the `:off` trap),
  // so the level check must treat a bare entry as `off` and preserve the chain.
  const config = 'modelRoles:\n  default: openrouter/org/model-a:off\nretry:\n  fallbackChains:\n    openrouter/org/model-a:\n      - "openrouter/org/model-a@r1"\n      - "flocta/org/model-a"\n';
  const dir = setupAgentDir(config, { lastRunDay: null, managedRoles: [], roleLastSelector: {}, pluginWrittenChainKeys: ["openrouter/org/model-a"], previousModelRoles: null });
  const optOut = Object.fromEntries(["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]));
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS, { roles: { ...optOut, default: { thinking: "off" } } }), { force: true }));
  assert.equal(result.decisions[0].reason, "kept-eligible");
  const doc = parseYaml(readFileSync(join(dir, "config.yml"), "utf8")) as { retry: { fallbackChains: Record<string, string[]> } };
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a"], ["openrouter/org/model-a@r1", "flocta/org/model-a"]);
});

test("a shared chain key is not dropped by one role's preserve (issue #137)", async () => {
  // `default` is kept with an existing chain; `smol` is a fresh pick on the same
  // model, so the key is claimed by two plans and must be written, not preserved.
  const config = 'modelRoles:\n  default: openrouter/org/model-a:off\nretry:\n  fallbackChains:\n    openrouter/org/model-a:\n      - "openrouter/org/model-b:off"\n';
  const dir = setupAgentDir(config, { lastRunDay: null, managedRoles: [], roleLastSelector: {}, pluginWrittenChainKeys: ["openrouter/org/model-a"], previousModelRoles: null });
  const optOut = Object.fromEntries(["slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { weights: null }]));
  // The default floor (0.9) would drop model-b/c (q ratio ≈0.88/0.73), leaving
  // both plans with an empty chain; floor 0 keeps the next paths so the shared
  // key is actually written.
  await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS, { fallbackQualityFloor: 0, roles: { ...optOut, smol: { thinking: "off" } } }), { force: true }));
  const doc = parseYaml(readFileSync(join(dir, "config.yml"), "utf8")) as { retry?: { fallbackChains: Record<string, string[]> } };
  // The shared key is written from the per-path plans, not preserved as the
  // old merged chain.
  const chain = doc.retry?.fallbackChains?.["openrouter/org/model-a"];
  assert.ok(chain, "the shared key must be written");
  // The key is claimed by both `default` and `smol`, so it stays level-free.
  assert.deepEqual(chain, ["openrouter/org/model-b", "openrouter/org/model-c"]);
  assert.notDeepEqual(chain, ["openrouter/org/model-b:off"]);
});

test("writeFallbackChains: false leaves chains untouched and prunes nothing", async () => {
  const dir = setupAgentDir(CONFIG, STATE);
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS, { writeFallbackChains: false }), { force: true }));
  assert.equal(result.wrote, true);
  const text = readFileSync(join(dir, "config.yml"), "utf8");
  // Role line changed, chains byte-identical (stale key NOT pruned when chains are off).
  assert.ok(text.includes("openrouter/org/model-stale:"));
  assert.ok(text.includes("openrouter/~owner/owner-model-latest:"));
  const state = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8"));
  assert.deepEqual(state.pluginWrittenChainKeys, ["openrouter/org/model-stale", "openrouter/org/model-a"]);
});

test("a role that left the managed set is pruned from modelRoles", async () => {
  // `designer` was managed last run (state) but ships disabled, so this run must
  // delete its stale pin — otherwise the shipped agent keeps routing to it.
  const config = "modelRoles:\n  default: openrouter/org/model-b\n  designer: openrouter/org/model-c\n";
  const dir = setupAgentDir(config, {
    lastRunDay: null,
    managedRoles: ["default", "designer"],
    roleLastSelector: {},
    pluginWrittenChainKeys: [],
    previousModelRoles: null,
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(MODELS), { force: true }));
  assert.equal(result.aborted, undefined);
  const parsed = parseConfig(readFileSync(join(dir, "config.yml"), "utf8"));
  assert.equal(parsed.modelRoles.designer, undefined);
  assert.ok(parsed.modelRoles.default !== undefined);
});

test("the fallback chain follows the per-path rank order", async () => {
  // Ranking (value): model-a 0.9107 (chosen), model-b 0.8149, model-c 0.7893.
  // model-c is priced at the chosen model-a's price and model-b is pricier, so
  // the cost-aware ordering puts model-c first even though model-b ranks higher
  // by value. model-c also clears the quality floor (q 1.1893 ≥ 0.9·1.3107) —
  // a cheaper-or-equal candidate below the floor would be dropped instead.
  const models = [makeModel("model-a", 95, 8, 100), makeModel("model-b", 93, 9, 60), makeModel("model-c", 89, 8, 30)];
  const settings = {
    roles: {
      default: { enabled: false },
      smol: { enabled: false },
      slow: { enabled: false },
      vision: { enabled: false },
      plan: { enabled: false },
      commit: { enabled: false },
      tiny: { enabled: false },
      task: { enabled: false },
      advisor: { enabled: false },
      designer: { enabled: false },
      testrole: { weights: { general: 0.5, throughput: 0.1, price: 0.4 }, required: ["general", "price", "throughput"], lambda: 0.05 },
    },
  };
  const config = "modelRoles:\n  testrole: openrouter/org/model-a\n";
  const dir = setupAgentDir(config, {
    lastRunDay: null,
    managedRoles: [],
    roleLastSelector: {},
    pluginWrittenChainKeys: [],
    previousModelRoles: null,
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", fakeDeps(models, settings), { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(result.wrote, true);

  const doc = parseYaml(readFileSync(join(dir, "config.yml"), "utf8")) as {
    retry: { fallbackChains: Record<string, string[]> };
  };
  // `testrole` omits `thinking`, so it resolves to the `medium` default and the
  // chain values carry the clamped effective level.
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a"], ["openrouter/org/model-b:off", "openrouter/org/model-c:off"]);
});

// ---------------------------------------------------------------------------
// The per-path chain (issue #153): the primary is the chosen path; the
// fallbacks are the next paths in rank order whose own `q` clears
// `fallbackQualityFloor × primary.q`, truncated to `fallbackChainDepth`.
// Driven through the exported `buildChains` with a hand-built plan.
// ---------------------------------------------------------------------------

/** A per-path candidate with its own selector. */
function chainCandidate(id: string, provider: string, selector: string, q = 1): Candidate {
  const model = makeModel(id, 0, 1, 100);
  const ranked: Ranked = {
    model,
    value: q,
    q,
    priceEff: 1,
    parts: {},
    provider,
    priceSource: provider === "openrouter" ? "openrouter" : "reference",
    discount: 0,
    basePrice: 1,
    throughput: null,
    routeSlug: null,
  };
  return { ranked, catalogId: `org/${id}`, selector };
}

function planOf(key: string, candidates: Candidate[], def: Record<string, unknown>, suffix?: string): ChainPlan {
  return { key, suffix, pin: "", pinnedSlug: undefined, candidates, chosenIdx: 0, def: { ...DEFAULT_ROLES.default, ...def }, autoPin: false };
}

test("the per-path chain is the next paths' selectors", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off");
  const next = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@mid:off");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  // The ranked fallback, then the safety net (spec #172).
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-a@mid:off", "openrouter/org/model-a:off"]);
});

test("the chain is truncated to fallbackChainDepth", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@a1:off");
  const next = [
    chainCandidate("model-a", "openrouter", "openrouter/org/model-a@a2:off"),
    chainCandidate("model-a", "openrouter", "openrouter/org/model-a@a3:off"),
    chainCandidate("model-a", "openrouter", "openrouter/org/model-a@a4:off"),
  ];
  const plan = planOf("openrouter/org/model-a@a1", [chosen, ...next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: { ...DEFAULT_SETTINGS, fallbackChainDepth: 2 }, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  // The ranked fallbacks still truncate to the depth; the safety net is
  // additional (spec #172).
  assert.deepEqual(chainUpserts["openrouter/org/model-a@a1"], ["openrouter/org/model-a@a2:off", "openrouter/org/model-a@a3:off", "openrouter/org/model-a:off"]);
});

test("the quality floor filters a weaker fallback", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off", 1);
  const weak = chainCandidate("model-b", "openrouter", "openrouter/org/model-b@b1:off", 0.5);
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, weak], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  // The weak fallback is dropped; the safety net is not subject to the floor.
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-a:off"]);
});

test("a shared chain key stays level-free", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:high");
  const next = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@mid:high");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, next], { thinking: "high" }, "high");
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }, { role: "slow", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  // The shared key stays level-free, including the safety net (spec #172).
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-a@mid", "openrouter/org/model-a"]);
});

test("the primary path is excluded from its own chain", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off");
  const same = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, same], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  // The primary path itself is excluded; only the unpinned safety net remains.
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-a:off"]);
});

// ---------------------------------------------------------------------------
// The fallback-chain safety net (spec #172): a pinned primary appends the same
// model unpinned as the LAST entry, beyond `fallbackChainDepth`, so a dead
// route degrades to the same model on another route.
// ---------------------------------------------------------------------------

test("a pinned primary appends the unpinned original last (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off");
  const next = chainCandidate("model-b", "openrouter", "openrouter/org/model-b@mid:off");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-b@mid:off", "openrouter/org/model-a:off"]);
});

test("the safety net is written even at fallbackChainDepth 0 (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off");
  const next = chainCandidate("model-b", "openrouter", "openrouter/org/model-b@mid:off");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: { ...DEFAULT_SETTINGS, fallbackChainDepth: 0 }, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-a:off"]);
});

test("the safety net is appended beyond fallbackChainDepth (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@a1:off");
  const next = [
    chainCandidate("model-b", "openrouter", "openrouter/org/model-b@b1:off"),
    chainCandidate("model-c", "openrouter", "openrouter/org/model-c@c1:off"),
    chainCandidate("model-d", "openrouter", "openrouter/org/model-d@d1:off"),
  ];
  const plan = planOf("openrouter/org/model-a@a1", [chosen, ...next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: { ...DEFAULT_SETTINGS, fallbackChainDepth: 2 }, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a@a1"], ["openrouter/org/model-b@b1:off", "openrouter/org/model-c@c1:off", "openrouter/org/model-a:off"]);
});

test("an unpinned primary gets no safety net (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a:off");
  const next = chainCandidate("model-b", "openrouter", "openrouter/org/model-b:off");
  const plan = planOf("openrouter/org/model-a", [chosen, next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a"], ["openrouter/org/model-b:off"]);
});

test("a direct-provider primary gets no safety net (spec #172)", () => {
  const chosen = chainCandidate("model-a", "flocta", "flocta/org/model-a:off");
  const next = chainCandidate("model-b", "flocta", "flocta/org/model-b:off");
  const plan = planOf("flocta/org/model-a", [chosen, next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["flocta/org/model-a"], ["flocta/org/model-b:off"]);
});

test("a shared key's safety net is level-free (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:high");
  const next = chainCandidate("model-b", "openrouter", "openrouter/org/model-b@mid:high");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, next], { thinking: "high" }, "high");
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }, { role: "slow", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-b@mid", "openrouter/org/model-a"]);
});

test("an unpinned original among the ranked fallbacks is moved last, not duplicated (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off");
  const unpinned = chainCandidate("model-a", "openrouter", "openrouter/org/model-a:off");
  const next = chainCandidate("model-b", "openrouter", "openrouter/org/model-b@mid:off");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, unpinned, next], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-b@mid:off", "openrouter/org/model-a:off"]);
});

test("the safety net keeps the primary's effective thinking level (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:high");
  const next = chainCandidate("model-b", "openrouter", "openrouter/org/model-b@mid:high");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, next], { thinking: "high" }, "high");
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-b@mid:high", "openrouter/org/model-a:high"]);
});

test("the safety net takes the chosen path's clamped level, not the role's pin (spec #172)", () => {
  // The role pins `high`, but the model clamps to `medium`, so the chosen path's
  // selector carries `:medium`. A `plan.suffix`/`def.thinking` implementation
  // would wrongly emit `:high`; the safety net must follow the selector.
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:medium");
  const next = chainCandidate("model-b", "openrouter", "openrouter/org/model-b@mid:medium");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen, next], { thinking: "high" }, "high");
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: DEFAULT_SETTINGS, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts["openrouter/org/model-a@cheap"], ["openrouter/org/model-b@mid:medium", "openrouter/org/model-a:medium"]);
});

test("writeFallbackChains: false writes no safety net (spec #172)", () => {
  const chosen = chainCandidate("model-a", "openrouter", "openrouter/org/model-a@cheap:off");
  const plan = planOf("openrouter/org/model-a@cheap", [chosen], {});
  const { chainUpserts } = buildChains({ plans: [{ role: "default", plan }], settings: { ...DEFAULT_SETTINGS, writeFallbackChains: false }, rowById: new Map(), keepKeys: [], writtenKeys: [], tier: "billed" });
  assert.deepEqual(chainUpserts, {});
});
