/**
 * Ranking engine for the omp model roles: fetches the llm-stats.com
 * leaderboard, enriches it with OpenRouter per-endpoint p50 throughput and
 * pricing, and computes per-role value rankings: a cardinal quality composite q
 * minus a λ·($/M) cost penalty, with fixed-anchor metric transforms.
 *
 * Data sources:
 *   Quality: https://llm-stats.com/leaderboards/llm-leaderboard — the page
 *   server-renders its dataset into the Next.js RSC flight payload
 *   (`self.__next_f.push([1,"..."])` chunks ending in an `initialData: [...]`
 *   array). There is no public JSON API, so we extract that array.
 *   Throughput + price: OpenRouter per-endpoint p50 (last 30m routed traffic)
 *   and per-endpoint pricing — the sole sources; models without OpenRouter
 *   data are not ranked.
 *
 * Both datasets are cached daily (UTC) next to this module's repo root; the
 * cache is reused while from the current UTC day. Callers:
 *   - src/cli/llm-role-rank.ts (CLI report)
 *   - src/updater.ts    (plugin actuator)
 *
 * Dual-runtime rule: only `node:` builtins + global fetch; relative imports
 * with explicit `.ts` extensions (runs under Node type-stripping and Bun).
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { applyBenchmarkScores, loadBenchmarkScores, loadDeclaredSources, normalizeDesignId, parseWritingEvidence, sourceForMetric } from "./benchmark-sources.ts";
import {
  effectiveProvider,
  priceBasisFor,
  providerBonusFor,
  providerOrder,
  providerOrderForRole,
  modelSupportsCapability,
  requiredCapabilities,
  type PriceSource,
  type ProviderOffer,
} from "./provider-priority.ts";
import { effectiveThinkingLevel, IO_PRICE_RATIO, SUFFIX_LEVELS, THINKING_LADDER, THINKING_TOKEN_OVERHEAD, thinkingPriceFactor, type SuffixLevel } from "./thinking.ts";

const DEFAULT_URL = "https://llm-stats.com/leaderboards/llm-leaderboard";
// Caches resolve against the repo root (this module lives in <repo>/src), never
// against cwd: the plugin runs with arbitrary cwd inside omp, while the CLI
// keeps using the same root-level cache files as before the extraction.
const ENGINE_DIR = dirname(fileURLToPath(import.meta.url)); // <repo>/src
const REPO_ROOT = dirname(ENGINE_DIR); // <repo>
/** Daily UTC caches live in one gitignored dir, not scattered at the repo root. */
const CACHE_DIR = join(REPO_ROOT, "cache");
const CACHE_PATH = join(CACHE_DIR, "llm-stats-fetched-rankings.json");
const OPENROUTER_CACHE_PATH = join(CACHE_DIR, "openrouter-fetched-data.json");
const OPENROUTER_FIND_URL =
  "https://openrouter.ai/api/frontend/v1/models/find?active=true&fmt=cards&order=top-weekly";
const OPENROUTER_ENDPOINTS_CACHE_PATH = join(CACHE_DIR, "openrouter-endpoints-fetched-data.json");
/** Model pages are ~1-2 MB of RSC flight each; fetched with a small worker pool. */
const OPENROUTER_PAGE_CONCURRENCY = 8;
const DESIGN_ARENA_CACHE_PATH = join(CACHE_DIR, "designarena-fetched-data.json");
const DESIGN_ARENA_URL = "https://www.designarena.ai/api/leaderboard";
/** Minimum battles for an endpoint Elo to be trusted over the OR mirror's snapshot. */
const DESIGN_MIN_BATTLES = 300;
/** Fill for sparse capability metrics, keyed by metric name. A model missing one of
 * these metrics is scored at the fill instead of 0, so absence is not a coverage
 * penalty; `rankRole` applies it untransformed (the fill is already a cardinal value)
 * and `explainModel` mirrors that branch. The scalar is the percentile implied by the
 * *capability* cohort's uncovered-mean general index (29.8 vs covered 38.2) — a STATED
 * ASSUMPTION, not a per-metric calibration: the `writing` cohort is stronger, not
 * weaker (19.8 covered vs 22.2 uncovered ⇒ ≈0.513 on the same construction), so this
 * shared constant deliberately understates an unmeasured model's writing. It is kept
 * conservative because 15 self-reported rows cannot calibrate a per-metric fill.
 * Metrics not listed here keep the 0-fill (a missing value contributes nothing). */
export const CAPABILITY_FILL: Record<string, number> = { website: 0.195, long_context: 0.195, writing: 0.195 };
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type LlmStatsRow = {
  model_id: string;
  name: string;
  organization: string;
  organization_id: string;
  context: number | null;
  release_date: string | null;
  multimodal: boolean | null;
  license: string | null;
  input_price: number | null; // $/M input tokens
  output_price: number | null; // $/M output tokens
  throughput: number | null; // output tok/s
  latency: number | null;
  // Index scores (0-100)
  index_general: number | null;
  index_reasoning: number | null;
  index_math: number | null;
  index_code: number | null;
  index_agents: number | null;
  index_search: number | null;
  index_vision: number | null;
  index_tool_calling: number | null;
  index_long_context: number | null;
  index_communication: number | null;
  index_finance: number | null;
  index_healthcare: number | null;
  index_legal: number | null;
  // Benchmarks (0-1)
  gpqa_score: number | null;
  aime_2025_score: number | null;
  swe_bench_verified_score: number | null;
  arc_agi_v2_score: number | null;
  mrcr_v2_score: number | null;
  terminal_bench_score: number | null;
  tau_bench_retail_score: number | null;
  simpleqa_score: number | null;
  hle_score: number | null;
  mmmu_score: number | null;
  mmmu_pro_score: number | null;
  mmmlu_score: number | null;
  browsecomp_score: number | null;
  swe_bench_pro_score: number | null;
  mcp_atlas_score: number | null;
  apex_agents_score: number | null;
  osworld_score: number | null;
  scicode_score: number | null;
  screenspot_pro_score: number | null;
  charxiv_r_score: number | null;
  frontiermath_score: number | null;
  toolathlon_score: number | null;
};

export type Model = {
  id: string;
  name: string;
  org: string;
  orgId: string;
  context: number | null;
  /** llm-stats `release_date` (ISO date), carried for the focus-metric freshness
   * gate; null when the row has no date. */
  releaseDate: string | null;
  multimodal: boolean;
  /** supports reasoning (OpenRouter `supports_reasoning`) — the fallback gate
   * for the role's thinking price factor and the selector suffix at write
   * time; the omp catalog's per-model level list (`thinkingLevels`) wins when
   * present */
  thinking: boolean;
  /** omp catalog `thinking[]` for the joined model (per-model level list), set
   * by `enrichCatalogData` when the catalog is available. Undefined = no
   * catalog data — the ranking falls back to the `supports_reasoning` flag. */
  thinkingLevels?: string[];
  /** omp catalog `input[]` of the model's OpenRouter row (omp's own view of what
   * the gateway accepts), set by `enrichCatalogData`. Undefined = no OpenRouter
   * row — the `multimodal` flag is then the only modality signal. The image gate
   * reads it so a model llm-stats calls multimodal whose OpenRouter row is
   * text-only cannot be routed an image. */
  catalogInput?: string[];
  /** OpenRouter blended $/M (3:1 in:out, standard route); null until enrichment */
  price: number | null;
  /** output tok/s — OpenRouter p50 only; null when OpenRouter has no data */
  throughput: number | null;
  /** Design Arena `models-website` Elo (raw; the OpenRouter `benchmarks[permaslug].da`
   * mirror merged with the keyless designarena.ai endpoint, see `mergeDesignElo`);
   * null when the model has no Design Arena data — `metrics.website` is then
   * imputed, see `applyDesignPercentiles` */
  designElo: number | null;
  /** Design Arena `agents/agon_webapps` Elo (raw, from the designarena.ai
   * endpoint); report context only, never scored. null when the model has no
   * board row. */
  designEloAgents: number | null;
  /** WritingBench normalized score (0–1) from the writing leaderboard's canonical
   * export; null when the model is not in the WritingBench ranking — `metrics.writing`
   * is then capability-filled, see `applyWritingScores`. */
  writingBench: number | null;
  metrics: Record<string, number | null>;
  /** Eligible standard-tier OpenRouter routes (the 1/price² blend pool) with their
   * per-endpoint capability ceilings; set by `applyOpenRouterData`. Undefined when
   * the model has no OpenRouter page data. The role endpoint filters gate on this. */
  routes?: OpenRouterEndpointRecord[];
  /** Per-provider offers of this model (provider id -> offer), attached by the
   * same enrichment step that sets `thinkingLevels` (issue #116). OpenRouter is
   * never a key — the model's own price/throughput are the OpenRouter blend.
   * Undefined when no prioritized provider offers the model. */
  providerOffers?: Record<string, ProviderOffer>;
};

export type RoleDef = {
  description: string;
  /** Shipped-default opt-in gate. `false` drops the role from the resolved set
   * (like `weights: null`), so a role that ships disabled is not ranked and its
   * sources are not fetched until a user override sets `enabled: true`. Absent
   * = enabled. */
  enabled?: boolean;
  /** metric -> weight; metrics are cardinal-normalized with fixed anchors */
  weights: Record<string, number>;
  /** metrics the model must have to be ranked at all for this role */
  required: string[];
  /** schema-capability filters applied before ranking eligibility */
  filters?: {
    image?: boolean;
    /** require every kept route's endpoint to support tools (`supported_parameters`) */
    tools?: boolean;
    /** drop routes whose endpoint `context_length` is below this (tokens); 0 = off */
    minContextTokens?: number;
    /** drop routes whose endpoint `max_completion_tokens` is below this (tokens); 0 = off */
    minOutputTokens?: number;
    /** drop the model when its role-priced blend exceeds this ($/M); 0 = off */
    maxPriceUsdPerM?: number;
    /** soft throughput floor (tok/s); 0/absent = off. A route at or above the
     * floor sorts before a route below it, but is never dropped. */
    preferredMinThroughput?: number;
  };
  /** explicit λ override ($ per quality point); default derives from the price weight */
  lambda?: number;
  /** Per-role model selection rule; overrides the global `selection` (authored-wins). */
  selection?: SelectionMode;
  /** Per-role quality floor for `cheapest` mode; overrides the global `qualityFloor`. */
  qualityFloor?: number;
  /** thinking level appended to the role's selector (`:level`) when the chosen
   * catalog entry supports thinking; absent = bare (session default level).
   * Also scales the price axis for ranking (thinkingPriceFactor). */
  thinking?: SuffixLevel;
  /** Provider slug the role's requests are pinned to (OpenRouter `@<slug>`
   * routing); may be tiered like `deepinfra/fp8`. When set, the role is priced
   * by that route — its billed price and p50 throughput — not the 1/price²
   * blend, and a model with no matching route is ineligible. Absent = OpenRouter
   * default routing (the blend, unchanged). */
  providerPin?: string;
  /** Assumed cache-hit rate (0–1) for the role's input tokens; 0/absent = off. When
   * set, the role's effective input price blends the endpoint's cache-read price and
   * its full input price (`hitRate·cacheRead + (1−hitRate)·input`) before the 3:1
   * blend and the thinking factor — the ranking then reflects a cache-heavy agent
   * loop's invoice, not the sticker price. A route with no cache-read price keeps its
   * full input price. The weight basis stays the listed input price (the router's
   * sort key), so a cheap cache on a lightly-weighted route does not dominate. */
  cacheHitRate?: number;
  /** Opt-in capability flags (`roles.<role>.features.<id>`); expanded by
   * `expandFeatures` before ranking. `true`/`false` overrides the global flag. */
  features?: Record<string, boolean>;
  /** Soft provider preference (issue #40, re-based by #58): price a model on its
   * best route by the role's own value when the role's `providerPinning` feature
   * is on, else the 1/price² blend. Unlike `providerPin` this NEVER drops a model. */
  preferOwnProvider?: boolean;
  /** Locked role: the plugin still ranks it (so it stays in the universe and its
   * sources are fetched) but never rewrites its `modelRoles` selector or fallback
   * chain, and never removes it. Enable/disable still applies. */
  locked?: boolean;
  /** Ordered omp provider ids this role prefers (issue #116); overrides the
   * global `providerPriority` (authored-wins). Empty/absent = OpenRouter only. */
  providerPriority?: string[];
  /** Soft provider preference (0–1) for this role; overrides the global
   * `providerBonus`. Applied in the selection comparison, never in `value`. */
  providerBonus?: number;
};

/** One role's ranking: `q` is the price-free quality composite (parts sum to it),
 * `value = q − λ·priceEff` is the sort key — `priceEff` is the billed blend scaled
 * by the role's thinking factor when the model supports thinking. */
export type Ranked = {
  model: Model;
  value: number;
  q: number;
  priceEff: number;
  parts: Record<string, number>;
  /** Effective provider of the model (issue #116): the first listed provider
   * that offers it, else `openrouter`. */
  provider: string;
  /** Provider preference term for the selection comparison (never in `value`). */
  providerBonus: number;
  /** Where `priceEff` came from: the gateway blend, a provider reference price,
   * or the OpenRouter blend used as a proxy. */
  priceSource: PriceSource;
};

export type RankData = {
  models: Model[];
  fetchedAt: string;
  source: string;
  orMatched: number;
  orPriced: number;
};

// ---------------------------------------------------------------------------
// OpenRouter throughput + price (sole sources)
//
// Two payloads, joined to llm-stats by slug suffix (llm-stats ids are bare):
// - find?fmt=cards: ONE endpoint row per model — the route currently getting the
//   traffic — with its p50 (last 30m routed traffic) and pricing.
// - model pages (https://openrouter.ai/<slug>, RSC flight): EVERY provider route
//   of a model — pricing, service tier, status, and routed-traffic p50 stats.
//
// OpenRouter's default routing is price-based load balancing: a request goes to
// ONE provider, picked among the stable standard-tier routes with probability
// proportional to 1/price² (docs: "select one weighted by inverse square of the
// price"). The router sorts on the INPUT (prompt) price alone — verified against
// Tarun Chitra's "Caching Cheaters on OpenRouter" (64/64 splits, a 1,648-choice
// fit r=1.968); OpenRouter's docs are silent on the basis. The enrichment is
// therefore the expected value over that distribution, weighted by the input
// price: reported price = Σ(1/p_in²)·p_billed / Σ(1/p_in²) (the billed 3:1 blend
// is what a caller pays, so it stays the reported price), throughput =
// Σ(1/p_in²)·t / Σ(1/p_in²) over the routes that have throughput data
// (renormalized — a provider without recent traffic can't contribute).
// flex/priority service tiers are excluded (only the :floor / :nitro variants
// make them eligible), as are degraded routes (status ≠ 0 — they are fallbacks),
// :batch variants, $0 :free tiers and routes with no input price (1/p² blows up
// at 0, and the router cannot score a route without an input price).
// Without page data the pool is the find route(s) alone (a :free variant never
// contributes there either — it is a separate slug default routing never requests);
// the pre-page max-p50/min-price path remains only for pools where no eligible
// route carries throughput.
// These are the only sources used: throughput reflects real routed traffic across
// providers, where llm-stats measures a single provider (the two disagree wildly),
// and OpenRouter pricing is what a caller actually pays on that router.
// ---------------------------------------------------------------------------

type OpenRouterPerf = { p50_latency: number | null; p50_throughput: number | null };

type OpenRouterFindData = {
  models: Array<{ slug: string; supports_reasoning: boolean | null; endpoint: { id: string; model_variant_permaslug: string | null; is_free: boolean | null; status: number | null } | null }>;
  endpoint_perf: Record<string, OpenRouterPerf>;
  /** endpoint id -> blended $/M (3:1 in:out); only endpoints with usable prompt+completion pricing */
  endpoint_price: Record<string, number>;
  /** endpoint id -> input-only $/M (prompt price) — the router's sort key and the 1/price² weight basis;
   * only endpoints with usable prompt pricing */
  endpoint_weight_price: Record<string, number>;
  /** endpoint id -> cache-read input-only $/M (the endpoint's `pricing.input_cache_read`);
   * only endpoints with usable cache-read pricing. A role's cache-hit rate blends this with
   * `endpoint_weight_price` before the 3:1 blend (see `blendRoutePool`). */
  endpoint_cache_read_price: Record<string, number>;
};

/** One provider route from a model page, narrowed: pricing blended to $/M (3:1
 * in:out), throughput/latency from the record's routed-traffic stats.
 * `serviceTier` null = the standard tier (the only tier default routing uses). */
export type OpenRouterEndpointRecord = {
  id: string;
  providerSlug: string;
  serviceTier: string | null;
  status: number;
  free: boolean;
  variant: string;
  /** billed $/M, 3:1 in:out blend — the reported price */
  price: number | null;
  /** input-only $/M (prompt price) — the router's sort key, the 1/price² weight basis */
  weightPrice: number | null;
  /** cache-read input-only $/M (the endpoint's `pricing.input_cache_read`); null when the
   * endpoint reports none — a role's cache-hit rate then uses the full input price
   * (`weightPrice`), so missing data is not a silent discount. */
  cacheReadPrice: number | null;
  tput: number | null;
  latency: number | null;
  /** endpoint `context_length` (tokens); null when the field is absent */
  contextLength: number | null;
  /** endpoint `max_completion_tokens` (tokens); null when the field is absent */
  maxCompletionTokens: number | null;
  /** endpoint `supported_parameters` contains `tools`; null when the field is absent */
  supportsTools: boolean | null;
};

/** OR slug -> its provider routes, from the model pages. */
export type OpenRouterEndpointPages = Record<string, OpenRouterEndpointRecord[]>;

export type OrEnrichment = { tput: number; latency: number | null; price: number | null; thinking: boolean; routes: OpenRouterEndpointRecord[] };

/** The route's input (prompt) $/M under an assumed cache-hit rate: the input term
 * `routeEffectivePrice` blends into the billed price. A hit rate `h` blends the
 * cache-read input in, `h·cacheRead + (1−h)·input`; with `h = 0` or no cache-read
 * price this is the listed input price, and a route with no input price has none —
 * missing data keeps the full input price, never a silent discount. The single
 * accessor for the input term: the billed blend, the output-price inverse
 * (`routeOutputPrice`) and the explorer's per-task price all read it. */
export function routeInputPrice(route: OpenRouterEndpointRecord, cacheHitRate = 0): number | null {
  if (route.weightPrice == null) return null;
  if (cacheHitRate <= 0 || route.cacheReadPrice == null) return route.weightPrice;
  return cacheHitRate * route.cacheReadPrice + (1 - cacheHitRate) * route.weightPrice;
}

/** The effective billed $/M of one route under an assumed cache-hit rate. The route's
 * billed 3:1 price is `price = (3·input + output)/4` on the listed input price; a hit
 * rate `h` blends the cache-read input into the input term,
 * `effInput = h·cacheRead + (1−h)·input`, so `billed = price + 3·(effInput − input)/4`
 * (the output term is unchanged). With `h = 0`, no cache-read price, or no input price
 * this is the route's listed `price` — missing data keeps the full input price, never a
 * silent discount. Shared by the blend (`blendRoutePool`), the pin path (`rankRole`) and
 * `roleMetricValue`; the input term itself is `routeInputPrice`. */
export function routeEffectivePrice(route: OpenRouterEndpointRecord, cacheHitRate = 0): number | null {
  if (route.price == null) return null;
  if (cacheHitRate <= 0 || route.cacheReadPrice == null || route.weightPrice == null) return route.price;
  const input = route.weightPrice;
  const effInput = routeInputPrice(route, cacheHitRate) as number;
  return route.price + (3 * (effInput - input)) / 4;
}

/** The output (completion) $/M implied by a billed 3:1 blend and the input price
 * behind it: the inverse of `billed = IO_PRICE_RATIO·(3·input + output)`, i.e.
 * `output = billed/IO_PRICE_RATIO − (1−IO_PRICE_RATIO)/IO_PRICE_RATIO · input`.
 * The 3:1 ratio lives here (and in `IO_PRICE_RATIO`), not in the callers; dividing
 * by `IO_PRICE_RATIO` (2⁻²) is exact, so this is the plain `4·billed − 3·input`. */
export function blendOutputPrice(billed: number, input: number): number {
  return billed / IO_PRICE_RATIO - ((1 - IO_PRICE_RATIO) / IO_PRICE_RATIO) * input;
}

/** The route's output (completion) $/M: the inverse blend of its own billed and
 * input prices (see `blendOutputPrice`). Null when either of them is missing. */
export function routeOutputPrice(route: OpenRouterEndpointRecord, cacheHitRate = 0): number | null {
  const billed = routeEffectivePrice(route, cacheHitRate);
  const input = routeInputPrice(route, cacheHitRate);
  if (billed === null || input === null) return null;
  return blendOutputPrice(billed, input);
}

/** Expected price/throughput/latency of one request over a route pool under the
 * router's default price-based load balancing: P(route i) ∝ 1/input_price_i² — the
 * router sorts on the input (prompt) price alone, so the weight basis is
 * `weightPrice`, not the reported 3:1 billed blend (and the cache-hit rate does not
 * change routing: a cheap cache on a lightly-weighted route must not dominate). The
 * billed per-route price is `routeEffectivePrice(route, cacheHitRate)`, so a role's
 * assumed cache-hit rate blends the cache-read price in before the weighting;
 * `cacheHitRate = 0` makes this byte-identical to the uncached blend. `price` is the
 * w-weighted mean of those billed prices; throughput and latency renormalize over the
 * routes that carry p50 data (a provider without recent traffic cannot contribute).
 * Only routes with a usable billed and input price can be scored; an unscorable pool
 * returns all-null. This is the model-level blend AND the pool a role with endpoint
 * filters is priced on (issue #18). */
export function blendRoutePool(routes: OpenRouterEndpointRecord[], cacheHitRate = 0): { price: number | null; tput: number | null; latency: number | null } {
  const usable = routes.filter((r) => r.price !== null && r.price > 0 && r.weightPrice !== null && r.weightPrice > 0);
  if (usable.length === 0) return { price: null, tput: null, latency: null };
  const weighted = usable.map((r) => ({ r, w: 1 / ((r.weightPrice as number) * (r.weightPrice as number)) }));
  const wSum = weighted.reduce((a, x) => a + x.w, 0);
  const price = weighted.reduce((a, x) => a + x.w * (routeEffectivePrice(x.r, cacheHitRate) as number), 0) / wSum;
  const tputKnown = weighted.filter((x) => x.r.tput !== null);
  const tputW = tputKnown.reduce((a, x) => a + x.w, 0);
  const tput = tputW > 0 ? tputKnown.reduce((a, x) => a + x.w * (x.r.tput as number), 0) / tputW : null;
  const latKnown = tputKnown.filter((x) => x.r.latency !== null);
  const latW = latKnown.reduce((a, x) => a + x.w, 0);
  const latency = latW > 0 ? latKnown.reduce((a, x) => a + x.w * (x.r.latency as number), 0) / latW : null;
  return { price, tput, latency };
}

/**
 * Build llm-stats model_id -> OpenRouter enrichment (throughput, latency, blended
 * price, thinking support). :batch variants are skipped (no perf data, half-price
 * async tier). Price and throughput are the 1/input-price²-weighted means over the
 * pool's stable standard-tier billed routes — the expected values under OpenRouter's
 * default price-based load balancing, whose sort key is the input (prompt) price
 * alone. The reported price is the w-weighted mean of the BILLED 3:1 blend (what a
 * caller pays); the weight basis is the input price. The pool is the page's per-provider routes plus any
 * find-row endpoint the page doesn't list; without page data it is the find route(s)
 * alone, so a :free variant never contributes there either (it is a separate slug
 * default routing never requests). Only when no eligible route carries throughput
 * does the pre-page behavior apply: throughput = highest-p50 variant (:free tiers
 * included — they carry real traffic and rescue otherwise-unranked models), price =
 * cheapest billed route — a $0 :free tier never sets the price. Thinking is any
 * variant row advertising `supports_reasoning`.
 */
export function buildOpenRouterEnrichment(data: OpenRouterFindData, pages?: OpenRouterEndpointPages): Record<string, OrEnrichment> {
  type Cand = { slug: string; id: string; free: boolean; think: boolean; status: number | null; variant: string; perf: OpenRouterPerf | null; price: number | null; weightPrice: number | null; cacheReadPrice: number | null };
  const bySuffix: Record<string, Cand[]> = {};
  for (const m of data.models) {
    const ep = m.endpoint;
    if (!ep) continue;
    const variant = ep.model_variant_permaslug ?? "";
    if (variant.endsWith(":batch")) continue;
    const key = m.slug.split("/")[1] ?? m.slug;
    (bySuffix[key] ??= []).push({
      slug: m.slug,
      id: ep.id,
      free: variant.endsWith(":free") || ep.is_free === true,
      think: m.supports_reasoning === true,
      status: ep.status,
      variant,
      perf: data.endpoint_perf[ep.id] ?? null,
      price: data.endpoint_price[ep.id] ?? null,
      weightPrice: data.endpoint_weight_price?.[ep.id] ?? null,
      cacheReadPrice: data.endpoint_cache_read_price?.[ep.id] ?? null,
    });
  }
  const out: Record<string, OrEnrichment> = {};
  for (const [suffix, cands] of Object.entries(bySuffix)) {
    // Pool of default-routing candidates: the page's per-provider routes, plus any
    // find-row endpoint the page doesn't list (the page is normally a superset).
    const pool: Record<string, OpenRouterEndpointRecord> = {};
    for (const c of cands) {
      const page = pages?.[c.slug];
      if (!page) continue;
      for (const rec of page) if (pool[rec.id] === undefined) pool[rec.id] = rec;
    }
    for (const c of cands) {
      if (pool[c.id] !== undefined) continue;
      pool[c.id] = {
        id: c.id,
        providerSlug: "",
        serviceTier: null,
        status: c.status ?? 1, // unknown status is not a stable route
        free: c.free,
        variant: c.variant,
        price: c.price,
        weightPrice: c.weightPrice,
        cacheReadPrice: c.cacheReadPrice,
        tput: c.perf?.p50_throughput ?? null,
        latency: c.perf?.p50_latency ?? null,
        // The find payload carries no capability ceilings — unstated (null), kept by the gate.
        contextLength: null,
        maxCompletionTokens: null,
        supportsTools: null,
      };
    }
    const eligible = Object.values(pool).filter(
      (r) =>
        r.serviceTier === null &&
        r.status === 0 &&
        !r.free &&
        r.price !== null &&
        r.price > 0 &&
        r.weightPrice !== null &&
        r.weightPrice > 0 &&
        !r.variant.endsWith(":batch"),
    );
    const blend = blendRoutePool(eligible);
    if (eligible.length > 0 && blend.tput !== null && blend.price !== null) {
      out[suffix] = { tput: blend.tput, latency: blend.latency, price: blend.price, thinking: cands.some((c) => c.think), routes: eligible };
      continue;
    }
    // Fallback: the find route alone. Throughput is the highest-p50 variant, :free
    // tiers included (they carry real traffic); price is the cheapest billed route
    // — a $0 free tier must never set the price (it would dominate the cost percentiles).
    let tput: number | null = null;
    let latency: number | null = null;
    for (const c of cands) {
      const t = c.perf?.p50_throughput;
      if (t != null && (tput == null || t > tput)) {
        tput = t;
        latency = c.perf?.p50_latency ?? null;
      }
    }
    if (tput == null) continue;
    const billed: number[] = [];
    for (const c of cands) if (!c.free && c.price != null && c.price > 0) billed.push(c.price);
    const price = billed.length === 0 ? null : Math.min(...billed);
    out[suffix] = { tput, latency, price, thinking: cands.some((c) => c.think), routes: eligible };
  }
  return out;
}

/** Set model throughput and price from OpenRouter where matched. Returns match counts. */
export function applyOpenRouterData(models: Model[], orData: Record<string, OrEnrichment>): { matched: number; priced: number } {
  let matched = 0;
  let priced = 0;
  for (const m of models) {
    const or = orData[m.id];
    if (!or) continue;
    matched++;
    m.thinking = or.thinking;
    m.throughput = or.tput;
    m.metrics.throughput = or.tput;
    m.routes = or.routes;
    if (or.price != null) {
      priced++;
      m.price = or.price;
      m.metrics.price = or.price;
    }
  }
  return { matched, priced };
}

// ---------------------------------------------------------------------------
// OpenRouter model pages: every provider route of a model (per-endpoint pricing,
// service tier, status and routed-traffic p50 stats), extracted from the RSC flight.
// ---------------------------------------------------------------------------

/** Narrow one page endpoint record; null when the row isn't the expected shape. */
export function narrowEndpointRecord(row: unknown): OpenRouterEndpointRecord | null {
  if (typeof row !== "object" || row === null) return null;
  if (!("id" in row) || typeof row.id !== "string") return null;
  if (!("provider_slug" in row) || typeof row.provider_slug !== "string") return null;
  const tier = "service_tier" in row && typeof row.service_tier === "string" ? row.service_tier : null;
  const status = "status" in row && typeof row.status === "number" ? row.status : 1; // unknown ≠ stable
  const free = "is_free" in row && row.is_free === true;
  const variant = "model_variant_permaslug" in row && typeof row.model_variant_permaslug === "string" ? row.model_variant_permaslug : "";
  let price: number | null = null;
  let weightPrice: number | null = null;
  let cacheReadPrice: number | null = null;
  if ("pricing" in row && typeof row.pricing === "object" && row.pricing !== null) {
    const prompt = "prompt" in row.pricing ? Number(row.pricing.prompt) : Number.NaN;
    const completion = "completion" in row.pricing ? Number(row.pricing.completion) : Number.NaN;
    const cacheRead = "input_cache_read" in row.pricing ? Number(row.pricing.input_cache_read) : Number.NaN;
    if (Number.isFinite(prompt) && prompt >= 0) weightPrice = prompt * 1e6; // input-only $/M: the router's sort key
    if (Number.isFinite(cacheRead) && cacheRead >= 0) cacheReadPrice = cacheRead * 1e6; // cache-read input-only $/M
    if (Number.isFinite(prompt) && Number.isFinite(completion) && prompt >= 0 && completion >= 0) {
      price = ((3 * prompt + completion) / 4) * 1e6; // USD/token -> blended $/M, 3:1 in:out
    }
  }
  let tput: number | null = null;
  let latency: number | null = null;
  if ("stats" in row && typeof row.stats === "object" && row.stats !== null) {
    if ("p50_throughput" in row.stats && typeof row.stats.p50_throughput === "number") tput = row.stats.p50_throughput;
    if ("p50_latency" in row.stats && typeof row.stats.p50_latency === "number") latency = row.stats.p50_latency;
  }
  // Per-endpoint capability ceilings. A missing field yields null (kept by the
  // role gate — missing data is not a capability failure).
  const contextLength = "context_length" in row && typeof row.context_length === "number" ? row.context_length : null;
  const maxCompletionTokens = "max_completion_tokens" in row && typeof row.max_completion_tokens === "number" ? row.max_completion_tokens : null;
  const supportsTools =
    "supported_parameters" in row && Array.isArray(row.supported_parameters) ? row.supported_parameters.includes("tools") : null;
  return { id: row.id, providerSlug: row.provider_slug, serviceTier: tier, status, free, variant, price, weightPrice, cacheReadPrice, tput, latency, contextLength, maxCompletionTokens, supportsTools };
}

/** Extract the per-provider endpoint records from a model page's RSC flight. The
 * page dehydrates the endpoint list as React-Query state — sometimes twice, one
 * copy without stats — so records merge by endpoint id, the stats-carrying copy winning. */
export function parseModelPage(html: string): OpenRouterEndpointRecord[] | null {
  const flight = extractFlight(html);
  const byId: Record<string, OpenRouterEndpointRecord> = {};
  let pos = 0;
  while (true) {
    const at = flight.indexOf('"queries":', pos);
    if (at === -1) break;
    pos = at + 10;
    let queries: unknown[];
    try {
      queries = extractJsonArray(flight.slice(at), '"queries":');
    } catch {
      continue;
    }
    for (const q of queries) {
      if (typeof q !== "object" || q === null) continue;
      const state: unknown = "state" in q ? q.state : null;
      if (typeof state !== "object" || state === null || !("data" in state)) continue;
      const data: unknown = state.data;
      if (!Array.isArray(data) || data.length === 0) continue;
      const first = data[0];
      if (typeof first !== "object" || first === null || !("id" in first) || !("provider_slug" in first)) continue;
      for (const row of data) {
        const rec = narrowEndpointRecord(row);
        if (!rec) continue;
        const prev = byId[rec.id];
        if (prev === undefined || (prev.tput === null && rec.tput !== null)) byId[rec.id] = rec;
      }
    }
  }
  const recs = Object.values(byId);
  return recs.length > 0 ? recs : null;
}

/** Fetch one model page and extract its provider records; one retry on transient
 * failure, permanent 404/410 gives up immediately. Exported for the body-cancel
 * test (a non-OK status must release the socket, or the CLI hangs after writing). */
export async function fetchPageRecords(slug: string): Promise<OpenRouterEndpointRecord[] | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`https://openrouter.ai/${slug}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
      if (res.status === 404 || res.status === 410) {
        // Permanent: drain the (usually tiny) error body so the socket is released.
        await res.body?.cancel();
        return null;
      }
      if (res.ok) return parseModelPage(await res.text());
      // Non-OK, non-permanent (429/5xx): the body is neither read nor cancelled
      // by the caller, so undici keeps the connection busy and the process can
      // hang after the report is written. Cancel it before the retry.
      await res.body?.cancel();
    } catch {
      // timeout/network error: fall through to the retry
    }
  }
  return null;
}

/** Fetch the model pages for `slugs` with a small worker pool. A page that fails is
 * simply absent — those models keep the single-route find enrichment. */
async function fetchEndpointPages(slugs: string[]): Promise<OpenRouterEndpointPages> {
  const out: OpenRouterEndpointPages = {};
  const queue = [...slugs];
  const workers: Array<Promise<void>> = [];
  for (let i = 0; i < OPENROUTER_PAGE_CONCURRENCY && i < slugs.length; i++) {
    workers.push(
      (async () => {
        while (true) {
          const slug = queue.shift();
          if (slug === undefined) return;
          const recs = await fetchPageRecords(slug);
          if (recs) out[slug] = recs;
        }
      })(),
    );
  }
  await Promise.all(workers);
  const failed = slugs.length - Object.keys(out).length;
  console.error(
    `openrouter endpoints: ${Object.keys(out).length}/${slugs.length} model pages` +
      (failed > 0 ? `, ${failed} unavailable (those models keep the single-route fallback)` : ""),
  );
  return out;
}

/** Daily cache -> fetch -> stale-cache chain for the model pages, mirroring the find
 * cache; non-fatal throughout (missing slugs fall back to the find route). */
async function loadEndpointPages(slugs: string[], refresh: boolean): Promise<OpenRouterEndpointPages> {
  if (slugs.length === 0) return {};
  if (!refresh) {
    const cached = readEndpointsCache(OPENROUTER_ENDPOINTS_CACHE_PATH, true);
    if (cached) {
      console.error(`using cache ${OPENROUTER_ENDPOINTS_CACHE_PATH} (fetched ${cached.fetchedAt})`);
      return cached.slugs;
    }
  }
  try {
    const fetched = await fetchEndpointPages(slugs);
    if (Object.keys(fetched).length > 0) {
      writeEndpointsCache(OPENROUTER_ENDPOINTS_CACHE_PATH, new Date().toISOString(), fetched);
      return fetched;
    }
    console.error("openrouter endpoints: no pages fetched; trying stale cache");
  } catch (e) {
    console.error(`openrouter endpoints: ${e instanceof Error ? e.message : String(e)}; trying stale cache`);
  }
  const stale = readEndpointsCache(OPENROUTER_ENDPOINTS_CACHE_PATH, false);
  if (stale) console.error(`using stale cache ${OPENROUTER_ENDPOINTS_CACHE_PATH} (fetched ${stale.fetchedAt})`);
  return stale?.slugs ?? {};
}

/**
 * Design Arena `models-website` Elo -> the `website` metric: a percentile within
 * the design-covered population (the merged OR-mirror + endpoint field, see
 * `mergeDesignElo`). Models without Design Arena data get
 * `CAPABILITY_FILL.website` — the percentile implied by the uncovered cohort's
 * mean general index (29.8 vs the covered 38.2).
 *
 * Why capability-derived, not the covered median. The covered set is
 * self-selected (arena participation picks stronger, cheaper models), so the
 * covered median overstates an unmeasured model; the uncovered cohort's own
 * mean general index sits at the 0.195 percentile of the covered field. A
 * below-median covered model therefore still scores below the fill — that
 * residual inversion is documented in `docs/dev/quirks.md`. (A regression fill
 * was rejected: a least-squares fit of percentile on the general index
 * saturates at 0 for ~19% of the uncovered eligible pool, and a
 * nearest-neighbour fill is discontinuous (0.49 jumps between models 0.06
 * index points apart); both also double-count capability that the
 * general/code/vision terms already carry — the fill takes one scalar, not a
 * re-fit of the capability axis.)
 *
 * The percentile is taken over every model with Design Arena data (not the role's
 * eligible pool), so the metric is role-independent and identical for every role
 * that weights it.
 */
export function applyDesignPercentiles(
  models: Model[],
  designElo: Record<string, number>,
): { covered: number; imputed: number } {
  for (const m of models) m.designElo = designElo[m.id] ?? null;
  const covered = models.filter((m) => m.designElo != null);
  if (covered.length === 0) {
    for (const m of models) m.metrics.website = null;
    return { covered: 0, imputed: 0 };
  }

  const sorted = [...covered].sort((a, b) => (a.designElo ?? 0) - (b.designElo ?? 0));
  const pct = new Map<string, number>();
  sorted.forEach((m, i) => pct.set(m.id, (i + 0.5) / sorted.length));

  let imputed = 0;
  for (const m of models) {
    const p = pct.get(m.id);
    if (p != null) {
      m.metrics.website = p;
      continue;
    }
    m.metrics.website = CAPABILITY_FILL.website; // capability-consistent: uncovered cohort mean general 29.8 vs covered 38.2
    imputed++;
  }
  return { covered: covered.length, imputed };
}

/**
 * Set `writingBench` (raw) and `metrics.writing` (score, or the capability fill for
 * models outside the WritingBench ranking). The score is already 0–1, so
 * `cardinalMetric` passes it through unchanged. Role-independent: computed over
 * every model, not a role's eligible pool. Delegates to the registry's writing
 * source (`src/benchmark-sources.ts`), which owns the parse/join/fill.
 */
export function applyWritingScores(models: Model[], scores: Record<string, number>): { covered: number; imputed: number } {
  const source = sourceForMetric("writing");
  if (source === null) return { covered: 0, imputed: 0 };
  return applyBenchmarkScores(models, source, scores);
}

/** Re-exported from the benchmark-source registry (the writing source's parser). */
export { normalizeDesignId, parseWritingEvidence };

/** Validated find payload: `find` is narrowed for throughput/price derivation; `data` is the
 * full response.data object (every section the endpoint returned), stored verbatim in the cache;
 * `designElo` is the Design Arena `models-website` Elo keyed by llm-stats model id. */
export type ParsedFindData = { find: OpenRouterFindData; data: object; designElo: Record<string, number> } | null;

export function parseFindData(v: unknown): ParsedFindData {
  if (typeof v !== "object" || v === null || !("data" in v)) return null;
  const d: unknown = v.data;
  if (typeof d !== "object" || d === null || !("models" in d) || !("endpoint_perf" in d)) return null;
  if (!Array.isArray(d.models) || typeof d.endpoint_perf !== "object" || d.endpoint_perf === null) return null;
  const perf: Record<string, OpenRouterPerf> = {};
  for (const [id, p] of Object.entries(d.endpoint_perf)) {
    if (typeof p !== "object" || p === null) continue;
    const latency = "p50_latency" in p && typeof p.p50_latency === "number" ? p.p50_latency : null;
    const tput = "p50_throughput" in p && typeof p.p50_throughput === "number" ? p.p50_throughput : null;
    perf[id] = { p50_latency: latency, p50_throughput: tput };
  }
  const price: Record<string, number> = {};
  const weightPrice: Record<string, number> = {};
  const cacheReadPrice: Record<string, number> = {};
  for (const row of d.models) {
    if (typeof row !== "object" || row === null || !("endpoint" in row)) continue;
    const ep: unknown = row.endpoint;
    if (typeof ep !== "object" || ep === null || !("id" in ep) || !("pricing" in ep)) continue;
    const id: unknown = ep.id;
    const pr: unknown = ep.pricing;
    if (typeof id !== "string" || typeof pr !== "object" || pr === null) continue;
    const prompt = "prompt" in pr ? Number(pr.prompt) : Number.NaN;
    const completion = "completion" in pr ? Number(pr.completion) : Number.NaN;
    const cacheRead = "input_cache_read" in pr ? Number(pr.input_cache_read) : Number.NaN;
    if (Number.isFinite(prompt) && prompt >= 0) weightPrice[id] = prompt * 1e6; // input-only $/M: the router's sort key
    if (Number.isFinite(cacheRead) && cacheRead >= 0) cacheReadPrice[id] = cacheRead * 1e6; // cache-read input-only $/M
    if (!Number.isFinite(prompt) || !Number.isFinite(completion) || prompt < 0 || completion < 0) continue;
    price[id] = ((3 * prompt + completion) / 4) * 1e6; // USD/token -> blended $/M, 3:1 in:out
  }
  return { find: { models: d.models, endpoint_perf: perf, endpoint_price: price, endpoint_weight_price: weightPrice, endpoint_cache_read_price: cacheReadPrice }, data: d, designElo: extractDesignElo(d.models, "benchmarks" in d ? d.benchmarks : null) };
}

/**
 * Design Arena `models-website` Elo -> llm-stats model id. The benchmark keys are
 * dated permaslugs (`anthropic/claude-opus-5-20260723`) while `models[].slug` is
 * bare (`anthropic/claude-opus-5`), so the join goes permaslug -> slug -> the bare
 * id the leaderboard uses. Only the `models-website` category is read: it is the
 * deepest design category that overlaps the ranked pool (116/131 entries, and the
 * same set as the category union among eligible models); `graphicdesign`/`logo`
 * cover image generators only, and `uicomponent` (r = 0.98 with website) is
 * redundant.
 */
function extractDesignElo(models: unknown[], benchmarks: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof benchmarks !== "object" || benchmarks === null) return out;
  const suffixByPermaslug = new Map<string, string>();
  for (const row of models) {
    if (typeof row !== "object" || row === null) continue;
    const permaslug: unknown = "permaslug" in row ? row.permaslug : null;
    const slug: unknown = "slug" in row ? row.slug : null;
    if (typeof permaslug !== "string" || typeof slug !== "string") continue;
    suffixByPermaslug.set(permaslug, slug.split("/").pop() ?? slug);
  }
  for (const [permaslug, entry] of Object.entries(benchmarks)) {
    const suffix = suffixByPermaslug.get(permaslug);
    if (suffix === undefined || typeof entry !== "object" || entry === null) continue;
    const da: unknown = "da" in entry ? entry.da : null;
    if (typeof da !== "object" || da === null) continue;
    const byCategory: unknown = "elo_by_category" in da ? da.elo_by_category : null;
    if (typeof byCategory !== "object" || byCategory === null) continue;
    const elo: unknown = "models-website" in byCategory ? byCategory["models-website"] : null;
    if (typeof elo === "number") out[suffix] = elo;
  }
  return out;
}

// Flight-payload extraction
// ---------------------------------------------------------------------------

/** Concatenate every `self.__next_f.push([1,"..."])` string in the page. */
export function extractFlight(html: string): string {
  const marker = "self.__next_f.push([1,";
  let out = "";
  let i = html.indexOf(marker);
  while (i !== -1) {
    let p = i + marker.length;
    while (html[p] === " ") p++;
    if (html[p] === `"`) {
      let s = p + 1;
      let esc = false;
      while (s < html.length) {
        const c = html[s];
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === `"`) break;
        s++;
      }
      try {
        out += JSON.parse(html.slice(p, s + 1)) as string;
      } catch {
        // malformed chunk; skip
      }
      i = html.indexOf(marker, s + 1);
    } else {
      i = html.indexOf(marker, p);
    }
  }
  return out;
}

/** Extract the balanced JSON array that follows `key` in the flight buffer. */
export function extractJsonArray(buf: string, key: string): unknown[] {
  const k = buf.indexOf(key);
  if (k === -1) throw new Error(`Key ${JSON.stringify(key)} not found in flight payload`);
  const start = buf.indexOf("[", k + key.length);
  if (start === -1) throw new Error(`No array after ${JSON.stringify(key)}`);
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < buf.length; i++) {
    const c = buf[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === `"`) inStr = false;
    } else if (c === `"`) inStr = true;
    else if (c === "[") depth++;
    else if (c === "]") {
      depth--;
      if (depth === 0) return JSON.parse(buf.slice(start, i + 1)) as unknown[];
    }
  }
  throw new Error(`Unterminated array after ${JSON.stringify(key)}`);
}

// ---------------------------------------------------------------------------
// Cardinal scoring
// ---------------------------------------------------------------------------

/** Fixed dollar reference for λ derivation: a price weight share w means
 * $P_REF_USD buys w/(1−w) quality points. */
const P_REF_USD = 20;

/** llm-stats index_* metrics: interval scale with arbitrary zero (observed
 * −16..+60 across the field). Fixed affine anchors −20→0, +60→1 preserve
 * intervals; values outside the anchors extrapolate (no clamping — clamping
 * would destroy cardinality at the edges). */
const INDEX_METRICS: Record<string, true> = {
  general: true,
  reasoning: true,
  math: true,
  code: true,
  agents: true,
  search: true,
  vision: true,
  tool_calling: true,
  long_context: true,
  index_communication: true,
  index_finance: true,
  index_healthcare: true,
  index_legal: true,
};

/** Chance-level pass rates for benchmark metrics (guessing baseline = true zero
 * of skill). Benchmarks absent here guess ≈ 0 and use the raw pass rate. */
export const BENCHMARK_CHANCE: Record<string, number> = {
  gpqa: 0.25, // 4-way multiple choice
};

/** Throughput log anchor: equal log-ratios count equally (10→0, 300→1 tok/s);
 * saturated outside the anchors (slower than the floor adds no speed value). */
const TPUT_MIN_TOKS = 10;
const TPUT_MAX_TOKS = 300;

/** Fixed-anchor cardinal transform for one metric value. Uses no field
 * statistics — the scale is sample-independent, unlike percentile ranks. */
export function cardinalMetric(metric: string, v: number): number {
  if (metric === "throughput") {
    const t = Math.log(v / TPUT_MIN_TOKS) / Math.log(TPUT_MAX_TOKS / TPUT_MIN_TOKS);
    return Math.min(1, Math.max(0, t));
  }
  const chance = BENCHMARK_CHANCE[metric];
  if (chance !== undefined) return (v - chance) / (1 - chance);
  if (INDEX_METRICS[metric]) return (v + 20) / 80;
  return v; // unclassed metric: already 0-1 (benchmark pass rate, or a percentile such as `website`)
}

/** λ ($ per quality point) for a role: explicit override wins; default derives
 * from the price weight's share — w_price/(1−w_price) quality points per $P_REF. */
export function roleLambda(def: RoleDef): number {
  if (def.lambda !== undefined) return def.lambda;
  const wPrice = def.weights.price ?? 0;
  if (wPrice <= 0) return 0; // quality-only role: cost is not a factor
  if (wPrice >= 1) return 1 / P_REF_USD; // pure-cost role: no quality blend to trade against
  return wPrice / (1 - wPrice) / P_REF_USD;
}
// ---------------------------------------------------------------------------
// Thinking-level price adjustment
// ---------------------------------------------------------------------------

// The thinking-level vocabulary and the one clamp seam live in the leaf module
// `src/thinking.ts` (no imports), so `src/provider-priority.ts` can share them
// without a cycle. Re-exported here so every existing importer keeps working.
export { effectiveThinkingLevel, SUFFIX_LEVELS, THINKING_LADDER, THINKING_TOKEN_OVERHEAD, thinkingPriceFactor, type SuffixLevel } from "./thinking.ts";

export function buildModels(rows: LlmStatsRow[]): Model[] {
  // Price is OpenRouter-only (applyOpenRouterData); llm-stats input/output prices are unused.
  return rows.map((r) => ({
    id: r.model_id,
    name: r.name,
    org: r.organization,
    orgId: r.organization_id,
    context: r.context,
    releaseDate: r.release_date,
    multimodal: r.multimodal === true,
    thinking: false,
    price: null,
    throughput: null,
    designElo: null,
    designEloAgents: null,
    writingBench: null,
    metrics: {
      general: r.index_general,
      reasoning: r.index_reasoning,
      math: r.index_math,
      code: r.index_code,
      agents: r.index_agents,
      search: r.index_search,
      vision: r.index_vision,
      tool_calling: r.index_tool_calling,
      long_context: r.index_long_context,
      index_communication: r.index_communication,
      index_finance: r.index_finance,
      index_healthcare: r.index_healthcare,
      index_legal: r.index_legal,
      gpqa: r.gpqa_score,
      aime: r.aime_2025_score,
      swe_bench: r.swe_bench_verified_score,
      arc_agi: r.arc_agi_v2_score,
      mrcr: r.mrcr_v2_score,
      terminal_bench: r.terminal_bench_score,
      tau_bench: r.tau_bench_retail_score,
      simpleqa_score: r.simpleqa_score,
      hle_score: r.hle_score,
      mmmu_score: r.mmmu_score,
      mmmu_pro_score: r.mmmu_pro_score,
      mmmlu_score: r.mmmlu_score,
      browsecomp_score: r.browsecomp_score,
      swe_bench_pro_score: r.swe_bench_pro_score,
      mcp_atlas_score: r.mcp_atlas_score,
      apex_agents_score: r.apex_agents_score,
      osworld_score: r.osworld_score,
      scicode_score: r.scicode_score,
      screenspot_pro_score: r.screenspot_pro_score,
      charxiv_r_score: r.charxiv_r_score,
      frontiermath_score: r.frontiermath_score,
      toolathlon_score: r.toolathlon_score,
      price: null, // set by OpenRouter enrichment; the λ·$ penalty axis, never blended
      throughput: null,
      website: null, // set by applyDesignPercentiles (percentile + capability-consistent fill)
      writing: null, // set by applyWritingScores (WritingBench score + capability-consistent fill)
    },
  }));
}

/** True when the role declares any endpoint capability filter (tools/context/output). */
export function hasEndpointFilters(filters: RoleDef["filters"]): boolean {
  if (!filters) return false;
  return filters.tools === true || (filters.minContextTokens ?? 0) > 0 || (filters.minOutputTokens ?? 0) > 0;
}

/** True when a route satisfies every declared endpoint filter. A null capability
 * field is kept — missing data is not a capability failure. */
export function routePassesEndpointFilters(route: OpenRouterEndpointRecord, filters: RoleDef["filters"]): boolean {
  if (!filters) return true;
  if (filters.tools === true && route.supportsTools === false) return false;
  if ((filters.minContextTokens ?? 0) > 0 && route.contextLength !== null && route.contextLength < (filters.minContextTokens as number)) return false;
  if ((filters.minOutputTokens ?? 0) > 0 && route.maxCompletionTokens !== null && route.maxCompletionTokens < (filters.minOutputTokens as number)) return false;
  return true;
}

/** True when the model has at least one standard-tier route satisfying the role's
 * endpoint filters. A model with no route data has no capable route (fails). */
export function modelPassesEndpointFilters(model: Model, filters: RoleDef["filters"]): boolean {
  if (!hasEndpointFilters(filters)) return true;
  return (model.routes ?? []).some((r) => routePassesEndpointFilters(r, filters));
}

/** The model as a role with endpoint filters and/or a cache-hit rate sees it: the
 * route pool is narrowed to the standard-tier routes that satisfy every declared
 * filter, and `price`/`throughput` become the 1/price² blend over that pool — the
 * routes the router would actually choose from — with the role's cache-hit rate
 * blended into each route's billed price (`blendRoutePool`). Returns null when no
 * route survives (the model is ineligible for the role). A role with no endpoint
 * filter and no cache-hit rate gets the model unchanged. */
export function endpointFilteredModel(m: Model, filters: RoleDef["filters"], cacheHitRate = 0): Model | null {
  if (!hasEndpointFilters(filters) && cacheHitRate <= 0) return m;
  const pool = (m.routes ?? []).filter((r) => routePassesEndpointFilters(r, filters));
  if (pool.length === 0) return null;
  const { price, tput } = blendRoutePool(pool, cacheHitRate);
  const effPrice = price ?? m.price;
  const effTput = tput ?? m.throughput;
  return { ...m, price: effPrice, throughput: effTput, metrics: { ...m.metrics, price: effPrice, throughput: effTput } };
}

/** Ranking ids dropped by the role's endpoint filters: they pass every other
 * eligibility gate (required metrics, image, billed price) but have no capable
 * standard-tier route. For the decision log; empty when the role declares no
 * endpoint filter. */
export function endpointFilterDrops(def: RoleDef, models: Model[]): string[] {
  if (!hasEndpointFilters(def.filters)) return [];
  return models
    .filter(
      (m) =>
        def.required.every((k) => m.metrics[k] != null) &&
        !(def.filters?.image && !modelSupportsCapability(m, "image")) &&
        m.price != null &&
        !modelPassesEndpointFilters(m, def.filters),
    )
    .map((m) => m.id);
}

/** The model's route matching the role's provider pin (exact, tiered verbatim);
 * null when the role is unpinned or the model has no such route. */
export function pinnedRoute(model: Model, providerPin: string | undefined): OpenRouterEndpointRecord | null {
  if (providerPin === undefined) return null;
  return (model.routes ?? []).find((r) => r.providerSlug === providerPin) ?? null;
}

/** The role's thinking-adjusted billed price for a model at `basePrice`: the
 * effective level's factor applies (the level the model will actually run,
 * clamped to its advertised range by `effectiveThinkingLevel`). `levels` is the
 * effective provider's catalog level list (issue #116) — the OpenRouter row's
 * `thinkingLevels` by default, or a non-OpenRouter provider's offer `thinking`;
 * without it the `supports_reasoning` flag gates. A bare role (`thinking`
 * undefined) is unadjusted. Mirrors the factor `rankRole` applies, so the route
 * basis and the ranking can never disagree. */
export function thinkingAdjustedPrice(model: Model, def: RoleDef, basePrice: number, levels = model.thinkingLevels): number {
  if (def.thinking === undefined) return basePrice;
  const factor = thinkingPriceFactor(effectiveThinkingLevel(def.thinking, levels, model.thinking));
  return factor === 1 ? basePrice : basePrice * factor;
}

/** The role's value of a model priced on `route` (null = the 1/price² blend):
 * the price-free quality composite q over the model's metrics with the route's
 * p50 throughput and cache-adjusted billed price, minus λ·priceEff. Returns null
 * when the model has no usable billed price. */
function roleValueOnRoute(
  em: Model,
  def: RoleDef,
  route: OpenRouterEndpointRecord | null,
  cacheHitRate: number,
  lambda: number,
  qW: number,
  basisPrice: number | null,
  levels: string[] | undefined,
): { q: number; priceEff: number; value: number; parts: Record<string, number> } | null {
  const basePrice = route !== null ? routeEffectivePrice(route, cacheHitRate) : basisPrice;
  if (basePrice == null) return null;
  // The price factor is the effective level's, computed per model: a role pinned
  // to `off` is unadjusted for every model; a concrete pin is adjusted by the
  // level the model actually runs (clamped to its advertised range).
  const factor = def.thinking === undefined ? 1 : thinkingPriceFactor(effectiveThinkingLevel(def.thinking, levels, em.thinking));
  const priceEff = factor === 1 ? basePrice : basePrice * factor;
  let q = 0;
  const parts: Record<string, number> = {};
  for (const [metric, w] of Object.entries(def.weights)) {
    if (metric === "price") continue; // cost enters as the λ·$ penalty, not the blend
    const raw = roleMetricValue(em, metric, route, cacheHitRate);
    if (raw == null) {
      // Sparse capability metrics are capability-filled (below-median, not 0)
      // so absence is not a coverage penalty; every other metric contributes
      // nothing when missing.
      const fill = CAPABILITY_FILL[metric];
      if (fill === undefined) continue;
      const contrib = (w / qW) * fill;
      parts[metric] = contrib;
      q += contrib;
      continue;
    }
    const contrib = (w / qW) * cardinalMetric(metric, raw);
    parts[metric] = contrib;
    q += contrib;
  }
  return { q, priceEff, value: q - lambda * priceEff, parts };
}

/** The model's routes that are candidates for the role's soft best-route basis,
 * sorted by the value-for-money score desc (ties: providerSlug asc, id asc). A
 * candidate is non-degraded (status === 0), passes
 * `routePassesEndpointFilters(route, def.filters)`, has a usable billed price,
 * and (when `filters.maxPriceUsdPerM > 0`) a thinking-adjusted price at or below
 * the cap.
 *
 * The score is `vfm = wT·tNorm − wP·pNorm`, where `tNorm`/`pNorm` are the
 * route's p50 throughput and cache-adjusted billed price min/max-normalized over
 * the candidate set, and `wT = wTput/(wPrice+wTput)`, `wP = wPrice/(wPrice+wTput)`.
 * A route with no p50 uses the model's blended throughput (an absent p50 is
 * unknown, not slow). `filters.preferredMinThroughput` is a SOFT floor: routes at
 * or above it sort before routes below it, but are never dropped. */
export function rankedRoutes(model: Model, def: RoleDef): OpenRouterEndpointRecord[] {
  const cacheHitRate = def.cacheHitRate ?? 0;
  const cap = def.filters?.maxPriceUsdPerM ?? 0;
  const floor = def.filters?.preferredMinThroughput ?? 0;
  const out = (model.routes ?? []).filter((r) => {
    if (r.status !== 0) return false;
    if (!routePassesEndpointFilters(r, def.filters)) return false;
    const p = routeEffectivePrice(r, cacheHitRate);
    if (p === null || p <= 0) return false;
    if (cap > 0 && thinkingAdjustedPrice(model, def, p) > cap) return false;
    return true;
  });
  if (out.length === 0) return [];
  // A route with no p50 falls back to the model's blended throughput over the
  // endpoint-filtered pool — the same basis `roleMetricValue` used before.
  const em = endpointFilteredModel(model, def.filters, cacheHitRate) ?? model;
  const wTput = def.weights.throughput ?? 0;
  const wPrice = def.weights.price ?? 0;
  const wSum = wTput + wPrice;
  const wT = wSum > 0 ? wTput / wSum : 0;
  const wP = wSum > 0 ? wPrice / wSum : 0;
  // Decorate-sort-undecorate: the throughput/price lookups are not free, so
  // compute each route's terms once.
  const decorated = out.map((route) => ({
    route,
    tput: roleMetricValue(em, "throughput", route, cacheHitRate) ?? 0,
    priceEff: routeEffectivePrice(route, cacheHitRate) as number,
  }));
  const tMin = Math.min(...decorated.map((d) => d.tput));
  const tMax = Math.max(...decorated.map((d) => d.tput));
  const pMin = Math.min(...decorated.map((d) => d.priceEff));
  const pMax = Math.max(...decorated.map((d) => d.priceEff));
  const tSpan = tMax - tMin;
  const pSpan = pMax - pMin;
  return decorated
    .map((d) => {
      const tNorm = tSpan > 0 ? (d.tput - tMin) / tSpan : 0;
      const pNorm = pSpan > 0 ? (d.priceEff - pMin) / pSpan : 0;
      return { route: d.route, score: wT * tNorm - wP * pNorm, aboveFloor: floor <= 0 || d.tput >= floor };
    })
    .sort((a, b) => {
      if (a.aboveFloor !== b.aboveFloor) return a.aboveFloor ? -1 : 1;
      if (a.score !== b.score) return b.score - a.score;
      if (a.route.providerSlug !== b.route.providerSlug) return a.route.providerSlug < b.route.providerSlug ? -1 : 1;
      return a.route.id < b.route.id ? -1 : a.route.id > b.route.id ? 1 : 0;
    })
    .map((d) => d.route);
}

/** `rankedRoutes(model, def)[0]` or null. The auto-pin slug and the soft basis. */
export function bestRoute(model: Model, def: RoleDef): OpenRouterEndpointRecord | null {
  return rankedRoutes(model, def)[0] ?? null;
}

/** True when the role's soft best-route basis applies: the `preferOwnProvider`
 * capability is on and no manual `providerPin` overrides it. The soft basis the
 * engine prices on and the auto-pin the updater writes share this predicate. */
export function autoPinApplies(def: RoleDef): boolean {
  return def.providerPin === undefined && def.preferOwnProvider === true;
}

/** The route a role prices a model on: the hard pin's route when the role is
 * pinned, else the model's best route by the role's own value when the soft
 * `preferOwnProvider` preference is on, else null (the 1/price² blend). A
 * preference never drops a model — a model with no candidate route keeps the
 * blend. */
export function roleRoute(model: Model, def: RoleDef): OpenRouterEndpointRecord | null {
  const pin = pinnedRoute(model, def.providerPin);
  if (pin !== null) return pin;
  if (!autoPinApplies(def)) return null;
  return bestRoute(model, def);
}

/** The metric value a role sees for a model. A pinned role's throughput is its
 * route's p50, falling back to the model's blended throughput when the route has
 * no p50 (a sparse route must not zero the metric), and its price is the route's
 * cache-adjusted billed price (`routeEffectivePrice`). With no route, a non-null
 * `priceBasis` (the effective provider's offer price, issue #116) overrides the
 * `price` metric; every other metric is the model's own. */
export function roleMetricValue(m: Model, metric: string, route: OpenRouterEndpointRecord | null, cacheHitRate = 0, priceBasis?: number | null): number | null {
  if (route !== null) {
    if (metric === "throughput") return route.tput ?? m.throughput;
    if (metric === "price") return routeEffectivePrice(route, cacheHitRate);
  }
  // A non-OpenRouter effective provider prices on its own offer basis (issue
  // #116): the required-metric gate and the maxPriceUsdPerM cap read it.
  if (route === null && metric === "price" && priceBasis != null) return priceBasis;
  return m.metrics[metric];
}

/** Ranking ids dropped by the role's provider pin: they pass every other
 * eligibility gate (required metrics, image, billed price, endpoint filters) but
 * have no route matching the pin, so the request cannot be routed to it. For the
 * decision log; empty when the role is unpinned. */
export function providerPinDrops(def: RoleDef, models: Model[]): string[] {
  if (def.providerPin === undefined) return [];
  return models
    .filter(
      (m) =>
        def.required.every((k) => m.metrics[k] != null) &&
        !(def.filters?.image && !modelSupportsCapability(m, "image")) &&
        m.price != null &&
        modelPassesEndpointFilters(m, def.filters) &&
        pinnedRoute(m, def.providerPin) === null,
    )
    .map((m) => m.id);
}

export function rankRole(def: RoleDef, models: Model[]): Ranked[] {
  const wPrice = def.weights.price ?? 0;
  const qW = 1 - wPrice;
  const lambda = roleLambda(def);
  // Assumed cache-hit rate (0 = off): blends each route's cache-read price into
  // its billed price. 0 makes every cache path byte-identical to the uncached one.
  const cacheHitRate = def.cacheHitRate ?? 0;
  // Provider priority (issue #116): the role's effective order (deduped, with
  // `openrouter` as the implicit last resort) and the soft bonus. An empty list
  // and a zero bonus leave every row byte-identical to the pre-#116 ranking.
  const order = providerOrder(def.providerPriority ?? []);
  const bonus = def.providerBonus ?? 0;
  // The input modalities the role requires of its serving provider (issue #116
  // follow-up: an offer is only a route when its OWN catalog row can take them).
  const required = requiredCapabilities(def.filters);
  const ranked: Ranked[] = [];
  for (const m of models) {
    if (def.filters?.image && !m.multimodal) continue;
    // Provider pin: a pinned role prices and gates on the model's matching route,
    // not the 1/price² blend. A model with no matching route cannot be routed to
    // the pin and is ineligible (recorded by `providerPinDrops`).
    const pinRoute = pinnedRoute(m, def.providerPin);
    if (def.providerPin !== undefined && pinRoute === null) continue;
    // Endpoint capability gate: a role that declares endpoint filters is priced on
    // the 1/price² blend over the routes that survive them — the pool the router
    // would actually choose from. A model whose every route fails (or that has no
    // route data) has no such pool and is ineligible; the find-route fallback does
    // not resurrect it. No endpoint filter leaves the model's own blend unchanged.
    // A cache-hit rate recomputes the blend over the same pool with the cache-read
    // price blended per route.
    const em = endpointFilteredModel(m, def.filters, cacheHitRate);
    if (em === null) continue;
    // Effective provider and price basis (issue #116). The basis is the effective
    // provider's offer price when non-null (a `reference` price), else the
    // OpenRouter blend as a labelled `openrouter-proxy`; the gateway itself is
    // `openrouter`. The OpenRouter price is the endpoint-filtered blend (`em.price`),
    // so an empty priority list keeps today's priceEff exactly. The role's
    // required capabilities narrow the order first: a provider whose own row
    // cannot take them is not a route for this role, so the model is served (and
    // priced) on the next capable provider instead. The bonus keeps the full
    // order's positions — a skipped provider does not hand over its share.
    const roleOrder = providerOrderForRole(em, order, required, def.thinking);
    // No provider can serve the role's required capabilities: the model is not a
    // candidate for it at all (the gateway arm is capability-gated too).
    if (roleOrder.length === 0) continue;
    const provider = effectiveProvider(em, roleOrder);
    const basis = priceBasisFor(em, roleOrder, em.price);
    const providerBonus = providerBonusFor(provider, order, bonus);
    // The thinking-level gate is provider-scoped: a non-OpenRouter provider's
    // selector takes its level from that provider's catalog row, never another's.
    const levels = provider === "openrouter" ? em.thinkingLevels : em.providerOffers?.[provider]?.thinking;
    // Soft best-route preference (issue #40, re-based by #58): with no hard pin,
    // a role that prefers a bound route is priced on the model's best route by
    // the role's own value, else on the 1/price² blend. This is a preference,
    // never a gate: a model with no candidate route keeps the blend, so the
    // eligible count is unchanged. `providerPinDrops`/`pinUnmatched` key on
    // `def.providerPin` only, so the preference never drops a model. A
    // non-OpenRouter provider IS the route: no `@slug`, no auto-pin.
    const route = provider === "openrouter" ? roleRoute(m, def) : null;
    // The required-metric gate keys on the hard pin only (null when unpinned), so
    // the soft best-route preference can never change eligibility — it only
    // re-prices a model that already passes every gate. A non-OpenRouter provider
    // gates its `price` requirement on the provider basis.
    if (def.required.some((k) => roleMetricValue(em, k, pinRoute, cacheHitRate, basis.price) == null)) continue;
    // The role's value on its route basis (the pin's route, the soft best route,
    // or the price basis). Null when the model has no usable billed price.
    const rv = roleValueOnRoute(em, def, route, cacheHitRate, lambda, qW, basis.price, levels);
    if (rv === null) continue;
    // maxPriceUsdPerM caps the model's own price basis, never the soft best-route
    // basis: with no hard pin the gate uses the model's blend price (thinking-
    // adjusted), so enabling `preferOwnProvider` cannot change eligibility. A hard
    // pin keeps gating its route price — the price the request actually pays. A
    // non-OpenRouter provider gates its offer basis. 0 = off.
    const cap = def.filters?.maxPriceUsdPerM ?? 0;
    if (cap > 0) {
      const capBase = pinRoute !== null ? routeEffectivePrice(pinRoute, cacheHitRate) : basis.price;
      if (capBase != null && thinkingAdjustedPrice(em, def, capBase, levels) > cap) continue;
    }
    ranked.push({ model: em, value: rv.value, q: rv.q, priceEff: rv.priceEff, parts: rv.parts, provider, providerBonus, priceSource: basis.source });
  }
  ranked.sort((a, b) => b.value - a.value);
  return ranked;
}

/** Ids of undominated models: no other ranked model is both cheaper and at least
 * as good (quality q), on the thinking-adjusted effective price. Equal
 * price+quality ties leave both on the frontier. */
export function paretoFrontier(ranked: Ranked[]): Set<string> {
  const frontier = new Set<string>();
  for (const a of ranked) {
    const dominated = ranked.some(
      (b) =>
        b.model.id !== a.model.id &&
        b.priceEff <= a.priceEff &&
        b.q >= a.q &&
        (b.priceEff < a.priceEff || b.q > a.q),
    );
    if (!dominated) frontier.add(a.model.id);
  }
  return frontier;
}

/** A role's primary-selection rule: `value` (the highest value — today's
 * behaviour) or `cheapest` (the cheapest candidate clearing `qualityFloor`). */
export type SelectionMode = "value" | "cheapest";

/** The bar and the pick for a `cheapest` selection over a rank-ordered pool. */
export type BarSelection = {
  /** the highest-`q` candidate (the bar's anchor) */
  anchor: Ranked;
  /** `qualityFloor × anchor.q` */
  bar: number;
  /** the candidates at or above the bar, in rank order */
  good: Ranked[];
  /** the cheapest good candidate (ties: higher `q`, then `model.id` ascending) */
  pick: Ranked;
};

/** The `cheapest` pick order: cheapest first, ties by higher `q`, then
 * `model.id` ascending — the order `barSelection` picks from. Exported so the
 * updater can fall through a probe-blocked pick to the next-cheapest
 * bar-clearing candidate while the bar itself stays fixed. */
export function pickOrder(a: Ranked, b: Ranked): number {
  // The provider preference is a price-fraction discount on the bar-clearing
  // order (issue #116): `effectivePrice = priceEff × (1 − providerBonus)`. A
  // zero bonus leaves the honest price order byte-identical.
  const ea = a.priceEff * (1 - (a.providerBonus ?? 0));
  const eb = b.priceEff * (1 - (b.providerBonus ?? 0));
  if (ea !== eb) return ea - eb;
  if (a.q !== b.q) return b.q - a.q;
  return a.model.id < b.model.id ? -1 : a.model.id > b.model.id ? 1 : 0;
}

/** The cheapest-above-bar selection over `pool`. `null` for an empty pool.
 *
 * The anchor is the highest-`q` candidate — a quality statement, not a price
 * one — so the bar reads the same on every role's quality scale. `qualityFloor`
 * 0 admits every candidate; 1 admits only the anchor. Pure: no I/O, and `pool`
 * is never mutated. */
export function barSelection(pool: Ranked[], qualityFloor: number): BarSelection | null {
  if (pool.length === 0) return null;
  let anchor = pool[0];
  for (const r of pool) if (r.q > anchor.q) anchor = r;
  const bar = qualityFloor * anchor.q;
  // The anchor is the bar's anchor: only a negative anchor `q` (a model below
  // every benchmark's chance line) could put it under its own bar.
  const good = pool.filter((r) => r.q >= bar || r === anchor);
  let pick = good[0];
  for (const r of good) if (pickOrder(r, pick) < 0) pick = r;
  return { anchor, bar, good, pick };
}

// ---------------------------------------------------------------------------
// Per-serving-path candidates (issue #137)
// ---------------------------------------------------------------------------

/** One serving path of a model for a role: an OpenRouter route (by slug) or a
 * non-OpenRouter provider offer. */
export type ServingPath = {
  /** `openrouter@<slug>` for a route, the provider id for a provider offer. */
  id: string;
  provider: string;
  /** the OpenRouter route slug, or null for a provider path */
  routeSlug: string | null;
  /** the route record (OpenRouter path) or null */
  route: OpenRouterEndpointRecord | null;
  /** the provider offer (provider path) or null */
  offer: ProviderOffer | null;
};

/** The serving paths of a model for a role: each gate-passing OpenRouter route
 * (when OpenRouter is in the role's narrowed order) plus each non-OpenRouter
 * provider offer in the narrowed order. The narrowed order applies the image
 * gate and the thinking gate, so a provider that cannot serve the role is not a
 * path. A model with no gate-passing route keeps one blend path (`openrouter`),
 * so the OpenRouter arm is never silently dropped. */
export function servingPathsFor(model: Model, def: RoleDef): ServingPath[] {
  const order = providerOrder(def.providerPriority ?? []);
  const roleOrder = providerOrderForRole(model, order, requiredCapabilities(def.filters), def.thinking);
  const paths: ServingPath[] = [];
  for (const provider of roleOrder) {
    if (provider === "openrouter") {
      const routes = rankedRoutes(model, def);
      if (routes.length === 0) paths.push({ id: "openrouter", provider: "openrouter", routeSlug: null, route: null, offer: null });
      for (const route of routes) paths.push({ id: `openrouter@${route.providerSlug}`, provider: "openrouter", routeSlug: route.providerSlug, route, offer: null });
    } else {
      const offer = model.providerOffers?.[provider];
      if (offer) paths.push({ id: provider, provider, routeSlug: null, route: null, offer });
    }
  }
  return paths;
}

/** One (model, serving path) candidate row: the unmerged view. The model's
 * merged `q`, `value` and `parts` are frozen — unchecking the toggle is a pure
 * view expansion, never a re-rank — so only the path-specific price basis,
 * throughput and provider fields differ between a model's paths. */
export type PathRow = {
  model: Model;
  /** `openrouter@<slug>` or the provider id. */
  path: string;
  provider: string;
  routeSlug: string | null;
  /** the model's merged value (frozen; the path does not re-rank) */
  value: number;
  /** the model's merged q (frozen) */
  q: number;
  /** the path's own thinking-adjusted price */
  priceEff: number;
  /** the path's throughput: the route's p50, or the OpenRouter blend for a
   * provider path / a route with no p50. */
  throughput: number | null;
  /** the model's merged q parts (frozen) */
  parts: Record<string, number>;
  providerBonus: number;
  priceSource: PriceSource;
  thinking: SuffixLevel;
};

/** The unmerged view: every eligible model in the merged ranking's order,
 * expanded into its serving paths as sub-rows under it. The model order, `q`
 * and `value` are the merged ones, so unchecking the toggle never changes a
 * model's rank; paths keep their own price basis, throughput and provider
 * fields. There is no dedup and no re-sort. An optional precomputed merged
 * ranking may be passed to avoid recomputing `rankRole`. */
export function rankPaths(def: RoleDef, models: Model[], merged?: Ranked[]): PathRow[] {
  const ranked = merged ?? rankRole(def, models);
  const order = providerOrder(def.providerPriority ?? []);
  const bonus = def.providerBonus ?? 0;
  const cacheHitRate = def.cacheHitRate ?? 0;
  const out: PathRow[] = [];
  for (const r of ranked) {
    const em = r.model;
    for (const path of servingPathsFor(em, def)) {
      const levels = path.provider === "openrouter" ? em.thinkingLevels : path.offer?.thinking;
      // A provider path prices on its own offer (the OpenRouter blend as a
      // labelled proxy when the offer has no price); an OpenRouter path prices
      // on the route (or the blend for the no-route fallback).
      const basisPrice = path.provider === "openrouter" ? em.price : (path.offer?.price ?? em.price);
      const basePrice = path.route !== null ? routeEffectivePrice(path.route, cacheHitRate) : basisPrice;
      if (basePrice == null) continue;
      out.push({
        model: em,
        path: path.id,
        provider: path.provider,
        routeSlug: path.routeSlug,
        value: r.value,
        q: r.q,
        priceEff: thinkingAdjustedPrice(em, def, basePrice, levels),
        throughput: roleMetricValue(em, "throughput", path.route, cacheHitRate),
        parts: r.parts,
        providerBonus: providerBonusFor(path.provider, order, bonus),
        priceSource: path.provider === "openrouter" ? "openrouter" : path.offer?.price != null ? "reference" : "openrouter-proxy",
        thinking: def.thinking === undefined ? "off" : effectiveThinkingLevel(def.thinking, levels, em.thinking),
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Daily caches
// ---------------------------------------------------------------------------

type CacheFile = {
  fetchedAt: string;
  source: string;
  modelCount: number;
  rankings: Array<LlmStatsRow & { rank: number }>;
};

/** Cache is current when its fetchedAt is the current UTC day. */
export function readCache(path: string): CacheFile | null {
  let parsed: CacheFile;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8")) as CacheFile;
  } catch {
    return null;
  }
  const rows = parsed?.rankings;
  if (!Array.isArray(rows) || rows.length === 0 || !rows[0].model_id) return null;
  if (parsed.fetchedAt?.slice(0, 10) !== new Date().toISOString().slice(0, 10)) return null;
  return parsed;
}

export function writeCache(path: string, fetchedAt: string, source: string, rows: LlmStatsRow[]): void {
  const cache: CacheFile = {
    fetchedAt,
    source,
    modelCount: rows.length,
    // Rows arrive in the site's leaderboard order; rank = array position.
    rankings: rows.map((r, i) => ({ rank: i + 1, ...r })),
  };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(cache, null, 2));
  console.error(`wrote ${path}`);
}

type OrCacheFile = {
  fetchedAt: string;
  source: string;
  modelCount: number;
  /** Full find?fmt=cards data object — every section the endpoint returned. */
  data: object;
};

type DesignArenaEntry = { modelId: string; elo: number; battles: number; btStdErr: number | null; winRate: number | null };
type DesignArenaCacheFile = { fetchedAt: string; source: string; categories: Record<string, DesignArenaEntry[]> };

/** JSON with recursively sorted object keys (arrays keep order); the root keeps its given order. */
export function sortedStringify(value: object): string {
  return JSON.stringify(
    value,
    (key, v: unknown) => {
      if (key === "" || v === null || typeof v !== "object" || Array.isArray(v)) return v;
      const sorted: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) sorted[k] = val;
      return sorted;
    },
    2,
  );
}

/** Daily cache: current when fetchedAt is the current UTC day; requireFresh=false accepts stale. */
export function readOrCache(path: string, requireFresh: boolean): OrCacheFile | null {
  let parsed: OrCacheFile;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8")) as OrCacheFile;
  } catch {
    return null;
  }
  if (typeof parsed?.data !== "object" || parsed.data === null) return null;
  if (requireFresh && parsed.fetchedAt?.slice(0, 10) !== new Date().toISOString().slice(0, 10)) return null;
  return parsed;
}

/** Pretty-printed with sorted keys for scannable diffs; throughput and price are re-derived from data on read. */
export function writeOrCache(path: string, fetchedAt: string, data: object, modelCount: number): void {
  const cache: OrCacheFile = { fetchedAt, source: OPENROUTER_FIND_URL, modelCount, data };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, sortedStringify(cache));
  console.error(`wrote ${path}`);
}

type EndpointsCacheFile = { fetchedAt: string; source: string; slugCount: number; slugs: OpenRouterEndpointPages };

/** Daily cache: current when fetchedAt is the current UTC day; requireFresh=false accepts stale.
 * Exported for the shape-guard test (a cache predating a narrowed field must be rejected). */
export function readEndpointsCache(path: string, requireFresh: boolean): EndpointsCacheFile | null {
  let parsed: EndpointsCacheFile;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8")) as EndpointsCacheFile;
  } catch {
    return null;
  }
  if (typeof parsed?.slugs !== "object" || parsed.slugs === null || Object.keys(parsed.slugs).length === 0) return null;
  // Records narrowed before the input-price weight basis lack `weightPrice`; refetch rather than
  // silently dropping every route from the blend (the old cache cannot supply the router's sort key).
  // Records narrowed before the endpoint capability ceilings lack `contextLength`; refetch so the
  // role gate reads real values instead of treating every route's ceiling as unstated (null).
  // Records narrowed before the cache-read price lack `cacheReadPrice`; refetch so a role's
  // `cacheHitRate` reads real values instead of treating every route's cache price as unstated
  // (null → full input price, which would leave the knob silently inert for the rest of the day).
  const sample = Object.values(parsed.slugs).find((recs) => Array.isArray(recs) && recs.length > 0)?.[0];
  if (
    typeof sample !== "object" ||
    sample === null ||
    !("weightPrice" in sample) ||
    !("contextLength" in sample) ||
    !("cacheReadPrice" in sample)
  ) {
    return null;
  }
  if (requireFresh && parsed.fetchedAt?.slice(0, 10) !== new Date().toISOString().slice(0, 10)) return null;
  return parsed;
}

/** Pretty-printed with sorted keys for scannable diffs, mirroring the other caches. */
function writeEndpointsCache(path: string, fetchedAt: string, slugs: OpenRouterEndpointPages): void {
  const cache: EndpointsCacheFile = {
    fetchedAt,
    source: "https://openrouter.ai/<slug> model pages (RSC flight)",
    slugCount: Object.keys(slugs).length,
    slugs,
  };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, sortedStringify(cache));
  console.error(`wrote ${path}`);
}

/** Daily cache: current when fetchedAt is the current UTC day; requireFresh=false accepts stale. */
function readDesignArenaCache(path: string, requireFresh: boolean): DesignArenaCacheFile | null {
  let parsed: DesignArenaCacheFile;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8")) as DesignArenaCacheFile;
  } catch {
    return null;
  }
  if (typeof parsed?.categories !== "object" || parsed.categories === null) return null;
  if (requireFresh && parsed.fetchedAt?.slice(0, 10) !== new Date().toISOString().slice(0, 10)) return null;
  return parsed;
}

/** Pretty-printed with sorted keys for scannable diffs, mirroring the OpenRouter cache. */
function writeDesignArenaCache(path: string, fetchedAt: string, categories: Record<string, DesignArenaEntry[]>): void {
  const cache: DesignArenaCacheFile = { fetchedAt, source: DESIGN_ARENA_URL, categories };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, sortedStringify(cache));
  console.error(`wrote ${path}`);
}

/** One leaderboard board from the keyless endpoint (no Authorization header —
 * verified 200 across categories); null on non-200, a thrown fetch, or an
 * unusable payload shape. Only rows with a string modelId and a number elo are
 * kept; battles coerces to 0 when absent. */
export async function fetchDesignArenaBoard(arenaType: string, category: string): Promise<DesignArenaEntry[] | null> {
  try {
    const res = await fetch(DESIGN_ARENA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "user-agent": UA },
      body: JSON.stringify({ arenaType, category }),
    });
    if (!res.ok) {
      // Release the body: an unread, uncancelled response keeps undici's
      // keep-alive socket busy and the process alive after the report is
      // written (issue #139).
      await res.body?.cancel();
      console.error(`design arena fetch failed: HTTP ${res.status} (${arenaType}/${category})`);
      return null;
    }
    const parsed: unknown = await res.json();
    if (typeof parsed !== "object" || parsed === null || !("data" in parsed)) return null;
    const rows: unknown = parsed.data;
    if (!Array.isArray(rows)) return null;
    const out: DesignArenaEntry[] = [];
    for (const row of rows) {
      if (typeof row !== "object" || row === null) continue;
      const modelId: unknown = "modelId" in row ? row.modelId : null;
      const elo: unknown = "elo" in row ? row.elo : null;
      if (typeof modelId !== "string" || typeof elo !== "number") continue;
      const battles: unknown = "battles" in row ? row.battles : 0;
      const btStdErr: unknown = "btStdErr" in row ? row.btStdErr : null;
      const winRate: unknown = "winRate" in row ? row.winRate : null;
      out.push({
        modelId,
        elo,
        battles: typeof battles === "number" ? battles : 0,
        btStdErr: typeof btStdErr === "number" ? btStdErr : null,
        winRate: typeof winRate === "number" ? winRate : null,
      });
    }
    return out;
  } catch {
    console.error(`design arena fetch failed (${arenaType}/${category})`);
    return null;
  }
}

/** Board rows -> llm-stats-id-keyed entries. Endpoint ids are undated and
 * separator-inconsistent (`claude-fable-5-1` vs `claude-fable-5.1`), so both
 * sides go through normalizeDesignId; duplicate llm-stats ids (dated
 * snapshots) keep the first row in leaderboard order and warn. */
function buildDesignArenaIndex(models: Model[], entries: DesignArenaEntry[]): Record<string, DesignArenaEntry> {
  const idByNorm: Record<string, string> = {};
  for (const m of models) {
    const key = normalizeDesignId(m.id);
    if (idByNorm[key] !== undefined) {
      console.error(`design arena: id collision ${idByNorm[key]}/${m.id} -> ${key}; keeping ${idByNorm[key]}`);
    } else {
      idByNorm[key] = m.id;
    }
  }
  const out: Record<string, DesignArenaEntry> = {};
  for (const e of entries) {
    const id = idByNorm[normalizeDesignId(e.modelId)];
    if (id !== undefined) out[id] = e;
  }
  return out;
}

/** The two Design Arena routes merged: start from the OR mirror
 * (`benchmarks[permaslug].da` — no battle counts, a snapshot of unknown sample
 * age) and let the endpoint override where its sample clears
 * DESIGN_MIN_BATTLES. Never average the two — same Elo family, mean diff
 * −1.0 (website) … −5.1 (svg), maxAbs 87; the endpoint wins only on sample
 * size, the OR mirror stays the fallback snapshot. */
function mergeDesignElo(orElo: Record<string, number>, da: Record<string, DesignArenaEntry> | null): Record<string, number> {
  const out: Record<string, number> = { ...orElo };
  if (da === null) return out;
  for (const [id, entry] of Object.entries(da)) {
    if (entry.battles >= DESIGN_MIN_BATTLES) out[id] = entry.elo;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Data load + ranking (shared by the CLI and the plugin)
// ---------------------------------------------------------------------------

/**
 * Design Arena keyless leaderboard endpoint (POST designarena.ai/api/leaderboard):
 * a fresher `models-website` board with battle counts — merged over the OR mirror
 * with a battles floor — plus the `agents/agon_webapps` Elo for the report. Same
 * cache -> fetch -> stale-cache chain as OpenRouter, non-fatal throughout: on
 * total failure the caller falls back to the OR mirror alone. Only called when a
 * ranked role weights `website` (see `loadRankData`).
 */
async function loadDesignArenaBoards(refresh: boolean): Promise<{ website: DesignArenaEntry[] | null; agon: DesignArenaEntry[] | null }> {
  const daBoards = [
    { key: "models/website", arenaType: "models", category: "website" },
    { key: "agents/agon_webapps", arenaType: "agents", category: "agon_webapps" },
  ];
  const boards: Record<string, DesignArenaEntry[]> = {};
  const cachedDa = refresh ? null : readDesignArenaCache(DESIGN_ARENA_CACHE_PATH, true);
  if (cachedDa) {
    for (const b of daBoards) {
      const entries = cachedDa.categories[b.key];
      if (entries && entries.length > 0) boards[b.key] = entries;
    }
    if (Object.keys(boards).length === daBoards.length) {
      console.error(`using cache ${DESIGN_ARENA_CACHE_PATH} (fetched ${cachedDa.fetchedAt})`);
    }
  }
  if (Object.keys(boards).length !== daBoards.length) {
    for (const b of daBoards) {
      const entries = await fetchDesignArenaBoard(b.arenaType, b.category);
      // An empty board is never cached (the next run retries) — the OR rule.
      if (entries !== null && entries.length > 0) boards[b.key] = entries;
    }
    if (Object.keys(boards).length > 0) {
      writeDesignArenaCache(DESIGN_ARENA_CACHE_PATH, new Date().toISOString(), boards);
    } else {
      const stale = readDesignArenaCache(DESIGN_ARENA_CACHE_PATH, false);
      for (const b of daBoards) {
        const entries = stale?.categories[b.key];
        if (entries && entries.length > 0) boards[b.key] = entries;
      }
      if (Object.keys(boards).length > 0) {
        console.error(`using stale cache ${DESIGN_ARENA_CACHE_PATH} (fetched ${stale?.fetchedAt})`);
      }
    }
  }
  return { website: boards["models/website"] ?? null, agon: boards["agents/agon_webapps"] ?? null };
}

/**
 * Fetch the llm-stats leaderboard page. A non-OK status releases the body
 * before throwing: an unread, uncancelled response keeps undici's keep-alive
 * socket busy and the process alive after the report is written (issue #139).
 */
export async function fetchLeaderboardPage(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`Fetch failed: HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

/** The OpenRouter `find` payload, or the non-OK status. The body is cancelled on
 * a non-OK status for the same keep-alive reason as `fetchLeaderboardPage`. */
export type FindFetchResult = { ok: true; json: unknown } | { ok: false; status: number };

export async function fetchOpenRouterFind(): Promise<FindFetchResult> {
  const res = await fetch(OPENROUTER_FIND_URL, { headers: { "user-agent": UA } });
  if (!res.ok) {
    await res.body?.cancel();
    return { ok: false, status: res.status };
  }
  return { ok: true, json: await res.json() };
}

/**
 * The cache -> fetch -> stale-cache chain from the original main(): a fresh
 * same-day llm-stats cache wins; otherwise the leaderboard is fetched live and
 * cached; OpenRouter enrichment reuses its own fresh cache, else fetches, else
 * falls back to a stale cache (non-fatal — affected models just go unranked).
 * Throws only when llm-stats has neither fresh cache nor a usable fetch (§9 abort).
 */
export async function loadRankData(opts?: { refresh?: boolean; url?: string; roles?: Record<string, RoleDef>; extraMetrics?: readonly string[] }): Promise<RankData> {
  const refresh = opts?.refresh ?? false;
  const url = opts?.url ?? DEFAULT_URL;
  const extraMetrics = new Set(opts?.extraMetrics ?? []);
  // Design Arena is the only source a role can depend on exclusively (`website`).
  // When the caller names the roles it will rank and none weights `website`, skip
  // the endpoint fetch entirely — the OpenRouter mirror (part of the find payload
  // fetched anyway) still populates `designElo`. Undefined roles = fetch (the
  // standalone default, e.g. a caller that ranks every shipped role). An
  // `extraMetrics` entry forces the fetch too: the explorer's UI can weight any
  // shipped metric, so it passes the shipped keys even when no role weights them.
  const needsDesignArena = opts?.roles === undefined || extraMetrics.has("website") || Object.values(opts.roles).some((r) => r.weights.website !== undefined);
  // The writing leaderboard is the only source a role can depend on exclusively
  // (`writing`); skip its fetch when no ranked role weights it.
  const needsWriting = opts?.roles === undefined || extraMetrics.has("writing") || Object.values(opts.roles).some((r) => r.weights.writing !== undefined);

  const cached = refresh ? null : readCache(CACHE_PATH);
  let rows: LlmStatsRow[];
  let fetchedAt: string;
  let source: string;
  if (cached) {
    rows = cached.rankings;
    fetchedAt = cached.fetchedAt;
    source = cached.source;
    console.error(`using cache ${CACHE_PATH} (fetched ${fetchedAt})`);
  } else {
    const flight = extractFlight(await fetchLeaderboardPage(url));
    rows = extractJsonArray(flight, `"initialData":`) as LlmStatsRow[];
    if (!Array.isArray(rows) || rows.length === 0 || !rows[0].model_id) {
      throw new Error("Could not extract leaderboard rows from page payload");
    }
    fetchedAt = new Date().toISOString();
    source = url;
    writeCache(CACHE_PATH, fetchedAt, source, rows);
  }

  const models = buildModels(rows);

  // OpenRouter per-provider routes — the sole throughput and price sources. The find
  // payload (one traffic-getting route per model) is cached daily in
  // OPENROUTER_CACHE_PATH, the model pages (every provider route) in
  // OPENROUTER_ENDPOINTS_CACHE_PATH; the enrichment map is re-derived from both.
  // Non-fatal on failure: affected models simply lack throughput/price and are not
  // ranked; stale caches as last resort.
  let orMatched = 0;
  let orPriced = 0;
  let orData: Record<string, OrEnrichment> | null = null;
  let designElo: Record<string, number> = {};
  let findParsed: ParsedFindData = null;
  const cachedOr = refresh ? null : readOrCache(OPENROUTER_CACHE_PATH, true);
  if (cachedOr) {
    findParsed = parseFindData(cachedOr);
    if (findParsed) {
      designElo = findParsed.designElo;
      console.error(`using cache ${OPENROUTER_CACHE_PATH} (fetched ${cachedOr.fetchedAt})`);
    } else {
      console.error(`${OPENROUTER_CACHE_PATH}: unexpected payload shape; refetching`);
    }
  }
  if (!findParsed) {
    let cacheData: object | null = null;
    let cacheCount = 0;
    try {
      const orRes = await fetchOpenRouterFind();
      if (!orRes.ok) {
        console.error(`openrouter fetch failed: HTTP ${orRes.status}`);
      } else {
        const parsed = parseFindData(orRes.json);
        if (!parsed) {
          console.error("openrouter: unexpected payload shape; skipping enrichment");
        } else {
          // An empty map would poison the whole day; leave uncached so the next run retries.
          if (Object.keys(buildOpenRouterEnrichment(parsed.find)).length === 0) {
            console.error("openrouter: no enrichment data extracted; not caching");
          } else {
            findParsed = parsed;
            designElo = parsed.designElo;
            cacheData = parsed.data;
            cacheCount = parsed.find.models.length;
          }
        }
      }
    } catch {
      console.error("openrouter fetch failed");
    }
    if (findParsed && cacheData) {
      writeOrCache(OPENROUTER_CACHE_PATH, new Date().toISOString(), cacheData, cacheCount);
    }
    if (!findParsed) {
      // Fetch failed: a stale cache still beats losing ~100 models of coverage.
      const stale = readOrCache(OPENROUTER_CACHE_PATH, false);
      const staleParsed = stale ? parseFindData(stale) : null;
      if (staleParsed) {
        findParsed = staleParsed;
        designElo = staleParsed.designElo;
        console.error(`using stale cache ${OPENROUTER_CACHE_PATH} (fetched ${stale?.fetchedAt})`);
      }
    }
  }
  if (findParsed) {
    // Model pages are fetched only for slugs that match a leaderboard model
    // (~150 of ~540) — the others can't be ranked either way.
    const ids = new Set(models.map((m) => m.id));
    const wanted = new Set<string>();
    for (const row of findParsed.find.models) {
      const suffix = row.slug.split("/")[1] ?? row.slug;
      if (ids.has(suffix)) wanted.add(row.slug);
    }
    const pages = await loadEndpointPages([...wanted], refresh);
    orData = buildOpenRouterEnrichment(findParsed.find, pages);
  }
  if (orData) {
    ({ matched: orMatched, priced: orPriced } = applyOpenRouterData(models, orData));
    console.error(`openrouter: matched ${orMatched}/${models.length} models (throughput), ${orPriced} priced`);
  }

  // Design Arena endpoint boards — fetched only when a ranked role weights
  // `website` (the sole role-exclusive source). Skipped, the OR mirror in
  // `designElo` still stands and `website` is simply unused.
  let daWebsite: Record<string, DesignArenaEntry> | null = null;
  let daAgon: Record<string, DesignArenaEntry> | null = null;
  if (needsDesignArena) {
    try {
      const boards = await loadDesignArenaBoards(refresh);
      if (boards.website) daWebsite = buildDesignArenaIndex(models, boards.website);
      if (boards.agon) daAgon = buildDesignArenaIndex(models, boards.agon);
    } catch (e) {
      console.error(`design arena: ${e instanceof Error ? e.message : String(e)}; continuing on the OpenRouter mirror alone`);
    }
  }
  const mergedElo = mergeDesignElo(designElo, daWebsite);
  for (const m of models) m.designEloAgents = daAgon?.[m.id]?.elo ?? null;

  const design = applyDesignPercentiles(models, mergedElo);
  if (design.covered > 0) {
    console.error(`design arena: ${design.covered} models with a models-website Elo, ${design.imputed} imputed`);
  }

  // Writing leaderboard (WritingBench) — fetched only when a ranked role weights
  // `writing`. Skipped, `metrics.writing` stays null and the metric is unused.
  // The registry's writing source owns the URL, cache file, parse and fill.
  if (needsWriting) {
    const source = sourceForMetric("writing");
    const loaded = source === null ? null : await loadBenchmarkScores(source, refresh);
    if (loaded) {
      const writing = applyWritingScores(models, loaded.scores);
      console.error(`writing leaderboard: ${writing.covered} models with a WritingBench score, ${writing.imputed} imputed`);
    }
  }

  // External benchmark metrics: any metric a ranked role weights that the plugin
  // does not ship resolves through the benchmark-source registry (a declared
  // source, or the generic llm-stats benchmark). Fetched only when a ranked role
  // weights the metric; `opts.roles === undefined` fetches every declared source.
  // `extraMetrics` adds metrics no role weights (the explorer's UI can weight any
  // shipped key, so it passes them to keep its dataset a superset of any def it
  // can rank). Non-fatal: a source that fails leaves its metric unfilled and the
  // role ranks on the rest of its weights.
  const declared = loadDeclaredSources();
  const externalMetrics = new Set<string>();
  if (opts?.roles === undefined) {
    for (const decl of declared) externalMetrics.add(decl.metric);
  } else {
    for (const def of Object.values(opts.roles)) {
      for (const metric of Object.keys(def.weights)) externalMetrics.add(metric);
    }
  }
  for (const metric of extraMetrics) externalMetrics.add(metric);
  for (const metric of externalMetrics) {
    const source = sourceForMetric(metric, declared);
    if (source === null || source.external !== true || source.fetch === undefined) continue;
    const loaded = await loadBenchmarkScores(source, refresh);
    if (loaded === null) {
      console.error(`${source.id}: no data; ${metric} left unfilled`);
      continue;
    }
    const applied = applyBenchmarkScores(models, source, loaded.scores);
    console.error(`${source.id}: ${applied.covered} models with a ${metric} score, ${applied.imputed} imputed`);
  }

  return { models, fetchedAt, source, orMatched, orPriced };
}

/** Rank each role over the models. `roles` comes from resolved settings (shipped
 * defaults and/or user-defined role weight sets), not a hardcoded table.
 */
export function computeRankings(models: Model[], roles: Record<string, RoleDef>): Record<string, Ranked[]> {
  const rankings: Record<string, Ranked[]> = {};
  for (const [role, def] of Object.entries(roles)) rankings[role] = rankRole(def, models);
  return rankings;
}
