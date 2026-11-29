import assert from "node:assert/strict";
import { test } from "node:test";
import { buildModels, cardinalMetric, fetchDesignArenaBoard, fetchLeaderboardPage, fetchOpenRouterFind, fetchPageRecords, rankRole, roleLambda, type RoleDef } from "../src/engine.ts";
import { METRIC_META } from "../src/explorer/explain.ts";
import { makeModel, makeRow } from "./helpers.ts";

// The leaderboard fields issue #22 maps into Model.metrics. Index fields use the
// existing (v+20)/80 affine transform; the 0-1 benchmark scores are identity.
const NEW_INDEX = ["index_communication", "index_finance", "index_healthcare", "index_legal"] as const;
const NEW_BENCH = [
  "simpleqa_score",
  "hle_score",
  "mmmu_score",
  "mmmu_pro_score",
  "mmmlu_score",
  "browsecomp_score",
  "swe_bench_pro_score",
  "mcp_atlas_score",
  "apex_agents_score",
  "osworld_score",
  "scicode_score",
  "screenspot_pro_score",
  "charxiv_r_score",
  "frontiermath_score",
  "toolathlon_score",
] as const;

test("buildModels maps every new leaderboard field into metrics", () => {
  const row = makeRow({
    model_id: "m",
    index_communication: 40,
    index_finance: 20,
    index_healthcare: 60,
    index_legal: 0,
    simpleqa_score: 0.12,
    hle_score: 0.26,
    mmmu_score: 0.66,
    mmmu_pro_score: 0.72,
    mmmlu_score: 0.51,
    browsecomp_score: 0.67,
    swe_bench_pro_score: 0.6,
    mcp_atlas_score: 0.36,
    apex_agents_score: 0.1,
    osworld_score: 0.21,
    scicode_score: 0.24,
    screenspot_pro_score: 0.26,
    charxiv_r_score: 0.58,
    frontiermath_score: 0.17,
    toolathlon_score: 0.42,
  });
  const [m] = buildModels([row]);
  assert.equal(m.metrics.index_communication, 40);
  assert.equal(m.metrics.index_finance, 20);
  assert.equal(m.metrics.index_healthcare, 60);
  assert.equal(m.metrics.index_legal, 0);
  assert.equal(m.metrics.simpleqa_score, 0.12);
  assert.equal(m.metrics.hle_score, 0.26);
  assert.equal(m.metrics.mmmu_score, 0.66);
  assert.equal(m.metrics.mmmu_pro_score, 0.72);
  assert.equal(m.metrics.mmmlu_score, 0.51);
  assert.equal(m.metrics.browsecomp_score, 0.67);
  assert.equal(m.metrics.swe_bench_pro_score, 0.6);
  assert.equal(m.metrics.mcp_atlas_score, 0.36);
  assert.equal(m.metrics.apex_agents_score, 0.1);
  assert.equal(m.metrics.osworld_score, 0.21);
  assert.equal(m.metrics.scicode_score, 0.24);
  assert.equal(m.metrics.screenspot_pro_score, 0.26);
  assert.equal(m.metrics.charxiv_r_score, 0.58);
  assert.equal(m.metrics.frontiermath_score, 0.17);
  assert.equal(m.metrics.toolathlon_score, 0.42);
});

test("buildModels leaves an absent new field null (0-filled, not imputed)", () => {
  const [m] = buildModels([makeRow({ model_id: "m" })]);
  for (const metric of [...NEW_INDEX, ...NEW_BENCH]) {
    assert.equal(m.metrics[metric], null, `${metric} should be null when the row omits it`);
  }
});

test("every new metric has a METRIC_META entry with the right kind", () => {
  // The coupling trap: an index metric needs kind "index" so inverseCardinal
  // inverts the affine transform instead of falling through to identity.
  for (const metric of NEW_INDEX) assert.equal(METRIC_META[metric]?.kind, "index", metric);
  for (const metric of NEW_BENCH) assert.equal(METRIC_META[metric]?.kind, "benchmark", metric);
});

test("cardinalMetric: new index fields use the affine transform, benchmarks are identity", () => {
  for (const metric of NEW_INDEX) {
    assert.equal(cardinalMetric(metric, 0), 0.25, `${metric}@0`);
    assert.equal(cardinalMetric(metric, 60), 1, `${metric}@60`);
  }
  for (const metric of NEW_BENCH) {
    assert.equal(cardinalMetric(metric, 0.42), 0.42, `${metric} identity`);
  }
});

test("rankRole: a role weighting a new metric ranks it and 0-fills a model missing it", () => {
  const def = { description: "", weights: { general: 0.5, simpleqa_score: 0.3, price: 0.2 }, required: ["general", "price"] };
  const measured = makeModel("measured", 60, 1, 50);
  measured.metrics.simpleqa_score = 0.5;
  const missing = makeModel("missing", 60, 1, 50); // no simpleqa_score -> 0-fill
  const ranked = rankRole(def, [measured, missing]);

  assert.equal(ranked[0].model.id, "measured");
  assert.equal(ranked[1].model.id, "missing");
  // The measured model's q carries the weighted contribution; the missing one's does not.
  assert.ok(Math.abs(ranked[0].q - ranked[1].q - (0.3 / 0.8) * 0.5) < 1e-12);
  assert.equal(ranked[0].parts.simpleqa_score, (0.3 / 0.8) * 0.5);
  assert.equal(ranked[1].parts.simpleqa_score, undefined);
});

test("rankRole: a new index metric is scored through the affine transform", () => {
  const def = { description: "", weights: { index_legal: 0.5, price: 0.5 }, required: ["index_legal", "price"] };
  const a = makeModel("a", 0, 1, 50);
  a.metrics.index_legal = 60; // -> 1.0
  const b = makeModel("b", 0, 1, 50);
  b.metrics.index_legal = 0; // -> 0.25
  const ranked = rankRole(def, [a, b]);
  assert.equal(ranked[0].model.id, "a");
  assert.equal(ranked[0].parts.index_legal, 1);
  assert.equal(ranked[1].parts.index_legal, 0.25);
});

// --- provider priority: effective provider, price basis and price source (#116) ---

const PROVIDER_ROLE: RoleDef = {
  description: "",
  weights: { general: 0.5, price: 0.5 },
  required: ["general", "price"],
  providerPriority: ["flocta"],
  providerBonus: 0.05,
};

test("rankRole: a provider offer prices the model on the offer and labels the source", () => {
  const base = makeModel("m", 40, 5, 100); // OpenRouter blend price 5
  const offered = { ...base, providerOffers: { flocta: { catalogId: "m", price: 2, thinking: [], input: ["text"] } } };
  const [r] = rankRole(PROVIDER_ROLE, [offered]);
  assert.equal(r.provider, "flocta");
  assert.equal(r.providerBonus, 0.05);
  assert.equal(r.priceSource, "reference");
  assert.equal(r.priceEff, 2);
  // The bonus is a selection preference, never part of the honest value.
  assert.equal(r.value, r.q - roleLambda(PROVIDER_ROLE) * 2);
  // q and parts are identical to the empty-list run: the bonus never touches them.
  const [control] = rankRole({ ...PROVIDER_ROLE, providerPriority: [] }, [offered]);
  assert.equal(r.q, control.q);
  assert.deepEqual(r.parts, control.parts);
  assert.equal(control.provider, "openrouter");
  assert.equal(control.providerBonus, 0);
  assert.equal(control.priceSource, "openrouter");
  assert.equal(control.priceEff, 5);
});

test("rankRole: a provider with no own price uses the OpenRouter blend as a labelled proxy", () => {
  const m = { ...makeModel("m", 40, 5, 100), providerOffers: { flocta: { catalogId: "m", price: null, thinking: [], input: ["text"] } } };
  const [r] = rankRole(PROVIDER_ROLE, [m]);
  assert.equal(r.provider, "flocta");
  assert.equal(r.providerBonus, 0.05);
  assert.equal(r.priceSource, "openrouter-proxy");
  assert.equal(r.priceEff, 5); // the OpenRouter blend
});

// The role requires image input; the provider offer's OWN row decides whether
// it can serve the role (a text-only build of the same model cannot).
const IMAGE_ROLE: RoleDef = { ...PROVIDER_ROLE, filters: { image: true } };

test("rankRole: a role that requires image input skips a text-only provider row", () => {
  const offered = {
    ...makeModel("m", 40, 5, 100),
    multimodal: true,
    providerOffers: { flocta: { catalogId: "m", price: 2, thinking: [], input: ["text"] } },
  };
  const [r] = rankRole(IMAGE_ROLE, [offered]);
  assert.equal(r.provider, "openrouter");
  assert.equal(r.providerBonus, 0);
  assert.equal(r.priceSource, "openrouter");
  assert.equal(r.priceEff, 5); // the OpenRouter blend, not the text-only offer
  // The same offer is the route for a role that does not require images.
  const [same] = rankRole(PROVIDER_ROLE, [offered]);
  assert.equal(same.provider, "flocta");
  assert.equal(same.priceEff, 2);
});

test("rankRole: a role that requires image input keeps an image-capable offer", () => {
  const offered = {
    ...makeModel("m", 40, 5, 100),
    multimodal: true,
    providerOffers: { flocta: { catalogId: "m", price: 2, thinking: [], input: ["text", "image"] } },
  };
  const [r] = rankRole(IMAGE_ROLE, [offered]);
  assert.equal(r.provider, "flocta");
  assert.equal(r.priceSource, "reference");
  assert.equal(r.priceEff, 2);
  assert.equal(r.providerBonus, 0.05);
});

test("rankRole: a skipped provider does not hand its bonus slot to the next one", () => {
  const offered = {
    ...makeModel("m", 40, 5, 100),
    multimodal: true,
    providerOffers: {
      flocta: { catalogId: "m", price: 2, thinking: [], input: ["text"] },
      other: { catalogId: "m", price: 3, thinking: [], input: ["text", "image"] },
    },
  };
  const [r] = rankRole({ ...IMAGE_ROLE, providerPriority: ["flocta", "other"], providerBonus: 0.3 }, [offered]);
  assert.equal(r.provider, "other");
  assert.equal(r.providerBonus, 0.15); // the second priority slot, not the first
});

test("rankRole: a model offered by no listed provider stays on OpenRouter with no bonus", () => {
  const [r] = rankRole(PROVIDER_ROLE, [makeModel("m", 40, 5, 100)]);
  assert.equal(r.provider, "openrouter");
  assert.equal(r.providerBonus, 0);
  assert.equal(r.priceSource, "openrouter");
  assert.equal(r.priceEff, 5);
});

test("rankRole: an empty priority list is byte-identical to the pre-#116 ranking", () => {
  const def: RoleDef = { description: "", weights: { general: 0.5, price: 0.5 }, required: ["general", "price"] };
  const models = [makeModel("a", 40, 5, 100), makeModel("b", 80, 1, 50)];
  const ranked = rankRole(def, models);
  for (const r of ranked) {
    assert.equal(r.provider, "openrouter");
    assert.equal(r.providerBonus, 0);
    assert.equal(r.priceSource, "openrouter");
    assert.equal(r.priceEff, r.model.price);
    assert.equal(r.value, r.q - roleLambda(def) * r.priceEff);
  }
  assert.deepEqual(ranked.map((r) => r.model.id), ["b", "a"]); // the honest value order
});

test("rankRole: an image role drops a model whose every row (gateway included) is text-only", () => {
  // llm-stats says multimodal, but omp's OpenRouter row for it is text-only and
  // no provider offers an image-capable build: nothing can take the image.
  const m = { ...makeModel("glm-like", 40, 5, 100), multimodal: true, catalogInput: ["text"] };
  assert.deepEqual(rankRole(IMAGE_ROLE, [m]), []);
  // A text-only role still ranks it.
  assert.equal(rankRole(PROVIDER_ROLE, [m]).length, 1);
});

test("rankRole: an image role keeps the model when a provider serves images and the gateway does not", () => {
  const m = {
    ...makeModel("glm-like", 40, 5, 100),
    multimodal: true,
    catalogInput: ["text"],
    providerOffers: { flocta: { catalogId: "org/glm-like", price: 2, thinking: [], input: ["text", "image"] } },
  };
  const [r] = rankRole(IMAGE_ROLE, [m]);
  assert.equal(r.provider, "flocta");
  assert.equal(r.priceEff, 2);
});

test("rankRole: no OpenRouter row leaves the multimodal flag authoritative", () => {
  const m = { ...makeModel("no-or-row", 40, 5, 100), multimodal: true };
  const [r] = rankRole(IMAGE_ROLE, [m]);
  assert.equal(r.provider, "openrouter");
  assert.equal(r.priceSource, "openrouter");
});

// Issue #139: a non-OK, non-404/410 model page (429/5xx) must release its
// response body. Left unread and uncancelled, undici keeps the socket busy and
// the CLI process stays alive after `writeFileSync` — the report is written but
// the command never exits. The fix cancels the body on that path.
test("fetchPageRecords cancels the body of a non-OK model page (429) and returns null", async () => {
  const original = globalThis.fetch;
  let cancelCalls = 0;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls++;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("rate limited"));
      },
      cancel() {
        cancelCalls++;
      },
    });
    return new Response(body, { status: 429 });
  }) as typeof fetch;
  try {
    const recs = await fetchPageRecords("org/model");
    assert.equal(recs, null);
    // One retry, so two fetches — and every response body cancelled.
    assert.equal(fetchCalls, 2);
    assert.equal(cancelCalls, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test("fetchPageRecords cancels the body of a permanent 404 and gives up immediately", async () => {
  const original = globalThis.fetch;
  let cancelCalls = 0;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls++;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("not found"));
      },
      cancel() {
        cancelCalls++;
      },
    });
    return new Response(body, { status: 404 });
  }) as typeof fetch;
  try {
    const recs = await fetchPageRecords("org/missing");
    assert.equal(recs, null);
    assert.equal(fetchCalls, 1);
    assert.equal(cancelCalls, 1);
  } finally {
    globalThis.fetch = original;
  }
});

// Issue #139: every fetch site must release a non-OK response body, not just
// `fetchPageRecords`. An unread, uncancelled body keeps undici's keep-alive
// socket busy and the CLI process alive after the report is written.
function nonOkResponse(status: number, onCancel: () => void): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("error"));
    },
    cancel() {
      onCancel();
    },
  });
  return new Response(body, { status });
}

test("fetchLeaderboardPage cancels the body of a non-OK leaderboard page and throws", async () => {
  const original = globalThis.fetch;
  let cancelCalls = 0;
  globalThis.fetch = (async () => nonOkResponse(500, () => cancelCalls++)) as typeof fetch;
  try {
    await assert.rejects(fetchLeaderboardPage("https://llm-stats.com/leaderboards/llm-leaderboard"), /HTTP 500/);
    assert.equal(cancelCalls, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test("fetchOpenRouterFind cancels the body of a non-OK find response and reports the status", async () => {
  const original = globalThis.fetch;
  let cancelCalls = 0;
  globalThis.fetch = (async () => nonOkResponse(503, () => cancelCalls++)) as typeof fetch;
  try {
    assert.deepEqual(await fetchOpenRouterFind(), { ok: false, status: 503 });
    assert.equal(cancelCalls, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test("fetchDesignArenaBoard cancels the body of a non-OK board response and returns null", async () => {
  const original = globalThis.fetch;
  let cancelCalls = 0;
  globalThis.fetch = (async () => nonOkResponse(429, () => cancelCalls++)) as typeof fetch;
  try {
    assert.equal(await fetchDesignArenaBoard("models", "website"), null);
    assert.equal(cancelCalls, 1);
  } finally {
    globalThis.fetch = original;
  }
});
