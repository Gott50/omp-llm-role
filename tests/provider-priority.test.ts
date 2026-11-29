import assert from "node:assert/strict";
import { test } from "node:test";
import type { CatalogEntry } from "../src/availability.ts";
import type { Model } from "../src/engine.ts";
import {
  modelSupportsCapability,
  openRouterThinkingLevel,
  providerCatalogIdFor,
  providerLevelSuffix,
  providerOf,
  providerOffersFor,
  providerPassesGates,
  requiredCapabilities,
  thinkingSkipsFor,
} from "../src/provider-priority.ts";
import { makeModel } from "./helpers.ts";
import { rankingIdOf } from "../src/ranking-id.ts";

function entry(provider: string, id: string, cost: { input: number; output: number } | null = null, thinking: string[] = []): CatalogEntry {
  return {
    provider,
    id,
    selector: `${provider}/${id}`,
    name: id,
    contextWindow: 200000,
    maxTokens: 8192,
    reasoning: thinking.length > 0,
    thinking,
    input: ["text"],
    cost,
  };
}

function model(id: string, price: number | null): Model {
  const m = makeModel(id, 50, price ?? 0, 100);
  m.price = price;
  return m;
}

/** A thinking-capable model whose OpenRouter row advertises `levels`. */
function thinker(id: string, levels: string[]): Model {
  return { ...model(id, 1.5), thinking: true, thinkingLevels: levels };
}

// ---------------------------------------------------------------------------
// rankingIdOf (the shared leaf module — one implementation, one behavior)
// ---------------------------------------------------------------------------

test("rankingIdOf strips org prefix, :free, and one -latest", () => {
  assert.equal(rankingIdOf("deepseek/deepseek-v4-flash"), "deepseek-v4-flash");
  assert.equal(rankingIdOf("~deepseek/deepseek-v4-flash-latest"), "deepseek-v4-flash");
  assert.equal(rankingIdOf("inclusionai/ling-3.0-flash:free"), "ling-3.0-flash");
  assert.equal(rankingIdOf("z-ai/glm-5.3-flash"), "glm-5.3-flash");
});

// ---------------------------------------------------------------------------
// providerOf
// ---------------------------------------------------------------------------

test("providerOf returns the first path segment", () => {
  assert.equal(providerOf("flocta/deepseek-v4.1-flash"), "flocta");
  assert.equal(providerOf("flocta/deepseek/deepseek-v4.1-flash"), "flocta");
  assert.equal(providerOf("openrouter/z-ai/glm-5.3-flash"), "openrouter");
});

test("providerOf strips a trailing :level and an @slug pin", () => {
  assert.equal(providerOf("flocta/deepseek-v4.1-flash:high"), "flocta");
  assert.equal(providerOf("openrouter/x@deepinfra/fp8"), "openrouter");
  assert.equal(providerOf("openrouter/x@deepinfra/fp8:high"), "openrouter");
  assert.equal(providerOf("openrouter/z-ai/glm-4.7@cerebras:max"), "openrouter");
});

test("providerOf treats a bare selector as openrouter", () => {
  assert.equal(providerOf("deepseek-v4.1-flash"), "openrouter");
  assert.equal(providerOf("deepseek-v4.1-flash:high"), "openrouter");
});

// ---------------------------------------------------------------------------
// providerOffersFor: every provider in the catalog is considered
// ---------------------------------------------------------------------------

test("a single provider's offer carries its catalog id, price and thinking", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [entry("flocta", "deepseek/deepseek-v4.1-flash", { input: 1, output: 3 }, ["high"])];
  const offers = providerOffersFor(m, catalog);
  assert.deepEqual(offers, {
    flocta: { catalogId: "deepseek/deepseek-v4.1-flash", price: 1.5, thinking: ["high"], input: ["text"] },
  });
});

test("every offering provider in the catalog gets an offer", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [
    entry("flocta", "deepseek/deepseek-v4.1-flash", { input: 1, output: 3 }),
    entry("other", "deepseek/deepseek-v4.1-flash", { input: 2, output: 2 }),
  ];
  const offers = providerOffersFor(m, catalog);
  assert.deepEqual(Object.keys(offers).sort(), ["flocta", "other"]);
  assert.equal(offers.flocta.price, 1.5);
  assert.equal(offers.other.price, 2);
});

test("a provider with no routable row is absent from the offers", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [entry("flocta", "deepseek/deepseek-v4.1-flash")];
  const offers = providerOffersFor(m, catalog);
  assert.deepEqual(Object.keys(offers), ["flocta"]);
});

test("a provider with an unknown price keeps the offer with a null price", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [entry("flocta", "deepseek/deepseek-v4.1-flash", null)];
  const offers = providerOffersFor(m, catalog);
  assert.equal(offers.flocta.price, null);
});

test("a zero catalog cost is an unknown price, not a free model", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [entry("flocta", "deepseek/deepseek-v4.1-flash", { input: 0, output: 0 })];
  const offers = providerOffersFor(m, catalog);
  assert.equal(offers.flocta.price, null);
});

test("a dated ranking id matches an undated provider id", () => {
  const m = model("deepseek-v4.1-flash-1017", 1.5);
  const catalog = [entry("flocta", "deepseek/deepseek-v4.1-flash", { input: 1, output: 3 })];
  const offers = providerOffersFor(m, catalog);
  assert.equal(offers.flocta.catalogId, "deepseek/deepseek-v4.1-flash");
});

test("an undated ranking id matches the newest dated provider id", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [
    entry("flocta", "deepseek/deepseek-v4.1-flash-1017"),
    entry("flocta", "deepseek/deepseek-v4.1-flash-1103"),
  ];
  const offers = providerOffersFor(m, catalog);
  assert.equal(offers.flocta.catalogId, "deepseek/deepseek-v4.1-flash-1103");
});

test("the provider's auto pseudo-model is excluded", () => {
  const m = model("auto", 1.5);
  const catalog = [entry("flocta", "flocta/auto")];
  assert.deepEqual(providerOffersFor(m, catalog), {});
});

test("a row id that already carries the provider prefix is excluded", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [entry("flocta", "flocta/deepseek-v4.1-flash")];
  assert.deepEqual(providerOffersFor(m, catalog), {});
});

test("the thinking join is provider-scoped", () => {
  const m = model("deepseek-v4.1-flash", 1.5);
  const catalog = [
    entry("flocta", "deepseek/deepseek-v4.1-flash", { input: 1, output: 3 }, ["high"]),
    entry("openrouter", "deepseek/deepseek-v4.1-flash", { input: 1, output: 3 }, ["low"]),
  ];
  const offers = providerOffersFor(m, catalog);
  assert.deepEqual(offers.flocta.thinking, ["high"]);
  assert.equal("openrouter" in offers, false);
});

// ---------------------------------------------------------------------------
// providerCatalogIdFor
// ---------------------------------------------------------------------------

test("providerCatalogIdFor returns the exact provider row id", () => {
  const catalog = [entry("flocta", "deepseek/deepseek-v4.1-flash")];
  assert.equal(providerCatalogIdFor("deepseek-v4.1-flash", "flocta", catalog), "deepseek/deepseek-v4.1-flash");
});

test("providerCatalogIdFor matches a dated model id to an undated row", () => {
  const catalog = [entry("flocta", "deepseek/deepseek-v4.1-flash")];
  assert.equal(providerCatalogIdFor("deepseek-v4.1-flash-1017", "flocta", catalog), "deepseek/deepseek-v4.1-flash");
});

test("providerCatalogIdFor returns null when the provider has no row", () => {
  const catalog = [entry("other", "deepseek/deepseek-v4.1-flash")];
  assert.equal(providerCatalogIdFor("deepseek-v4.1-flash", "flocta", catalog), null);
});

test("providerCatalogIdFor excludes the auto pseudo-model", () => {
  const catalog = [entry("flocta", "flocta/auto")];
  assert.equal(providerCatalogIdFor("auto", "flocta", catalog), null);
});

// ---------------------------------------------------------------------------
// requiredCapabilities / modelSupportsCapability
// ---------------------------------------------------------------------------

test("requiredCapabilities maps the role's image filter to a modality list", () => {
  assert.deepEqual(requiredCapabilities(undefined), []);
  assert.deepEqual(requiredCapabilities({}), []);
  assert.deepEqual(requiredCapabilities({ image: false }), []);
  assert.deepEqual(requiredCapabilities({ image: true }), ["image"]);
});

test("modelSupportsCapability trusts the multimodal flag only without an OpenRouter row", () => {
  const noRow = { ...model("m", 1), multimodal: true };
  assert.equal(modelSupportsCapability(noRow, "image"), true);
  const textRow = { ...noRow, catalogInput: ["text"] };
  assert.equal(modelSupportsCapability(textRow, "image"), false);
  const imageRow = { ...noRow, catalogInput: ["text", "image"] };
  assert.equal(modelSupportsCapability(imageRow, "image"), true);
  assert.equal(modelSupportsCapability({ ...imageRow, multimodal: false }, "image"), false);
  assert.equal(modelSupportsCapability(imageRow, "audio"), false);
});

// ---------------------------------------------------------------------------
// providerPassesGates: the capability and thinking gates
// ---------------------------------------------------------------------------

test("providerPassesGates drops an offer whose own row cannot take the required input", () => {
  const textOnly = { catalogId: "m", price: 2, thinking: [], input: ["text"] };
  const image = { catalogId: "m", price: 3, thinking: [], input: ["text", "image"] };
  assert.equal(providerPassesGates(textOnly, ["image"], undefined, undefined), false);
  assert.equal(providerPassesGates(image, ["image"], undefined, undefined), true);
  // No requirement: both pass.
  assert.equal(providerPassesGates(textOnly, [], undefined, undefined), true);
});

test("providerPassesGates skips a provider whose clamped level is below the model's OpenRouter level", () => {
  const m = thinker("m", ["low", "medium", "high"]);
  const orLevel = openRouterThinkingLevel(m, "medium");
  const flocta = { catalogId: "m", price: 2, thinking: [], input: ["text"] };
  const other = { catalogId: "m", price: 3, thinking: ["low", "medium", "high"], input: ["text"] };
  // flocta clamps to `off` (< medium) -> skipped; other runs `medium` -> kept.
  assert.equal(providerPassesGates(flocta, [], "medium", orLevel), false);
  assert.equal(providerPassesGates(other, [], "medium", orLevel), true);
});

test("providerPassesGates keeps a provider at or above the model's level", () => {
  const m = thinker("m", ["low", "medium"]);
  const orLevel = openRouterThinkingLevel(m, "medium");
  const equal = { catalogId: "m", price: 2, thinking: ["medium"], input: ["text"] };
  const higher = { catalogId: "m", price: 3, thinking: ["high"], input: ["text"] };
  assert.equal(providerPassesGates(equal, [], "medium", orLevel), true);
  assert.equal(providerPassesGates(higher, [], "medium", orLevel), true);
});

test("the thinking gate is inert for a bare role", () => {
  const flocta = { catalogId: "m", price: 2, thinking: [], input: ["text"] };
  assert.equal(providerPassesGates(flocta, [], undefined, undefined), true);
});

test("an off role keeps a provider with no thinking levels", () => {
  const m = thinker("m", ["high"]);
  const orLevel = openRouterThinkingLevel(m, "off");
  const flocta = { catalogId: "m", price: 2, thinking: [], input: ["text"] };
  assert.equal(providerPassesGates(flocta, [], "off", orLevel), true);
});

test("openRouterThinkingLevel is the model's own clamp", () => {
  assert.equal(openRouterThinkingLevel(thinker("m", ["low", "high"]), "medium"), "low");
  assert.equal(openRouterThinkingLevel({ ...model("m", 1), thinking: false }, "medium"), "off");
});

test("thinkingSkipsFor reports the skipped provider and its levels", () => {
  const m = thinker("m", ["low", "medium", "high"]);
  m.providerOffers = { flocta: { catalogId: "m", price: 2, thinking: [], input: ["text"] } };
  assert.deepEqual(thinkingSkipsFor(m, [], "medium"), [
    { provider: "flocta", level: "off", orLevel: "medium", noLevels: true },
  ]);
  // A bare role has no level to degrade.
  assert.deepEqual(thinkingSkipsFor(m, [], undefined), []);
});

test("providerLevelSuffix writes :off only when the row advertises off", () => {
  assert.equal(providerLevelSuffix("off", []), "");
  assert.equal(providerLevelSuffix("off", ["low", "high"]), "");
  assert.equal(providerLevelSuffix("off", ["off", "low"]), ":off");
  assert.equal(providerLevelSuffix("high", []), ":high");
});
