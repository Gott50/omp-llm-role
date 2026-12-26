import assert from "node:assert/strict";
import { test } from "node:test";
import { probeRoute } from "../src/availability.ts";

function fetchResponding(status: number, body: unknown): typeof fetch {
  return async () => new Response(JSON.stringify(body), { status });
}

const ALLOWED_404 = {
  error: {
    message:
      "No allowed providers are available for the selected model. Providers serving deepseek/deepseek-v4.1-flash-20260910: open-inference, morph, wafer, but your account's allowed-providers setting permits only: groq, relace. Additionally, your request's provider.only preference permits only: relace.",
    code: 404,
  },
};

test("probeRoute: 200 completion -> ok", async () => {
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "relace", fetchResponding(200, { id: "x" })), "ok");
});

test("probeRoute: 400 strict-tool rejection -> blocked", async () => {
  assert.equal(
    await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "coreweave", fetchResponding(400, { error: { message: "Invalid request: strict tool schema" } })),
    "blocked",
  );
});

test("probeRoute: 404 no-allowed-providers -> blocked", async () => {
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "relace", fetchResponding(404, ALLOWED_404)), "blocked");
});

test("probeRoute: 404 guardrail/ZDR restriction -> blocked", async () => {
  const zdr = {
    error: {
      message:
        "0 endpoints out of 1 requested are available matching your guardrail restrictions and data policy. We removed them for the following reasons (an endpoint may have matched multiple reasons): ZDR violation (account settings): 1 endpoint excluded; configurable at https://openrouter.ai/settings/privacy",
      code: 404,
    },
  };
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash-1017", "novita/fp8", fetchResponding(404, zdr)), "blocked");
});

const ROUTING_404 = {
  error: {
    message:
      "No endpoints found for deepseek/deepseek-v4.1-flash-1017. Every candidate endpoint was removed during routing: Filter by Tier Endpoint Rows removed fireworks/ultrafast (Excluded tier endpoint rows the request did not opt into); Filter by Allowed Providers removed wafer/us, ambient/fp4 (not in your account's allowed-providers setting, your request's provider.only preference, or both); Add BYOK Endpoints removed nebius/fp4 (the Nebius endpoint is BYOK-only and you have no Nebius key that can serve deepseek/deepseek-v4.1-flash-20261017).",
    code: 404,
  },
};

test("probeRoute: 404 routing-filter removal (BYOK-only / tier / whitelist) -> blocked", async () => {
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash-1017", "nebius", fetchResponding(404, ROUTING_404)), "blocked");
});

test("probeRoute: 404 with another body -> unknown (usable)", async () => {
  assert.equal(
    await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "relace", fetchResponding(404, { error: { message: "No such model deepseek/deepseek-v4.1-flash" } })),
    "unknown",
  );
});

test("probeRoute: 500 -> unknown (usable)", async () => {
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "relace", fetchResponding(500, { error: { message: "boom" } })), "unknown");
});

test("probeRoute: 429 rate limit -> unknown (usable)", async () => {
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "coreweave", fetchResponding(429, { error: { message: "rate_limit_exceeded" } })), "unknown");
});

test("probeRoute: transport throw -> unknown (usable)", async () => {
  const throwing: typeof fetch = async () => {
    throw new Error("ECONNRESET");
  };
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "relace", throwing), "unknown");
});

test("probeRoute: request is a one-token completion carrying the strict tool, pinned to the slug", async () => {
  let url = "";
  let init: RequestInit | undefined;
  const capturing: typeof fetch = async (input, requestInit) => {
    url = String(input);
    init = requestInit;
    return new Response(JSON.stringify({ id: "x" }), { status: 200 });
  };
  assert.equal(await probeRoute("tok", "deepseek/deepseek-v4.1-flash", "relace", capturing), "ok");
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(init?.method, "POST");
  const body = JSON.parse(String(init?.body));
  assert.deepEqual(body, {
    model: "deepseek/deepseek-v4.1-flash",
    messages: [{ role: "user", content: "ok" }],
    max_tokens: 1,
    tools: [
      {
        type: "function",
        function: {
          name: "omp_probe",
          description: "Probe the route's strict tool-schema support.",
          parameters: {
            type: "object",
            properties: {
              value: { anyOf: [{ type: "string" }, { type: "null" }] },
            },
            required: ["value"],
            additionalProperties: false,
          },
          strict: true,
        },
      },
    ],
    provider: { only: ["relace"] },
  });
});
