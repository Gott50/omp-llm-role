/**
 * Availability model: what the user's OpenRouter key can actually run.
 *
 * OpenRouter exposes no per-key model allowlist — availability is derived from
 * key tier + budget (tier gate), then every candidate must resolve to a concrete
 * entry in the omp catalog (provider "openrouter"), i.e. a selector omp can
 * dispatch. Ranking rows (llm-stats bare ids) map to catalog ids through
 * `resolveVariant` (exact -> newest dated -> bare -> ~org/…-latest alias).
 */
import { isRecord } from "./guards.ts";
import type { Model } from "./engine.ts";
import { providerCatalogIdFor, providerOffersFor } from "./provider-priority.ts";
import { DATED_RE, rankingIdOf } from "./ranking-id.ts";

export { rankingIdOf } from "./ranking-id.ts";

export type CatalogEntry = {
  provider: string;
  id: string;
  selector: string;
  name: string;
  contextWindow: number | null;
  maxTokens: number | null;
  reasoning: boolean;
  thinking: string[];
  input: string[];
  cost: { input: number; output: number } | null;
};

export type KeyMeta = {
  isFreeTier: boolean;
  limitRemaining: number;
  freeRemaining: number;
  creditsRemaining: number;
};

export type Tier = "billed" | "free" | "none";

const OPENROUTER_KEY_URL = "https://openrouter.ai/api/v1/key";
const OPENROUTER_CREDITS_URL = "https://openrouter.ai/api/v1/credits";

/** Thinking levels omp selectors may carry (`provider/model[:level]`). */
export const THINKING_LEVELS: Record<string, true> = {
  off: true,
  minimal: true,
  low: true,
  medium: true,
  high: true,
  xhigh: true,
  max: true,
  auto: true,
};

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/**
 * Bearer GETs of the key and credits endpoints with the omp-resolved token.
 * Both responses wrap their payload in `data`. Throws on non-OK — the caller
 * aborts (§9: without tier info no selector is trustworthy).
 */
export async function fetchKeyMeta(token: string, fetchImpl: typeof fetch = fetch): Promise<KeyMeta> {
  const headers = { authorization: `Bearer ${token}` };
  const keyRes = await fetchImpl(OPENROUTER_KEY_URL, { headers });
  if (!keyRes.ok) throw new Error(`openrouter ${OPENROUTER_KEY_URL}: HTTP ${keyRes.status}`);
  const creditsRes = await fetchImpl(OPENROUTER_CREDITS_URL, { headers });
  if (!creditsRes.ok) throw new Error(`openrouter ${OPENROUTER_CREDITS_URL}: HTTP ${creditsRes.status}`);
  const keyJson: unknown = await keyRes.json();
  const creditsJson: unknown = await creditsRes.json();
  const key = isRecord(keyJson) && isRecord(keyJson.data) ? keyJson.data : null;
  const credits = isRecord(creditsJson) && isRecord(creditsJson.data) ? creditsJson.data : null;
  if (!key || !credits) throw new Error("openrouter key/credits: unexpected payload shape");
  const freeReq = isRecord(key.free_model_daily_requests) ? key.free_model_daily_requests : {};
  return {
    isFreeTier: key.is_free_tier === true,
    limitRemaining: num(key.limit_remaining),
    freeRemaining: num(freeReq.remaining),
    creditsRemaining: num(credits.total_credits) - num(credits.total_usage),
  };
}

/** Tier gate: billed budget wins, else free daily quota, else run aborts. */
export function tierGate(meta: KeyMeta): Tier {
  const billedUsable = !meta.isFreeTier && meta.limitRemaining > 0 && meta.creditsRemaining > 0;
  if (billedUsable) return "billed";
  if (meta.freeRemaining > 0) return "free";
  return "none";
}

export type ProbeVerdict = "ok" | "blocked" | "unknown";

const OPENROUTER_COMPLETIONS_URL = "https://openrouter.ai/api/v1/chat/completions";

/** POST a one-token completion to OpenRouter with the shared request skeleton
 * (Bearer auth, JSON body, 20s timeout). Shared by `probeModel`, `probeRoute`
 * and `fetchAllowedProviders`. */
function completionRequest(token: string, body: unknown, fetchImpl: typeof fetch): Promise<Response> {
  return fetchImpl(OPENROUTER_COMPLETIONS_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
}

/** Extract `error.message` from a parsed OpenRouter error body, or "" when the
 * body does not carry one. */
function errorMessage(body: unknown): string {
  return isRecord(body) && isRecord(body.error) && typeof body.error.message === "string" ? body.error.message : "";
}

/** 404 bodies OpenRouter returns when a model has no runnable endpoint for this
 * account: the legacy "no allowed providers" body (the pinned provider is not a
 * candidate at all, or the whitelist excludes it), the guardrail/ZDR body, and
 * the newer routing body ("No endpoints found … Every candidate endpoint was
 * removed during routing") that names the deterministic filters — tier rows the
 * request did not opt into, the allowed-providers whitelist, and BYOK-only
 * endpoints with no key. All are account/request-shape facts, not transient
 * health, so they block a route. */
const BLOCKED_RE = /no allowed providers|guardrail restrictions and data policy|ZDR violation|every candidate endpoint was removed during routing/i;

/**
 * The verdict a probe response carries, shared by `probeModel` and `probeRoute`
 * so the model probe and the route probe cannot drift apart: a 2xx is `ok`, an
 * account-level 404 (no-allowed-providers, guardrail/ZDR, routing-filter
 * removal) is `blocked`, and everything else is
 * `unknown` (usable) — any other status (a 429, a 5xx), a 404 with any other
 * body, an unparseable body. Never throws.
 *
 * `toolBearing` scopes the `400 -> blocked` arm to the route probe: a 400 on a
 * request carrying omp's strict tool schema means the route rejects the shape
 * the real session sends. The tool-less model probe keeps `400 -> unknown` — a
 * 400 there is unrelated to the tool shape and must not block the whole model.
 */
async function verdictOf(res: Response, toolBearing = false): Promise<ProbeVerdict> {
  if (res.ok) return "ok";
  if (res.status === 400) return toolBearing ? "blocked" : "unknown";
  if (res.status !== 404) return "unknown";
  const body: unknown = await res.json().catch(() => null);
  return BLOCKED_RE.test(errorMessage(body)) ? "blocked" : "unknown";
}

/**
 * One-token completion probe: the only reliable signal for
 * account-level provider restrictions — neither `/api/v1/key` nor the catalog
 * endpoints expose the allowed-providers whitelist, but a real request's 404
 * body names it. Only the narrow no-allowed-providers verdict blocks a
 * candidate; every other failure is "unknown" and counts as usable (transient
 * errors are omp's runtime-fallback domain, not ours).
 */
export async function probeModel(token: string, catalogId: string, fetchImpl: typeof fetch = fetch): Promise<ProbeVerdict> {
  try {
    const res = await completionRequest(token, { model: catalogId, messages: [{ role: "user", content: "ok" }], max_tokens: 1 }, fetchImpl);
    return await verdictOf(res);
  } catch {
    return "unknown";
  }
}

/**
 * The tool definition omp sends on a real session: one minimal function tool
 * with `strict: true` and an `anyOf`-null property. Some providers (CoreWeave's
 * DeepSeek upstream) reject this shape with a 400 while accepting a tool-less
 * completion, so the route probe must carry it to see the real verdict.
 */
const ROUTE_PROBE_TOOLS = [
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
] as const;

/**
 * One-token completion bound to a single provider route (`provider.only`), the
 * same request skeleton as `probeModel` plus the route pin and omp's real tool
 * definition. The endpoints API and OpenRouter's routing table disagree — an
 * endpoint can list `status: 0` with 100% uptime and still 404 — so a real
 * request is the only reliable signal for whether a route is routable. An
 * account-level 404 (no-allowed-providers, guardrail/ZDR, routing-filter
 * removal) blocks a route, and so does a 400: the route
 * rejected the strict tool shape the real session sends. Every other status
 * (a 5xx, a 429), a 404 with any other body and a transport throw are
 * "unknown" and count as usable, exactly as `probeModel` does. Never throws.
 */
export async function probeRoute(token: string, catalogId: string, providerSlug: string, fetchImpl: typeof fetch = fetch): Promise<ProbeVerdict> {
  try {
    const res = await completionRequest(
      token,
      {
        model: catalogId,
        messages: [{ role: "user", content: "ok" }],
        max_tokens: 1,
        tools: ROUTE_PROBE_TOOLS,
        provider: { only: [providerSlug] },
      },
      fetchImpl,
    );
    return await verdictOf(res, true);
  } catch {
    return "unknown";
  }
}

/** 404 body OpenRouter returns when the account's allowed-providers privacy
 * whitelist leaves the canary provider without a runnable endpoint; the message
 * names the whitelist after "permits only:". */
const ALLOWED_PROVIDERS_RE = /permits only:\s*([^.]*)\./i;

/**
 * Harvest the account's allowed-providers privacy whitelist. The whitelist is
 * invisible to `/api/v1/key` and the catalog endpoints; the only place it
 * appears is the 404 body of a request that fails because of it. A canary
 * completion on a valid model with a nonexistent provider slug (`provider.only`)
 * 404s and names the whitelist. Returns null when the body does not name a
 * whitelist (no whitelist set), the response is not a 404, or the request
 * throws — never throws.
 */
export async function fetchAllowedProviders(token: string, modelId: string, fetchImpl: typeof fetch = fetch): Promise<Set<string> | null> {
  try {
    const res = await completionRequest(
      token,
      {
        model: modelId,
        messages: [{ role: "user", content: "ok" }],
        max_tokens: 1,
        provider: { only: ["__omp-llm-role-canary__"] },
      },
      fetchImpl,
    );
    if (res.status !== 404) return null;
    const body: unknown = await res.json().catch(() => null);
    const message = errorMessage(body);
    const match = ALLOWED_PROVIDERS_RE.exec(message);
    if (!match) return null;
    const providers = match[1]
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return providers.length > 0 ? new Set(providers) : null;
  } catch {
    return null;
  }
}

/**
 * Whether a route's `providerSlug` is permitted by the account's
 * allowed-providers whitelist. Whitelist entries are bare lab names
 * (`coreweave`) while route slugs are tiered (`coreweave/fp8`), so a match is
 * the entry itself or an `entry/` prefix.
 */
export function providerAllowed(allowed: ReadonlySet<string>, slug: string): boolean {
  for (const entry of allowed) {
    if (slug === entry || slug.startsWith(`${entry}/`)) return true;
  }
  return false;
}

/**
 * Prune every model's route pool to the allowed providers — the ONE
 * implementation of the whitelist prune the updater, the as-written pool and the
 * explorer's preview all apply, so the three cannot drift. A null whitelist (no
 * whitelist set / harvest failed) leaves the pools untouched. Returns the pruned
 * models and the number of routes dropped (the updater's notify line).
 */
export function pruneRoutesToAllowed(models: readonly Model[], allowed: ReadonlySet<string> | null): { models: Model[]; pruned: number } {
  if (allowed === null) return { models: [...models], pruned: 0 };
  let pruned = 0;
  const out = models.map((m) => {
    const routes = m.routes;
    if (routes === undefined) return m;
    const kept = routes.filter((r) => providerAllowed(allowed, r.providerSlug));
    pruned += routes.length - kept.length;
    return { ...m, routes: kept };
  });
  return { models: out, pruned };
}

// ---------------------------------------------------------------------------
// Keyed-catalog availability
// ---------------------------------------------------------------------------

/**
 * What the user's OpenRouter key can actually run, derived from the account
 * setting "Filter the model catalog for API keys": with it on, a
 * Bearer-authenticated `GET /api/v1/models` returns only the models the key may
 * use (provider restrictions and guardrails applied), while the unauthenticated
 * request still sees the public catalog. Set membership is the only signal —
 * the response carries no per-model access flag.
 *
 * `allowed`/`blocked` are populated only when `reason === "active"`; every other
 * reason leaves them empty so a consumer that forgets to check `active` degrades
 * to "unknown" rather than over-claiming "usable".
 */
export type KeyAvailability = {
  /** keyed catalog ⊊ public catalog → the OpenRouter filter is on. */
  active: boolean;
  reason: "active" | "no-filter" | "unavailable";
  /** ranking ids present in the keyed catalog (empty unless `active`). */
  allowed: ReadonlySet<string>;
  /** ranking ids present in the public catalog but not the keyed one (empty unless `active`). */
  blocked: ReadonlySet<string>;
  publicCount: number;
  keyedCount: number;
  /** ISO 8601. */
  fetchedAt: string;
};

const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";

/** Tolerant `data[].id` reader; null when the payload is not the expected shape. */
function modelIdsFromPayload(v: unknown): string[] | null {
  if (!isRecord(v) || !Array.isArray(v.data)) return null;
  const ids: string[] = [];
  for (const row of v.data) {
    if (isRecord(row) && typeof row.id === "string") ids.push(row.id);
  }
  return ids;
}

/**
 * Pure derivation of the availability mark from the two catalog id lists. Both
 * are normalized with `rankingIdOf` — the same identity space `resolveVariant`
 * and the engine's `Model.id` use — so `~org/x-latest`, `org/x:free` and
 * `org/x` collapse to one ranking id and aliases never produce a false "blocked".
 *
 * `active` requires a non-empty keyed list that is a **proper subset** of the
 * public one; equality (the setting is off) or a keyed id absent from public is
 * `no-filter`; an empty list is `unavailable`.
 */
export function computeKeyAvailability(publicIds: string[], keyedIds: string[], fetchedAt = new Date().toISOString()): KeyAvailability {
  const publicSet = new Set(publicIds.map(rankingIdOf));
  const keyedSet = new Set(keyedIds.map(rankingIdOf));
  const base = { publicCount: publicSet.size, keyedCount: keyedSet.size, fetchedAt };
  if (publicSet.size === 0 || keyedSet.size === 0) {
    return { active: false, reason: "unavailable", allowed: new Set(), blocked: new Set(), ...base };
  }
  const subset = keyedSet.size < publicSet.size && [...keyedSet].every((id) => publicSet.has(id));
  if (!subset) return { active: false, reason: "no-filter", allowed: new Set(), blocked: new Set(), ...base };
  return {
    active: true,
    reason: "active",
    allowed: keyedSet,
    blocked: new Set([...publicSet].filter((id) => !keyedSet.has(id))),
    ...base,
  };
}

/**
 * Fetch the public and key-authenticated catalogs in parallel and derive the
 * availability mark. **Never throws**: any transport, status, or shape failure
 * yields `reason: "unavailable"` with empty sets, so both callers (the explorer
 * and the updater) keep their current behavior on a transient OpenRouter outage.
 */
export async function fetchKeyAvailability(token: string, fetchImpl: typeof fetch = fetch): Promise<KeyAvailability> {
  const fetchedAt = new Date().toISOString();
  const unavailable: KeyAvailability = { active: false, reason: "unavailable", allowed: new Set(), blocked: new Set(), publicCount: 0, keyedCount: 0, fetchedAt };
  try {
    const [publicRes, keyedRes] = await Promise.all([
      fetchImpl(OPENROUTER_MODELS_URL),
      fetchImpl(OPENROUTER_MODELS_URL, { headers: { authorization: `Bearer ${token}` } }),
    ]);
    if (!publicRes.ok || !keyedRes.ok) return unavailable;
    const publicIds = modelIdsFromPayload(await publicRes.json());
    const keyedIds = modelIdsFromPayload(await keyedRes.json());
    if (publicIds === null || keyedIds === null) return unavailable;
    return computeKeyAvailability(publicIds, keyedIds, fetchedAt);
  } catch {
    return unavailable;
  }
}

/** Keep openrouter catalog rows the tier may run: never `:batch`; `:free` only on free tier. */
export function filterCatalog(catalog: CatalogEntry[], tier: Tier): CatalogEntry[] {
  if (tier === "none") return [];
  return catalog.filter((c) => {
    if (c.provider !== "openrouter" || c.id.endsWith(":batch")) return false;
    return tier === "free" ? c.id.endsWith(":free") : !c.id.endsWith(":free");
  });
}

/** Split a selector's trailing thinking suffix (`provider/model[:level]`):
 * `base` without the suffix, `level` the suffix or null. The single home for
 * the `:level` strip shared by `currentRankingId`, `providerPinOfSelector`, and
 * the extension's selector handling. */
export function splitThinkingSuffix(selector: string): { base: string; level: string | null } {
  const colon = selector.lastIndexOf(":");
  if (colon !== -1 && selector.slice(colon + 1) in THINKING_LEVELS) {
    return { base: selector.slice(0, colon), level: selector.slice(colon + 1) };
  }
  return { base: selector, level: null };
}

/** Identity of a configured selector for hysteresis/chain keys: drop `:level`,
 * a trailing `@<slug>` provider pin, and the provider prefix, then rankingIdOf.
 * A tiered pin (`@deepinfra/fp8`) is dropped whole — everything from the last
 * `@`. The first path segment is stripped when it is `openrouter` or a member of
 * `knownProviders` (the catalog's provider ids); an unknown prefix is kept, so a
 * hand-written bare selector is not misparsed. `knownProviders` absent = the
 * historical `openrouter/`-only rule.
 *
 * The strip is currently identity-preserving for the ranking id: `rankingIdOf`
 * takes the last path segment, so `flocta/x` and `x` normalize the same. The
 * parameter exists so a future identity that keeps the path can distinguish a
 * known provider from a hand-written prefix. */
export function currentRankingId(selector: string, knownProviders?: ReadonlySet<string>): string {
  const { base } = splitThinkingSuffix(selector);
  const at = base.lastIndexOf("@");
  const unpinned = at !== -1 ? base.slice(0, at) : base;
  const slash = unpinned.indexOf("/");
  const first = slash === -1 ? null : unpinned.slice(0, slash);
  const strip = first !== null && (first === "openrouter" || (knownProviders?.has(first) ?? false));
  return rankingIdOf(strip ? unpinned.slice(slash + 1) : unpinned);
}

/**
 * Map a ranking row id (llm-stats bare id) to a concrete catalog id among
 * tier-eligible candidates. Candidates match when their suffix after
 * the last `/` equals the ranking id, possibly after stripping `:free` and one
 * `-latest` (org prefixes, including `~`-prefixed, are ignored for matching).
 * Order: exact id -> newest dated -> bare -> `~org/…-latest` alias (last resort —
 * a valid selector beats no update). Never emits `:batch`; `:free` only on the
 * free tier. Ties break lexicographically. Null when nothing matches.
 */
export function resolveVariant(rankingId: string, candidates: CatalogEntry[], tier: "billed" | "free"): string | null {
  const pool = candidates
    .filter((c) => c.provider === "openrouter" && !c.id.endsWith(":batch") && (tier === "free" || !c.id.endsWith(":free")))
    .filter((c) => rankingIdOf(c.id) === rankingId)
    .map((c) => ({ id: c.id, bare: c.id.slice(c.id.lastIndexOf("/") + 1).replace(/:free$/, "") }));
  if (pool.length === 0) return null;
  const minLex = pool.reduce((a, b) => (b.id < a.id ? b : a));
  const exact = pool.filter((c) => c.bare === rankingId && !c.id.startsWith("~"));
  if (exact.length > 0) return exact.reduce((a, b) => (b.id < a.id ? b : a)).id;
  if (DATED_RE.test(rankingId)) {
    // The ranking id is itself dated: a ~-prefixed exact form still beats the alias.
    const datedExact = pool.filter((c) => c.bare === rankingId);
    if (datedExact.length > 0) return datedExact.reduce((a, b) => (b.id < a.id ? b : a)).id;
  }
  return minLex.id; // newest dated (equal dates) or ~org/…-latest alias — last resort
}

/**
 * Provider-scoped variant resolution: the concrete catalog id a ranking row
 * resolves to on `provider`. OpenRouter keeps the tier/keyed rules of
 * `resolveVariant`; any other provider is gated by its catalog membership
 * (the daily snapshot) through the provider-scoped variant chain — no tier
 * rules. Null when the provider does not offer the model.
 */
export function resolveProviderVariant(
  rankingId: string,
  provider: string,
  catalog: readonly CatalogEntry[],
  tier: "billed" | "free",
): string | null {
  if (provider === "openrouter") return resolveVariant(rankingId, catalog as CatalogEntry[], tier);
  return providerCatalogIdFor(rankingId, provider, catalog);
}

/** Attach the omp catalog's per-model data to the ranking rows: the
 * provider-scoped `thinking[]` level list and the per-provider offers.
 *
 * Thinking: only OpenRouter rows may set `thinkingLevels` (first non-empty list
 * by ranking id), so a non-OpenRouter provider's capability list never lands in
 * an `openrouter/...` selector. Models without an OpenRouter match keep
 * `thinkingLevels` undefined — the ranking falls back to the OR
 * `supports_reasoning` flag; a matched model with an empty list is priced bare
 * even when OR advertises `supports_reasoning`.
 *
 * Offers: every non-OpenRouter provider present in the catalog contributes its
 * offer (`catalogId`, 3:1 price or null, its own thinking list) to
 * `providerOffers`. The map is role-independent (all catalog providers, not a
 * role's priority list), so one enrichment serves every role. Undefined when no
 * non-OpenRouter provider offers the model. */
export function enrichCatalogData(models: Model[], catalog: CatalogEntry[]): void {
  const byRankingId = new Map<string, string[]>();
  const inputByRankingId = new Map<string, string[]>();
  for (const c of catalog) {
    if (c.provider !== "openrouter") continue;
    const rid = rankingIdOf(c.id);
    if (c.thinking.length > 0 && !byRankingId.has(rid)) byRankingId.set(rid, c.thinking);
    // The same first-row rule for the modality list: the gateway's own view of
    // what the model accepts, which the image gate reads.
    if (c.input.length > 0 && !inputByRankingId.has(rid)) inputByRankingId.set(rid, c.input);
  }
  for (const m of models) {
    const levels = byRankingId.get(m.id);
    if (levels) m.thinkingLevels = levels;
    const input = inputByRankingId.get(m.id);
    if (input) m.catalogInput = input;
    const offers = providerOffersFor(m, catalog);
    if (Object.keys(offers).length > 0) m.providerOffers = offers;
  }
}

/**
 * Tolerant parser for `omp models ls --json` output (`{"models": [...]}`) —
 * shared by the CLI report, the update shim, and anywhere else that consumes
 * omp's catalog. Unknown-shaped rows are skipped; missing optional fields default.
 */
export function catalogFromOmpModelsJson(v: unknown): CatalogEntry[] {
  if (!isRecord(v) || !Array.isArray(v.models)) return [];
  const out: CatalogEntry[] = [];
  for (const row of v.models) {
    if (!isRecord(row)) continue;
    if (typeof row.provider !== "string" || typeof row.id !== "string") continue;
    const thinking = Array.isArray(row.thinking) ? row.thinking.filter((t): t is string => typeof t === "string") : [];
    const input = Array.isArray(row.input) ? row.input.filter((t): t is string => typeof t === "string") : [];
    const cost = isRecord(row.cost) && typeof row.cost.input === "number" && typeof row.cost.output === "number"
      ? { input: row.cost.input, output: row.cost.output }
      : null;
    out.push({
      provider: row.provider,
      id: row.id,
      selector: typeof row.selector === "string" ? row.selector : `${row.provider}/${row.id}`,
      name: typeof row.name === "string" ? row.name : row.id,
      contextWindow: typeof row.contextWindow === "number" ? row.contextWindow : null,
      maxTokens: typeof row.maxTokens === "number" ? row.maxTokens : null,
      reasoning: row.reasoning === true,
      thinking,
      input,
      cost,
    });
  }
  return out;
}
