import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadRankData, type RoleDef } from "../src/engine.ts";
import { makeRow } from "./helpers.ts";

/**
 * The leaderboard page no longer server-renders its dataset: the flight payload
 * carries `"initialData":"$undefined"` and the client fetches the rows from the
 * zeroeval backend. This is the page shape that broke the old extraction.
 */
const CURRENT_PAGE = `<script>self.__next_f.push([1,${JSON.stringify('"initialData":"$undefined","title":"LLM Leaderboard"')}])</script>`;

const MODELS = ["m1", "m2"];

function modelsPayload(): unknown {
  // The models endpoint carries the benchmark scores but no index_* fields.
  return MODELS.map((id) => makeRow({ model_id: id, name: id, index_general: null, index_reasoning: null }));
}

function indexesPayload(): unknown {
  return {
    general: { category_id: "general", models: [{ model_id: "m1", conservative: 42 }, { model_id: "m2", conservative: 30 }] },
    reasoning: { category_id: "reasoning", models: [{ model_id: "m1", conservative: 55 }] },
  };
}

function emptyFindPayload(): unknown {
  return { data: { models: [], endpoint_perf: {}, benchmarks: {} } };
}

test("loadRankData reads the zeroeval models + indexes endpoints, not the dead page payload", async () => {
  const cacheDir = mkdtempSync(join(tmpdir(), "leaderboard-source-"));
  const originalFetch = globalThis.fetch;
  const seen: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    seen.push(url);
    if (url.includes("llm-stats.com/leaderboards")) return new Response(CURRENT_PAGE);
    if (url.includes("api.zeroeval.com/leaderboard/models/full")) return new Response(JSON.stringify(modelsPayload()));
    if (url.includes("api.zeroeval.com/leaderboard/indexes/compact")) return new Response(JSON.stringify(indexesPayload()));
    if (url.includes("/api/frontend/v1/models/find")) return new Response(JSON.stringify(emptyFindPayload()));
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;

  const roles: Record<string, RoleDef> = {
    test: { description: "leaderboard source fixture", weights: { general: 1 }, required: [] },
  };
  try {
    const data = await loadRankData({ refresh: true, cacheDir, roles });
    assert.equal(data.models.length, MODELS.length);
    assert.equal(data.models[0].metrics.general, 42, "the indexes payload's conservative score is merged as index_general");
    assert.equal(data.models[0].metrics.reasoning, 55);
    assert.equal(data.models[1].metrics.general, 30);
    assert.equal(data.models[1].metrics.reasoning, null, "a model absent from a board gets null, not a stale value");
    assert.ok(!seen.some((url) => url.includes("llm-stats.com/leaderboards")), "the dead page is never fetched");

    const cache = JSON.parse(readFileSync(join(cacheDir, "llm-stats-fetched-rankings.json"), "utf8"));
    assert.equal(cache.rankings[0].index_general, 42, "the merged rows are what the daily cache stores");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("loadRankData falls back to a stale leaderboard cache when the API is down", async () => {
  const cacheDir = mkdtempSync(join(tmpdir(), "leaderboard-stale-"));
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  writeFileSync(
    join(cacheDir, "llm-stats-fetched-rankings.json"),
    JSON.stringify({
      fetchedAt: yesterday,
      source: "https://api.zeroeval.com/leaderboard/models/full?justCanonicals=false",
      modelCount: 1,
      rankings: [{ rank: 1, ...makeRow({ model_id: "stale", name: "stale", index_general: 12 }) }],
    }),
  );

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("api.zeroeval.com/leaderboard/")) return new Response("origin down", { status: 504 });
    if (url.includes("/api/frontend/v1/models/find")) return new Response(JSON.stringify(emptyFindPayload()));
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;

  const roles: Record<string, RoleDef> = {
    test: { description: "stale cache fixture", weights: { general: 1 }, required: [] },
  };
  try {
    const data = await loadRankData({ refresh: true, cacheDir, roles });
    assert.equal(data.models.length, 1);
    assert.equal(data.models[0].id, "stale");
    assert.equal(data.models[0].metrics.general, 12);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
