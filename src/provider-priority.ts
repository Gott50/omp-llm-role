/**
 * Provider vocabulary: the single home of the provider ids, offers, and the
 * per-provider capability/thinking gates (issues #116/#135/#152).
 *
 * A provider id is the first path segment of a selector (`flocta`,
 * `openrouter`), not an OpenRouter route slug (that is `providerPin`'s
 * `@<slug>`). Every provider omp has set up is a serving path for a model it
 * offers; the per-path ranking picks the best. There is no priority list and no
 * bonus. This module is pure: no I/O, no network, no subprocess.
 *
 * Import note: this module imports **types only** from `availability.ts` and
 * `engine.ts` (the frozen contract, CONTEXT.md §2), plus two runtime leaf
 * modules — `ranking-id.ts` and `thinking.ts` — which have no imports of their
 * own, so no cycle forms even though `availability.ts` and `engine.ts` call
 * into this module.
 */
import type { CatalogEntry } from "./availability.ts";
import type { Model } from "./engine.ts";
import { DATED_RE, rankingIdOf } from "./ranking-id.ts";
import { effectiveThinkingLevel, THINKING_LADDER, type SuffixLevel } from "./thinking.ts";

/** One provider's offer of a model: the provider's catalog id (the selector's
 * model part), the 3:1 in:out blend of the catalog cost when non-zero (else
 * null = available, no own price), that provider's thinking-level list, and the
 * input modalities its own catalog row accepts (`["text", "image"]`, ...). The
 * modalities are the provider's, not the model's: the same model can be
 * image-capable on OpenRouter and text-only on a provider that serves a
 * text-only build. */
export type ProviderOffer = { catalogId: string; price: number | null; thinking: string[]; input: string[] };

/**
 * Where a ranked model's price basis came from.
 *
 * - `openrouter`: the model's own OpenRouter blend (effective provider is the
 *   gateway).
 * - `reference`: the effective non-OpenRouter provider's catalog cost — omp's
 *   **reference hydration** of the model's list price, not the provider's own
 *   rate.
 * - `openrouter-proxy`: the effective non-OpenRouter provider has no own price,
 *   so the OpenRouter blend is used as a labelled proxy.
 * - `provider`: reserved label for an exact provider rate (a `modelOverrides`
 *   cost in the provider's `models.yml`). Not emitted today — the catalog cost
 *   is always a reference price — but kept in the union so the explorer and the
 *   docs can name the future state without a breaking type change.
 */
export type PriceSource = "openrouter" | "provider" | "reference" | "openrouter-proxy";

const OPENROUTER = "openrouter";

/**
 * The provider of a selector: its first path segment. A trailing `:level` and
 * an `@<slug>` pin always ride after the model part (after the first `/`), so
 * they never affect the first segment; a bare selector with no `/` is
 * `openrouter` (today's implicit provider).
 *
 *   providerOf("flocta/deepseek-v4.1-flash:high")      -> "flocta"
 *   providerOf("openrouter/x@deepinfra/fp8")           -> "openrouter"
 *   providerOf("deepseek-v4.1-flash")                  -> "openrouter"
 */
export function providerOf(selector: string): string {
  const slash = selector.indexOf("/");
  return slash === -1 ? OPENROUTER : selector.slice(0, slash);
}

/** 3:1 in:out blend of a catalog cost; null when the cost is absent or the
 * blend is not positive (a zero/unknown cost is "available, no own price"). */
function blendPrice(cost: { input: number; output: number } | null): number | null {
  if (!cost) return null;
  const blend = (3 * cost.input + cost.output) / 4;
  return blend > 0 ? blend : null;
}

function isDated(id: string): boolean {
  return DATED_RE.test(id);
}

function stripDate(id: string): string {
  return isDated(id) ? id.replace(DATED_RE, "") : id;
}

function dateOf(id: string): number {
  const m = id.match(DATED_RE);
  return m ? Number(m[1]) : 0;
}

/** A provider's `auto` pseudo-model and any id that already carries the
 * provider prefix are excluded from the join (they would produce a
 * double-prefixed selector). */
function isExcludedRow(row: CatalogEntry, provider: string): boolean {
  if (rankingIdOf(row.id) === "auto") return true;
  return row.id.startsWith(`${provider}/`);
}

/**
 * Match rank of a provider row against a model id, mirroring OpenRouter's
 * variant chain: exact -> newest dated -> bare -> alias. Lower rank wins; the
 * `date` breaks ties within the "newest dated" ranks (higher = newer).
 *
 * - 0 exact (non-`~`): the row's ranking id equals the model id.
 * - 1 newest dated (non-`~`): the model id is undated and the row is a dated
 *   variant of it (`model-1017`).
 * - 2 bare (non-`~`): the model id is dated and the row is its undated form.
 * - 3 alias exact (`~`): a `~org/…-latest` row whose ranking id equals the
 *   model id.
 * - 4 alias dated (`~`): a `~` row that is a dated variant of an undated model.
 * - 5 alias bare (`~`): a `~` row that is the undated form of a dated model.
 */
function matchOf(modelId: string, rowId: string): { rank: number; date: number } | null {
  const rid = rankingIdOf(rowId);
  const alias = rowId.startsWith("~");
  const modelDated = isDated(modelId);
  const ridDated = isDated(rid);
  const date = ridDated ? dateOf(rid) : 0;
  if (rid === modelId) return { rank: alias ? 3 : 0, date };
  if (!modelDated && ridDated && stripDate(rid) === modelId) return { rank: alias ? 4 : 1, date };
  if (modelDated && rid === stripDate(modelId)) return { rank: alias ? 5 : 2, date: 0 };
  return null;
}

/** The provider's catalog row for a model id, or null when the provider does
 * not offer it. Provider-scoped: only rows with `row.provider === provider`. */
function providerRowFor(modelId: string, provider: string, catalog: readonly CatalogEntry[]): CatalogEntry | null {
  let best: { row: CatalogEntry; rank: number; date: number } | null = null;
  for (const row of catalog) {
    if (row.provider !== provider || isExcludedRow(row, provider)) continue;
    const match = matchOf(modelId, row.id);
    if (!match) continue;
    if (!best) {
      best = { row, ...match };
      continue;
    }
    if (match.rank !== best.rank) {
      if (match.rank < best.rank) best = { row, ...match };
      continue;
    }
    // Same rank: "newest dated" prefers the higher date; every other rank
    // breaks ties lexicographically (the resolveVariant convention).
    if ((match.rank === 1 || match.rank === 4) && match.date !== best.date) {
      if (match.date > best.date) best = { row, ...match };
      continue;
    }
    if (row.id < best.row.id) best = { row, ...match };
  }
  return best?.row ?? null;
}

/** The provider's catalog id for a ranking model id, or null when the provider
 * does not offer it. The provider-scoped variant chain (exact -> newest dated ->
 * bare -> alias), `auto`/prefixed rows excluded. */
export function providerCatalogIdFor(modelId: string, provider: string, catalog: readonly CatalogEntry[]): string | null {
  return providerRowFor(modelId, provider, catalog)?.id ?? null;
}

/**
 * Every non-OpenRouter provider's offer of the model, keyed by provider id.
 * OpenRouter is never in the map (the model's own price and throughput are the
 * OpenRouter blend). A provider with no routable row is absent. The catalog is
 * the provider set: every provider omp has set up is considered.
 */
export function providerOffersFor(model: Model, catalog: readonly CatalogEntry[]): Record<string, ProviderOffer> {
  const offers: Record<string, ProviderOffer> = {};
  const providers = new Set(catalog.map((c) => c.provider));
  for (const provider of providers) {
    if (provider === OPENROUTER) continue;
    const row = providerRowFor(model.id, provider, catalog);
    if (!row) continue;
    offers[provider] = { catalogId: row.id, price: blendPrice(row.cost), thinking: row.thinking, input: row.input };
  }
  return offers;
}

/** The input modalities a role's filters require of the provider that serves
 * it. Today the only capability filter is `image`; the list form keeps the door
 * open for a second one without a boolean-per-capability ladder. */
export function requiredCapabilities(filters: { image?: boolean } | undefined): string[] {
  return filters?.image === true ? ["image"] : [];
}

/**
 * Whether a model itself serves a required input modality on the **OpenRouter**
 * arm: the llm-stats `multimodal` flag AND, when the omp catalog has an
 * OpenRouter row for it, that row's own `input` list — omp's view of what the
 * gateway accepts. A model llm-stats calls multimodal whose OpenRouter row is
 * text-only cannot be sent an image through the gateway, so the row wins; with
 * no OpenRouter row the flag is the only signal and is trusted. A capability
 * with no signal is never assumed (false), so the gate fails closed.
 */
export function modelSupportsCapability(model: Model, capability: string): boolean {
  if (capability !== "image") return false;
  if (model.multimodal !== true) return false;
  return model.catalogInput === undefined || model.catalogInput.includes("image");
}

/** The level the model runs on the OpenRouter arm for a role pinned to `pin` —
 * the reference the thinking gate compares a provider against. */
export function openRouterThinkingLevel(model: Model, pin: SuffixLevel): SuffixLevel {
  return effectiveThinkingLevel(pin, model.thinkingLevels, model.thinking);
}

/** One provider the thinking gate skipped, with the levels that explain why. */
export type ProviderThinkingSkip = { provider: string; level: SuffixLevel; orLevel: SuffixLevel; noLevels: boolean };

/**
 * The non-OpenRouter providers the thinking gate skips for a role pinned to
 * `pin`: each offer whose clamped level is **strictly below** the model's
 * OpenRouter level. Empty for a bare role (`pin === undefined`) — there is no
 * level to degrade. The capability gate is applied first, so a provider already
 * dropped for a missing input modality is not reported as a thinking skip.
 */
export function thinkingSkipsFor(model: Model, required: readonly string[], pin: SuffixLevel | undefined): ProviderThinkingSkip[] {
  if (pin === undefined) return [];
  const orLevel = openRouterThinkingLevel(model, pin);
  const out: ProviderThinkingSkip[] = [];
  for (const [provider, offer] of Object.entries(model.providerOffers ?? {})) {
    if (!required.every((capability) => offer.input.includes(capability))) continue;
    const level = effectiveThinkingLevel(pin, offer.thinking, offer.thinking.length > 0);
    if (THINKING_LADDER.indexOf(level) < THINKING_LADDER.indexOf(orLevel)) {
      out.push({ provider, level, orLevel, noLevels: offer.thinking.length === 0 });
    }
  }
  return out;
}

/**
 * Whether a provider offer can serve the role:
 *
 * 1. **Capability gate.** The offer's own catalog row must accept every
 *    required input modality, so a role that requires image input never routes
 *    to (or is priced on) a provider serving a text-only build of the model.
 * 2. **Thinking gate** (issue #135). For a thinking role, the offer's clamped
 *    level must not be **strictly below** the model's OpenRouter level: the
 *    provider would silently run the role at a lower effort than the model
 *    itself supports. Equal or higher is kept. A bare role (`pin === undefined`)
 *    has no level to degrade, so the gate is inert.
 *
 * `orLevel` is the model's OpenRouter level for the role (undefined for a bare
 * role). The OpenRouter arm is gated separately by `modelSupportsCapability`.
 */
export function providerPassesGates(offer: ProviderOffer, required: readonly string[], pin: SuffixLevel | undefined, orLevel: SuffixLevel | undefined): boolean {
  if (!required.every((capability) => offer.input.includes(capability))) return false;
  if (pin === undefined || orLevel === undefined) return true;
  const level = effectiveThinkingLevel(pin, offer.thinking, offer.thinking.length > 0);
  return THINKING_LADDER.indexOf(level) >= THINKING_LADDER.indexOf(orLevel);
}

/**
 * The selector suffix for a non-OpenRouter provider at `level`. The `:off` trap
 * (issue #135): a provider whose own catalog row does not advertise `off` must
 * not be sent `reasoning_effort: "off"` (flocta rejects it), so the suffix is
 * **bare** — omp emits no reasoning parameter. When the row does advertise
 * `off`, `:off` is written. Every other level is written verbatim. OpenRouter
 * keeps `:off` (it is the reference and accepts it).
 */
export function providerLevelSuffix(level: SuffixLevel, thinking: readonly string[]): string {
  if (level === "off" && !thinking.includes("off")) return "";
  return `:${level}`;
}
