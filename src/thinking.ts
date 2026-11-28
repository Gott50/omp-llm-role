/**
 * The thinking-level vocabulary and the one clamp seam (mirrors omp's
 * `clampThinkingLevelForModel`). A **leaf** module: no imports, so both the
 * ranking engine (`src/engine.ts`) and the provider-priority gate
 * (`src/provider-priority.ts`) can share it without forming a cycle — the same
 * role `src/ranking-id.ts` plays for the id vocabulary.
 *
 * `src/engine.ts` re-exports every symbol here, so existing importers keep
 * working unchanged.
 */

/** Selector levels a role's `thinking` field may take (omp `provider/model[:level]`).
 * The role vocabulary is the seven concrete levels: `auto` is a meta level omp
 * decides per turn, so it is not pinnable. The selector vocabulary
 * (`THINKING_LEVELS` in `src/availability.ts`) keeps `auto` so a legacy `:auto`
 * in an existing `config.yml` still splits. */
export type SuffixLevel = "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

export const SUFFIX_LEVELS: Record<SuffixLevel, true> = {
  off: true,
  minimal: true,
  low: true,
  medium: true,
  high: true,
  xhigh: true,
  max: true,
};

/** The effort ladder, lowest first. `off` is the only meta level: it is valid
 * for any model (reasoning off) and sits below every effort. */
export const THINKING_LADDER: readonly SuffixLevel[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

/** Thinking tokens per unit of visible output, by level (coding-agent workload:
 * ~1-2k visible tokens/turn; effort budgets roughly double per step). */
export const THINKING_TOKEN_OVERHEAD: Record<SuffixLevel, number> = {
  off: 0,
  minimal: 0.25,
  low: 0.75,
  medium: 1.5,
  high: 3,
  xhigh: 6,
  max: 12,
};

/** The 3:1 blend assumes output is 1/4 of the token mix; field-typical
 * input:output price ratio is 1:4, so the billed blend is (3ρ+1)/4·p_out and
 * thinking scales only the output share: factor = (3ρ+1+T)/(3ρ+1). Shared with
 * the engine's `blendOutputPrice` (the inverse blend). */
export const IO_PRICE_RATIO = 0.25;

/** Billed-blend multiplier for a role's thinking level (1 for `off`). */
export function thinkingPriceFactor(level: SuffixLevel): number {
  return (1 + 3 * IO_PRICE_RATIO + THINKING_TOKEN_OVERHEAD[level]) / (1 + 3 * IO_PRICE_RATIO);
}

/** The level a model will actually run for a role pinned to `pin`, mirroring
 * omp's `clampThinkingLevelForModel` (the floor rule): the largest level the
 * model advertises at or below the pin, else the model's lowest advertised
 * level. The one pure clamp seam — `thinkingAdjustedPrice`, `selectorFor`, the
 * chain-value builder, `rankRows` and the CLI report all call it, so the price
 * the ranking charges and the level the selector writes cannot disagree.
 *
 * - `pin === "off"` → `off` (a meta level outside omp's effort ladder).
 * - `levels === undefined` (no catalog row) → `reasoning ? pin : "off"` (the
 *   standalone fallback keeps the OR `supports_reasoning` gate).
 * - `levels.length === 0` → `off` (the catalog's empty list is authoritative).
 * - otherwise → the largest advertised level at or below the pin on the ladder;
 *   if none is at or below the pin, the model's lowest advertised level. The
 *   floor rule never escalates above the pin when a lower option exists. */
export function effectiveThinkingLevel(pin: SuffixLevel, levels: readonly string[] | undefined, reasoning: boolean): SuffixLevel {
  if (pin === "off") return "off";
  if (levels === undefined) return reasoning ? pin : "off";
  if (levels.length === 0) return "off";
  const pinIdx = THINKING_LADDER.indexOf(pin);
  let clamped: SuffixLevel | undefined;
  let lowest: SuffixLevel | undefined;
  for (const level of levels) {
    const idx = THINKING_LADDER.indexOf(level as SuffixLevel);
    if (idx === -1) continue;
    if (lowest === undefined || idx < THINKING_LADDER.indexOf(lowest)) lowest = level as SuffixLevel;
    if (idx <= pinIdx && (clamped === undefined || idx > THINKING_LADDER.indexOf(clamped))) clamped = level as SuffixLevel;
  }
  // The largest advertised level at or below the pin, else the model's lowest.
  return clamped ?? lowest ?? "off";
}
