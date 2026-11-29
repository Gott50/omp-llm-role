import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// Spec #116 / ticket #126: the explorer SPA's provider surface. `web/app.js` is a
// browser script (top-level DOM access), so it cannot be imported by the test
// runner; the repo's established pattern for SPA behavior is a static-source
// assertion (see the focus-table test in tests/explorer.test.ts). These assert
// the user-visible surface the ticket promises, not private helper shapes.

const app = readFileSync(join(process.cwd(), "web", "app.js"), "utf8");
const css = readFileSync(join(process.cwd(), "web", "style.css"), "utf8");

test("the rank table shows the effective provider and the price-source marker", () => {
  // The column header and the per-row cell.
  assert.match(app, /text: "provider" \}\)/, "the rank table has a provider column header");
  assert.match(app, /text: providerCellText\(r\)/);
  // Only the two non-obvious sources are marked: a reference price and the proxy.
  assert.match(app, /const PRICE_SOURCE_MARK = \{ openrouter: "", provider: "", reference: "·ref", "openrouter-proxy": "·proxy" \}/);
  // The tooltip names the source in words, so the marker is not the only signal.
  assert.match(app, /reference price: omp's hydration of the model's list price, not the provider's own rate/);
  assert.match(app, /OpenRouter proxy: the provider has no own price, so the OpenRouter blend is used as a labelled proxy/);
});

test("the rank table's provider cell renders the preference term when non-zero", () => {
  // The cell text is provider + price-source marker + the bonus term; a zero
  // bonus adds nothing, so the empty-priority table is unchanged.
  assert.match(app, /function providerCellText\(row\)/);
  assert.match(app, /const mark = PRICE_SOURCE_MARK\[row\.priceSource\] \|\| ""/);
  // A decayed bonus (0.05/3) is trimmed to 3 decimals, not a 17-digit float.
  assert.match(app, /function fmtBonus\(value\) \{\s*\n\s*return Number\(value\.toFixed\(3\)\);/);
  assert.match(app, /const bonus = row\.providerBonus > 0 \? " \+" \+ fmtBonus\(row\.providerBonus\) : ""/);
  assert.match(app, /return row\.provider \+ mark \+ bonus \+ delta/);
});

test("the rank table's provider cell carries the honest value delta (issue #136)", () => {
  // The compact delta is appended only when the effective provider is not the
  // gateway and both prices exist (the server sends null otherwise).
  assert.match(app, /const delta = row\.providerDelta != null \? " Δ" \+ fmtDelta\(row\.providerDelta\) : ""/);
  assert.match(app, /function fmtDelta\(value\) \{\s*\n\s*return \(value >= 0 \? "\+" : "−"\) \+ Math\.abs\(value\)\.toFixed\(3\);/);
  // The tooltip explains the delta and that the math is unchanged.
  assert.match(app, /the honest value delta of this provider's price basis vs the OpenRouter blend \(value = q − λ·priceEff; the math is unchanged\)/);
});

test("the explain panel shows the provider price delta (issue #136)", () => {
  assert.match(app, /if \(ex\.providerDelta\) \{/);
  assert.match(app, /text: "provider delta: " \+ ex\.provider \+ " " \+ ex\.priceSource \+ " " \+ fmt\(d\.providerPrice, 3\) \+ " vs OpenRouter " \+ fmt\(d\.openRouterPrice, 3\) \+ " → value " \+ fmtDelta\(d\.valueDelta\)/);
});

test("the merge-providers checkbox is beside hide-key-blocked and session-only (issue #137)", () => {
  const html = readFileSync(join(process.cwd(), "web", "index.html"), "utf8");
  assert.match(html, /<input id="hide-blocked" type="checkbox"> hide key-blocked/);
  assert.match(html, /<input id="merge-providers" type="checkbox" checked> merge providers/);
  assert.match(app, /api\("\/api\/merge", \{ merge: e\.target\.checked \}\)/);
  assert.match(app, /state\.mergeProviders = data\.mergeProviders !== false/);
});

test("an unmerged row shows its path as a sub-label and the bounded view notes truncation (issue #137)", () => {
  assert.match(app, /el\("span", \{ class: "path-sub", text: r\.path \}\)/);
  assert.match(app, /const BOUND = 2000;/);
  assert.match(app, /showing " \+ rows\.length \+ " of " \+ state\.rows\.length \+ " rows \(first " \+ PER_MODEL \+ " paths per model\)/);
  // The per-path explain panel names the path, price basis, throughput source and
  // the model's merged q/value (the server's `explainPath`; the path does not
  // re-rank, so there is no delta vs the merged row).
  assert.match(app, /if \(ex\.path\) \{/);
  assert.match(app, /text: ex\.model\.org \+ " · path " \+ ex\.path/);
  assert.match(app, /text: "throughput: " \+ \(ex\.throughput === null \? "—" : fmt\(ex\.throughput, 0\)\) \+ " tok\/s \(" \+ ex\.throughputSource \+ "\)"/);
  assert.match(app, /text: "q " \+ fmt\(ex\.q, 3\) \+ " · value " \+ fmt\(ex\.value, 3\) \}\)\);/);
  assert.doesNotMatch(app, /Δ vs merged/);
  // The clicked path is posted to /api/explain.
  assert.match(app, /const path = row && row\.path \? row\.path : null;/);
  assert.match(app, /modelId, path, settings: state\.settingsEdited/);
});

test("the merge toggle re-renders from state and never resets the SPA (issue #143)", () => {
  const handler = app.match(/mergeCb\.addEventListener\("change", async \(e\) => \{[\s\S]*?\n  \}\);/);
  assert.ok(handler, "the merge handler is present");
  // No bootstrap reset: unsaved defs, edited settings, selection and filters stay.
  assert.doesNotMatch(handler[0], /applyBootstrap/);
  assert.match(handler[0], /state\.mergeProviders = data\.mergeProviders !== false/);
  assert.match(handler[0], /await recompute\(\)/);
  // Preview and Export follow the toggle, so the preview re-runs on the new mode.
  assert.match(handler[0], /schedulePreview\(\)/);
});

test("the SPA reports a chain-write failure as a partial success (issue #137)", () => {
  assert.match(app, /if \(res\.backupPath\) \{/);
  assert.match(app, /"lock written \(" \+ \(res\.lockPath \|\| state\.lockPath\) \+ "\) but chain write failed"/);
  assert.match(app, /\(res\.chains \? " \(" \+ res\.chains\.status \+ "\)" : ""\)/);
});

test("the provider tooltip explains the preference term in the active mode", () => {
  // The mode comes from the rank payload's selection block, not a client guess.
  assert.match(app, /const mode = state\.selection\?\.mode/);
  assert.match(app, /mode === "cheapest"/);
  assert.match(app, /the provider preference is a price-fraction discount on the bar-clearing order/);
  assert.match(app, /the provider preference is a value-unit nudge applied in the selection comparison only \(never in the honest value\)/);
  // The term is appended only when the row carries a preference.
  assert.match(app, /if \(row\.providerBonus > 0\) \{/);
});

test("the explain view shows the provider bonus as its own line", () => {
  assert.match(app, /text: "provider: " \+ ex\.providerLine/);
  assert.match(app, /text: "provider preference: " \+ ex\.providerPreferenceLine/);
});

test("the settings panel exposes the global priority as text and the bonus as a number", () => {
  // The global priority is a comma-separated list, so it renders as a text input.
  assert.match(app, /if \(key === "providerPriority"\) \{\s*\n\s*out\.push\(\{ key, kind: "text", label: key, tip: GLOBAL_TIPS\.providerPriority \}\);/);
  // The bonus is a bounded number input.
  assert.match(app, /providerBonus: \{ min: 0, max: 1, step: 0\.001 \}/);
});

test("the settings panel exposes the provider-discounts editor", () => {
  assert.match(app, /function providerDiscountsField\(\)/);
  assert.match(app, /panel\.append\(providerDiscountsField\(\)\)/);
  // The generic field loop skips the record; it has its own editor.
  assert.match(app, /if \(key === "providerDiscounts"\) continue;/);
  assert.match(app, /providerDiscounts: "Provider discounts:/);
});

test("the role editor exposes the per-role overrides", () => {
  assert.match(app, /text: "Provider priority" \}\)/, "the role editor has a Provider priority section");
  assert.match(app, /providerFields\.append\(providerPriorityField\(def\)\)/);
  assert.match(app, /providerFields\.append\(providerBonusField\(def\)\)/);
  // A cleared field deletes the key, so the role inherits the global again.
  assert.match(app, /if \(list\.length === 0\) delete def\.providerPriority;/);
  assert.match(app, /if \(input\.value === ""\) delete def\.providerBonus;/);
});

test("the client validation mirrors resolveSettings", () => {
  // The selector delimiters are rejected, matching the server's per-entry check.
  assert.match(app, /must be a non-empty string without \\"@\\" or \\":\\"/);
  assert.match(app, /must be a comma-separated string or an array of provider ids/);
  // The bonus is a finite number in [0, 1] (the range table drives the check).
  assert.match(app, /if \(typeof value !== "number" \|\| !Number\.isFinite\(value\)\) return key \+ ": must be a number";/);
});

test("the provider column uses theme variables only, no background colors", () => {
  assert.match(css, /#table td\.provider \{ color: var\(--muted\); font-family: var\(--mono\); \}/);
  const providerRules = css
    .split("\n")
    .filter((line: string) => /provider/.test(line) && !/^\s*(\/\*|\*)/.test(line));
  assert.ok(providerRules.length > 0);
  for (const line of providerRules) {
    assert.doesNotMatch(line, /background/, `no background on a provider rule: ${line}`);
    assert.doesNotMatch(line, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, `no literal color on a provider rule: ${line}`);
  }
});

test("the rank table shows the effective thinking level in every row", () => {
  // The column header and the per-row cell (spec #128).
  assert.match(app, /el\("th", \{ "data-tip": TIPS\.thinking, text: "thinking" \}\)/);
  assert.match(app, /el\("td", \{ class: "thinking", "data-tip": TIPS\.thinking, text: r\.thinking \}\)/);
  // The tooltip explains the clamp.
  assert.match(app, /the pin clamped to the model's advertised range \(the largest level at or below the pin, else the model's lowest; a non-thinking model runs off\)/);
});

test("the role editor's thinking picker offers only concrete levels", () => {
  // No bare option and no `auto`: the select always has a value.
  assert.doesNotMatch(app, /— \(bare\)/);
  assert.match(app, /for \(const level of state\.levels\) levelSel\.append\(el\("option", \{ value: level, text: level \}\)\)/);
  assert.match(app, /levelSel\.value = def\.thinking === undefined \? state\.levels\[0\] : def\.thinking/);
  assert.match(app, /def\.thinking = levelSel\.value;/);
});

test("the explain panel shows the role's pin and the effective level", () => {
  assert.match(app, /const effNote = ex\.role\.effectiveThinking === undefined \|\| ex\.role\.effectiveThinking === ex\.role\.thinking \? "" : " → runs :" \+ ex\.role\.effectiveThinking/);
});
