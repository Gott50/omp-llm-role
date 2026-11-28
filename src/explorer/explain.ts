/**
 * Pure explanation layer for the ranking explorer: turns the engine's ranking
 * math into per-model decompositions (raw -> cardinal -> weighted contribution),
 * rank deltas against a baseline, and "what would it take to move up" targets.
 *
 * No I/O: the server (src/explorer/server.ts) owns the HTTP surface and the
 * export write; this module only computes. All ranking math is delegated to
 * src/engine.ts so the numbers on screen are exactly the plugin's numbers.
 *
 * The keyed-catalog availability annotation (`key` on rank rows and the eligible
 * explanation) is a pure overlay computed from an injected `KeyAvailability`
 * value — no I/O here; the caller owns the fetch.
 */

import { assessFocusMetric, type FocusMetricAssessment } from "../agent-create.ts";
import { type KeyAvailability } from "../availability.ts";
import { cachedSourceInfo, sourceForMetric, type SourceDeclaration } from "../benchmark-sources.ts";
import { autoPinApplies, BENCHMARK_CHANCE, blendOutputPrice, blendRoutePool, CAPABILITY_FILL, cardinalMetric, effectiveThinkingLevel, endpointFilteredModel, paretoFrontier, pinnedRoute, rankPaths, rankRole, roleLambda, roleMetricValue, roleRoute, routeEffectivePrice, routeInputPrice, routeOutputPrice, routePassesEndpointFilters, thinkingAdjustedPrice, type BarSelection, type Model, type OpenRouterEndpointRecord, type Ranked, type RoleDef, type SuffixLevel } from "../engine.ts";
import { effectiveProvider, priceBasisFor, providerOrder, providerOrderForRole, requiredCapabilities, thinkingSkipsFor, type PriceSource } from "../provider-priority.ts";
import { KNOWN_METRICS } from "../settings.ts";
import { type TokenProfile } from "../usage-ledger.ts";

/** Human label for a ranked row's price basis (spec #116): the gateway's own
 * blend, a provider's reference price, or the OpenRouter blend used as a proxy
 * when the provider's price is unknown. */
const PRICE_SOURCE_LABEL: Record<PriceSource, string> = {
  openrouter: "OpenRouter price",
  provider: "provider price",
  reference: "reference price",
  "openrouter-proxy": "OpenRouter proxy",
};

// ---------------------------------------------------------------------------
// Metric metadata (the UI's picklists and formula legends)
// ---------------------------------------------------------------------------

export type MetricMeta = {
  label: string;
  kind: "index" | "benchmark" | "throughput" | "price" | "percentile";
  unit: string;
  formula: string;
  anchors: string;
};

const INDEX_ANCHORS = "−20→0, +60→1, unclamped (observed −16..+60)";

/** One entry per KNOWN_METRICS key. The six raw llm-stats benchmark pass rates
 * are sparse (gpqa 62.5%, aime 30.5%, swe_bench 29.0%, arc_agi/terminal_bench/
 * tau_bench ~5-6% of the field) — weight them as differentiators, not gates. */
export const METRIC_META: Record<string, MetricMeta> = {
  general: { label: "General index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  reasoning: { label: "Reasoning index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  math: { label: "Math index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  code: { label: "Code index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  agents: { label: "Agents index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  search: { label: "Search index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  vision: { label: "Vision index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  tool_calling: { label: "Tool-calling index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  long_context: { label: "Long-context index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  index_communication: { label: "Communication index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  index_finance: { label: "Finance index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  index_healthcare: { label: "Healthcare index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  index_legal: { label: "Legal index", kind: "index", unit: "index pts", formula: "(v+20)/80", anchors: INDEX_ANCHORS },
  mrcr: { label: "MRCR v2", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  gpqa: { label: "GPQA", kind: "benchmark", unit: "pass rate", formula: "(v−0.25)/0.75", anchors: "4-way multiple choice, chance 0.25" },
  aime: { label: "AIME 2025", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  swe_bench: { label: "SWE-bench Verified", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  arc_agi: { label: "ARC-AGI v2", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  terminal_bench: { label: "Terminal-Bench", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  tau_bench: { label: "τ-bench (retail)", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  simpleqa_score: { label: "SimpleQA", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  hle_score: { label: "Humanity's Last Exam", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  mmmu_score: { label: "MMMU", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  mmmu_pro_score: { label: "MMMU-Pro", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  mmmlu_score: { label: "MMMLU", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  browsecomp_score: { label: "BrowseComp", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  swe_bench_pro_score: { label: "SWE-bench Pro", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  mcp_atlas_score: { label: "MCP Atlas", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  apex_agents_score: { label: "APEX Agents", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  osworld_score: { label: "OSWorld", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  scicode_score: { label: "SciCode", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  screenspot_pro_score: { label: "ScreenSpot-Pro", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  charxiv_r_score: { label: "CharXiv-R", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  frontiermath_score: { label: "FrontierMath", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  toolathlon_score: { label: "Toolathlon", kind: "benchmark", unit: "pass rate", formula: "raw 0-1", anchors: "chance ≈ 0" },
  website: { label: "Design Arena (website)", kind: "percentile", unit: "percentile", formula: "identity (already 0-1)", anchors: "percentile within the design-covered field; models without Design Arena data get the capability fill 0.195" },
  writing: { label: "WritingBench", kind: "percentile", unit: "score 0-1", formula: "identity (already 0-1)", anchors: "WritingBench normalized score (writing leaderboard); models outside the ranking get the capability fill 0.195" },
  price: { label: "Price", kind: "price", unit: "$/M", formula: "billed blend 3:1 in:out, ×(3ρ+1+T)/(3ρ+1) at the role's thinking level", anchors: "OpenRouter standard route" },
  throughput: { label: "Throughput", kind: "throughput", unit: "tok/s", formula: "ln(v/10)/ln(30)", anchors: "10 tok/s→0, 300 tok/s→1, clamped" },
};

/**
 * Metadata for one metric: the shipped table, or a derived entry for an external
 * benchmark (identity transform, label from the registry's source). The derived
 * entry keeps the explorer's picklists and formula legends registry-driven, so a
 * new metric renders without a second hand-maintained table.
 */
export function metricMeta(metric: string, declared: readonly SourceDeclaration[] = []): MetricMeta {
  const known = METRIC_META[metric];
  if (known) return known;
  const source = sourceForMetric(metric, declared);
  return {
    label: source?.label ?? metric,
    kind: "percentile",
    unit: "score 0-1",
    formula: "identity (already 0-1)",
    anchors: `external benchmark (${metric}); models outside the source get the capability fill ${source?.fill ?? 0}`,
  };
}

/** The metadata table for a metric universe: the shipped entries plus a derived
 * entry for every external metric in `metrics`. */
export function metricMetaFor(metrics: readonly string[], declared: readonly SourceDeclaration[] = []): Record<string, MetricMeta> {
  const out: Record<string, MetricMeta> = { ...METRIC_META };
  for (const metric of metrics) if (!(metric in out)) out[metric] = metricMeta(metric, declared);
  return out;
}

/** A role's focus metrics: the weighted benchmarks (kind `benchmark`/`percentile`),
 * i.e. the metrics a role was ranked on beyond the index/price/throughput
 * backbone. Shipped roles weight index metrics, so they carry none. */
export function focusMetricsOf(def: RoleDef, declared: readonly SourceDeclaration[] = []): string[] {
  return Object.keys(def.weights).filter((metric) => {
    const kind = metricMeta(metric, declared).kind;
    return kind === "benchmark" || kind === "percentile";
  });
}

/** Nine-axis assessment of each of a role's focus metrics, over the loaded pool
 * (the same dataset the updater ranks on), with the cached source inputs. */
export function focusAssessments(
  models: readonly Model[],
  def: RoleDef,
  declared: readonly SourceDeclaration[] = [],
): Record<string, FocusMetricAssessment> {
  const out: Record<string, FocusMetricAssessment> = {};
  for (const metric of focusMetricsOf(def, declared)) out[metric] = assessFocusMetric(models, metric, declared, cachedSourceInfo(metric, declared));
  return out;
}

// ---------------------------------------------------------------------------
// Per-task price (display-only)
// ---------------------------------------------------------------------------

/** The per-task price of one model under a role: the role's priced route's input
 * and output prices applied to the role's token profile, with the output term
 * scaled by the role's thinking factor. Display-only — it never feeds the
 * ranking's sort key, `value`, or the explanation's `cost` block. */
export type PerTaskPrice = {
  inputTokens: number;
  outputTokens: number;
  /** the route's input price, $/M (cache-adjusted by the role's cache-hit rate) */
  inputPrice: number;
  /** the route's output price, $/M (derived from the billed blend and the input price) */
  outputPrice: number;
  /** the role's thinking factor (1 for a bare role) */
  thinkingFactor: number;
  /** dollars per task */
  total: number;
};

/** The model's blended input price: the 1/weightPrice²-weighted mean of the
 * routes' cache-adjusted input prices (`routeInputPrice`) — the same weighting
 * `blendRoutePool` uses (the router's sort key), so price each route at its input
 * price and read the blend back. The cache-hit rate must reach this term too, or
 * `p_out` would mix a cache-adjusted billed blend with an unadjusted input price. */
function blendedInputPrice(routes: readonly OpenRouterEndpointRecord[], cacheHitRate: number): number | null {
  const priced = routes.map((r) => ({ ...r, price: routeInputPrice(r, cacheHitRate) }));
  return blendRoutePool(priced, 0).price;
}

/** The per-task price of `model` under `def` for a token profile: `p_in` is the
 * role's priced route's input price (cache-adjusted), `p_out` its output price
 * (the inverse 3:1 blend of the same route, `routeOutputPrice`), and the output
 * term is scaled by the role's thinking factor. When the role prices on the
 * 1/price² blend (`roleRoute` returns null) the model's billed blend and the input
 * blend over the routes that survive the role's endpoint filters stand in — the
 * same pool the ranking prices on, so `p_in` and the billed blend never mix two
 * route pools. `null` when there is no usable route price (absent, never a silent
 * zero). */
export function perTaskPrice(model: Model, def: RoleDef, profile: TokenProfile): PerTaskPrice | null {
  const cacheHitRate = def.cacheHitRate ?? 0;
  // A role with endpoint filters prices on the routes that survive them; a model
  // whose every route fails is ineligible (the ranking drops it), so its per-task
  // price is absent, not the unfiltered blend.
  const em = endpointFilteredModel(model, def.filters, cacheHitRate);
  if (em === null) return null;
  const route = roleRoute(model, def);
  let inputPrice: number | null;
  let outputPrice: number | null;
  if (route !== null) {
    // The role prices this model on one route: that route's own input and output
    // prices, the same pair the billed blend comes from.
    inputPrice = routeInputPrice(route, cacheHitRate);
    outputPrice = routeOutputPrice(route, cacheHitRate);
  } else {
    // The 1/price² blend case: the billed blend `em` is priced on and the input
    // blend over exactly the routes it blended — the endpoint-filtered pool, never
    // the model's full route list (a dropped route's input price belongs to no
    // route's output price).
    const pool = (model.routes ?? []).filter((r) => routePassesEndpointFilters(r, def.filters));
    inputPrice = blendedInputPrice(pool, cacheHitRate);
    outputPrice = inputPrice === null || em.price === null ? null : blendOutputPrice(em.price, inputPrice);
  }
  if (inputPrice === null || outputPrice === null) return null;
  // The same gated factor the ranking applies: `thinkingAdjustedPrice(model, def, 1)`
  // is 1 unless the model actually runs at the role's level, so the per-task price
  // and the row's `priceEff` can never disagree for a non-thinking model.
  const thinkingFactor = thinkingAdjustedPrice(model, def, 1);
  const total = (profile.inputTokens * inputPrice + profile.outputTokens * outputPrice * thinkingFactor) / 1e6;
  return { inputTokens: profile.inputTokens, outputTokens: profile.outputTokens, inputPrice, outputPrice, thinkingFactor, total };
}

// ---------------------------------------------------------------------------
// Rank rows (table data with baseline deltas)
// ---------------------------------------------------------------------------

export type RankRow = {
  id: string;
  /** the serving path (`openrouter@<slug>` or a provider id) for an unmerged
   * row, or null for a merged row (one row per model). */
  path: string | null;
  /** the OpenRouter route slug for an unmerged route row, else null. */
  routeSlug: string | null;
  /** the merged row's value for the same model (the unmerged row's delta vs the
   * merged view), or null for a merged row. */
  mergedValue: number | null;
  name: string;
  org: string;
  price: number | null;
  /** the price the ranking penalized: billed blend × the role's thinking factor
   * when the model supports thinking; equals `price` for bare/off roles */
  priceEff: number;
  throughput: number | null;
  context: number | null;
  multimodal: boolean;
  value: number;
  q: number;
  parts: Record<string, number>;
  /** weighted non-price metrics whose raw value is null (they contribute 0) */
  missing: string[];
  /** keyed-catalog availability overlay: whether the user's OpenRouter key can
   * run this model. Orthogonal to `missing` (weighted metrics with no value) and
   * to the eligibility gates `rankRole` applies; `"unknown"` when the keyed
   * catalog is inactive or the model is in neither catalog. */
  key: "usable" | "blocked" | "unknown";
  frontier: boolean;
  rank: number;
  baselineRank: number | null;
  /** baselineRank − rank; positive = moved up */
  delta: number | null;
  /** dollars per task under the role's token profile, or null when no profile
   * was supplied or the model has no usable route price. Display-only. */
  perTask: number | null;
  /** whether the `cheapest` selection's bar excludes this model (its `q` is
   * under the bar). Always false in `value` mode, which has no bar. */
  excludedByBar: boolean;
  /** the model's effective provider (spec #116): the first prioritized provider
   * that offers it, else `openrouter`. */
  provider: string;
  /** the effective (clamped) thinking level this row is priced at: the role's
   * pin clamped to the model's advertised range (`effectiveThinkingLevel`), or
   * `off` for a non-thinking model. `off` for a bare role too (no pin). */
  thinking: SuffixLevel;
  /** where `priceEff` came from: the gateway blend, a provider reference price,
   * or the OpenRouter blend as a labelled proxy. */
  priceSource: PriceSource;
  /** the soft provider preference for this row's effective provider (0 when the
   * provider is not listed or is `openrouter`). Never folded into `value`. */
  providerBonus: number;
  /** the honest value delta of the effective provider's price basis vs the
   * OpenRouter blend (`−λ·(priceEff − openRouterPriceEff)`), or null when the
   * effective provider is `openrouter` or either price is missing. The table's
   * provider cell renders it compactly. */
  providerDelta: number | null;
};

/** The honest value delta of a non-OpenRouter provider's price basis vs the
 * OpenRouter blend: `−λ·(priceEff − openRouterPriceEff)`, where the OpenRouter
 * reference is the model's own blend at the role's thinking level. Null when the
 * effective provider is `openrouter` or either price is missing. The math is
 * unchanged — this only explains the rank the honest `value` already reflects. */
export function providerValueDelta(model: Model, def: RoleDef, priceEff: number, provider: string): number | null {
  if (provider === "openrouter") return null;
  if (model.price == null) return null;
  const orPrice = thinkingAdjustedPrice(model, def, model.price);
  return -roleLambda(def) * (priceEff - orPrice);
}

/** The availability overlay verdict for one model id: `"usable"` when the keyed
 * catalog allows it, `"blocked"` when the public catalog has it but the keyed
 * one does not, `"unknown"` when the keyed catalog is inactive or the model is
 * in neither catalog. Pure; no I/O. */
function keyVerdict(availability: KeyAvailability | undefined, id: string): "usable" | "blocked" | "unknown" {
  if (availability?.active !== true) return "unknown";
  if (availability.allowed.has(id)) return "usable";
  if (availability.blocked.has(id)) return "blocked";
  return "unknown";
}

/** Rank `models` under `def`, annotating each row with its rank delta against
 * `baseline` (the effective role's ranking, i.e. what the plugin does today) and
 * its keyed-catalog availability overlay. Ranking order, deltas, and every other
 * field are unaffected by `availability` or `profile`; `profile` only fills the
 * display-only `perTask` column.
 *
 * `bar` is the `cheapest` selection's bar over the same ranking (the caller
 * computes it with `barSelection`); it only fills `excludedByBar`. `null`/absent
 * (the `value` mode, which has no bar) flags no row. */
export function rankRows(def: RoleDef, models: Model[], baseline: Ranked[], availability?: KeyAvailability, profile?: TokenProfile | null, bar?: BarSelection | null): RankRow[] {
  const ranked = rankRole(def, models);
  const frontier = paretoFrontier(ranked);
  const baselineRank = new Map<string, number>();
  baseline.forEach((r, i) => baselineRank.set(r.model.id, i + 1));
  const weightedNonPrice = Object.keys(def.weights).filter((k) => k !== "price");
  const good = bar == null ? null : new Set(bar.good.map((g) => g.model.id));
  return ranked.map((r, i) => {
    const rank = i + 1;
    const b = baselineRank.get(r.model.id) ?? null;
    return {
      id: r.model.id,
      path: null,
      routeSlug: null,
      mergedValue: null,
      name: r.model.name,
      org: r.model.org,
      price: r.model.price,
      priceEff: r.priceEff,
      throughput: roleMetricValue(r.model, "throughput", roleRoute(r.model, def)),
      context: r.model.context,
      multimodal: r.model.multimodal,
      value: r.value,
      q: r.q,
      parts: r.parts,
      missing: weightedNonPrice.filter((k) => r.model.metrics[k] == null),
      key: keyVerdict(availability, r.model.id),
      frontier: frontier.has(r.model.id),
      rank,
      baselineRank: b,
      delta: b == null ? null : b - rank,
      // A non-OpenRouter provider's offer carries only the 3:1 blend, not the
      // input/output split the per-task price needs, so the column is absent.
      perTask: profile == null || r.provider !== "openrouter" ? null : perTaskPrice(r.model, def, profile)?.total ?? null,
      excludedByBar: good !== null && !good.has(r.model.id),
      provider: r.provider,
      // The same provider-scoped level list `rankRole` priced on: a
      // non-OpenRouter provider's own offer, never another provider's.
      thinking:
        def.thinking === undefined
          ? "off"
          : effectiveThinkingLevel(def.thinking, r.provider === "openrouter" ? r.model.thinkingLevels : r.model.providerOffers?.[r.provider]?.thinking, r.model.thinking),
      priceSource: r.priceSource,
      providerBonus: r.providerBonus,
      providerDelta: providerValueDelta(r.model, def, r.priceEff, r.provider),
    };
  });
}

/** The unmerged ranking: one row per (model, serving path), with the same
 * annotations `rankRows` adds. `q` is recomputed per path (the engine's
 * `rankPaths`), so the same model on two paths can have different `q` and
 * `value`. The frontier is computed over the path rows (a path is dominated
 * when another path is both cheaper and at least as good). */
export function rankPathRows(def: RoleDef, models: Model[], baseline: Ranked[], availability?: KeyAvailability, profile?: TokenProfile | null, bar?: BarSelection | null): RankRow[] {
  const paths = rankPaths(def, models);
  const baselineRank = new Map<string, number>();
  const baselineValue = new Map<string, number>();
  baseline.forEach((r, i) => {
    baselineRank.set(r.model.id, i + 1);
    baselineValue.set(r.model.id, r.value);
  });
  const weightedNonPrice = Object.keys(def.weights).filter((k) => k !== "price");
  const good = bar == null ? null : new Set(bar.good.map((g) => g.model.id));
  const frontier = new Set<string>();
  for (const a of paths) {
    const dominated = paths.some((b) => b !== a && b.priceEff <= a.priceEff && b.q >= a.q && (b.priceEff < a.priceEff || b.q > a.q));
    if (!dominated) frontier.add(`${a.model.id}\u0000${a.path}`);
  }
  return paths.map((p, i) => {
    const rank = i + 1;
    const b = baselineRank.get(p.model.id) ?? null;
    return {
      id: p.model.id,
      path: p.path,
      routeSlug: p.routeSlug,
      mergedValue: baselineValue.get(p.model.id) ?? null,
      name: p.model.name,
      org: p.model.org,
      price: p.model.price,
      priceEff: p.priceEff,
      throughput: p.throughput,
      context: p.model.context,
      multimodal: p.model.multimodal,
      value: p.value,
      q: p.q,
      parts: p.parts,
      missing: weightedNonPrice.filter((k) => p.model.metrics[k] == null),
      key: keyVerdict(availability, p.model.id),
      frontier: frontier.has(`${p.model.id}\u0000${p.path}`),
      rank,
      baselineRank: b,
      delta: b == null ? null : b - rank,
      perTask: profile == null || p.provider !== "openrouter" ? null : perTaskPrice(p.model, def, profile)?.total ?? null,
      excludedByBar: good !== null && !good.has(p.model.id),
      provider: p.provider,
      thinking: p.thinking,
      priceSource: p.priceSource,
      providerBonus: p.providerBonus,
      providerDelta: providerValueDelta(p.model, def, p.priceEff, p.provider),
    };
  });
}

/** The per-path explanation (issue #137): the clicked serving path's price
 * basis, throughput source, q and value, plus the delta against the merged row
 * for the same model. */
export type PathExplanation =
  | { eligible: false; reasons: string[] }
  | {
      eligible: true;
      model: { id: string; name: string; org: string };
      path: string;
      provider: string;
      routeSlug: string | null;
      priceEff: number;
      priceSource: PriceSource;
      throughput: number | null;
      throughputSource: "route-p50" | "openrouter-blend";
      q: number;
      value: number;
      mergedValue: number | null;
      valueDelta: number | null;
      thinking: SuffixLevel;
    };

/** Explain one serving path of a model: the unmerged row's own price basis,
 * throughput source and q, with the delta against the merged row. */
export function explainPath(def: RoleDef, models: Model[], modelId: string, path: string, availability?: KeyAvailability): PathExplanation {
  const rows = rankPathRows(def, models, rankRole(def, models), availability);
  const row = rows.find((r) => r.id === modelId && r.path === path);
  if (row === undefined) return { eligible: false, reasons: [`no serving path "${path}" for ${modelId}`] };
  return {
    eligible: true,
    model: { id: row.id, name: row.name, org: row.org },
    path: row.path as string,
    provider: row.provider,
    routeSlug: row.routeSlug,
    priceEff: row.priceEff,
    priceSource: row.priceSource,
    throughput: row.throughput,
    throughputSource: row.routeSlug !== null ? "route-p50" : "openrouter-blend",
    q: row.q,
    value: row.value,
    mergedValue: row.mergedValue,
    valueDelta: row.mergedValue === null ? null : row.value - row.mergedValue,
    thinking: row.thinking,
  };
}

// ---------------------------------------------------------------------------
// Inverse cardinal transform (for "what would it take" targets)
// ---------------------------------------------------------------------------

/** Inverse of `cardinalMetric` for the weightable metrics. Returns null when the
 * target is unreachable because the forward transform clamps (throughput). */
export function inverseCardinal(metric: string, t: number): number | null {
  const kind = METRIC_META[metric]?.kind;
  if (kind === "index") return t * 80 - 20;
  if (kind === "throughput") {
    if (t < 0 || t > 1) return null; // forward clamps to [0,1]; outside is unreachable
    return 10 * 30 ** t;
  }
  const chance = BENCHMARK_CHANCE[metric];
  if (chance !== undefined) return t * (1 - chance) + chance;
  return t; // benchmark (mrcr), percentile (website) and price: identity
}

// ---------------------------------------------------------------------------
// Per-model explanation
// ---------------------------------------------------------------------------

export type Contribution = {
  metric: string;
  raw: number | null;
  t: number | null;
  weight: number;
  renormWeight: number;
  contribution: number;
  shareOfQ: number;
  /** Note when the value is a capability fill rather than a measurement (Design
   * Arena `website` with no board data, `writing` outside the WritingBench
   * ranking); null when the value is measured. */
  fillNote: string | null;
};

export type Closing = {
  metric: string;
  raw: number | null;
  targetT: number;
  targetRaw: number | null;
  deltaRaw: number | null;
  note?: string;
};

export type Explanation =
  | { eligible: false; reasons: string[] }
  | {
      eligible: true;
      model: { id: string; name: string; org: string };
      /** keyed-catalog availability overlay (see `RankRow.key`) */
      key: "usable" | "blocked" | "unknown";
      /** why the overlay reads as it does: the injected availability reason, or
       * `"unavailable"` when no availability value was supplied */
      keyReason: KeyAvailability["reason"];
      rank: number;
      total: number;
      value: number;
      q: number;
      priceEff: number;
      /** true when the model was priced on the soft best route (the
       * `preferOwnProvider` preference, no hard pin) rather than the 1/price²
       * blend — the panel shows WHY the price is what it is. */
      ownProvider: boolean;
      /** the automatic pin's candidate: the model's best route's provider slug —
       * the first route the updater's walk tries — when the role prefers a bound
       * route and carries no manual pin, else null. The probe can skip to a later
       * route or drop the pin, so this is the candidate, not the written pin.
       * Read-only in the UI; a manual `providerPin` overrides it. */
      autoPin: string | null;
      /** the model's effective provider (spec #116): the first prioritized
       * provider that offers it, else `openrouter`. */
      provider: string;
      /** where `priceEff` came from (see `RankRow.priceSource`). */
      priceSource: PriceSource;
      /** the soft provider preference for the effective provider. Applied in the
       * selection comparison only — never in `value`, `q` or `cost`. */
      providerBonus: number;
      /** the provider line the panel renders, e.g. `flocta (reference price)`. */
      providerLine: string;
      /** the provider-preference line, e.g. `+0.05 (selection only, not in value)`. */
      providerPreferenceLine: string;
      /** one line per non-OpenRouter provider the thinking gate skipped (issue
       * #135), e.g. `provider skipped: flocta would run off instead of medium
       * (catalog advertises no thinking levels — fix the provider's models.yml)`.
       * Empty when no provider was skipped. */
      providerSkips: string[];
      /** the honest value delta of the effective provider's price basis vs the
       * OpenRouter blend (issue #136): the two thinking-adjusted prices and
       * `valueDelta = −λ·(providerPrice − openRouterPrice)`. Null when the
       * effective provider is `openrouter` or either price is missing. */
      providerDelta: { providerPrice: number; openRouterPrice: number; valueDelta: number } | null;
      role: { name: string; lambda: number; derivedLambda: number; wPrice: number; qW: number; thinking: SuffixLevel | undefined; effectiveThinking: SuffixLevel | undefined; cacheHitRate: number };
      contributions: Contribution[];
      cost: { priceEff: number; billedPrice: number; lambda: number; penalty: number; q: number; value: number };
      /** the per-task price breakdown under the role's token profile, or null
       * when no profile was supplied or the model has no usable route price.
       * Display-only — never part of `cost` or the ranking. */
      perTask: PerTaskPrice | null;
      gapAbove: number | null;
      gapToTop: number;
      above: { id: string; name: string; value: number } | null;
      closing: Closing[];
      dominators: Array<{ id: string; name: string; priceEff: number; q: number }>;
    };

/** Full decomposition of one model's rank for a role, or the eligibility gates it
 * failed (same gates `rankRole` applies, listed in the same order). The eligible
 * branch also carries the keyed-catalog availability overlay (`key`/`keyReason`)
 * and, when a token `profile` is supplied, the display-only per-task price. */
export function explainModel(def: RoleDef, models: Model[], modelId: string, roleName = "", availability?: KeyAvailability, profile?: TokenProfile | null): Explanation {
  const model = models.find((m) => m.id === modelId);
  if (!model) return { eligible: false, reasons: ["model not found in today's dataset"] };

  const reasons: string[] = [];
  // A pinned role prices and gates on the model's matching route (mirrors rankRole).
  const pinRoute = pinnedRoute(model, def.providerPin);
  // A role with endpoint filters is priced on the blend over the routes that survive
  // them, with its cache-hit rate blended into each route's billed price: `em` is the
  // model with that effective price/throughput, or null when no route survives.
  const cacheHitRate = def.cacheHitRate ?? 0;
  const em = endpointFilteredModel(model, def.filters, cacheHitRate);
  const eff = em ?? model;
  // Provider priority (mirrors rankRole): the effective provider, its price
  // basis, its thinking levels, and the route. A non-OpenRouter provider IS the
  // route, so it carries no pin and no soft best-route basis.
  const order = providerOrder(def.providerPriority ?? []);
  // The role's required input modalities narrow the order (mirrors rankRole): a
  // provider whose own row cannot serve them is not this role's provider.
  const roleOrder = providerOrderForRole(eff, order, requiredCapabilities(def.filters), def.thinking);
  // The providers the thinking gate skipped (issue #135): each would run the
  // role at a level strictly below the model's OpenRouter level.
  const thinkingSkips = thinkingSkipsFor(eff, order, requiredCapabilities(def.filters), def.thinking);
  const provider = effectiveProvider(eff, roleOrder);
  const basis = priceBasisFor(eff, roleOrder, eff.price);
  const levels = provider === "openrouter" ? eff.thinkingLevels : eff.providerOffers?.[provider]?.thinking;
  // Soft best-route preference (mirrors rankRole): with no hard pin, a role that
  // prefers a bound route is priced on the model's best route by the role's own
  // value, else on the blend. Never a gate — a model with no candidate route keeps
  // the blend. A non-OpenRouter provider is the route, so it has no route basis.
  const route = provider === "openrouter" ? roleRoute(model, def) : null;
  // The model is priced on the soft best route (not a hard pin, not the blend).
  const ownProvider = provider === "openrouter" && pinRoute === null && route !== null;
  // The automatic pin's CANDIDATE route: the model's best route's slug — the
  // first route the updater's walk tries — only when the role prefers a bound
  // route and carries no manual pin. The updater probes that candidate and can
  // pin a later route (or drop the pin entirely), so this is what the walk tries
  // first, not a promise of the written pin. Reuses the already-computed `route`
  // (the same best route) instead of recomputing it. A non-OpenRouter provider
  // writes no pin, so it has no candidate.
  const autoPin = provider === "openrouter" && autoPinApplies(def) ? route?.providerSlug ?? null : null;
  const missingRequired = def.required.filter((k) => roleMetricValue(eff, k, pinRoute, cacheHitRate, basis.price) == null);
  if (missingRequired.length > 0) reasons.push(`missing required metric(s): ${missingRequired.join(", ")}`);
  if (def.filters?.image && !model.multimodal) reasons.push("role requires image input; model is text-only");
  // Every provider row is text-only (or the model prevents the gateway arm):
  // nothing serving this model can take an image, so the role cannot use it.
  if (def.filters?.image && model.multimodal && roleOrder.length === 0) reasons.push("no provider serving this model accepts image input");
  if (def.providerPin !== undefined && pinRoute === null) reasons.push("no route matches the role's provider pin");
  if (em === null) reasons.push("no standard-tier route satisfies the role's endpoint filters");
  if (basis.price == null) reasons.push("no usable price (no OpenRouter route and no provider price)");
  // maxPriceUsdPerM caps the model's own price basis, never the soft best-route
  // basis (mirrors rankRole): with no hard pin the gate uses the blend price, so
  // the soft basis cannot change eligibility; a hard pin gates its route price.
  const cap = def.filters?.maxPriceUsdPerM ?? 0;
  if (cap > 0) {
    const capBase = pinRoute !== null ? routeEffectivePrice(pinRoute, cacheHitRate) : basis.price;
    if (capBase != null && thinkingAdjustedPrice(eff, def, capBase, levels) > cap) reasons.push(`price exceeds the role's maxPriceUsdPerM cap (${cap})`);
  }
  if (reasons.length > 0) return { eligible: false, reasons };

  const ranked = rankRole(def, models);
  const idx = ranked.findIndex((r) => r.model.id === modelId);
  const self = ranked[idx];
  const rank = idx + 1;
  const total = ranked.length;

  const wPrice = def.weights.price ?? 0;
  const qW = 1 - wPrice;
  const derivedLambda = roleLambda({ ...def, lambda: undefined });
  const lambda = roleLambda(def);

  const contributions: Contribution[] = [];
  for (const [metric, w] of Object.entries(def.weights)) {
    if (metric === "price") continue; // cost enters as the λ·$ penalty, not the blend
    const stored = roleMetricValue(eff, metric, route, cacheHitRate) ?? null;
    // Mirror rankRole: a sparse capability metric with no data scores at
    // CAPABILITY_FILL *as a cardinal value* (no transform), not 0 — otherwise
    // the parts would not sum to q.
    const fill = stored == null ? CAPABILITY_FILL[metric] : undefined;
    const t = stored != null ? cardinalMetric(metric, stored) : (fill ?? null);
    const renormWeight = w / qW;
    const contribution = t == null ? 0 : renormWeight * t;
    let fillNote: string | null = null;
    if (metric === "website" && model.designElo == null) fillNote = "no Design Arena data → capability fill 0.195";
    else if (metric === "writing" && model.writingBench == null) fillNote = "outside the WritingBench ranking → capability fill 0.195";
    else if (fill !== undefined) fillNote = `${metric} not measured → capability fill ${fill}`;
    contributions.push({
      metric,
      raw: stored ?? fill ?? null,
      t,
      weight: w,
      renormWeight,
      contribution,
      shareOfQ: self.q > 0 ? contribution / self.q : 0,
      fillNote,
    });
  }
  contributions.sort((a, b) => {
    // Capability-filled metrics have no measured value to tune, so they stay last.
    if ((a.fillNote != null) !== (b.fillNote != null)) return a.fillNote != null ? 1 : -1;
    return b.contribution - a.contribution;
  });

  const gapAbove = rank === 1 ? null : ranked[idx - 1].value - self.value;
  const gapToTop = ranked[0].value - self.value;
  const above = rank === 1 ? null : { id: ranked[idx - 1].model.id, name: ranked[idx - 1].model.name, value: ranked[idx - 1].value };

  const closing: Closing[] = [];
  if (gapAbove != null) {
    for (const c of contributions) {
      if (c.raw == null || c.t == null || c.fillNote != null) continue; // a filled score is not tunable
      const targetT = c.t + gapAbove / c.renormWeight;
      const targetRaw = inverseCardinal(c.metric, targetT);
      const deltaRaw = targetRaw == null ? null : targetRaw - c.raw;
      let note: string | undefined;
      if (targetRaw == null) note = "unreachable — throughput clamps at 300 tok/s";
      else if (METRIC_META[c.metric]?.kind === "index" && targetRaw > 60) note = "extrapolates past the +60 anchor";
      else if (METRIC_META[c.metric]?.kind === "benchmark" && targetRaw > 1) note = "unreachable — pass rate cannot exceed 1";
      else if (METRIC_META[c.metric]?.kind === "percentile" && targetRaw > 1) note = "unreachable — percentile cannot exceed 1";
      closing.push(note ? { metric: c.metric, raw: c.raw, targetT, targetRaw, deltaRaw, note } : { metric: c.metric, raw: c.raw, targetT, targetRaw, deltaRaw });
    }
    if (lambda > 0) {
      const targetPrice = self.priceEff - gapAbove / lambda;
      const note = targetPrice < 0 ? "unreachable — price cannot go below $0" : undefined;
      closing.push(
        note
          ? { metric: "price", raw: self.priceEff, targetT: targetPrice, targetRaw: targetPrice, deltaRaw: targetPrice - self.priceEff, note }
          : { metric: "price", raw: self.priceEff, targetT: targetPrice, targetRaw: targetPrice, deltaRaw: targetPrice - self.priceEff },
      );
    }
  }

  const dominators = ranked
    .filter(
      (r) =>
        r.model.id !== modelId &&
        r.priceEff <= self.priceEff &&
        r.q >= self.q &&
        (r.priceEff < self.priceEff || r.q > self.q),
    )
    .sort((a, b) => a.priceEff - b.priceEff)
    .slice(0, 3)
    .map((r) => ({ id: r.model.id, name: r.model.name, priceEff: r.priceEff, q: r.q }));

  // The honest value delta of the effective provider's price basis vs the
  // OpenRouter blend (issue #136). Null for the gateway itself or a missing
  // price; the math is unchanged, this only explains the rank.
  const orPrice = eff.price == null ? null : thinkingAdjustedPrice(eff, def, eff.price);
  const providerDelta =
    self.provider !== "openrouter" && orPrice != null
      ? { providerPrice: self.priceEff, openRouterPrice: orPrice, valueDelta: -lambda * (self.priceEff - orPrice) }
      : null;

  return {
    eligible: true,
    model: { id: model.id, name: model.name, org: model.org },
    key: keyVerdict(availability, model.id),
    keyReason: availability?.reason ?? "unavailable",
    rank,
    total,
    value: self.value,
    q: self.q,
    priceEff: self.priceEff,
    ownProvider,
    autoPin,
    provider: self.provider,
    priceSource: self.priceSource,
    providerBonus: self.providerBonus,
    providerLine: `${self.provider} (${PRICE_SOURCE_LABEL[self.priceSource]})`,
    providerPreferenceLine: `${self.providerBonus > 0 ? "+" : ""}${self.providerBonus} (selection only, not in value)`,
    providerSkips: thinkingSkips.map(
      (s) => `provider skipped: ${s.provider} would run ${s.level} instead of ${s.orLevel}${s.noLevels ? " (catalog advertises no thinking levels — fix the provider's models.yml)" : ""}`,
    ),
    providerDelta,
    role: { name: roleName, lambda, derivedLambda, wPrice, qW, thinking: def.thinking, effectiveThinking: def.thinking === undefined ? undefined : effectiveThinkingLevel(def.thinking, levels, model.thinking), cacheHitRate },
    contributions,
    cost: { priceEff: self.priceEff, billedPrice: route !== null ? routeEffectivePrice(route, cacheHitRate) ?? basis.price : basis.price, lambda, penalty: lambda * self.priceEff, q: self.q, value: self.value },
    // The per-task price needs the input/output split, which a non-OpenRouter
    // provider's offer does not carry (only the 3:1 blend), so it is absent
    // rather than invented.
    perTask: profile == null || provider !== "openrouter" ? null : perTaskPrice(model, def, profile),
    gapAbove,
    gapToTop,
    above,
    closing,
    dominators,
  };
}

// ---------------------------------------------------------------------------
// Metric universe
// ---------------------------------------------------------------------------

/** The metric universe the UI may weight: the shipped keys plus any external
 * metric present in the resolved roles' weights (exactly what the validator
 * accepts). */
export function weightableMetrics(extra: readonly string[] = []): string[] {
  return [...Object.keys(KNOWN_METRICS), ...extra.filter((metric) => !(metric in KNOWN_METRICS))];
}
