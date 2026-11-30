import assert from "node:assert/strict";
import { test } from "node:test";
import { rankPaths, type Model, type RoleDef } from "../src/engine.ts";
import { isRecord } from "../src/guards.ts";
import { mergeSettings } from "../src/role-settings.ts";
import { legacyProviderKeys } from "../src/settings.ts";
import { runUpdater } from "../src/updater.ts";
import { fakeDeps, makeModel, runInTempDir, setupAgentDir } from "./helpers.ts";

// Issue #151: the global provider-discount overlay. A discount applies only to
// a provider path priced on its own `reference` price; a proxy path and every
// OpenRouter path are never discounted, and `maxPriceUsdPerM` gates the
// discounted reference price.

function offered(price: number | null): Model {
  const m = makeModel("m", 40, 5, 100);
  m.providerOffers = { flocta: { catalogId: "org/m", price, thinking: [], input: ["text"] } };
  return m;
}

const DEF: RoleDef = { description: "", weights: { general: 0.5, price: 0.5 }, required: ["general", "price"] };

test("a 0.9 discount reduces a reference path's priceEff to 10%", () => {
  const m = offered(2);
  const base = rankPaths(DEF, [m]).find((p) => p.path === "flocta");
  const discounted = rankPaths(DEF, [m], { flocta: 0.9 }).find((p) => p.path === "flocta");
  assert.ok(base && discounted);
  assert.equal(base.priceSource, "reference");
  assert.equal(base.priceEff, 2);
  assert.ok(Math.abs(discounted.priceEff - 0.2) < 1e-12); // 2 × (1 − 0.9)
  assert.ok(discounted.value > base.value);
});

test("a proxy path is unchanged by a discount", () => {
  const m = offered(null);
  const base = rankPaths(DEF, [m]).find((p) => p.path === "flocta");
  const discounted = rankPaths(DEF, [m], { flocta: 0.9 }).find((p) => p.path === "flocta");
  assert.ok(base && discounted);
  assert.equal(base.priceSource, "openrouter-proxy");
  assert.equal(discounted.priceEff, base.priceEff);
  assert.equal(discounted.value, base.value);
});

test("maxPriceUsdPerM gates the discounted reference price", () => {
  const m = offered(6);
  // The discounted price is 0.6, so a cap of 5 admits the flocta path.
  const admitted = rankPaths({ ...DEF, filters: { maxPriceUsdPerM: 5 } }, [m], { flocta: 0.9 });
  const flocta = admitted.find((p) => p.path === "flocta");
  assert.ok(flocta);
  assert.ok(Math.abs(flocta.priceEff - 0.6) < 1e-12);
  // A cap below the discounted price drops it.
  const capped = rankPaths({ ...DEF, filters: { maxPriceUsdPerM: 0.5 } }, [m], { flocta: 0.9 });
  assert.equal(capped.some((p) => p.path === "flocta"), false);
  // Without a discount the cap gates the full 6.
  const undiscounted = rankPaths({ ...DEF, filters: { maxPriceUsdPerM: 5 } }, [m]);
  assert.equal(undiscounted.some((p) => p.path === "flocta"), false);
});

test("a legacy lock file loads with a warning and is stripped on write", async () => {
  const dir = setupAgentDir("other: 1\n");
  const notified: string[] = [];
  const settings = { providerPriority: "flocta", providerBonus: 0.1, "roles.default.providerPriority": "flocta" };
  assert.deepEqual(legacyProviderKeys(settings).sort(), ["providerBonus", "providerPriority", "roles.default.providerPriority"].sort());
  const deps = fakeDeps([makeModel("model-a", 90, 1, 100)], settings, { notify: (lines) => notified.push(...lines) });
  const result = await runInTempDir(dir, () => runUpdater("manual", deps, { force: true }));
  assert.equal(result.aborted, undefined);
  assert.ok(notified.some((l) => l.includes("legacy provider settings ignored")));

  // The settings write path strips the global and per-role legacy keys.
  const merged = mergeSettings(
    {
      settings: {
        "omp-llm-role": {
          providerPriority: "flocta",
          providerBonus: 0.1,
          "roles.default.providerPriority": "flocta",
          "roles.default.providerBonus": 0.2,
        },
      },
    },
    { settings: {} },
  );
  assert.ok("lock" in merged);
  if (!("lock" in merged)) return;
  assert.ok(isRecord(merged.lock));
  const lock = merged.lock;
  assert.ok(isRecord(lock.settings));
  const settingsMap = lock.settings;
  assert.ok(isRecord(settingsMap["omp-llm-role"]));
  const plugin = settingsMap["omp-llm-role"];
  assert.equal(plugin.providerPriority, undefined);
  assert.equal(plugin.providerBonus, undefined);
  assert.equal(plugin["roles.default.providerPriority"], undefined);
  assert.equal(plugin["roles.default.providerBonus"], undefined);
});
