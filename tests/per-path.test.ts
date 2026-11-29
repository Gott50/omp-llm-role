import assert from "node:assert/strict";
import { test } from "node:test";
import { rankPaths, rankRole, roleLambda, thinkingPriceFactor, type Model, type OpenRouterEndpointRecord, type RoleDef } from "../src/engine.ts";
import { enrichCatalogData, type CatalogEntry } from "../src/availability.ts";
import { rankPathRows, rankRows } from "../src/explorer/explain.ts";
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

test("path rows carry the model's merged q and the path's own throughput", () => {
  const m = makeModel("a", 90, 1, 100);
  m.routes = [
    route({ id: "a-slow", providerSlug: "slow", price: 1, weightPrice: 1, tput: 20 }),
    route({ id: "a-fast", providerSlug: "fast", price: 1, weightPrice: 1, tput: 200 }),
  ];
  const def: RoleDef = { description: "", weights: { general: 0.5, throughput: 0.5 }, required: ["general", "throughput"] };
  const merged = rankRole(def, [m]);
  const paths = rankPaths(def, [m]);
  const slow = paths.find((p) => p.path === "openrouter@slow");
  const fast = paths.find((p) => p.path === "openrouter@fast");
  assert.ok(slow && fast);
  assert.equal(slow.throughput, 20);
  assert.equal(fast.throughput, 200);
  // The path does not re-rank: both rows carry the model's merged q and value.
  assert.equal(slow.q, merged[0].q);
  assert.equal(fast.q, merged[0].q);
  assert.equal(slow.value, merged[0].value);
  assert.equal(fast.value, merged[0].value);
});

test("the unmerged view freezes the merged model order and groups paths under each model (issue #142)", () => {
  // `a`'s slow path would sort below `b` by per-path value; the frozen view
  // keeps `a`'s paths together, in the merged order.
  const a = makeModel("a", 90, 1, 100);
  a.routes = [
    route({ id: "a-slow", providerSlug: "slow", price: 1, weightPrice: 1, tput: 20 }),
    route({ id: "a-fast", providerSlug: "fast", price: 1, weightPrice: 1, tput: 200 }),
  ];
  const b = makeModel("b", 80, 1, 100);
  b.routes = [route({ id: "b-r1", providerSlug: "r1", price: 1, weightPrice: 1, tput: 100 })];
  const def: RoleDef = { description: "", weights: { general: 0.5, throughput: 0.5 }, required: ["general", "throughput"] };
  const merged = rankRole(def, [a, b]);
  assert.deepEqual(merged.map((r) => r.model.id), ["a", "b"]);
  const paths = rankPaths(def, [a, b]);
  // The model sequence is the merged one, and each model's paths are contiguous.
  const sequence: string[] = [];
  for (const p of paths) if (sequence[sequence.length - 1] !== p.model.id) sequence.push(p.model.id);
  assert.deepEqual(sequence, merged.map((r) => r.model.id));
  assert.deepEqual(paths.map((p) => `${p.model.id}:${p.path}`), ["a:openrouter@fast", "a:openrouter@slow", "b:openrouter@r1"]);
  // The toggle on (merged rows) and off (path rows) agree on every model's
  // rank, delta, q and value; the path rows repeat them.
  const mergedRows = rankRows(def, [a, b], merged);
  const pathRows = rankPathRows(def, [a, b], merged);
  for (const row of mergedRows) {
    const sub = pathRows.filter((r) => r.id === row.id);
    assert.ok(sub.length > 0, `${row.id} has path rows`);
    assert.ok(sub.every((r) => r.rank === row.rank && r.delta === row.delta && r.q === row.q && r.value === row.value));
  }
  assert.deepEqual(pathRows.map((r) => r.rank), [1, 1, 2]);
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

test("rankPathRows carries the path and the model's merged rank", () => {
  const models = [routed("a", 90, 1, 100, ["r1", "r2"])];
  const baseline = rankRole(DEF, models);
  const rows = rankPathRows(DEF, models, baseline);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.path !== null));
  assert.ok(rows.every((r) => r.rank === 1 && r.q === baseline[0].q && r.value === baseline[0].value));
});
