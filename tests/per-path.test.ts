import assert from "node:assert/strict";
import { test } from "node:test";
import { rankPaths, rankRole, roleLambda, thinkingPriceFactor, type Model, type OpenRouterEndpointRecord, type RoleDef } from "../src/engine.ts";
import { enrichCatalogData, type CatalogEntry } from "../src/availability.ts";
import { rankPathRows } from "../src/explorer/explain.ts";
import { makeModel } from "./helpers.ts";

// Issue #137: per-serving-path candidates. A candidate is (model, serving path);
// the merged view (rankRole) is unchanged, the unmerged view (rankPaths) expands
// each model into its OpenRouter routes and its provider offers.

function route(over: Partial<OpenRouterEndpointRecord> = {}): OpenRouterEndpointRecord {
  return {
    id: "r",
    providerSlug: "r",
    serviceTier: null,
    status: 0,
    free: false,
    variant: "standard",
    price: 1,
    weightPrice: 1,
    cacheReadPrice: null,
    tput: 100,
    latency: null,
    contextLength: null,
    maxCompletionTokens: null,
    supportsTools: null,
    ...over,
  };
}

function routed(id: string, general: number, price: number, tput: number, slugs: string[]): Model {
  const m = makeModel(id, general, price, tput);
  m.routes = slugs.map((slug, i) => route({ id: `${id}-${slug}`, providerSlug: slug, price: price + i, weightPrice: price + i, tput }));
  return m;
}

const DEF: RoleDef = { description: "", weights: { general: 0.5, price: 0.5 }, required: ["general", "price"] };

test("rankPaths expands a model into its OpenRouter routes", () => {
  const models = [routed("a", 90, 1, 100, ["r1", "r2"])];
  const paths = rankPaths(DEF, models);
  assert.deepEqual(paths.map((p) => p.path).sort(), ["openrouter@r1", "openrouter@r2"]);
  assert.ok(paths.every((p) => p.provider === "openrouter"));
  assert.ok(paths.every((p) => p.priceSource === "openrouter"));
});

test("rankPaths adds a provider offer as its own path (no dedup)", () => {
  const models = [routed("a", 90, 1, 100, ["r1"])];
  const catalog: CatalogEntry[] = [
    { provider: "flocta", id: "org/a", selector: "flocta/org/a", name: "a", contextWindow: null, maxTokens: null, reasoning: true, thinking: [], input: ["text"], cost: { input: 1, output: 3 } },
  ];
  enrichCatalogData(models, catalog);
  const def: RoleDef = { ...DEF, providerPriority: ["flocta"] };
  const paths = rankPaths(def, models);
  assert.deepEqual(paths.map((p) => p.path).sort(), ["flocta", "openrouter@r1"]);
  const flocta = paths.find((p) => p.path === "flocta");
  assert.ok(flocta);
  assert.equal(flocta.provider, "flocta");
  assert.equal(flocta.priceSource, "reference");
  assert.equal(flocta.priceEff, 1.5); // (3·1 + 3)/4
});

test("q is recomputed per path from that path's throughput", () => {
  const m = makeModel("a", 90, 1, 100);
  m.routes = [
    route({ id: "a-slow", providerSlug: "slow", price: 1, weightPrice: 1, tput: 20 }),
    route({ id: "a-fast", providerSlug: "fast", price: 1, weightPrice: 1, tput: 200 }),
  ];
  const def: RoleDef = { description: "", weights: { general: 0.5, throughput: 0.5 }, required: ["general", "throughput"] };
  const paths = rankPaths(def, [m]);
  const slow = paths.find((p) => p.path === "openrouter@slow");
  const fast = paths.find((p) => p.path === "openrouter@fast");
  assert.ok(slow && fast);
  assert.equal(slow.throughput, 20);
  assert.equal(fast.throughput, 200);
  assert.ok(fast.q > slow.q, "the faster route has the higher q");
});

test("rankPaths sorts value desc, then priceEff asc, then model id, then path id", () => {
  const m1 = makeModel("a", 80, 1, 100);
  m1.routes = [
    route({ id: "a-r2", providerSlug: "r2", price: 1, weightPrice: 1, tput: 100 }),
    route({ id: "a-r1", providerSlug: "r1", price: 1, weightPrice: 1, tput: 100 }),
  ];
  const m2 = makeModel("b", 80, 1, 100);
  m2.routes = [route({ id: "b-r1", providerSlug: "r1", price: 1, weightPrice: 1, tput: 100 })];
  const paths = rankPaths(DEF, [m1, m2]);
  assert.deepEqual(
    paths.map((p) => `${p.model.id}:${p.path}`),
    ["a:openrouter@r1", "a:openrouter@r2", "b:openrouter@r1"],
  );
});

test("merged mode is byte-identical: a golden fixture of the merged rows", () => {
  // A fixed fixture pins the merged output (one row per model, effective
  // provider, blended OpenRouter price, model-level q) so a future change to the
  // merged path fails here. λ = 0.5/0.5/20 = 0.05; q = (general+20)/80.
  const models = [routed("a", 90, 1, 100, ["r1", "r2"]), makeModel("b", 80, 5, 60)];
  const merged = rankRole(DEF, models);
  const golden = [
    { id: "a", value: 1.325, q: 1.375, priceEff: 1, provider: "openrouter", priceSource: "openrouter" },
    { id: "b", value: 1.0, q: 1.25, priceEff: 5, provider: "openrouter", priceSource: "openrouter" },
  ];
  assert.equal(merged.length, golden.length);
  merged.forEach((r, i) => {
    assert.equal(r.model.id, golden[i].id);
    assert.equal(r.provider, golden[i].provider);
    assert.equal(r.priceSource, golden[i].priceSource);
    assert.ok(Math.abs(r.value - golden[i].value) < 1e-12, `value ${r.value}`);
    assert.ok(Math.abs(r.q - golden[i].q) < 1e-12, `q ${r.q}`);
    assert.ok(Math.abs(r.priceEff - golden[i].priceEff) < 1e-12, `priceEff ${r.priceEff}`);
    assert.ok(Math.abs(r.value - (r.q - roleLambda(DEF) * r.priceEff)) < 1e-12);
  });
  // The unmerged view expands the same models into more rows.
  assert.ok(rankPaths(DEF, models).length > merged.length);
});

test("merged mode with a provider priority pins the thinking gate's merged effect", () => {
  // flocta offers model-a with no thinking levels; the role pins `medium`, so
  // the thinking gate skips flocta and the merged row stays on OpenRouter at
  // the model's own level.
  const m = { ...makeModel("a", 90, 1, 100), thinking: true, thinkingLevels: ["low", "medium", "high"] };
  m.providerOffers = { flocta: { catalogId: "org/a", price: 0.5, thinking: [], input: ["text"] } };
  const def: RoleDef = { ...DEF, thinking: "medium", providerPriority: ["flocta"] };
  const merged = rankRole(def, [m]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].provider, "openrouter");
  assert.equal(merged[0].priceSource, "openrouter");
  assert.ok(Math.abs(merged[0].priceEff - 1 * thinkingPriceFactor("medium")) < 1e-12);
  // The unmerged view keeps the OpenRouter path and drops the flocta path.
  assert.deepEqual(rankPaths(def, [m]).map((p) => p.path), ["openrouter"]);
});

test("rankPathRows carries the path and the merged value delta", () => {
  const models = [routed("a", 90, 1, 100, ["r1", "r2"])];
  const baseline = rankRole(DEF, models);
  const rows = rankPathRows(DEF, models, baseline);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.path !== null));
  assert.ok(rows.every((r) => r.mergedValue === baseline[0].value));
  // A merged row carries no path and no merged delta.
  const mergedRows = rankPathRows(DEF, models, baseline).map((r) => r.path);
  assert.ok(mergedRows.every((p) => p !== null));
});
