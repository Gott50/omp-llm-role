import assert from "node:assert/strict";
import { test } from "node:test";
import { rankPaths, rankRole, roleLambda, thinkingPriceFactor, type Model, type OpenRouterEndpointRecord, type RoleDef } from "../src/engine.ts";
import { enrichCatalogData, type CatalogEntry } from "../src/availability.ts";
import { rankPathRows, rankRows } from "../src/explorer/explain.ts";
import { makeModel } from "./helpers.ts";

// Issue #150: the real ranking is per (model, serving path). Each path carries
// its own q (from its own throughput) and its own priceEff (from its own price);
// the merged view (rankRole) is the model's best path by value.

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

/** `a` with a slow and a fast route, and `b` with one mid route. */
function slowFastPair(): { a: Model; b: Model; def: RoleDef } {
  const a = makeModel("a", 90, 1, 100);
  a.routes = [
    route({ id: "a-slow", providerSlug: "slow", price: 1, weightPrice: 1, tput: 20 }),
    route({ id: "a-fast", providerSlug: "fast", price: 1, weightPrice: 1, tput: 200 }),
  ];
  const b = makeModel("b", 80, 1, 100);
  b.routes = [route({ id: "b-r1", providerSlug: "r1", price: 1, weightPrice: 1, tput: 100 })];
  const def: RoleDef = { description: "", weights: { general: 0.5, throughput: 0.5 }, required: ["general", "throughput"] };
  return { a, b, def };
}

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

test("each path carries its own q and value: a slow path ranks below another model", () => {
  const { a, b, def } = slowFastPair();
  const paths = rankPaths(def, [a, b]);
  assert.deepEqual(paths.map((p) => `${p.model.id}:${p.path}`), ["a:openrouter@fast", "b:openrouter@r1", "a:openrouter@slow"]);
  const slow = paths.find((p) => p.path === "openrouter@slow");
  const fast = paths.find((p) => p.path === "openrouter@fast");
  assert.ok(slow && fast);
  assert.equal(slow.throughput, 20);
  assert.equal(fast.throughput, 200);
  // The path's own throughput moves its q: the slow path is not frozen to the
  // model's merged q.
  assert.ok(slow.q < fast.q);
  assert.ok(slow.value < fast.value);
});

test("the merged row equals the model's best path", () => {
  const { a, b, def } = slowFastPair();
  const paths = rankPaths(def, [a, b]);
  const merged = rankRole(def, [a, b]);
  assert.deepEqual(merged.map((r) => r.model.id), ["a", "b"]);
  for (const r of merged) {
    const best = paths.find((p) => p.model.id === r.model.id);
    assert.ok(best);
    assert.equal(r.value, best.value);
    assert.equal(r.q, best.q);
    assert.equal(r.priceEff, best.priceEff);
    assert.equal(r.provider, best.provider);
    assert.equal(r.priceSource, best.priceSource);
  }
});

test("the path order is total and stable", () => {
  // Two models with identical quality/price/throughput: the model id breaks the
  // tie; two routes of one model with identical terms: the path id breaks it.
  const a = makeModel("a", 80, 1, 100);
  a.routes = [
    route({ id: "a-z", providerSlug: "z", price: 1, weightPrice: 1, tput: 100 }),
    route({ id: "a-b", providerSlug: "b", price: 1, weightPrice: 1, tput: 100 }),
  ];
  const b = makeModel("b", 80, 1, 100);
  b.routes = [route({ id: "b-r", providerSlug: "r", price: 1, weightPrice: 1, tput: 100 })];
  const paths = rankPaths(DEF, [a, b]);
  assert.deepEqual(paths.map((p) => `${p.model.id}:${p.path}`), ["a:openrouter@b", "a:openrouter@z", "b:openrouter@r"]);
  // The comparator is total: every adjacent pair is strictly ordered.
  for (let i = 1; i < paths.length; i++) {
    const prev = paths[i - 1];
    const cur = paths[i];
    const ordered =
      prev.value > cur.value ||
      (prev.value === cur.value && prev.priceEff < cur.priceEff) ||
      (prev.value === cur.value && prev.priceEff === cur.priceEff && prev.model.id < cur.model.id) ||
      (prev.value === cur.value && prev.priceEff === cur.priceEff && prev.model.id === cur.model.id && prev.path < cur.path);
    assert.ok(ordered, `${prev.model.id}:${prev.path} before ${cur.model.id}:${cur.path}`);
  }
  // Stable: a re-run yields the same order.
  assert.deepEqual(rankPaths(DEF, [a, b]).map((p) => p.path), paths.map((p) => p.path));
});

test("a provider discount applies only to a reference path", () => {
  const m = makeModel("m", 40, 5, 100);
  m.providerOffers = { flocta: { catalogId: "org/m", price: 2, thinking: [], input: ["text"] } };
  const def: RoleDef = { ...DEF, providerPriority: ["flocta"] };
  const base = rankPaths(def, [m]);
  const discounted = rankPaths(def, [m], { flocta: 0.9 });
  const floctaBase = base.find((p) => p.path === "flocta");
  const floctaDisc = discounted.find((p) => p.path === "flocta");
  assert.ok(floctaBase && floctaDisc);
  assert.equal(floctaBase.priceEff, 2);
  assert.ok(Math.abs(floctaDisc.priceEff - 0.2) < 1e-12); // 2 × (1 − 0.9)
  assert.ok(floctaDisc.value > floctaBase.value);
  // The OpenRouter path is never discounted.
  assert.equal(discounted.find((p) => p.path === "openrouter")?.priceEff, base.find((p) => p.path === "openrouter")?.priceEff);
  // A proxy path (no own price) is never discounted.
  const proxy = makeModel("p", 40, 5, 100);
  proxy.providerOffers = { flocta: { catalogId: "org/p", price: null, thinking: [], input: ["text"] } };
  const proxyBase = rankPaths(def, [proxy]).find((p) => p.path === "flocta");
  const proxyDisc = rankPaths(def, [proxy], { flocta: 0.9 }).find((p) => p.path === "flocta");
  assert.ok(proxyBase && proxyDisc);
  assert.equal(proxyDisc.priceEff, proxyBase.priceEff);
});

test("a discount can flip the merged provider", () => {
  const m = makeModel("m", 40, 5, 100);
  m.providerOffers = { flocta: { catalogId: "org/m", price: 6, thinking: [], input: ["text"] } };
  const def: RoleDef = { ...DEF, providerPriority: ["flocta"] };
  assert.equal(rankRole(def, [m])[0].provider, "openrouter"); // 5 < 6
  assert.equal(rankRole(def, [m], { flocta: 0.9 })[0].provider, "flocta"); // 0.6 < 5
});

test("a pinned role has exactly one serving path and no provider offers", () => {
  const m = makeModel("m", 40, 5, 100);
  m.routes = [route({ providerSlug: "pin", price: 2 }), route({ id: "r2", providerSlug: "other", price: 1 })];
  m.providerOffers = { flocta: { catalogId: "org/m", price: 0.1, thinking: [], input: ["text"] } };
  const def: RoleDef = { ...DEF, providerPin: "pin", providerPriority: ["flocta"] };
  const paths = rankPaths(def, [m]);
  assert.deepEqual(paths.map((p) => p.path), ["openrouter@pin"]);
  assert.equal(paths[0].priceEff, 2);
  assert.equal(rankRole(def, [m])[0].provider, "openrouter");
});

test("a pinned image role whose gateway row is text-only is ineligible", () => {
  const m = { ...makeModel("m", 40, 5, 100), multimodal: true, catalogInput: ["text"] };
  m.routes = [route({ providerSlug: "pin", price: 2 })];
  const def: RoleDef = { ...DEF, providerPin: "pin", filters: { image: true } };
  assert.deepEqual(rankPaths(def, [m]), []);
});

test("the unmerged view is the real per-path ranking (issue #150)", () => {
  const { a, b, def } = slowFastPair();
  const paths = rankPaths(def, [a, b]);
  assert.deepEqual(paths.map((p) => `${p.model.id}:${p.path}`), ["a:openrouter@fast", "b:openrouter@r1", "a:openrouter@slow"]);
  const merged = rankRole(def, [a, b]);
  assert.deepEqual(merged.map((r) => r.model.id), ["a", "b"]);
  const mergedRows = rankRows(def, [a, b], merged);
  const pathRows = rankPathRows(def, [a, b], merged);
  assert.deepEqual(pathRows.map((r) => r.rank), [1, 2, 3]);
  for (const row of mergedRows) {
    const best = pathRows.find((r) => r.id === row.id);
    assert.ok(best);
    assert.equal(row.q, best.q);
    assert.equal(row.value, best.value);
  }
});

test("merged mode is byte-identical: a golden fixture of the merged rows", () => {
  // A fixed fixture pins the merged output (one row per model, the best path's
  // provider, price and q) so a future change to the merged path fails here.
  // λ = 0.5/0.5/20 = 0.05; q = (general+20)/80.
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

test("rankPathRows carries the path and its own rank", () => {
  const models = [routed("a", 90, 1, 100, ["r1", "r2"])];
  const baseline = rankRole(DEF, models);
  const rows = rankPathRows(DEF, models, baseline);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => r.rank), [1, 2]);
  assert.ok(rows.every((r) => r.path !== null));
  const paths = rankPaths(DEF, models);
  assert.equal(rows[0].q, paths[0].q);
  assert.equal(rows[0].value, paths[0].value);
});
