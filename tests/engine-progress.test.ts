import assert from "node:assert/strict";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadRankData, type RoleDef } from "../src/engine.ts";
import { makeRow } from "./helpers.ts";

/** One RSC flight chunk: the page's `self.__next_f.push([1,"…"])` string literal. */
function flightHtml(payload: string): string {
  return `<script>self.__next_f.push([1,${JSON.stringify(payload)}])</script>`;
}

/** The leaderboard page's flight payload: `"initialData":` followed by the rows. */
function leaderboardHtml(rows: unknown[]): string {
  return flightHtml(`"initialData":${JSON.stringify(rows)}`);
}

/** A model page's flight payload: the React-Query state carrying the endpoint rows. */
function modelPageHtml(rows: unknown[]): string {
  return flightHtml(`"queries":${JSON.stringify([{ state: { data: rows } }])}`);
}

const MODELS = ["m1", "m2", "m3"];

function findPayload(): unknown {
  return {
    data: {
      models: MODELS.map((id) => ({
        slug: `org/${id}`,
        permaslug: `org/${id}-20260101`,
        endpoint: { id: `ep-${id}`, status: 0, pricing: { prompt: 0.000001, completion: 0.000002 } },
      })),
      endpoint_perf: Object.fromEntries(MODELS.map((id) => [`ep-${id}`, { p50_throughput: 100, p50_latency: 1 }])),
      benchmarks: {},
    },
  };
}

function endpointRows(id: string): unknown[] {
  return [
    {
      id: `ep-${id}`,
      provider_slug: "prov",
      status: 0,
      pricing: { prompt: 0.000001, completion: 0.000002 },
      stats: { p50_throughput: 100, p50_latency: 1 },
    },
  ];
}

test("loadRankData emits per-source progress and keeps every cache under cacheDir", async () => {
  const cacheDir = mkdtempSync(join(tmpdir(), "engine-progress-"));
  const agentDir = mkdtempSync(join(tmpdir(), "engine-progress-agent-"));
  const previousAgentDir = process.env.OMP_LLM_ROLE_AGENT_DIR;
  process.env.OMP_LLM_ROLE_AGENT_DIR = agentDir;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("llm-stats.com/leaderboards")) {
      return new Response(leaderboardHtml(MODELS.map((id) => makeRow({ model_id: id, index_general: 40 }))));
    }
    if (url.includes("/api/frontend/v1/models/find")) return new Response(JSON.stringify(findPayload()));
    if (url.startsWith("https://openrouter.ai/")) {
      const slug = url.slice("https://openrouter.ai/".length);
      return new Response(modelPageHtml(endpointRows(slug.split("/")[1] ?? slug)));
    }
    if (url.includes("designarena.ai")) {
      return new Response(JSON.stringify({ data: [{ modelId: "m1", elo: 1200, battles: 500 }] }));
    }
    if (url.includes("evidence.json")) {
      return new Response(JSON.stringify({ records: [{ modelId: "m1", writingBenchScore: 0.8 }] }));
    }
    if (url.includes("api.zeroeval.com/leaderboard/benchmarks/foo")) {
      return new Response(JSON.stringify({ entries: [{ model_id: "m1", normalized_score: 0.7 }] }));
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;

  const steps: Array<{ label: string; done?: number; total?: number }> = [];
  const roles: Record<string, RoleDef> = {
    test: { description: "progress fixture", weights: { general: 1, website: 1, writing: 1 }, required: [] },
  };
  try {
    await loadRankData({
      refresh: true,
      cacheDir,
      roles,
      extraMetrics: ["bench:foo"],
      onProgress: (step) => steps.push(step),
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (previousAgentDir === undefined) delete process.env.OMP_LLM_ROLE_AGENT_DIR;
    else process.env.OMP_LLM_ROLE_AGENT_DIR = previousAgentDir;
  }

  const labels = steps.map((s) => s.label);
  assert.equal(labels[0], "fetching leaderboard");
  assert.ok(labels.includes("fetching OpenRouter models"), "the find fetch reports a step");
  assert.ok(labels.includes("fetching Design Arena"), "the Design Arena fetch reports a step");
  assert.ok(labels.includes("fetching writing leaderboard"), "the writing leaderboard reports a step");
  assert.ok(labels.includes("fetching llm-stats-benchmark-foo"), "each external source reports a step");

  const pageSteps = steps.filter((s) => s.label === "fetching OpenRouter endpoints");
  assert.deepEqual(
    pageSteps.map((s) => s.done),
    [1, 2, 3],
    "one step per completed model page, with a rising done",
  );
  assert.ok(
    pageSteps.every((s) => s.total === MODELS.length),
    "the page total is fixed at the number of wanted slugs",
  );

  // The order follows the load: leaderboard, find, pages, Design Arena, writing, external.
  const order = [
    "fetching leaderboard",
    "fetching OpenRouter models",
    "fetching OpenRouter endpoints",
    "fetching Design Arena",
    "fetching writing leaderboard",
    "fetching llm-stats-benchmark-foo",
  ];
  let cursor = -1;
  for (const label of order) {
    const at = labels.indexOf(label, cursor + 1);
    assert.ok(at > cursor, `${label} must come after the previous step`);
    cursor = at;
  }

  // Every cache landed under the temp dir, never the repo's real cache/.
  const files = readdirSync(cacheDir);
  for (const file of [
    "llm-stats-fetched-rankings.json",
    "openrouter-fetched-data.json",
    "openrouter-endpoints-fetched-data.json",
    "designarena-fetched-data.json",
    "writing-fetched-data.json",
    "llm-stats-benchmark-foo-fetched-data.json",
  ]) {
    assert.ok(files.includes(file), `${file} should be written under cacheDir`);
  }
});
