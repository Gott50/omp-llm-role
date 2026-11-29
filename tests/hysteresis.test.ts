import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse as parseYaml } from "yaml";
import { rankRole, type Ranked } from "../src/engine.ts";
import type { CatalogEntry } from "../src/availability.ts";
import { decide, incumbentCandidate, incumbentOnProvider, ladderInputs } from "../src/selection.ts";
import { DEFAULT_ROLES, DEFAULT_SETTINGS } from "../src/settings.ts";
import { runUpdater } from "../src/updater.ts";
import { fakeDeps, makeCatalog, makeModel, runInTempDir, setupAgentDir } from "./helpers.ts";

// Uniform quality metrics -> q = Σ (w/qW)·(v+20)/80 over the weighted index metrics,
// plus the log-anchored throughput term when the role weights throughput.
// value = q − λ·price; margin(A,B) = value(A) − value(B).
const MODELS = [makeModel("model-a", 90, 1, 100), makeModel("model-b", 80, 5, 60), makeModel("model-c", 70, 10, 30)];

/** Every shipped role except `default` opted out, so exactly one chain key is
 * written and one test's chain assertion cannot be perturbed by another role's
 * claim (the same fixture `tests/chain-quality-floor.test.ts` uses). */
const ONLY_DEFAULT = Object.fromEntries(
  ["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { enabled: false }]),
);

async function run(configText: string | null, settings: Record<string, unknown> = {}, models = MODELS) {
  const dir = setupAgentDir(configText);
  const notified: string[] = [];
  const deps = fakeDeps(models, settings, { notify: (lines) => notified.push(...lines) });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, dryRun: true }));
  return { result, notified };
}

test("no current entry -> adopt best (no-current)", async () => {
  const { result } = await run("other: 1\n");
  // A role-less config gives every role with an eligible pool a no-current decision.
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.reason, "no-current");
  assert.equal(d.from, null);
  assert.equal(d.to, "openrouter/org/model-a:off");
});

test("current not in today's pool -> adopt best (adopted)", async () => {
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-z"\n');
  assert.equal(result.decisions[0].reason, "adopted");
  assert.equal(result.decisions[0].to, "openrouter/org/model-a:off");
});

test("best not better by margin -> keep current (kept-margin)", async () => {
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-b"\n', { switchMargin: 0.6, priceSwitchFraction: 0 });
  assert.equal(result.decisions[0].reason, "kept-margin");
  assert.equal(result.decisions[0].to, "openrouter/org/model-b:off");
  const margin = result.decisions[0].bestValue - (result.decisions[0].currentValue ?? 0);
  // The hysteresis step compares the role's ranked values, so the expected margin is the
  // engine's own value gap between the two models — not a formula duplicated here.
  const ranked = rankRole(DEFAULT_ROLES.default, MODELS);
  const a = ranked.find((r) => r.model.id === "model-a");
  const b = ranked.find((r) => r.model.id === "model-b");
  assert.ok(a && b);
  assert.ok(Math.abs(margin - (a.value - b.value)) < 1e-9);
});

// Near-tie pair for the cost-side override: the cheaper model (x) leads the ranking but
// only barely, while the incumbent (y) is 3x the price — the case a flat margin vetoes.
const NEAR_TIE = [makeModel("model-x", 90, 1, 100), makeModel("model-y", 90.5, 3, 100)];

test("challenger inside the margin but >=2x cheaper -> switch (switched-cost)", async () => {
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-y"\n', {}, NEAR_TIE);
  // Premise from the engine, not restated arithmetic: x sits inside the switch margin of
  // the incumbent and undercuts it by at least priceSwitchFraction.
  const ranked = rankRole(DEFAULT_ROLES.default, NEAR_TIE);
  const best = ranked[0];
  const current = ranked.find((r) => r.model.id === "model-y");
  assert.ok(best.model.id === "model-x" && current);
  assert.ok(best.value - current.value < DEFAULT_SETTINGS.switchMargin);
  assert.ok(best.priceEff <= current.priceEff * (1 - DEFAULT_SETTINGS.priceSwitchFraction));
  assert.equal(result.decisions[0].reason, "switched-cost");
  assert.equal(result.decisions[0].to, "openrouter/org/model-x:off");
});

test("priceSwitchFraction 0 keeps the switch margin in charge", async () => {
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-y"\n', { priceSwitchFraction: 0 }, NEAR_TIE);
  assert.equal(result.decisions[0].reason, "kept-margin");
  assert.equal(result.decisions[0].to, "openrouter/org/model-y:off");
});

test("inside the margin but not cheap enough -> keep current", async () => {
  // A 0.9 fraction demands a >=10x undercut; this pair's 3x is not enough.
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-y"\n', { priceSwitchFraction: 0.9 }, NEAR_TIE);
  assert.equal(result.decisions[0].reason, "kept-margin");
  assert.equal(result.decisions[0].to, "openrouter/org/model-y:off");
});

test("best beats current by margin -> switch (switched)", async () => {
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-b"\n', { switchMargin: 0.1 });
  assert.equal(result.decisions[0].reason, "switched");
  assert.equal(result.decisions[0].to, "openrouter/org/model-a:off");
});

test("switchMargin 0 always takes today's best", async () => {
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-b"\n', { switchMargin: 0 });
  assert.equal(result.decisions[0].reason, "switched");
  assert.equal(result.decisions[0].to, "openrouter/org/model-a:off");
});

test("current already best -> kept-eligible with identical selector", async () => {
  const { result } = await run('modelRoles:\n  default: "openrouter/org/model-a:off"\n');
  assert.equal(result.decisions[0].reason, "kept-eligible");
  assert.equal(result.decisions[0].from, result.decisions[0].to);
});

test("suffix appended from settings when the catalog entry thinks", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, { roles: { default: { thinking: "high" } } }, {
    getCatalog: async () => makeCatalog(MODELS.map((m) => m.id), ["high"]),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, dryRun: true }));
  assert.equal(result.decisions[0].to, "openrouter/org/model-a:high");
});

test("an empty thinking[] runs off", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, { roles: { default: { thinking: "high" } } }, {
    getCatalog: async () => makeCatalog(MODELS.map((m) => m.id), []),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, dryRun: true }));
  // The catalog's empty list is authoritative: the model runs `off`.
  assert.equal(result.decisions[0].to, "openrouter/org/model-a:off");
});

test("a pinned level the model does not advertise clamps to its own range", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, { roles: { default: { thinking: "high" } } }, {
    getCatalog: async () => makeCatalog(MODELS.map((m) => m.id), ["low"]),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, dryRun: true }));
  // The model advertises only `low`, so `high` clamps down to `low`.
  assert.equal(result.decisions[0].to, "openrouter/org/model-a:low");
});

// ---------------------------------------------------------------------------
// Spec #99: `opts.switchMargin` — a per-run override of the resolved setting,
// applied to the hysteresis ladder only. External behaviour: the written
// `modelRoles` / `retry.fallbackChains` and the appended history row.
// ---------------------------------------------------------------------------

// The challenger `model-a` leads `model-b` by ~0.148 on `MODELS`, so a 0.6
// configured margin keeps the incumbent and the override (0) switches.
const OVERRIDE_CONFIG = 'modelRoles:\n  default: "openrouter/org/model-b"\n';

// The exact fixed point of a passing run over `MODELS` with only `default`
// enabled: the leader `model-a`, its chain, and the plugin-managed
// `task.disabledAgents` line. A run handed this text has nothing left to write
// (story 18), so the document must come back byte-identical.
const FIXED_POINT = `modelRoles:
  default: "openrouter/org/model-a:off"
retry:
  fallbackChains:
    openrouter/org/model-a:
      - "openrouter/org/model-b:off"
      - "openrouter/org/model-c:off"
task:
  disabledAgents:
    - "designer"
`;

/** One full updater pass in the existing agent dir `dir`: the written document
 * (parsed YAML), its raw text and the run result. Non-`default` shipped roles are
 * disabled so exactly one chain key is written. */
async function runIn(
  dir: string,
  models = MODELS,
  settings: Record<string, unknown> = {},
  opts: { switchMargin?: number } = {},
  depsOverrides: Partial<Parameters<typeof fakeDeps>[2]> = {},
) {
  const deps = fakeDeps(models, { roles: ONLY_DEFAULT, ...settings }, depsOverrides);
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, ...opts }));
  const text = readFileSync(join(dir, "config.yml"), "utf8");
  const doc = parseYaml(text) as { modelRoles?: Record<string, string>; retry?: { fallbackChains?: Record<string, string[]> } };
  return { dir, result, text, modelRoles: doc.modelRoles ?? {}, chains: doc.retry?.fallbackChains ?? {} };
}

/** A fresh agent dir holding `configText`, then one pass in it (`runIn`). */
async function writeRun(
  models = MODELS,
  configText = OVERRIDE_CONFIG,
  settings: Record<string, unknown> = {},
  opts: { switchMargin?: number } = {},
  depsOverrides: Partial<Parameters<typeof fakeDeps>[2]> = {},
) {
  const dir = setupAgentDir(configText);
  return runIn(dir, models, settings, opts, depsOverrides);
}

function historyRows(dir: string): Record<string, unknown>[] {
  return readFileSync(join(dir, "llm-role-history.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

test("switchMargin override 0 switches a challenger that sits inside the configured margin", async () => {
  const { result, modelRoles } = await writeRun(MODELS, OVERRIDE_CONFIG, { switchMargin: 0.6, priceSwitchFraction: 0 }, { switchMargin: 0 });
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.reason, "switched");
  assert.equal(d.to, "openrouter/org/model-a:off");
  assert.equal(modelRoles.default, "openrouter/org/model-a:off");
});

test("without the override the same fixture keeps the incumbent (regression pin)", async () => {
  const { result, modelRoles } = await writeRun(MODELS, OVERRIDE_CONFIG, { switchMargin: 0.6, priceSwitchFraction: 0 });
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.reason, "kept-margin");
  assert.equal(d.to, "openrouter/org/model-b:off");
  assert.equal(modelRoles.default, "openrouter/org/model-b:off");
});

test("the override leaves an already-best incumbent kept-eligible", async () => {
  const { result, text, modelRoles } = await writeRun(MODELS, FIXED_POINT, {}, { switchMargin: 0 });
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.reason, "kept-eligible");
  assert.equal(d.from, d.to);
  assert.equal(modelRoles.default, "openrouter/org/model-a:off");
  // Story 18: a margin-free run on a config that is already the fixed point
  // writes nothing and leaves the file byte-identical.
  assert.equal(result.wrote, false);
  assert.equal(text, FIXED_POINT);
});

test("the override leaves the adopted path (current not in the pool) unchanged", async () => {
  const { result, modelRoles } = await writeRun(MODELS, 'modelRoles:\n  default: "openrouter/org/model-z"\n', {}, { switchMargin: 0 });
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.reason, "adopted");
  assert.equal(d.to, "openrouter/org/model-a:off");
  assert.equal(modelRoles.default, "openrouter/org/model-a:off");
});

test("the override cannot touch a locked role", async () => {
  const configText = 'modelRoles:\n  default: "openrouter/org/model-b"\n  vision: "openrouter/org/model-b"\n';
  const { result, modelRoles } = await writeRun(MODELS, configText, { roles: { ...ONLY_DEFAULT, vision: { locked: true } } }, { switchMargin: 0 });
  assert.equal(result.decisions.some((d) => d.role === "vision"), false);
  assert.equal(modelRoles.vision, "openrouter/org/model-b");
  assert.equal(modelRoles.default, "openrouter/org/model-a:off");
});

test("the override cannot resurrect a disabled role", async () => {
  const configText = 'modelRoles:\n  default: "openrouter/org/model-b"\n  vision: "openrouter/org/model-b"\n';
  const settings = { roles: { ...ONLY_DEFAULT, vision: { enabled: false } } };
  const { result, modelRoles } = await writeRun(MODELS, configText, settings, { switchMargin: 0 });
  assert.equal(result.decisions.some((d) => d.role === "vision"), false);
  assert.equal(modelRoles.vision, "openrouter/org/model-b");
});

test("the chain is rebuilt from the newly chosen model under the override", async () => {
  const base = { switchMargin: 0.6, priceSwitchFraction: 0 };
  // Without the override the incumbent stays: its own chain key holds its fallbacks.
  const kept = await writeRun(MODELS, OVERRIDE_CONFIG, base);
  assert.equal(kept.result.decisions.find((d) => d.role === "default")?.reason, "kept-margin");
  assert.deepEqual(kept.chains["openrouter/org/model-b"], ["openrouter/org/model-c:off"]);
  // With the override the selector moves to the leader and the chain follows it —
  // the model-b key is not written at all.
  const forced = await writeRun(MODELS, OVERRIDE_CONFIG, base, { switchMargin: 0 });
  assert.deepEqual(forced.chains["openrouter/org/model-a"], ["openrouter/org/model-b:off", "openrouter/org/model-c:off"]);
  assert.equal(forced.chains["openrouter/org/model-b"], undefined);
  assert.equal(forced.modelRoles.default, "openrouter/org/model-a:off");
});

test("the override is not persisted: a later run uses the configured margin, not the last override", async () => {
  // All three runs share ONE agent dir — its state, its lock and the config.yml
  // the previous run wrote — so a persisted override would actually be read back.
  // The margin must also be *observable* on the run that follows the override. On
  // a fixed leaderboard it is not: a margin-free switch always lands on the
  // leader, so the next run keeps it under any margin. The leaderboard is
  // therefore moved for the third run.
  const dir = setupAgentDir(OVERRIDE_CONFIG);
  const configured = { roles: ONLY_DEFAULT, switchMargin: 0.3, priceSwitchFraction: 0 };
  const gone = [makeModel("model-w", 98, 1, 100), makeModel("model-a", 90, 5, 60), makeModel("model-c", 70, 10, 30)];
  // Run 1: `MODELS`, incumbent `model-b`, gap 0.148 inside the configured 0.3.
  const one = await runIn(dir, MODELS, configured);
  assert.equal(one.result.decisions.find((d) => d.role === "default")?.reason, "kept-margin");
  assert.equal(one.modelRoles.default, "openrouter/org/model-b:off");
  // Run 2: the same dir and leaderboard, so the incumbent is the one run 1 kept;
  // the override adopts the leader, which run 2 writes to the shared config.
  const two = await runIn(dir, MODELS, configured, { switchMargin: 0 });
  assert.equal(two.result.decisions.find((d) => d.role === "default")?.reason, "switched");
  assert.equal(two.modelRoles.default, "openrouter/org/model-a:off");
  // Run 3: plain, on the moved leaderboard, reading the config run 2 left behind.
  // `model-a` is now second to `model-w` by 0.1238 — inside the configured 0.3,
  // so it is kept. A persisted override of 0 would switch to `model-w`.
  const three = await runIn(dir, gone, configured);
  const d = three.result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.reason, "kept-margin");
  assert.equal(d.to, "openrouter/org/model-a:off");
  assert.equal(three.modelRoles.default, "openrouter/org/model-a:off");
});

test("the history row records the override when active and omits it otherwise", async () => {
  const dir = setupAgentDir(OVERRIDE_CONFIG);
  const deps = fakeDeps(MODELS, { roles: ONLY_DEFAULT, switchMargin: 0.6, priceSwitchFraction: 0 });
  const forced = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, switchMargin: 0 }));
  // The overridden run really moved the selector (so the row records something
  // that happened, not just an option the run happened to receive).
  assert.equal(forced.decisions.find((d) => d.role === "default")?.to, "openrouter/org/model-a:off");
  const plain = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(plain.decisions.find((d) => d.role === "default")?.reason, "kept-eligible");
  const rows = historyRows(dir);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].switchMargin, 0);
  assert.equal("switchMargin" in rows[1], false);
});

test("an overridden run still stamps the day gate (story 12)", async () => {
  const dir = setupAgentDir(OVERRIDE_CONFIG);
  const deps = fakeDeps(MODELS, { roles: ONLY_DEFAULT, switchMargin: 0.6, priceSwitchFraction: 0 });
  const forced = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, switchMargin: 0 }));
  assert.equal(forced.decisions.find((d) => d.role === "default")?.reason, "switched");
  const state = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8")) as { lastRunDay?: string };
  assert.equal(state.lastRunDay, deps.nowUtcDay());
  // The stamp is live: a same-day session-start run without force then no-ops,
  // even though it too carries the override.
  const second = await runInTempDir(dir, () => runUpdater("session-start", deps, { switchMargin: 0 }));
  assert.deepEqual(second.decisions, []);
  assert.equal(second.wrote, false);
});

test("a non-finite switchMargin override is ignored, not applied", async () => {
  // A NaN override must fail closed: `>= NaN` is always false, so applying it
  // would silently degrade every role to `kept-margin`. It is dropped instead —
  // the run is indistinguishable from one with no override at all.
  const notified: string[] = [];
  const nan = await writeRun(MODELS, OVERRIDE_CONFIG, { switchMargin: 0.6, priceSwitchFraction: 0 }, { switchMargin: Number.NaN }, { notify: (lines) => notified.push(...lines) });
  const plain = await writeRun(MODELS, OVERRIDE_CONFIG, { switchMargin: 0.6, priceSwitchFraction: 0 });
  assert.equal(nan.result.decisions.find((d) => d.role === "default")?.reason, "kept-margin");
  assert.equal(nan.modelRoles.default, "openrouter/org/model-b:off");
  assert.equal(nan.text, plain.text);
  assert.equal(nan.result.wrote, plain.result.wrote);
  assert.equal(notified.includes("switchMargin ignored for this run (--no-margin)"), false);
  assert.equal("switchMargin" in historyRows(nan.dir)[0], false);
});

test("the run notification notes the ignored margin when the override is active", async () => {
  const notified: string[] = [];
  await writeRun(MODELS, OVERRIDE_CONFIG, { switchMargin: 0.6, priceSwitchFraction: 0 }, { switchMargin: 0 }, { notify: (lines) => notified.push(...lines) });
  assert.ok(notified.includes("switchMargin ignored for this run (--no-margin)"));
  // Without the override the note is absent.
  const plain: string[] = [];
  await writeRun(MODELS, OVERRIDE_CONFIG, { switchMargin: 0.6, priceSwitchFraction: 0 }, {}, { notify: (lines) => plain.push(...lines) });
  assert.equal(plain.includes("switchMargin ignored for this run (--no-margin)"), false);
});

test("an out-of-range configured switchMargin still aborts the run with the override present", async () => {
  const notified: string[] = [];
  const { result, text } = await writeRun(MODELS, OVERRIDE_CONFIG, { switchMargin: 1.5 }, { switchMargin: 0 }, { notify: (lines) => notified.push(...lines) });
  assert.equal(result.aborted, "omp-llm-role settings invalid, no write:");
  assert.equal(result.wrote, false);
  assert.deepEqual(result.decisions, []);
  assert.ok(notified.some((l) => l.includes("switchMargin: must be a number in [0, 1], got 1.5")));
  assert.equal(text, OVERRIDE_CONFIG);
});

test("day gate: second same-day run without force is a silent no-op", async () => {
  const dir = setupAgentDir('modelRoles:\n  default: "openrouter/org/model-b"\n');
  const deps = fakeDeps(MODELS);
  const first = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(first.wrote, true);
  const second = await runInTempDir(dir, () => runUpdater("session-start", deps));
  assert.deepEqual(second.decisions, []);
  assert.equal(second.wrote, false);
});

test("day gate: a forced dry run still decides on a stamped day, an unforced one does not", async () => {
  const dir = setupAgentDir('modelRoles:\n  default: "openrouter/org/model-b"\n');
  const deps = fakeDeps(MODELS);
  const first = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(first.wrote, true);
  // `--dry-run` passes `force: true` so the preview is not swallowed by the day
  // gate: the decisions are reported, nothing is written.
  const preview = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true, dryRun: true }));
  assert.ok(preview.decisions.length > 0);
  assert.equal(preview.wrote, false);
  // Without force the same-day gate returns an empty decision list.
  const unforced = await runInTempDir(dir, () => runUpdater("manual", deps, { dryRun: true }));
  assert.deepEqual(unforced.decisions, []);
  assert.equal(unforced.wrote, false);
});
// ---------------------------------------------------------------------------
// Spec #116: the provider bonus in the value-mode ladder, and a provider change
// on the same model as a normal switch. Driven through the exported ladder
// (`ladderInputs` + `decide`) with hand-built ranked rows, so the assertion is
// the decision the module makes, not an internal helper.
// ---------------------------------------------------------------------------

/** A `Ranked` row carrying the fields the ladder reads. `q` is `value + priceEff`
 * (λ = 1) so the row is internally consistent. */
function rankedRow(id: string, value: number, priceEff: number, provider: string, providerBonus = 0): Ranked {
  return {
    model: makeModel(id, 0, priceEff, 100),
    value,
    q: value + priceEff,
    priceEff,
    parts: {},
    provider,
    providerBonus,
    priceSource: provider === "openrouter" ? "openrouter" : "reference",
  };
}

/** The value-mode ladder over `pool` (challenger first), with `currentId` as the
 * incumbent. */
function valueLadder(pool: Ranked[], currentId: string, settings = DEFAULT_SETTINGS) {
  const candidates = pool.map((r) => ({ ranked: r, catalogId: `org/${r.model.id}` }));
  const currentEntry = candidates.find((c) => c.ranked.model.id === currentId) ?? null;
  const inputs = ladderInputs({ mode: "value", settings, pool: candidates, currentEntry, ordered: [], pick: null });
  if (inputs === null) throw new Error("no ladder inputs");
  return inputs;
}

test("a provider change on the same model is a switch subject to the margin", () => {
  // The margin itself: the challenger's 0.05 bonus lifts its effective value
  // (1.05) over the incumbent's (1.02) by 0.03, clearing the 0.02 margin.
  const challenger = { ranked: rankedRow("model-a", 1.0, 1, "flocta", 0.05), catalogId: "org/model-a" };
  const incumbent = { ranked: rankedRow("model-b", 1.02, 5, "openrouter", 0), catalogId: "org/model-b" };
  const inputs = valueLadder([challenger.ranked, incumbent.ranked], "model-b");
  assert.ok(inputs.currentEntry);
  assert.equal(inputs.switched(inputs.currentEntry), true);
  // A 0.1 margin keeps the same pair.
  const wide = valueLadder([challenger.ranked, incumbent.ranked], "model-b", { ...DEFAULT_SETTINGS, switchMargin: 0.1 });
  assert.ok(wide.currentEntry);
  assert.equal(wide.switched(wide.currentEntry), false);
  // The same model on a different provider is not kept-eligible: it is a normal
  // switch, so the margin arms decide.
  const sameModel = { ranked: rankedRow("model-a", 1.0, 1, "openrouter", 0), catalogId: "org/model-a" };
  const switched = decide({ currentSelector: "openrouter/org/model-a", currentEntry: sameModel, challenger, switched: () => true, costEscape: () => false });
  assert.equal(switched.reason, "switched");
  const kept = decide({ currentSelector: "openrouter/org/model-a", currentEntry: sameModel, challenger, switched: () => false, costEscape: () => false });
  assert.equal(kept.reason, "kept-margin");
  // Same model on the same provider stays kept-eligible.
  const sameProvider = decide({
    currentSelector: "openrouter/org/model-a",
    currentEntry: sameModel,
    challenger: { ...challenger, ranked: rankedRow("model-a", 1.0, 1, "openrouter", 0) },
    switched: () => true,
    costEscape: () => false,
  });
  assert.equal(sameProvider.reason, "kept-eligible");
});

test("a bonus that flips the effective-value leader adopts the challenger", () => {
  // The incumbent leads on honest value (1.02 vs 1.00), so without a bonus the
  // challenger is inside the margin and kept.
  const plain = valueLadder([rankedRow("model-a", 1.0, 1, "flocta", 0), rankedRow("model-b", 1.02, 5, "openrouter", 0)], "model-b");
  assert.ok(plain.currentEntry);
  assert.equal(plain.switched(plain.currentEntry), false);
  // The challenger's 0.05 bonus lifts its effective value to 1.05, clearing the
  // 0.02 margin -> switched.
  const inputs = valueLadder([rankedRow("model-a", 1.0, 1, "flocta", 0.05), rankedRow("model-b", 1.02, 5, "openrouter", 0)], "model-b");
  assert.ok(inputs.currentEntry);
  assert.equal(inputs.switched(inputs.currentEntry), true);
  const d = decide({ currentSelector: "openrouter/org/model-b", currentEntry: inputs.currentEntry, challenger: inputs.challenger, switched: inputs.switched, costEscape: inputs.costEscape });
  assert.equal(d.reason, "switched");
  assert.equal(d.chosen.ranked.model.id, "model-a");
});

test("the incumbent's own bonus counts in the margin", () => {
  // Challenger effective 1.05 (1.00 + 0.05); incumbent effective 1.04
  // (1.02 + 0.02) -> the 0.01 gap is inside the 0.02 margin, so the incumbent is
  // kept. Without the incumbent's bonus (1.02) the gap is 0.03 -> switched.
  const challenger = rankedRow("model-a", 1.0, 1, "flocta", 0.05);
  const boosted = valueLadder([challenger, rankedRow("model-b", 1.02, 5, "other", 0.02)], "model-b");
  assert.ok(boosted.currentEntry);
  assert.equal(boosted.switched(boosted.currentEntry), false);
  const plain = valueLadder([challenger, rankedRow("model-b", 1.02, 5, "other", 0)], "model-b");
  assert.ok(plain.currentEntry);
  assert.equal(plain.switched(plain.currentEntry), true);
});

test("the effective-value leader is the challenger, not the honest value leader", () => {
  // A leads on honest value (1.00 vs 0.98); B's 0.05 bonus lifts its effective
  // value to 1.03, so B is the challenger and is adopted.
  const a = rankedRow("model-a", 1.0, 1, "openrouter", 0);
  const b = rankedRow("model-b", 0.98, 1, "flocta", 0.05);
  const inputs = valueLadder([a, b], "model-a");
  assert.equal(inputs.challenger.ranked.model.id, "model-b");
  assert.ok(inputs.currentEntry);
  assert.equal(inputs.switched(inputs.currentEntry), true);
  const d = decide({ currentSelector: "openrouter/org/model-a", currentEntry: inputs.currentEntry, challenger: inputs.challenger, switched: inputs.switched, costEscape: inputs.costEscape });
  assert.equal(d.reason, "switched");
  assert.equal(d.chosen.ranked.model.id, "model-b");
});

test("with a zero bonus the honest value leader stays the challenger", () => {
  const a = rankedRow("model-a", 1.0, 1, "openrouter", 0);
  const b = rankedRow("model-b", 0.98, 1, "flocta", 0);
  const inputs = valueLadder([a, b], "model-a");
  assert.equal(inputs.challenger.ranked.model.id, "model-a");
  assert.ok(inputs.currentEntry);
  assert.equal(inputs.switched(inputs.currentEntry), false);
  const d = decide({ currentSelector: "openrouter/org/model-a", currentEntry: inputs.currentEntry, challenger: inputs.challenger, switched: inputs.switched, costEscape: inputs.costEscape });
  assert.equal(d.reason, "kept-eligible");
});

test("an effective-value lead inside the margin keeps the incumbent", () => {
  // B's effective value (1.03) leads A's (1.00) by 0.03, inside a 0.1 margin.
  const a = rankedRow("model-a", 1.0, 1, "openrouter", 0);
  const b = rankedRow("model-b", 0.98, 1, "flocta", 0.05);
  const inputs = valueLadder([a, b], "model-a", { ...DEFAULT_SETTINGS, switchMargin: 0.1 });
  assert.equal(inputs.challenger.ranked.model.id, "model-b");
  assert.ok(inputs.currentEntry);
  assert.equal(inputs.switched(inputs.currentEntry), false);
  const d = decide({ currentSelector: "openrouter/org/model-a", currentEntry: inputs.currentEntry, challenger: inputs.challenger, switched: inputs.switched, costEscape: inputs.costEscape });
  assert.equal(d.reason, "kept-margin");
});

test("an empty provider priority and a zero bonus are byte-identical to no provider settings", async () => {
  const plain = await writeRun(MODELS, OVERRIDE_CONFIG, { roles: ONLY_DEFAULT });
  const explicit = await writeRun(MODELS, OVERRIDE_CONFIG, { roles: ONLY_DEFAULT, providerPriority: [], providerBonus: 0 });
  assert.equal(explicit.text, plain.text);
  assert.deepEqual(explicit.chains, plain.chains);
  assert.equal(explicit.result.decisions[0].reason, plain.result.decisions[0].reason);
});

/** A non-OpenRouter catalog row: `provider`'s offer of `id`. */
function providerRow(provider: string, id: string): CatalogEntry {
  return { provider, id: `org/${id}`, selector: `${provider}/org/${id}`, name: id, contextWindow: 200000, maxTokens: 8192, reasoning: true, thinking: [], input: ["text"], cost: null };
}

test("incumbentOnProvider applies the role's real index bonus, not the forced index-0 bonus", () => {
  const model = makeModel("model-a", 90, 1, 100);
  model.providerOffers = {
    flocta: { catalogId: "org/model-a", price: 1, thinking: [], input: ["text"] },
    other: { catalogId: "org/model-a", price: 1, thinking: [], input: ["text"] },
    third: { catalogId: "org/model-a", price: 1, thinking: [], input: ["text"] },
  };
  const catalog = [...makeCatalog(["model-a"]), providerRow("flocta", "model-a"), providerRow("other", "model-a"), providerRow("third", "model-a")];
  const def = { ...DEFAULT_ROLES.default, providerPriority: ["flocta", "other"], providerBonus: 0.1 };
  // `other` is index 1 in the role's order -> bonus/2, not the forced index-0 bonus.
  const second = incumbentOnProvider(model, def, "other", catalog, "billed");
  assert.ok(second);
  assert.equal(second.ranked.provider, "other");
  assert.equal(second.ranked.providerBonus, 0.05);
  // A provider absent from the role's list gets no bonus.
  const unlisted = incumbentOnProvider(model, def, "third", catalog, "billed");
  assert.ok(unlisted);
  assert.equal(unlisted.ranked.providerBonus, 0);
});

test("incumbentOnProvider has no incumbent on a provider whose row cannot serve the role", () => {
  const model = { ...makeModel("model-a", 90, 1, 100), multimodal: true };
  model.providerOffers = { flocta: { catalogId: "org/model-a", price: 1, thinking: [], input: ["text"] } };
  const catalog = [...makeCatalog(["model-a"]), providerRow("flocta", "model-a")];
  const def = { ...DEFAULT_ROLES.default, providerPriority: ["flocta"], providerBonus: 0.1 };
  // No image requirement: the flocta selector is the incumbent on its provider.
  const kept = incumbentOnProvider(model, def, "flocta", catalog, "billed");
  assert.ok(kept);
  assert.equal(kept.ranked.provider, "flocta");
  // With the image requirement the forced re-rank narrows to openrouter (the
  // flocta row is text-only), so there is no flocta incumbent to keep.
  assert.equal(incumbentOnProvider(model, { ...def, filters: { image: true } }, "flocta", catalog, "billed"), null);
});

test("an image role switches off a text-only provider instead of keeping it", () => {
  const model = { ...makeModel("model-a", 90, 1, 100), multimodal: true };
  model.providerOffers = { flocta: { catalogId: "org/model-a", price: 1, thinking: [], input: ["text"] } };
  const catalog = [...makeCatalog(["model-a"]), providerRow("flocta", "model-a")];
  const def = {
    description: "",
    weights: { general: 0.5, price: 0.5 },
    required: ["general", "price"],
    filters: { image: true },
    providerPriority: ["flocta"],
    providerBonus: 0.05,
  };
  const usable = rankRole(def, [model]).map((r) => ({ ranked: r, catalogId: "org/model-a" }));
  assert.equal(usable.length, 1);
  const currentEntry = incumbentCandidate({ currentSelector: "flocta/org/model-a", currentId: "model-a", usable, def, catalog, tier: "billed", clean: () => true });
  // No clean incumbent -> the ladder adopts the challenger (a normal switch),
  // so the flocta selector cannot survive as `kept-eligible`.
  assert.equal(currentEntry, null);
  const d = decide({ currentSelector: "flocta/org/model-a", currentEntry, challenger: usable[0], switched: () => false, costEscape: () => false });
  assert.equal(d.reason, "adopted");
  assert.equal(d.chosen.ranked.provider, "openrouter");
});
