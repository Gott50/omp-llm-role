import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parse as parseYaml } from "yaml";
import type { CatalogEntry, ProbeVerdict } from "../src/availability.ts";
import type { Model, OpenRouterEndpointRecord } from "../src/engine.ts";
import { rankedRoutes } from "../src/engine.ts";
import { PROBE_BUDGET, PROBE_BUDGET_CEILING } from "../src/selection.ts";
import { resolveSettings } from "../src/settings.ts";
import { ROUTE_PROBE_BUDGET, runUpdater } from "../src/updater.ts";
import { fakeDeps, makeCatalog, makeModel, runInTempDir, setupAgentDir } from "./helpers.ts";

// Auto-pin (issue #61, spec #58; expanded by #69): when a role's expanded def
// has `preferOwnProvider === true` and no manual `providerPin`, the updater
// writes the chosen model's best route as the selector's `@<slug>` suffix and
// spends route probes on the gate-passing routes. With the capability off (or a
// manual `providerPin`), the primary selector is bare — no `@<slug>`, no route
// probe — while the per-path fallback chain still carries the fallback paths'
// own selectors (the chain is not the auto-pin). A manual pin is a hard gate
// and always wins; a model with no candidate route keeps default routing (bare
// selector).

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
 * its position (so the first slug is the best route by value) at the model's own
 * throughput. Pricing the routes on the model's own price matters for the
 * chain's cost-aware ordering (spec #95): under the auto-pin or a manual pin the
 * role prices a model on its best route, so routes all priced 1..n would collapse
 * every model to one effective price and the quality floor would drop the
 * weaker fallbacks at equal price. */
function routed(id: string, general: number, price: number, tput: number, slugs: string[]): Model {
  const m = makeModel(id, general, price, tput);
  m.routes = slugs.map((slug, i) => route({ id: `${id}-${slug}`, providerSlug: slug, price: price + i, tput }));
  return m;
}

/** Opt every shipped role except `default` out, so a test's chain assertions are
 * not perturbed by another role claiming the same chain key. */
const ONLY_DEFAULT = Object.fromEntries(
  ["smol", "slow", "vision", "plan", "commit", "tiny", "task", "advisor", "designer"].map((r) => [r, { enabled: false }]),
);

function onlyDefault(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const { roles, ...rest } = extra;
  return { ...rest, roles: { ...ONLY_DEFAULT, ...(roles as Record<string, unknown> | undefined) } };
}

/** model-a's best route is `cheap`; model-b's is `b1`; model-c's is `c1`. All
 * three share a `mid` route so a manual `mid` pin keeps every model eligible. */
const MODELS = [
  routed("model-a", 90, 1, 100, ["cheap", "mid", "exp"]),
  routed("model-b", 80, 5, 60, ["b1", "mid", "b3"]),
  routed("model-c", 70, 10, 30, ["c1", "mid", "c3"]),
];

function readConfig(dir: string): { modelRoles: Record<string, string>; retry: { fallbackChains: Record<string, string[]> } } {
  const doc = parseYaml(readFileSync(join(dir, "config.yml"), "utf8")) as {
    modelRoles?: Record<string, string>;
    retry?: { fallbackChains?: Record<string, string[]> };
  };
  // A run that writes no chain (every route blocked, spec #159) leaves the
  // `retry:` block out entirely, so tolerate a missing key rather than crash.
  return {
    modelRoles: doc.modelRoles ?? {},
    retry: { fallbackChains: doc.retry?.fallbackChains ?? {} },
  };
}

// --- trigger -----------------------------------------------------------------

test("the capability on writes the best route as the selector's @<slug>", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a@cheap:off");
});

test("the providerPinning feature flag enables the auto-pin", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault({ features: { providerPinning: true } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a@cheap:off");
});

test("the capability off writes a bare selector and still verifies the chain", async () => {
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(MODELS, onlyDefault(), { probeRoute: probeBlocking([], counter) });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  // The soft `preferOwnProvider` policy is off, so the primary is bare: no
  // `@<slug>` and no primary route probe.
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a:off");
  // The per-path chain is still route-verified (spec #159) in a batch of 2
  // (the remaining need); the loop stops after `fallbackChainDepth` (2) usable
  // entries, so it does not probe every remaining candidate.
  assert.equal(counter.n, 2);
  // The per-path chain is the next `fallbackChainDepth` paths in rank order;
  // the chain values are the fallback paths' own selectors, not the auto-pin.
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a"], ["openrouter/org/model-a@mid:off", "openrouter/org/model-a@exp:off"]);
});

// --- manual pin wins ---------------------------------------------------------

test("a manual providerPin wins and the selector carries the manual slug", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { providerPin: "mid", preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@mid:off");
  // The manual pin is hard: every chain value carries it, not the auto route.
  // The per-path chain is the next paths on the pinned route that clear the
  // quality floor, then the unpinned safety net (spec #172).
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a@mid"], ["openrouter/org/model-b@mid:off", "openrouter/org/model-a:off"]);
});

// --- locked / disabled -------------------------------------------------------

test("a locked role's selector is untouched", async () => {
  const dir = setupAgentDir("modelRoles:\n  default: openrouter/org/model-b:medium\n", {
    lastRunDay: null,
    managedRoles: [],
    roleLastSelector: {},
    pluginWrittenChainKeys: [],
    previousModelRoles: null,
  });
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { locked: true, preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  // A locked role is untouched: the incumbent selector survives verbatim.
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-b:medium");
});

test("a disabled role is not pinned", async () => {
  const dir = setupAgentDir("modelRoles:\n  default: openrouter/org/model-b:medium\n", {
    lastRunDay: null,
    managedRoles: [],
    roleLastSelector: {},
    pluginWrittenChainKeys: [],
    previousModelRoles: null,
  });
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { enabled: false, preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  // A disabled role is not managed: the incumbent selector survives verbatim.
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-b:medium");
});

// --- no candidate route ------------------------------------------------------

test("a chosen model with no candidate route keeps default routing", async () => {
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [route({ providerSlug: "degraded", status: 1, price: 1 })]; // degraded ⇒ no candidate
  const b = makeModel("model-b", 80, 5, 60);
  b.routes = [route({ providerSlug: "b1", price: 5 })];
  const c = makeModel("model-c", 70, 10, 30);
  c.routes = [route({ providerSlug: "c1", price: 10 })];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps([a, b, c], onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a:off");
  // The next paths are below the quality floor, so no chain is written.
  assert.equal(doc.retry?.fallbackChains["openrouter/org/model-a"], undefined);
});

// --- chain shape -------------------------------------------------------------

test("the chain is the next fallbackChainDepth paths at depth 2", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@cheap:off");
  const chain = doc.retry.fallbackChains["openrouter/org/model-a@cheap"];
  // The next two paths in the per-path rank order: the same model's other
  // routes precede a different model.
  assert.deepEqual(chain, ["openrouter/org/model-a@mid:off", "openrouter/org/model-a@exp:off", "openrouter/org/model-a:off"]);
  assert.equal(chain.length, 3);
});

test("a model with only one candidate route contributes only that route", async () => {
  const models = [
    routed("model-a", 90, 1, 100, ["cheap", "mid", "exp"]),
    routed("model-b", 80, 5, 60, ["b1"]),
    routed("model-c", 70, 10, 30, ["c1"]),
  ];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a@cheap"], [
    "openrouter/org/model-a@mid:off",
    "openrouter/org/model-a@exp:off",
    "openrouter/org/model-a:off",
  ]);
});

test("a model with more than three gate-passing routes contributes all of them", async () => {
  // Acceptance fixture: a 5-route primary (4 non-pinned) + a 4-route fallback at
  // depth 1, so the chain is exactly the 8 non-pinned routes in route-value order.
  const models = [
    routed("model-a", 90, 1, 100, ["a1", "a2", "a3", "a4", "a5"]),
    routed("model-b", 80, 5, 60, ["b1", "b2", "b3", "b4"]),
  ];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 1, roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@a1:off");
  // Depth 1: the next path in rank order.
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a@a1"], ["openrouter/org/model-a@a2:off", "openrouter/org/model-a:off"]);
});

test("the primary model contributes all its non-pinned routes", async () => {
  const models = [
    routed("model-a", 90, 1, 100, ["a1", "a2", "a3", "a4"]),
    routed("model-b", 80, 5, 60, ["b1"]),
    routed("model-c", 70, 10, 30, ["c1"]),
  ];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a@a1"], [
    "openrouter/org/model-a@a2:off",
    "openrouter/org/model-a@a3:off",
    "openrouter/org/model-a:off",
  ]);
});

test("the auto-pin chain is in rankedRoutes (score) order", async () => {
  // Distinct price/throughput per route so the value-for-money score order is
  // non-trivial: the pricier-but-faster `fast` route outranks the cheapest
  // `slow` route, which in turn outranks the expensive `pricey` route. A
  // price-ordered chain would be slow, fast, pricey. Every route clears the
  // providerPinning preset's soft throughput floor, so the floor never reorders.
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [
    route({ id: "a-slow", providerSlug: "slow", price: 1, tput: 60 }),
    route({ id: "a-fast", providerSlug: "fast", price: 1.2, tput: 300 }),
    route({ id: "a-pricey", providerSlug: "pricey", price: 10, tput: 300 }),
  ];
  const models = [a, routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const settings = onlyDefault({ features: { providerPinning: true } });
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, settings);
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  // The def the updater ranks with, so the expected order is the engine's own.
  const def = resolveSettings(settings).settings.roles.default;
  const ranked = rankedRoutes(a, def);
  // The pinned best is the score leader; the chain carries the rest in score order.
  assert.equal(doc.modelRoles.default, `openrouter/org/model-a@${ranked[0].providerSlug}:off`);
  const chain = doc.retry.fallbackChains[`openrouter/org/model-a@${ranked[0].providerSlug}`];
  const primary = ranked.slice(1).map((r) => `openrouter/org/model-a@${r.providerSlug}:off`);
  assert.deepEqual(chain.slice(0, primary.length), primary);
  // The score order is not the price order: `fast` (pricier) outranks `slow`.
  assert.deepEqual(primary, ["openrouter/org/model-a@slow:off", "openrouter/org/model-a@pricey:off"]);
});

test("a degraded route is excluded from the chain", async () => {
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [
    route({ id: "a-cheap", providerSlug: "cheap", price: 1, tput: 100 }),
    route({ id: "a-mid", providerSlug: "mid", price: 2, tput: 100 }),
    route({ id: "a-down", providerSlug: "down", price: 3, tput: 100, status: 1 }),
    route({ id: "a-exp", providerSlug: "exp", price: 4, tput: 100 }),
  ];
  const models = [a, routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const chain = readConfig(dir).retry.fallbackChains["openrouter/org/model-a@cheap"];
  assert.deepEqual(chain, ["openrouter/org/model-a@mid:off", "openrouter/org/model-a@exp:off", "openrouter/org/model-a:off"]);
  assert.ok(!chain.some((v) => v.includes("@down")));
});

test("a route over filters.maxPriceUsdPerM is excluded from the chain", async () => {
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [
    route({ id: "a-cheap", providerSlug: "cheap", price: 1, tput: 100 }),
    route({ id: "a-mid", providerSlug: "mid", price: 2, tput: 100 }),
    route({ id: "a-over", providerSlug: "over", price: 3, tput: 100 }),
    route({ id: "a-exp", providerSlug: "exp", price: 4, tput: 100 }),
  ];
  const models = [a, routed("model-b", 80, 2, 60, ["b1"]), routed("model-c", 70, 3, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true, filters: { maxPriceUsdPerM: 3 } } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const chain = readConfig(dir).retry.fallbackChains["openrouter/org/model-a@cheap"];
  assert.deepEqual(chain, ["openrouter/org/model-a@mid:off", "openrouter/org/model-a@over:off", "openrouter/org/model-a:off"]);
  assert.ok(!chain.some((v) => v.includes("@exp")));
});

test("a route failing an endpoint filter is excluded from the chain", async () => {
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [
    route({ id: "a-cheap", providerSlug: "cheap", price: 1, tput: 100 }),
    route({ id: "a-mid", providerSlug: "mid", price: 2, tput: 100 }),
    route({ id: "a-notools", providerSlug: "notools", price: 3, tput: 100, supportsTools: false }),
    route({ id: "a-exp", providerSlug: "exp", price: 4, tput: 100 }),
  ];
  const models = [a, routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true, filters: { tools: true } } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const chain = readConfig(dir).retry.fallbackChains["openrouter/org/model-a@cheap"];
  assert.deepEqual(chain, ["openrouter/org/model-a@mid:off", "openrouter/org/model-a@exp:off", "openrouter/org/model-a:off"]);
  assert.ok(!chain.some((v) => v.includes("@notools")));
});

test("a whitelist-blocked route is excluded from the chain", async () => {
  const models = [
    routed("model-a", 90, 1, 100, ["cheap", "mid", "blocked"]),
    routed("model-b", 80, 5, 60, ["b1"]),
    routed("model-c", 70, 10, 30, ["c1"]),
  ];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    getAllowedProviders: async () => new Set(["cheap", "mid", "b1", "c1"]),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const chain = readConfig(dir).retry.fallbackChains["openrouter/org/model-a@cheap"];
  assert.deepEqual(chain, ["openrouter/org/model-a@mid:off", "openrouter/org/model-b@b1:off", "openrouter/org/model-a:off"]);
  assert.ok(!chain.some((v) => v.includes("@blocked")));
});

test("two routes sharing a provider slug collapse to one chain entry", async () => {
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [
    route({ id: "a-cheap", providerSlug: "cheap", price: 1, tput: 100 }),
    route({ id: "a-shared-1", providerSlug: "shared", price: 2, tput: 100 }),
    route({ id: "a-shared-2", providerSlug: "shared", price: 3, tput: 100 }),
    route({ id: "a-exp", providerSlug: "exp", price: 4, tput: 100 }),
  ];
  const models = [a, routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const chain = readConfig(dir).retry.fallbackChains["openrouter/org/model-a@cheap"];
  // The two `shared` paths consume both depth slots; the dedup leaves one entry.
  assert.deepEqual(chain, ["openrouter/org/model-a@shared:off", "openrouter/org/model-a:off"]);
  assert.equal(chain.filter((v) => v.includes("@shared")).length, 1);
});

// --- determinism / prune -----------------------------------------------------

test("a re-run is idempotent (config.yml byte-identical)", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  const first = readFileSync(join(dir, "config.yml"), "utf8");
  await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(readFileSync(join(dir, "config.yml"), "utf8"), first);
});

test("changing the pin prunes the old chain key", async () => {
  const config =
    "modelRoles:\n  default: openrouter/org/model-a@old:medium\nretry:\n  fallbackChains:\n    openrouter/org/model-a@old:\n      - openrouter/org/model-b@old:medium\n";
  const dir = setupAgentDir(config, {
    lastRunDay: null,
    managedRoles: ["default"],
    roleLastSelector: {},
    pluginWrittenChainKeys: ["openrouter/org/model-a@old"],
    previousModelRoles: null,
  });
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }));
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@cheap:off");
  assert.equal(doc.retry.fallbackChains["openrouter/org/model-a@old"], undefined);
  assert.ok(doc.retry.fallbackChains["openrouter/org/model-a@cheap"]);
  const state = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8"));
  assert.deepEqual(state.pluginWrittenChainKeys, ["openrouter/org/model-a@cheap"]);
});

// --- route probe walk (#92) --------------------------------------------------
//
// Spec #90: the auto-pin verifies the route before it writes it. The updater
// walks the role's route order (`rankedRoutes`, the same order the chain uses),
// probes each candidate with `provider: { only: [slug] }`, pins the first route
// that is not `blocked` (`ok` and `unknown` are both usable) and drops the pin
// when no candidate is clean — the selector then stays bare so OpenRouter routes
// the request itself instead of 404ing on an unroutable `@<slug>`.

/** Today's auto-pin output for the MODELS fixture, captured from the pre-#92
 * code (pin = the score leader, chain = the primary's other routes then each
 * fallback model's). The `task:` block is host-dependent (the repo's shipped
 * agent pins), so the golden covers the two blocks the auto-pin owns — byte for
 * byte. */
const TODAYS_AUTOPIN_BLOCKS = `modelRoles:
  default: "openrouter/org/model-a@cheap:off"
retry:
  fallbackChains:
    openrouter/org/model-a@cheap:
      - "openrouter/org/model-a@mid:off"
      - "openrouter/org/model-a@exp:off"
      - "openrouter/org/model-a:off"
`;

/** The auto-pin-owned region of a written config.yml, from `modelRoles:` up to
 * the host-dependent `task:` block. */
function autoPinBlocks(text: string): string {
  const end = text.indexOf("\ntask:");
  return text.slice(text.indexOf("modelRoles:"), end === -1 ? undefined : end + 1);
}

/** A route-probe stub: `blocked` for the listed slugs, `ok` otherwise, counting
 * every call when a counter is passed. */
function probeBlocking(blocked: string[], counter?: { n: number }) {
  return async (_token: string, _catalogId: string, slug: string): Promise<ProbeVerdict> => {
    if (counter) counter.n++;
    return blocked.includes(slug) ? "blocked" : "ok";
  };
}

/** Run one fixture twice in fresh temp dirs — once with the route probe muted
 * (a stub that throws, so any call fails the run) and once with the hermetic
 * default — and report both written config.yml texts, so a no-op path is proven
 * by byte-identity plus a zero call count. */
async function mutedProbeRun(
  configText: string,
  settings: Record<string, unknown>,
  models: Model[] = MODELS,
): Promise<{ muted: string; control: string; called: number; aborted: string | undefined }> {
  const counter = { n: 0 };
  const mutedDir = setupAgentDir(configText);
  const mutedDeps = fakeDeps(models, settings, {
    probeRoute: async () => {
      counter.n++;
      throw new Error("the route probe must not run");
    },
  });
  const mutedResult = await runInTempDir(mutedDir, () => runUpdater("manual", mutedDeps, { force: true }));
  const controlDir = setupAgentDir(configText);
  const controlResult = await runInTempDir(controlDir, () => runUpdater("manual", fakeDeps(models, settings), { force: true }));
  assert.equal(controlResult.aborted, undefined);
  return {
    muted: readFileSync(join(mutedDir, "config.yml"), "utf8"),
    control: readFileSync(join(controlDir, "config.yml"), "utf8"),
    called: counter.n,
    aborted: mutedResult.aborted,
  };
}

/** Run one fixture twice in fresh temp dirs — once with a primary-muted route
 * probe (throws for the primary route, returns `ok` for every other route, so
 * the chain entries are still verified) and once with the hermetic control —
 * and report both written config.yml texts plus the probed `catalogId@slug`
 * keys. Spec #159: the primary is not probed, but the chain is. */
async function mutedPrimaryRun(
  configText: string,
  settings: Record<string, unknown>,
  primary: (catalogId: string, slug: string) => boolean,
  models: Model[] = MODELS,
): Promise<{ muted: string; control: string; probed: string[]; aborted: string | undefined }> {
  const probed: string[] = [];
  const mutedDir = setupAgentDir(configText);
  const mutedDeps = fakeDeps(models, settings, {
    probeRoute: async (_token, catalogId, slug) => {
      probed.push(`${catalogId}@${slug}`);
      if (primary(catalogId, slug)) throw new Error(`the primary route ${catalogId}@${slug} must not be probed`);
      return "ok";
    },
  });
  const mutedResult = await runInTempDir(mutedDir, () => runUpdater("manual", mutedDeps, { force: true }));
  const controlDir = setupAgentDir(configText);
  const controlResult = await runInTempDir(controlDir, () => runUpdater("manual", fakeDeps(models, settings), { force: true }));
  assert.equal(controlResult.aborted, undefined);
  return {
    muted: readFileSync(join(mutedDir, "config.yml"), "utf8"),
    control: readFileSync(join(controlDir, "config.yml"), "utf8"),
    probed,
    aborted: mutedResult.aborted,
  };
}

test("a blocked best route pins the next route and records the skipped slug", async () => {
  const dir = setupAgentDir("other: 1\n");
  const notified: string[] = [];
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: probeBlocking(["cheap"]),
    notify: (lines) => notified.push(...lines),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.to, "openrouter/org/model-a@mid:off");
  assert.deepEqual(d.routeBlockedSlugs, ["cheap"]);
  assert.equal(d.pinDropped, false);
  assert.ok(notified.some((l) => l.includes("@default:") && l.includes("route-blocked: cheap")));
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@mid:off");
  // The per-path chain is the next path after the pinned `mid` route that
  // clears the quality floor.
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a@mid"], ["openrouter/org/model-a@exp:off", "openrouter/org/model-a:off"]);
});

test("a blocked chain entry is dropped and the next usable route is the chain", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: probeBlocking(["mid"]),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  // The primary `cheap` is clean; the chain's next entry `mid` is blocked, so
  // the chain's next usable route is `exp`, then the next model's route fills
  // the second depth slot (spec #159).
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@cheap:off");
  const chain = doc.retry.fallbackChains["openrouter/org/model-a@cheap"];
  assert.deepEqual(chain, ["openrouter/org/model-a@exp:off", "openrouter/org/model-b@b1:off", "openrouter/org/model-a:off"]);
  assert.ok(!chain.some((v) => v.includes("@mid")), chain.join(", "));
});

test("a kept incumbent whose route is blocked is re-pinned and its chain rebuilt", async () => {
  const config = 'modelRoles:\n  default: "openrouter/org/model-a@cheap:off"\n';
  const dir = setupAgentDir(config);
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: probeBlocking(["cheap"]),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  // The model is still the value leader (kept-eligible), but its pinned route
  // now 400s, so the run re-pins the next clean route and records the skip.
  assert.equal(d.reason, "kept-eligible");
  assert.equal(d.to, "openrouter/org/model-a@mid:off");
  assert.deepEqual(d.routeBlockedSlugs, ["cheap"]);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@mid:off");
  // The chain moved to the new pin's key and is rebuilt, not preserved under
  // the old `@cheap` key.
  assert.ok(doc.retry.fallbackChains["openrouter/org/model-a@mid"]);
  assert.equal(doc.retry.fallbackChains["openrouter/org/model-a@cheap"], undefined);
});

test("a route probe that cannot tell (unknown) is usable and stays pinned", async () => {
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => "unknown",
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.to, "openrouter/org/model-a@cheap:off");
  assert.deepEqual(d.routeBlockedSlugs, []);
  assert.equal(d.pinDropped, false);
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a@cheap:off");
});

test("every route blocked writes a bare selector and drops the pin", async () => {
  const dir = setupAgentDir("other: 1\n");
  const notified: string[] = [];
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => "blocked",
    notify: (lines) => notified.push(...lines),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.to, "openrouter/org/model-a:off");
  assert.equal(d.pinDropped, true);
  assert.deepEqual(d.routeBlockedSlugs, ["cheap", "mid", "exp"]);
  assert.ok(notified.some((l) => l.includes("@default:") && l.includes("pin dropped")));
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a:off");
  // Every route is blocked, so the chain has no usable entries and is not
  // written at all (spec #159) — the `retry:` block is absent.
  assert.deepEqual(doc.retry.fallbackChains, {});
});

test("every route clean writes today's config byte for byte", async () => {
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: probeBlocking([], counter),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.deepEqual(d.routeBlockedSlugs, []);
  assert.equal(d.pinDropped, false);
  // The clean leader ends the auto-pin walk (1 probe); the chain verification
  // then probes a batch of 2 (the remaining need) and stops after
  // `fallbackChainDepth` (2) usable entries, so 3 probes total — not every
  // remaining candidate.
  assert.equal(counter.n, 3);
  assert.equal(autoPinBlocks(readFileSync(join(dir, "config.yml"), "utf8")), TODAYS_AUTOPIN_BLOCKS);
});

test("the chain probe stops at fallbackChainDepth usable entries", async () => {
  // Eight clean routes on the primary model: the auto-pin walk probes the
  // leader, then the lazy chain loop must stop after the next two usable
  // entries — not probe all eight.
  const slugs = ["a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8"];
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 2, roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: probeBlocking([], counter),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  // 1 auto-pin probe + a batch of 2 chain probes (the loop stops after the
  // first 2 clean entries), not 8.
  assert.equal(counter.n, 3);
  assert.ok(counter.n < slugs.length, `expected the lazy stop to probe fewer than ${slugs.length} routes, got ${counter.n}`);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@a1:off");
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a@a1"], ["openrouter/org/model-a@a2:off", "openrouter/org/model-a@a3:off", "openrouter/org/model-a:off"]);
});

test("the chain probe window skips below-floor candidates and verifies the entries it writes", async () => {
  // model-a is the chosen path. model-b is below the 0.9 quality floor but
  // ranks ahead of model-c/model-d on price. The chain builder drops model-b,
  // so the probe window must not count it: otherwise it stops after model-b +
  // model-c and writes model-d's blocked route unverified.
  const models = [
    routed("model-a", 90, 1, 100, ["a1"]),
    routed("model-b", 78, 1, 100, ["b1"]),
    routed("model-c", 80, 6, 100, ["c1"]),
    routed("model-d", 80, 7, 100, ["d1"]),
  ];
  const dir = setupAgentDir("other: 1\n");
  const probed: string[] = [];
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async (_token, catalogId, slug) => {
      probed.push(`${catalogId}@${slug}`);
      return slug === "d1" ? "blocked" : "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@a1:off");
  // model-b is below the floor and never probed; model-d's route is probed and
  // blocked, so it is dropped instead of written unverified.
  assert.ok(!probed.includes("org/model-b@b1"), probed.join(", "));
  assert.ok(probed.includes("org/model-d@d1"), probed.join(", "));
  assert.deepEqual(doc.retry.fallbackChains["openrouter/org/model-a@a1"], ["openrouter/org/model-c@c1:off", "openrouter/org/model-a:off"]);
});

test("the route probe is not spent on the primary with the capability off", async () => {
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(MODELS, onlyDefault(), { probeRoute: probeBlocking([], counter) });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  // The primary is bare, so the auto-pin walk spends no probe. The chain is
  // still verified (spec #159) in a batch of 2 (the remaining need); the loop
  // stops after the 2 usable entries.
  assert.equal(counter.n, 2);
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a:off");
});

test("the primary probe is never consulted with a manual providerPin", async () => {
  const r = await mutedPrimaryRun(
    "other: 1\n",
    onlyDefault({ roles: { default: { providerPin: "mid", preferOwnProvider: true } } }),
    (catalogId, slug) => catalogId === "org/model-a" && slug === "mid",
  );
  assert.equal(r.aborted, undefined);
  // The manual pin is a hard gate: the primary route is never probed.
  assert.ok(!r.probed.includes("org/model-a@mid"), r.probed.join(", "));
  // The chain is still route-verified (spec #159): the fallback route is probed.
  assert.ok(r.probed.includes("org/model-b@mid"), r.probed.join(", "));
  assert.equal(r.muted, r.control);
});

test("the probe is never consulted for a locked role", async () => {
  const r = await mutedProbeRun('modelRoles:\n  default: "openrouter/org/model-b:off"\n', onlyDefault({ roles: { default: { locked: true, preferOwnProvider: true } } }));
  assert.equal(r.aborted, undefined);
  assert.equal(r.called, 0);
  assert.equal(r.muted, r.control);
});

test("the probe is never consulted for a disabled role", async () => {
  const r = await mutedProbeRun('modelRoles:\n  default: "openrouter/org/model-b:off"\n', onlyDefault({ roles: { default: { enabled: false, preferOwnProvider: true } } }));
  assert.equal(r.aborted, undefined);
  assert.equal(r.called, 0);
  assert.equal(r.muted, r.control);
});

test("the probe is never consulted when the chosen model has no route data", async () => {
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [route({ providerSlug: "degraded", status: 1, price: 1 })]; // degraded ⇒ no gate-passing route
  const models = [a, routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const r = await mutedPrimaryRun(
    "other: 1\n",
    onlyDefault({ roles: { default: { preferOwnProvider: true } } }),
    (catalogId) => catalogId === "org/model-a",
    models,
  );
  assert.equal(r.aborted, undefined);
  // The chosen model has no route, so the primary route is never probed.
  assert.ok(!r.probed.includes("org/model-a@degraded"), r.probed.join(", "));
  // The chain is still route-verified (spec #159): the floor-passing fallback
  // route is probed. model-c is below the quality floor, so it can never be
  // chained and its route is not probed.
  assert.ok(r.probed.includes("org/model-b@b1"), r.probed.join(", "));
  assert.ok(!r.probed.includes("org/model-c@c1"), r.probed.join(", "));
  assert.equal(r.muted, r.control);
});

test("a role whose whole route pool is blocked issues at most ROUTE_PROBE_BUDGET probes", async () => {
  const slugs = Array.from({ length: ROUTE_PROBE_BUDGET + 8 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => {
      counter.n++;
      return "blocked";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(counter.n, ROUTE_PROBE_BUDGET);
  assert.ok(counter.n < slugs.length);
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.equal(d.pinDropped, true);
  assert.equal(d.routeBlockedSlugs.length, ROUTE_PROBE_BUDGET);
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a:off");
});

test("a budget-exhausted chain run notes the unverified chain entries", async () => {
  const slugs = Array.from({ length: ROUTE_PROBE_BUDGET + 8 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const notified: string[] = [];
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => "blocked",
    notify: (lines) => notified.push(...lines),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  // The auto-pin walk exhausts the shared budget, so the chain's first
  // unprobed candidate keeps its `undefined` verdict (usable) and the run
  // notes the degradation instead of silently claiming verification.
  assert.ok(
    notified.some((l) => l.includes(`@default: route-verification budget exhausted (${ROUTE_PROBE_BUDGET}); 2 unverified chain entries kept`)),
    notified.join("\n"),
  );
  // The chain is still written with the unverified entries.
  assert.ok(readConfig(dir).retry.fallbackChains["openrouter/org/model-a"]);
});

test("a deep fallback chain scales the per-role probe budget up to the ceiling", async () => {
  // Issue #164: the probe window is `1 + fallbackChainDepth`, so a fixed cap
  // would silently truncate a depth-50 chain. A session-start run (a wall-clock
  // deadline) is capped at the ceiling; a manual run is uncapped.
  const slugs = Array.from({ length: 40 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => {
      counter.n++;
      return "blocked";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { budgetMs: 20_000 }));
  assert.equal(result.aborted, undefined);
  // The auto-pin walk spends the whole derived budget; the chain loop then
  // keeps the unverified entries without probing.
  assert.equal(counter.n, PROBE_BUDGET_CEILING);
  assert.ok(counter.n > ROUTE_PROBE_BUDGET);
});

test("the default chain depth keeps the base probe budget", async () => {
  const slugs = Array.from({ length: 40 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 2, roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => {
      counter.n++;
      return "blocked";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(counter.n, ROUTE_PROBE_BUDGET);
});

test("the budget-exhausted note names the derived cap and the unverified count", async () => {
  const slugs = Array.from({ length: 40 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const notified: string[] = [];
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => "blocked",
    notify: (lines) => notified.push(...lines),
  });
  // A session-start run is capped at the ceiling, so the budget is exhausted.
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { budgetMs: 20_000 }));
  assert.equal(result.aborted, undefined);
  // 24 routes are probed (all blocked); the remaining 16 model-a routes and
  // model-b's route clear the quality floor and are kept unverified. model-c is
  // below the floor, so it is never chained.
  assert.ok(
    notified.some((l) =>
      l.includes(
        `@default: route-verification budget exhausted (${PROBE_BUDGET_CEILING} at session start, the binding cap; 29 on /refresh-roles); 17 unverified chain entries kept — persisted route verdicts let later runs continue; run /refresh-roles for full verification`,
      ),
    ),
    notified.join("\n"),
  );
});

test("a manual run with a deep chain is not ceiling-capped and verifies the full chain", async () => {
  // Issue #164: the 24 ceiling protects the session-start wall-clock budget
  // only. A manual run has no deadline, so it verifies the whole chain.
  const slugs = Array.from({ length: 50 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => {
      counter.n++;
      return "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  // 1 auto-pin probe + 20 chain probes (19 model-a routes + model-b's route).
  // The safety net is not probed, so the chain is 20 ranked + 1 safety net.
  assert.equal(counter.n, 21);
  const chain = readConfig(dir).retry.fallbackChains["openrouter/org/model-a@p0"];
  assert.equal(chain.length, 21);
});

test("a session-start run with a deep chain still caps at the ceiling", async () => {
  const slugs = Array.from({ length: 50 }, (_, i) => `p${i}`);
  const models = [routed("model-a", 90, 1, 100, slugs), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 20, roles: { default: { preferOwnProvider: true } } }), {
    probeRoute: async () => {
      counter.n++;
      return "blocked";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("session-start", deps, { budgetMs: 20_000 }));
  assert.equal(result.aborted, undefined);
  assert.equal(counter.n, PROBE_BUDGET_CEILING);
});

test("the model probe walk scales past the base cap at depth 20", async () => {
  const models = Array.from({ length: 20 }, (_, i) => makeModel(`model-${String(i).padStart(2, "0")}`, 90 - i, 1 + i, 100));
  const dir = setupAgentDir("other: 1\n");
  let modelProbes = 0;
  const deps = fakeDeps(models, onlyDefault({ fallbackChainDepth: 20 }), {
    probeModel: async () => {
      modelProbes++;
      return "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.ok(modelProbes > PROBE_BUDGET, `expected > ${PROBE_BUDGET} model probes, got ${modelProbes}`);
});

/** One route per model, so the model walk reaches the wall-clock budget before
 * its `1 + fallbackChainDepth` target. */
const WALL_MODELS = [routed("model-a", 90, 1, 100, ["a1"]), routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];

/** Run a session-start refresh whose model probes advance a fake clock past the
 * 15s budget, and return the notification lines. */
async function wallClockNote(depth: number): Promise<string[]> {
  const dir = setupAgentDir("other: 1\n");
  let clock = 0;
  const lines: string[] = [];
  const deps = fakeDeps(WALL_MODELS, onlyDefault({ fallbackChainDepth: depth }), {
    now: () => clock,
    notify: (out) => lines.push(...out),
    probeModel: async () => {
      clock += 10_000;
      return "ok";
    },
  });
  await runInTempDir(dir, () => runUpdater("session-start", deps, { budgetMs: 15_000 }));
  return lines;
}

test("the wall-clock note advises /refresh-roles only when the manual budget is larger", async () => {
  // depth 20: manual 29 > session-start 24 -> the advice is truthful.
  const deep = await wallClockNote(20);
  assert.ok(
    deep.some((l) => l.includes("model probe walk (@default) stopped at the 15000ms budget") && l.includes("run /refresh-roles")),
    deep.join("\n"),
  );
  // depth 2: manual 12 == session-start 12 -> the advice is omitted.
  const shallow = await wallClockNote(2);
  assert.ok(
    shallow.some((l) => l.includes("model probe walk (@default) stopped at the 15000ms budget") && !l.includes("run /refresh-roles")),
    shallow.join("\n"),
  );
});

test("a route already probed for another role is not probed again", async () => {
  const dir = setupAgentDir("other: 1\n");
  const counter = { n: 0 };
  const deps = fakeDeps(MODELS, onlyDefault({ roles: { default: { preferOwnProvider: true }, slow: { preferOwnProvider: true } } }), {
    probeRoute: probeBlocking(["cheap"], counter),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const doc = readConfig(dir);
  // Both roles land on model-a and walk the same route order — so the shared
  // verdicts collapse to one probe per distinct route. The first role spends
  // `cheap` + `mid` (auto-pin walk) + a batch of 2 chain probes; the second
  // role reuses every verdict.
  assert.equal(doc.modelRoles.default, "openrouter/org/model-a@mid:off");
  // `slow` pins `:high`, which the fixture's catalog does not advertise, so the
  // clamp runs it at `off` (the empty list is authoritative).
  assert.equal(doc.modelRoles.slow, "openrouter/org/model-a@mid:off");
  assert.equal(counter.n, 3);
  // The bound that proves the cache is shared: 9 routes × 2 roles = 18.
  assert.ok(counter.n < 18, `expected the shared cache to keep the count under 18, got ${counter.n}`);
});

test("two blocked routes sharing a provider slug are recorded once", async () => {
  const a = makeModel("model-a", 90, 1, 100);
  a.routes = [
    route({ id: "a-shared-1", providerSlug: "shared", price: 1, tput: 100 }),
    route({ id: "a-shared-2", providerSlug: "shared", price: 2, tput: 100 }),
    route({ id: "a-exp", providerSlug: "exp", price: 3, tput: 100 }),
  ];
  const models = [a, routed("model-b", 80, 5, 60, ["b1"]), routed("model-c", 70, 10, 30, ["c1"])];
  const dir = setupAgentDir("other: 1\n");
  const deps = fakeDeps(models, onlyDefault({ roles: { default: { preferOwnProvider: true } } }), { probeRoute: async () => "blocked" });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  const d = result.decisions.find((x) => x.role === "default");
  assert.ok(d);
  assert.deepEqual(d.routeBlockedSlugs, ["shared", "exp"]);
});

// ---------------------------------------------------------------------------
// Provider priority (spec #116, ticket #123): the daily provider catalog
// refresh, the provider-aware selector and the cross-provider chain.
// ---------------------------------------------------------------------------

/** A non-OpenRouter catalog row: `provider`'s offer of `id`. */
function providerRow(provider: string, id: string, cost: { input: number; output: number } | null = null): CatalogEntry {
  return {
    provider,
    id,
    selector: `${provider}/${id}`,
    name: id,
    contextWindow: 200000,
    maxTokens: 8192,
    reasoning: true,
    thinking: [],
    input: ["text"],
    cost,
  };
}

/** Fresh models per test: `enrichCatalogData` mutates the ranking rows in
 * place (it attaches `providerOffers`), so a shared fixture would leak one
 * test's provider offers into the next. */
function providerModels(): Model[] {
  return [
    routed("model-a", 90, 1, 100, ["cheap", "mid", "exp"]),
    routed("model-b", 80, 5, 60, ["b1", "mid", "b3"]),
    routed("model-c", 70, 10, 30, ["c1", "mid", "c3"]),
  ];
}

/** The provider-priority fixture: the session catalog carries the OpenRouter
 * rows plus a `flocta` row for `model-a`, and the fresh read returns the same
 * row. The cache path is per-test, so parallel test files never share it. */
function providerDeps(models: Model[], dir: string, overrides: Parameters<typeof fakeDeps>[2] = {}) {
  const flocta = providerRow("flocta", "org/model-a");
  return fakeDeps(models, onlyDefault(), {
    getCatalog: async () => [...makeCatalog(models.map((m) => m.id)), flocta],
    getProviderCatalog: async () => [flocta],
    refreshProviderCatalog: async (provider) => ({ provider, ok: true }),
    providerIds: () => ["flocta"],
    providerCatalogCachePath: join(dir, "provider-catalog-cache.json"),
    ...overrides,
  });
}

test("a provider offer writes the provider's selector and a per-path chain", async () => {
  const dir = setupAgentDir("other: 1\n");
  const result = await runInTempDir(dir, () => runUpdater("manual", providerDeps(providerModels(), dir), { force: true }));
  assert.equal(result.aborted, undefined);
  const config = readConfig(dir);
  assert.equal(config.modelRoles.default, "flocta/org/model-a");
  // The next two paths in the per-path rank order: the same model's two
  // OpenRouter routes.
  assert.deepEqual(config.retry.fallbackChains["flocta/org/model-a"], [
    "openrouter/org/model-a@cheap:off",
    "openrouter/org/model-a@mid:off",
  ]);
});

test("the provider catalog refreshes once per UTC day", async () => {
  const dir = setupAgentDir("other: 1\n");
  let refreshes = 0;
  const deps = providerDeps(providerModels(), dir, {
    refreshProviderCatalog: async (provider) => {
      refreshes++;
      return { provider, ok: true };
    },
  });
  await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(refreshes, 1);
});

test("a model only in the fresh provider rows is selectable", async () => {
  const dir = setupAgentDir("other: 1\n");
  const models = providerModels();
  const flocta = providerRow("flocta", "org/model-a");
  // The session catalog has no flocta row; only the fresh read does.
  const deps = fakeDeps(models, onlyDefault(), {
    getCatalog: async () => makeCatalog(models.map((m) => m.id)),
    getProviderCatalog: async () => [flocta],
    refreshProviderCatalog: async (provider) => ({ provider, ok: true }),
    providerIds: () => ["flocta"],
    providerCatalogCachePath: join(dir, "provider-catalog-cache.json"),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(readConfig(dir).modelRoles.default, "flocta/org/model-a");
});

test("a failed provider catalog read degrades to the session catalog with a note", async () => {
  const dir = setupAgentDir("other: 1\n");
  const models = providerModels();
  const notified: string[] = [];
  const deps = fakeDeps(models, onlyDefault(), {
    getCatalog: async () => makeCatalog(models.map((m) => m.id)),
    getProviderCatalog: async () => null,
    refreshProviderCatalog: async (provider) => ({ provider, ok: false, reason: "provider flocta not found" }),
    providerIds: () => ["flocta"],
    providerCatalogCachePath: join(dir, "provider-catalog-cache.json"),
    notify: (lines) => notified.push(...lines),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a:off");
  assert.ok(notified.some((l) => l.includes("@flocta: catalog refresh failed (provider flocta not found) — using the session catalog")));
});

test("a static provider skips the refresh and is noted once with the model count", async () => {
  const dir = setupAgentDir("other: 1\n");
  writeFileSync(join(dir, "models.yml"), ["providers:", "  flocta:", "    baseUrl: https://example.test/v1", ""].join("\n"));
  const notified: string[] = [];
  let refreshes = 0;
  let reads = 0;
  const deps = providerDeps(providerModels(), dir, {
    notify: (lines) => notified.push(...lines),
    refreshProviderCatalog: async (provider) => {
      refreshes++;
      return { provider, ok: true };
    },
    getProviderCatalog: async () => {
      reads++;
      return null;
    },
  });
  await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  // A static provider's models.yml list is the only source: neither subprocess
  // runs, and the note names the model count.
  assert.equal(refreshes, 0);
  assert.equal(reads, 0);
  assert.ok(
    notified.some((l) => l.includes("@flocta: catalog is static (1 models from models.yml) — if the endpoint serves a models list, add discovery: { type: openai-models-list } to its models.yml entry")),
    notified.join("\n"),
  );
});

test("the static-catalog note is emitted once across runs", async () => {
  const dir = setupAgentDir("other: 1\n");
  writeFileSync(join(dir, "models.yml"), ["providers:", "  flocta:", "    baseUrl: https://example.test/v1", ""].join("\n"));
  const first: string[] = [];
  const deps1 = providerDeps(providerModels(), dir, { notify: (lines) => first.push(...lines) });
  await runInTempDir(dir, () => runUpdater("manual", deps1, { force: true }));
  assert.ok(first.some((l) => l.includes("@flocta: catalog is static")));

  const second: string[] = [];
  const deps2 = providerDeps(providerModels(), dir, { notify: (lines) => second.push(...lines) });
  await runInTempDir(dir, () => runUpdater("manual", deps2, { force: true }));
  assert.ok(!second.some((l) => l.includes("@flocta: catalog is static")), second.join("\n"));
});

test("the static-catalog set is pruned when the provider is removed", async () => {
  const dir = setupAgentDir("other: 1\n");
  writeFileSync(join(dir, "models.yml"), ["providers:", "  flocta:", "    baseUrl: https://example.test/v1", ""].join("\n"));
  const deps1 = providerDeps(providerModels(), dir);
  await runInTempDir(dir, () => runUpdater("manual", deps1, { force: true }));
  const state1 = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8")) as { notedStaticProviders: string[] };
  assert.deepEqual(state1.notedStaticProviders, ["flocta"]);

  // The provider is no longer set up: the next run prunes the set.
  const deps2 = providerDeps(providerModels(), dir, { providerIds: () => [] });
  await runInTempDir(dir, () => runUpdater("manual", deps2, { force: true }));
  const state2 = JSON.parse(readFileSync(join(dir, "llm-role-state.json"), "utf8")) as { notedStaticProviders: string[] };
  assert.deepEqual(state2.notedStaticProviders, []);
});

test("the static-catalog note reappears after the discovery block is removed", async () => {
  const dir = setupAgentDir("other: 1\n");
  const staticYml = ["providers:", "  flocta:", "    baseUrl: https://example.test/v1", ""].join("\n");
  const discoveryYml = [
    "providers:",
    "  flocta:",
    "    baseUrl: https://example.test/v1",
    "    discovery:",
    "      type: openai-models-list",
    "",
  ].join("\n");
  writeFileSync(join(dir, "models.yml"), staticYml);
  const first: string[] = [];
  await runInTempDir(dir, () => runUpdater("manual", providerDeps(providerModels(), dir, { notify: (l) => first.push(...l) }), { force: true }));
  assert.ok(first.some((l) => l.includes("@flocta: catalog is static")));

  const second: string[] = [];
  await runInTempDir(dir, () => runUpdater("manual", providerDeps(providerModels(), dir, { notify: (l) => second.push(...l) }), { force: true }));
  assert.ok(!second.some((l) => l.includes("@flocta: catalog is static")));

  // Add discovery: the provider is no longer static, so the set drops it.
  writeFileSync(join(dir, "models.yml"), discoveryYml);
  await runInTempDir(dir, () => runUpdater("manual", providerDeps(providerModels(), dir), { force: true }));

  // Remove discovery: the note reappears.
  writeFileSync(join(dir, "models.yml"), staticYml);
  const fourth: string[] = [];
  await runInTempDir(dir, () => runUpdater("manual", providerDeps(providerModels(), dir, { notify: (l) => fourth.push(...l) }), { force: true }));
  assert.ok(fourth.some((l) => l.includes("@flocta: catalog is static")), fourth.join("\n"));
});

test("a provider with discovery keeps the live refresh", async () => {
  const dir = setupAgentDir("other: 1\n");
  writeFileSync(
    join(dir, "models.yml"),
    ["providers:", "  flocta:", "    baseUrl: https://example.test/v1", "    discovery:", "      type: openai-models-list", ""].join("\n"),
  );
  let refreshes = 0;
  const deps = providerDeps(providerModels(), dir, {
    refreshProviderCatalog: async (provider) => {
      refreshes++;
      return { provider, ok: true };
    },
  });
  await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(refreshes, 1);
});

test("a provider with no catalog rows is noted and not used", async () => {
  const dir = setupAgentDir("other: 1\n");
  const models = providerModels();
  const notified: string[] = [];
  const deps = fakeDeps(models, onlyDefault(), {
    getCatalog: async () => makeCatalog(models.map((m) => m.id)),
    getProviderCatalog: async () => [],
    refreshProviderCatalog: async (provider) => ({ provider, ok: true }),
    providerIds: () => ["flocta"],
    providerCatalogCachePath: join(dir, "provider-catalog-cache.json"),
    notify: (lines) => notified.push(...lines),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a:off");
  assert.ok(notified.some((l) => l.includes("@flocta: no catalog rows — the provider is not used")));
});

test("a provider pre-seed does not mark another role's OpenRouter candidate clean", async () => {
  // The flocta row and the OpenRouter row share the catalog id `org/model-a`.
  // The default role (off) pre-seeds flocta/org/model-a; the smol role (medium)
  // gates flocta's empty-level offer, so its candidate is the OpenRouter path of
  // the same model and must still be probed — a bare verdict key would let the
  // pre-seed mark it clean.
  const dir = setupAgentDir("other: 1\n");
  const models = [makeModel("model-a", 90, 1, 100, true), makeModel("model-b", 80, 5, 60)];
  models[0].thinkingLevels = ["low", "medium", "high"];
  const flocta = providerRow("flocta", "org/model-a");
  const probed: string[] = [];
  const deps = fakeDeps(models, {
    roles: {
      default: { thinking: "off" },
      smol: { thinking: "medium" },
    },
  }, {
    getCatalog: async () => [...makeCatalog(models.map((m) => m.id)), flocta],
    getProviderCatalog: async () => [flocta],
    refreshProviderCatalog: async (provider) => ({ provider, ok: true }),
    providerCatalogCachePath: join(dir, "provider-catalog-cache.json"),
    probeModel: async (_token, id) => {
      probed.push(id);
      return id === "org/model-a" ? "blocked" : "ok";
    },
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.decisions.find((d) => d.role === "default")?.to, "flocta/org/model-a");
  assert.ok(probed.includes("org/model-a"), `smol's OpenRouter candidate was not probed: ${probed.join(", ")}`);
  const smol = result.decisions.find((d) => d.role === "smol");
  assert.ok(smol);
  assert.ok(smol.to.startsWith("openrouter/org/model-b"), smol.to);
});

test("a provider offer refreshes the provider catalog and writes the cache", async () => {
  const dir = setupAgentDir("other: 1\n");
  const cachePath = join(dir, "provider-catalog-cache.json");
  let refreshes = 0;
  const deps = providerDeps(providerModels(), dir, {
    refreshProviderCatalog: async (provider) => {
      refreshes++;
      return { provider, ok: true };
    },
    providerCatalogCachePath: cachePath,
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.equal(refreshes, 1);
  assert.equal(existsSync(cachePath), true);
  assert.equal(readConfig(dir).modelRoles.default, "flocta/org/model-a");
});

test("a provider change is a normal switch subject to the margin (US 29)", async () => {
  // The incumbent is `openrouter/org/model-a`; the best path is
  // `flocta/org/model-a` at the same value. The provider differs, so the
  // incumbent is not kept-eligible; the margin keeps it.
  const config = 'modelRoles:\n  default: "openrouter/org/model-a"\n';
  const dir = setupAgentDir(config);
  const kept = await runInTempDir(dir, () =>
    runUpdater("manual", providerDeps(providerModels(), dir), { force: true }),
  );
  assert.equal(kept.aborted, undefined);
  assert.equal(kept.decisions.find((d) => d.role === "default")?.reason, "kept-margin");
  assert.equal(readConfig(dir).modelRoles.default, "openrouter/org/model-a:off");
});

test("a provider catalog cache write failure does not abort the run", async () => {
  const dir = setupAgentDir("other: 1\n");
  // A file where the cache's parent directory would be makes the write throw.
  writeFileSync(join(dir, "blocker"), "");
  const notified: string[] = [];
  const deps = providerDeps(providerModels(), dir, {
    providerCatalogCachePath: join(dir, "blocker", "provider-catalog-cache.json"),
    notify: (lines) => notified.push(...lines),
  });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  // The fresh rows are still used for this run.
  assert.equal(readConfig(dir).modelRoles.default, "flocta/org/model-a");
  assert.ok(notified.some((l) => l.includes("provider catalog cache write failed")));
});
