/**
 * Plugin settings for omp-llm-role: shipped defaults + deep-merged user
 * overrides from the omp plugin settings map.
 *
 * Source of truth (decision D1): `~/.omp/plugins/omp-plugins.lock.json` ->
 * `settings["omp-llm-role"]`, with `<cwd>/.omp/plugins/omp-plugins.lock.json`
 * merged under it (project wins). Keys are flat and dotted
 * (`roles.slow.weights.code=0.2`, written by `omp plugin config omp-llm-role
 * --set=k=v`) and are nested here; a `config` key holding JSON is accepted as a
 * power-user escape hatch for whole-object overrides.
 */

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { SUFFIX_LEVELS, type RoleDef, type SelectionMode } from "./engine.ts";
import { FEATURES, expandFeatures, featureById } from "./features.ts";
import { isRecord } from "./guards.ts";
import type { TokenProfile } from "./usage-ledger.ts";

/** User-level plugin settings lock file (the explorer's read/export target and
 * the default source for `readPluginSettingsMap`). */
export const PLUGIN_SETTINGS_PATH = join(homedir(), ".omp", "plugins", "omp-plugins.lock.json");

export const DEFAULT_ROLES: Record<string, RoleDef> = {
  default: {
    description: "Main workhorse: strong general coding-agent quality, sane cost",
    weights: { general: 0.4926, code: 0.1705, agents: 0.1137, tool_calling: 0.0947, throughput: 0.0285, price: 0.1 },
    required: ["general", "price", "throughput"],
    // `medium`, not bare: the session default is `auto` (config.yml
    // `defaultThinkingLevel`), so a bare selector runs at auto effort while
    // being priced at 1× — pinning a concrete level makes the ranking price
    // what runs. `medium` matches the old `auto` token overhead (1.5).
    thinking: "medium",
  },
  smol: {
    description: "Fast lightweight model: cheap and quick, still competent",
    weights: { price: 0.45, throughput: 0.22, general: 0.1571, code: 0.0943, tool_calling: 0.0786 },
    required: ["general", "price", "throughput"],
    thinking: "off",
  },
  slow: {
    description: "Most capable model for hard problems; cost and speed as tiebreakers",
    weights: { general: 0.60, code: 0.18, agents: 0.13, throughput: 0.04, price: 0.05 },
    required: ["general", "price", "throughput"],
    thinking: "high",
  },
  vision: {
    description: "Image understanding: vision index dominates",
    weights: { vision: 0.4767, general: 0.1833, reasoning: 0.1375, code: 0.055, throughput: 0.0275, price: 0.12 },
    required: ["vision", "general", "price", "throughput"],
    thinking: "medium",
    filters: { image: true },
  },
  plan: {
    description: "Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins",
    // 2026-10-03 (issue #16): `price` raised 0.12 → 0.25 so the cost posture
    // binds on the *reachable* pool — the pool the selector is chosen from.
    // Measured reachable leader-flip w_price 0.2175 (Hy4 preview →
    // DeepSeek-V4.1-Flash) vs full-pool 0.311 (Muse Spark 1.3 → Qwen3.8 Flash),
    // so 0.25 flips the actionable decision while leaving the full-pool #1
    // unchanged. Non-price weights rescaled by (1−0.25)/(1−0.12) = 0.852273:
    // general 0.704 → 0.6, long_context 0.1369 → 0.116676, throughput 0.0391 →
    // 0.033324 (Σ(non-price) = 0.75 = 1 − price). `q` is unchanged by the
    // rescale; only λ moves (0.00682 → 0.016667). The reachable flip lands on a
    // model whose `long_context` is imputed (capability fill 0.195, not
    // measured) — see Scoring rule 6.
    weights: { general: 0.6, long_context: 0.116676, throughput: 0.033324, price: 0.25 },
    required: ["reasoning", "general", "price", "throughput"],
    // `medium`: the old `auto` rationale (no reachable planning candidate lists
    // `medium`, so a `medium` pin wrote bare) is obsolete — the clamp now runs
    // and writes the model's own level (e.g. `:low`), never a bare selector, and
    // 288/318 thinking-capable catalog rows list `medium`.
    thinking: "medium",
  },
  commit: {
    description: "Commit messages: cheap and fast with decent general quality",
    weights: { price: 0.45, throughput: 0.2285, general: 0.2369, code: 0.0846 },
    required: ["general", "price", "throughput"],
    thinking: "off",
  },
  tiny: {
    description: "Background tasks (titles, memory): cheapest and fastest wins",
    weights: { price: 0.4, throughput: 0.35, general: 0.25 },
    required: ["general", "price", "throughput"],
    // `off`, like `commit`: titles/memory need no deliberation, and bare would
    // run at the session default (`auto`, ×1.857) while priced at 1×.
    thinking: "off",
  },
  task: {
    description: "Subagents: agentic + tool calling, moderate cost sensitivity",
    weights: { agents: 0.26, tool_calling: 0.18, code: 0.16, general: 0.22, throughput: 0.05, price: 0.13 },
    required: ["general", "price", "throughput"],
    // `medium` for the same reason as `default`: honest pricing of the effort
    // the session default already applies.
    thinking: "medium",
  },
  advisor: {
    description: "Advisor/watchdog: deep reasoning over long context",
    // 2026-09-30 rebalance. Measured on the 2026-09-30 cache (advisor-eligible
    // pool n=38): `long_context` covered 44.7% and `math` 76.3% of the pool, and
    // a missing weighted metric used to score 0 while still occupying its share
    // of the (1 − w_price) denominator — a coverage penalty, not a quality
    // signal. `math` is dropped (collinear with reasoning, r 0.759, and a
    // lottery at 76% coverage); `long_context` is kept (the most independent
    // capability axis, r 0.739/0.767 with reasoning/general) and is now
    // capability-filled at 0.195 like `website` (src/engine.ts CAPABILITY_FILL),
    // so its 44.7% coverage no longer penalizes. `reasoning`↔`general` were
    // collinear (r 0.972) and are now merged into `general` (2026-10-03, issue
    // #13), so the independent axes carry more. `price` is
    // raised to 0.20 (λ 0.0125) because the advisor fires on every primary turn
    // *and* every `task` subagent turn (config.yml task.agentAdvisor.task: on),
    // so spend is ~2× a per-turn count; `throughput` is raised to 0.1049 because
    // `syncBacklog: "1"` lets a slow advisor stall the primary up to 30s.
    // Non-price weights sum to 0.80 = 1 − price, as the (w/qW) blend requires.
    weights: { general: 0.5947, long_context: 0.1004, price: 0.2, throughput: 0.1049 },
    required: ["reasoning", "general", "price", "throughput"],
    // `medium`, matching `plan`: the same model (Hy4 preview) runs both roles, so
    // pricing advisor bare while plan is `medium` understated advisor by 1.857×.
    thinking: "medium",
  },
  designer: {
    description: "Design work: visual/UX judgement on image-capable models",
    // Opt-in: the only role that is not an omp built-in id, and the only one
    // whose ranking needs a role-exclusive source (Design Arena `website`). Off
    // by default so a stock run ranks the nine built-in roles and fetches only
    // their sources; enable with `roles.designer.enabled=true` (the plugin then
    // ranks it and fetches Design Arena). The shipped `agents/designer.md` is
    // discovered from the plugin's extension root regardless; its
    // `model: "@designer, @default"` chain falls through to `@default` when the
    // role is disabled (an unresolved `@x` is a literal pattern, so a bare
    // `@designer` would hard-fail — the chain is what keeps the agent spawnable).
    enabled: false,
    weights: { general: 0.26, code: 0.06, vision: 0.18, throughput: 0.15, price: 0.17, website: 0.18 },
    required: ["general", "price", "throughput"],
    // `medium` for the same reason as `plan`: the clamp writes the model's own
    // level, so a `medium` pin never writes bare.
    thinking: "medium",
    filters: { image: true },
  },
};

/**
 * Agents shipped in `agents/` (one `.md` per name). Each is opt-in: the plugin
 * keeps it in `task.disabledAgents` unless its same-named role is in the
 * resolved set — the shipped `designer` role is `enabled: false`, so the
 * `designer` agent is disabled until `roles.designer.enabled=true`. A test
 * asserts this list matches the shipped `agents/*.md` files.
 */
export const SHIPPED_AGENTS: string[] = ["designer"];


/**
 * Metrics a role weight/required entry may name.
 *
 * The six raw llm-stats benchmark pass rates (`gpqa`, `aime`, `swe_bench`,
 * `arc_agi`, `terminal_bench`, `tau_bench`) are weightable too: they are already
 * in `Model.metrics` and scored by `cardinalMetric` (gpqa chance-anchored at
 * 0.25, the rest raw 0-1). They are sparse (gpqa 62.5%, aime 30.5%, swe_bench
 * 29.0%, arc_agi/terminal_bench/tau_bench ~5-6% of the field), so weight them as
 * differentiators, never as `required` gates — a missing weighted metric
 * contributes 0 and turns q into a coverage score.
 */
export const KNOWN_METRICS: Record<string, true> = {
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
  mrcr: true,
  website: true,
  writing: true,
  gpqa: true,
  aime: true,
  swe_bench: true,
  arc_agi: true,
  terminal_bench: true,
  tau_bench: true,
  simpleqa_score: true,
  hle_score: true,
  mmmu_score: true,
  mmmu_pro_score: true,
  mmmlu_score: true,
  browsecomp_score: true,
  swe_bench_pro_score: true,
  mcp_atlas_score: true,
  apex_agents_score: true,
  osworld_score: true,
  scicode_score: true,
  screenspot_pro_score: true,
  charxiv_r_score: true,
  frontiermath_score: true,
  toolathlon_score: true,
  price: true,
  throughput: true,
};

/**
 * True when `name` is a weightable metric: a shipped `KNOWN_METRICS` key, or an
 * external benchmark key (`<namespace>:<local>`, both dot-free). The external
 * form is dot-free by construction — the flat dotted settings path splits on `.`
 * (`setNested(patchObj, key.split("."), value)`), so a dotted key mis-nests on
 * read-back. This is a pure name check (no registry import), so `settings.ts`
 * stays free of the engine-side registry and no import cycle forms.
 */
export function isKnownMetric(name: string): boolean {
  return name in KNOWN_METRICS || /^[a-z0-9_-]+:[a-z0-9_-]+$/.test(name);
}

/**
 * Live-session coupling: after the day-gated
 * session-start write, a freshly started session whose conversation is still
 * empty had its active model resolved from the pre-write config. Reapply the
 * new `default` selector to the session's active model so the user's first
 * prompt runs on the freshly ranked pick.
 */
export const ACTIVATE_DEFAULT_KEY = "activateDefaultOnEmptySession";

export type ResolvedSettings = {
  switchMargin: number;
  /**
   * Cost-side escape hatch from `switchMargin`: the margin is a flat
   * band on `value`, so a role with a loose posture (small λ) can refuse a
   * switch worth up to `switchMargin/λ` $/M. When a challenger sitting inside
   * the margin undercuts the incumbent's effective price by at least this
   * fraction (0.5 = at least twice as cheap), it is adopted anyway. 0 disables
   * the override.
   */
  priceSwitchFraction: number;
  writeFallbackChains: boolean;
  fallbackChainDepth: number;
  /**
   * Quality floor for the fallback chain's cheaper-or-equal candidates: a
   * candidate priced at or below the chosen model qualifies only if it retains
   * at least this fraction of the chosen model's `q`. 0 disables the floor (any
   * cheaper-or-equal candidate qualifies); 1 requires an exact quality match.
   */
  fallbackQualityFloor: number;
  /**
   * Model selection rule. `value` (default) picks the best-value model — today's
   * behaviour, byte-identical. `cheapest` picks the cheapest model that clears
   * `qualityFloor`. Opt-in: an upgrade changes nothing until the user asks.
   */
  selection: SelectionMode;
  /**
   * Quality floor for `cheapest` mode: a cheaper candidate qualifies only if it
   * retains at least this fraction of the pool's highest-`q` model's `q` (the
   * anchor — a quality statement, not the value leader). 0 disables the bar (any
   * candidate qualifies); 1 requires the anchor's exact `q`. Inert in `value`
   * mode.
   */
  qualityFloor: number;
  /**
   * Ordered omp provider ids to prefer (the first path segment of a selector,
   * `openrouter` included). Empty (default) = OpenRouter only, today's
   * behaviour. A role's own `providerPriority` overrides it (authored-wins).
   */
  providerPriority: string[];
  /**
   * Soft provider preference in [0, 1] (default 0.05): the bonus for the
   * provider at index `i` is `providerBonus / (i + 1)`. Applied in the
   * selection comparison, never in the ranking's `value`. A role's own
   * `providerBonus` overrides it (authored-wins).
   */
  providerBonus: number;
  /**
   * Global provider-discount overlay: provider id → fraction off (`0.9` = 90%
   * off, price × 0.1). Applied only to a provider path priced on its own
   * `reference` price; OpenRouter paths and `openrouter-proxy` paths are never
   * discounted. Default `{}` leaves every price unchanged.
   */
  providerDiscounts: Record<string, number>;
  roles: Record<string, RoleDef>;
  activateDefaultOnEmptySession: boolean;
  /** Opt-in reporting of unexpected plugin errors as GitHub issues on the
   *  plugin's own tracker: `off` (default) never files, `ask` shows the exact
   *  payload and files on confirmation (degrading to a prefilled URL when the
   *  session has no UI), `auto` files without asking. */
  errorReporting: "off" | "ask" | "auto";
  /** Global capability flags (`features.<id>`); a role's `features.<id>` overrides
   * the global in either direction. Expanded per role by `resolveSettings`. */
  features: Record<string, boolean>;
  /** Per-task token mix for the per-task price, used when the role has no
   *  recorded usage. `null` = no profile (the per-task price is absent). */
  tokenProfile: TokenProfile | null;
};

export const DEFAULT_SETTINGS: ResolvedSettings = {
  switchMargin: 0.02,
  priceSwitchFraction: 0.5,
  writeFallbackChains: true,
  fallbackChainDepth: 2,
  fallbackQualityFloor: 0.9,
  selection: "value",
  qualityFloor: 0.9,
  providerPriority: [],
  providerBonus: 0.05,
  providerDiscounts: {},
  roles: DEFAULT_ROLES,
  activateDefaultOnEmptySession: true,
  errorReporting: "off",
  features: {},
  tokenProfile: null,
};

/**
 * The global (non-`roles.`) projection of `ResolvedSettings`: the settings the
 * explorer's Settings panel edits and the preview consumes. `roles` is the only
 * field left out; `tokenProfile` stays an object here, while the lock file
 * carries it as the two flat keys `tokenProfile.inputTokens` /
 * `tokenProfile.outputTokens`.
 */
export type GlobalSettings = {
  switchMargin: number;
  priceSwitchFraction: number;
  writeFallbackChains: boolean;
  fallbackChainDepth: number;
  fallbackQualityFloor: number;
  selection: SelectionMode;
  qualityFloor: number;
  providerPriority: string[];
  providerBonus: number;
  providerDiscounts: Record<string, number>;
  activateDefaultOnEmptySession: boolean;
  errorReporting: "off" | "ask" | "auto";
  tokenProfile: TokenProfile | null;
  features: Record<string, boolean>;
};

/** Project the resolved settings onto their global half. The two maps are
 *  copied, so a caller cannot mutate the resolved settings through the result. */
export function globalSettingsOf(settings: ResolvedSettings): GlobalSettings {
  return {
    switchMargin: settings.switchMargin,
    priceSwitchFraction: settings.priceSwitchFraction,
    writeFallbackChains: settings.writeFallbackChains,
    fallbackChainDepth: settings.fallbackChainDepth,
    fallbackQualityFloor: settings.fallbackQualityFloor,
    selection: settings.selection,
    qualityFloor: settings.qualityFloor,
    providerPriority: [...settings.providerPriority],
    providerBonus: settings.providerBonus,
    providerDiscounts: { ...settings.providerDiscounts },
    activateDefaultOnEmptySession: settings.activateDefaultOnEmptySession,
    errorReporting: settings.errorReporting,
    tokenProfile: settings.tokenProfile === null ? null : { ...settings.tokenProfile },
    features: { ...settings.features },
  };
}

/** One row of the plugin's settings schema (omp's `PluginSettingSchema`): the
 *  flat, dotted key set omp's `/settings` Plugins tab renders and writes. */
export type PluginSettingSchema = {
  type: "string" | "number" | "boolean" | "enum";
  description?: string;
  default?: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
  values?: string[];
};

/** The plugin's settings schema, derived from the shipped defaults — the single
 *  source of truth for package.json `omp.settings` (asserted by a test). */
export function deriveSettingsSchema(): Record<string, PluginSettingSchema> {
  const schema: Record<string, PluginSettingSchema> = {
    switchMargin: {
      type: "number",
      description: "Value margin a challenger must beat the incumbent by before switching",
      default: DEFAULT_SETTINGS.switchMargin,
      min: 0,
      max: 1,
      step: 0.001,
    },
    priceSwitchFraction: {
      type: "number",
      description: "Adopt a challenger inside the margin when it is at least this fraction cheaper (0 disables)",
      default: DEFAULT_SETTINGS.priceSwitchFraction,
      min: 0,
      max: 1,
      step: 0.001,
    },
    writeFallbackChains: {
      type: "boolean",
      description: "Write per-role fallback chains into config.yml",
      default: DEFAULT_SETTINGS.writeFallbackChains,
    },
    fallbackChainDepth: {
      type: "number",
      description: "Number of fallback models per role chain",
      default: DEFAULT_SETTINGS.fallbackChainDepth,
      min: 0,
      step: 1,
    },
    fallbackQualityFloor: {
      type: "number",
      description: "Quality floor for a cheaper-or-equal fallback: the fraction of the chosen model's quality it must retain (0 disables)",
      default: DEFAULT_SETTINGS.fallbackQualityFloor,
      min: 0,
      max: 1,
      step: 0.001,
    },
    activateDefaultOnEmptySession: {
      type: "boolean",
      description: "Reapply the new default selector to an empty session's active model",
      default: DEFAULT_SETTINGS.activateDefaultOnEmptySession,
    },
    errorReporting: {
      type: "enum",
      description: "File unexpected plugin errors as GitHub issues (off, ask, auto)",
      default: DEFAULT_SETTINGS.errorReporting,
      values: ["off", "ask", "auto"],
    },
    selection: {
      type: "enum",
      description: "Model selection rule: value (best value, today's behaviour) or cheapest (cheapest model clearing qualityFloor)",
      default: DEFAULT_SETTINGS.selection,
      values: ["value", "cheapest"],
    },
    qualityFloor: {
      type: "number",
      description: "In cheapest mode, the fraction of the pool's highest-q model's quality a cheaper candidate must retain (0 disables; inert in value mode)",
      default: DEFAULT_SETTINGS.qualityFloor,
      min: 0,
      max: 1,
      step: 0.001,
    },
    providerPriority: {
      type: "string",
      description: "Comma-separated omp provider ids to prefer, in order (empty = OpenRouter only)",
      default: "",
    },
    providerBonus: {
      type: "number",
      description: "Soft provider preference (0–1): bonus/(position+1) in value mode, a price-fraction discount in cheapest mode",
      default: DEFAULT_SETTINGS.providerBonus,
      min: 0,
      max: 1,
      step: 0.001,
    },
    providerDiscounts: {
      type: "string",
      description: "JSON object of provider id → fraction off (0.9 = 90% off, price × 0.1); e.g. {\"flocta\": 0.9}",
      default: "{}",
    },
    "tokenProfile.inputTokens": {
      type: "number",
      description: "Input tokens per task for the per-task price (used when the role has no recorded usage)",
      min: 0,
    },
    "tokenProfile.outputTokens": {
      type: "number",
      description: "Output tokens per task for the per-task price (used when the role has no recorded usage)",
      min: 0,
    },
  };
  for (const row of FEATURES) {
    schema[`features.${row.id}`] = {
      type: "boolean",
      description: row.description,
      default: false,
    };
  }
  for (const [name, def] of Object.entries(DEFAULT_ROLES)) {
    const p = `roles.${name}`;
    schema[`${p}.enabled`] = {
      type: "boolean",
      description: `Enable the ${name} role`,
      default: def.enabled ?? true,
    };
    schema[`${p}.description`] = {
      type: "string",
      description: `Description of the ${name} role`,
      default: def.description,
    };
    schema[`${p}.thinking`] = {
      type: "enum",
      description: `Thinking level appended to the ${name} selector (clamped to each model's advertised range)`,
      default: def.thinking ?? "medium",
      values: Object.keys(SUFFIX_LEVELS),
    };
    schema[`${p}.providerPin`] = {
      type: "string",
      description: `Provider slug the ${name} role's requests are pinned to (OpenRouter @<slug> routing; empty = default routing)`,
    };
    schema[`${p}.cacheHitRate`] = {
      type: "number",
      description: `Assumed cache-hit rate (0–1) for ${name}'s input tokens; blends each route's cache-read price before the 3:1 blend (0 = off)`,
      default: def.cacheHitRate ?? 0,
      min: 0,
      max: 1,
      step: 0.01,
    };
    for (const row of FEATURES) {
      schema[`${p}.features.${row.id}`] = {
        type: "boolean",
        description: `Enable the ${row.label} capability for the ${name} role`,
        default: false,
      };
    }
    schema[`${p}.preferOwnProvider`] = {
      type: "boolean",
      description: `Bind ${name} requests to each model's best provider route (soft preference; never drops a model)`,
      default: false,
    };
    schema[`${p}.required`] = {
      type: "string",
      description: `Comma-separated metrics a model must have to rank for ${name}`,
      default: def.required.join(","),
    };
    schema[`${p}.filters.image`] = {
      type: "boolean",
      description: `Restrict the ${name} pool to image-capable models`,
      default: def.filters?.image ?? false,
    };
    schema[`${p}.filters.tools`] = {
      type: "boolean",
      description: `Restrict the ${name} pool to models with a tool-capable route`,
      default: def.filters?.tools ?? false,
    };
    schema[`${p}.filters.minContextTokens`] = {
      type: "number",
      description: `Drop ${name} routes whose endpoint context is below this (tokens; 0 = off)`,
      default: def.filters?.minContextTokens ?? 0,
      min: 0,
    };
    schema[`${p}.filters.minOutputTokens`] = {
      type: "number",
      description: `Drop ${name} routes whose endpoint output ceiling is below this (tokens; 0 = off)`,
      default: def.filters?.minOutputTokens ?? 0,
      min: 0,
    };
    schema[`${p}.filters.maxPriceUsdPerM`] = {
      type: "number",
      description: `Drop ${name} models whose role-priced blend exceeds this ($/M; 0 = off)`,
      default: def.filters?.maxPriceUsdPerM ?? 0,
      min: 0,
    };
    schema[`${p}.filters.preferredMinThroughput`] = {
      type: "number",
      description: `Soft throughput floor for ${name} routes (tok/s; 0 = off) — a below-floor route sorts last but is never dropped`,
      default: def.filters?.preferredMinThroughput ?? 0,
      min: 0,
    };
    schema[`${p}.lambda`] = {
      type: "number",
      description: `Explicit λ ($ per quality point) override for ${name}`,
      min: 0,
    };
    schema[`${p}.selection`] = {
      type: "enum",
      description: `Model selection rule for ${name} (overrides the global selection)`,
      default: def.selection ?? "value",
      values: ["value", "cheapest"],
    };
    schema[`${p}.qualityFloor`] = {
      type: "number",
      description: `Quality floor for ${name} in cheapest mode (overrides the global qualityFloor)`,
      default: def.qualityFloor ?? DEFAULT_SETTINGS.qualityFloor,
      min: 0,
      max: 1,
      step: 0.001,
    };
    schema[`${p}.providerPriority`] = {
      type: "string",
      description: `Comma-separated omp provider ids the ${name} role prefers, in order (empty = the global providerPriority)`,
      default: "",
    };
    schema[`${p}.providerBonus`] = {
      type: "number",
      description: `Soft provider preference (0–1) for the ${name} role (overrides the global providerBonus)`,
      default: DEFAULT_SETTINGS.providerBonus,
      min: 0,
      max: 1,
      step: 0.001,
    };
    for (const [metric, w] of Object.entries(def.weights)) {
      schema[`${p}.weights.${metric}`] = {
        type: "number",
        description: `Weight of ${metric} in the ${name} quality composite`,
        default: w,
        min: 0,
        max: 1,
        step: 0.001,
      };
    }
  }
  return schema;
}


/** Deep-merge `patch` into `target` in place; plain objects merge, everything else replaces. */
export function deepMergeInto(target: Record<string, unknown>, patch: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(patch)) {
    if (isRecord(v) && isRecord(target[k])) deepMergeInto(target[k], v);
    else target[k] = v;
  }
}

/** Set `value` at a dotted path, creating intermediate plain objects. A record
 * value deep-merges into an existing record leaf instead of replacing it, so a
 * flat dotted key (`roles.review.weights.general`) and a nested object
 * (`roles: { review: {...} }`) in the same settings map both survive. */
function setNested(target: Record<string, unknown>, path: string[], value: unknown): void {
  let node = target;
  for (let i = 0; i < path.length - 1; i++) {
    const k = path[i];
    // isRecord just checked (or we created) this node; the cast restates it for TS.
    if (!isRecord(node[k])) node[k] = {};
    node = node[k] as Record<string, unknown>;
  }
  const leaf = path[path.length - 1];
  if (isRecord(value) && isRecord(node[leaf])) deepMergeInto(node[leaf] as Record<string, unknown>, value);
  else node[leaf] = value;
}

/** Nearest ancestor dir (or `cwd` itself) containing a `.omp` or `.git` anchor; null when none.
 * Exported for the `/project-roles` divergence warning: omp reads `<cwd>/.omp` with no
 * walk-up, so a session launched in a subdirectory has an anchor that differs from the dir
 * omp actually reads. */
export function findProjectAnchor(cwd: string = process.cwd()): string | null {
  let dir = cwd;
  for (;;) {
    if (existsSync(join(dir, ".omp")) || existsSync(join(dir, ".git"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** The project plugin settings lock file omp reads for `cwd`:
 * `<cwd>/.omp/plugins/omp-plugins.lock.json`. omp resolves the project dir as
 * `<cwd>/.omp` with no walk-up, so the project-scope read must use the same dir
 * (not the walk-up anchor `findProjectAnchor` returns). */
export function projectLockPath(cwd: string = process.cwd()): string {
  return join(cwd, ".omp", "plugins", "omp-plugins.lock.json");
}

/**
 * Read the raw `settings["omp-llm-role"]` map: user-level lock file, with the
 * project lock file (`<cwd>/.omp/plugins/omp-plugins.lock.json`, omp's project
 * dir with no walk-up) merged over it. Missing files (or missing settings
 * entries) yield {}; unparseable lock files warn and yield {}.
 */
export function readPluginSettingsMap(paths?: { global?: string; project?: string | null }): Record<string, unknown> {
  const globalPath = paths?.global ?? PLUGIN_SETTINGS_PATH;
  // omp reads the project dir as `<cwd>/.omp` with no walk-up, so the default
  // project source is that dir's lock file (not the walk-up anchor). A missing
  // file yields {} and the global path stands alone.
  const projectPath = paths?.project === undefined ? projectLockPath() : paths?.project;

  const read = (path: string): Record<string, unknown> => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(path, "utf8"));
    } catch (err) {
      if (existsSync(path)) console.error(`omp-llm-role: ${path} unreadable (${err instanceof Error ? err.message : err})`);
      return {};
    }
    if (!isRecord(parsed) || !isRecord(parsed.settings)) return {};
    const own = parsed.settings["omp-llm-role"];
    return isRecord(own) ? own : {};
  };

  const merged: Record<string, unknown> = {};
  deepMergeInto(merged, read(globalPath));
  if (projectPath) deepMergeInto(merged, read(projectPath));
  return merged;
}

/**
 * The merge half of `resolveSettings`: shipped defaults + flat dotted keys +
 * nested objects + the `config` escape hatch, with no validation and no pruning.
 * Disabled roles (`enabled: false` / `weights: null`) survive in `roles`;
 * `resolveSettings` prunes them after validating, while `roleUniverse` needs them
 * to describe every role the plugin knows.
 */
function mergeRawSettings(raw: Record<string, unknown>): { merged: ResolvedSettings; errors: string[] } {
  const errors: string[] = [];
  const merged = structuredClone(DEFAULT_SETTINGS) as ResolvedSettings;

  // Flat dotted keys are nested into a fresh patch object, then deep-merged over the
  // defaults — so a nested `roles: {...}` value merges per role instead of replacing
  // the whole roles map (SPEC #8: the plugin deep-merges dotted keys itself).
  const patchObj: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === "config") continue;
    if (key === "suffixes" || key.startsWith("suffixes.")) {
      errors.push(`${key}: suffixes moved into roles — set roles.<role>.thinking instead`);
      continue;
    }
    setNested(patchObj, key.split("."), value);
  }
  deepMergeInto(merged as unknown as Record<string, unknown>, patchObj);
  const hatch = raw.config;
  if (hatch != null) {
    let obj: unknown = hatch;
    if (typeof hatch === "string") {
      try {
        obj = JSON.parse(hatch);
      } catch {
        errors.push("config: invalid JSON");
        obj = null;
      }
    }
    if (isRecord(obj)) deepMergeInto(merged as unknown as Record<string, unknown>, obj);
  }
  if (isRecord((merged as unknown as Record<string, unknown>).suffixes)) {
    errors.push("config: suffixes moved into roles — set roles.<role>.thinking instead");
  }
  // Normalize the role thinking level: a legacy `auto` (no longer a role level)
  // resolves to `medium` (the same 1.5 token overhead), and a role that omits
  // `thinking` is filled with `medium`, so every resolved def carries a concrete
  // level. The `RoleDef.thinking` type stays optional for partial defs and
  // tests; production defs are always pinned. Runs before validation, so a
  // legacy `auto` is accepted (mapped) rather than rejected.
  for (const rdef of Object.values(merged.roles)) {
    if (!isRecord(rdef)) continue;
    const t = (rdef as Record<string, unknown>).thinking;
    if (t === undefined || t === "auto") (rdef as Record<string, unknown>).thinking = "medium";
  }
  return { merged, errors };
}

/**
 * Coerce a `providerPriority` value to a trimmed, empty-dropped provider-id
 * list. The flat lock-file form is a comma-separated string (the `required`
 * precedent); an array of strings is accepted too. Returns `null` when the
 * value is neither form — the caller reports the error.
 */
function coerceProviderPriority(value: unknown): string[] | null {
  if (typeof value === "string") {
    return value
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) return [...value];
  return null;
}

/**
 * Validate a `providerPriority` value in place: coerce it to a provider-id
 * list and report one error per malformed entry. `prefix` is `""` for the
 * global key and `role <name>: ` for a per-role override. A malformed value
 * resets the field to `[]` so the resolved settings stay usable.
 */
function validateProviderPriority(target: Record<string, unknown>, prefix: string, errors: string[]): void {
  const raw = target.providerPriority;
  // Absent = unset: the caller fills it from the global (or the shipped default).
  if (raw === undefined) return;
  const list = coerceProviderPriority(raw);
  if (list === null) {
    errors.push(`${prefix}providerPriority: must be a comma-separated string or an array of provider ids, got ${JSON.stringify(raw)}`);
    target.providerPriority = [];
    return;
  }
  for (const id of list) {
    if (id.length === 0 || id.includes("@") || id.includes(":")) {
      errors.push(`${prefix}providerPriority: provider id ${JSON.stringify(id)} must be a non-empty string without "@" or ":"`);
    }
  }
  target.providerPriority = list;
}

/**
 * Validate a `providerBonus` value in place: a finite number in [0, 1]. A
 * malformed value is reported and reset to the shipped default.
 */
function validateProviderBonus(target: Record<string, unknown>, prefix: string, errors: string[]): void {
  const v = target.providerBonus;
  // Absent = unset: the caller fills it from the global (or the shipped default).
  if (v === undefined) return;
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1) {
    errors.push(`${prefix}providerBonus: must be a number in [0, 1], got ${JSON.stringify(v)}`);
    target.providerBonus = DEFAULT_SETTINGS.providerBonus;
  }
}

/**
 * Validate a `providerDiscounts` value in place: a record of provider id →
 * fraction off in [0, 1]. The lock file may carry the record directly (the
 * explorer's editor) or as a JSON string (omp's `/settings` tab, whose schema
 * row is a string). A non-record resets the field to `{}`; an invalid entry is
 * reported per provider and dropped, so the resolved settings stay usable.
 */
function validateProviderDiscounts(target: Record<string, unknown>, errors: string[]): void {
  const raw = target.providerDiscounts;
  if (raw === undefined) {
    target.providerDiscounts = {};
    return;
  }
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      errors.push(`providerDiscounts: must be an object of provider id → fraction in [0, 1], got ${JSON.stringify(raw)}`);
      target.providerDiscounts = {};
      return;
    }
  }
  if (!isRecord(value)) {
    errors.push(`providerDiscounts: must be an object of provider id → fraction in [0, 1], got ${JSON.stringify(raw)}`);
    target.providerDiscounts = {};
    return;
  }
  const out: Record<string, number> = {};
  for (const [provider, v] of Object.entries(value)) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1) {
      errors.push(`providerDiscounts.${provider}: must be a number in [0, 1], got ${JSON.stringify(v)}`);
      continue;
    }
    out[provider] = v;
  }
  target.providerDiscounts = out;
}

/** The legacy provider-preference keys (spec #116) that `providerDiscounts`
 * replaces. A lock file carrying any of them loads with a warning and the next
 * settings write strips them. Kept isolated so #152 can leave the strip in
 * place after the keys are removed from the schema. */
export const LEGACY_PROVIDER_KEYS = ["providerPriority", "providerBonus"] as const;

/** Every legacy provider-preference key present in a raw settings map: the
 * global keys, the nested per-role keys, and the flat `roles.<name>.<key>`
 * form. Empty when the lock file is clean. */
export function legacyProviderKeys(raw: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const key of LEGACY_PROVIDER_KEYS) if (key in raw) out.push(key);
  const roles = raw.roles;
  if (isRecord(roles)) {
    for (const [name, def] of Object.entries(roles)) {
      if (!isRecord(def)) continue;
      for (const key of LEGACY_PROVIDER_KEYS) if (key in def) out.push(`roles.${name}.${key}`);
    }
  }
  for (const key of Object.keys(raw)) {
    if (!key.startsWith("roles.")) continue;
    if (LEGACY_PROVIDER_KEYS.some((legacy) => key.endsWith(`.${legacy}`))) out.push(key);
  }
  return [...new Set(out)];
}

/**
 * Deep-merge the raw settings map over the shipped defaults and validate the
 * result. Roles whose resolved `weights` is null are dropped (explicit
 * opt-out). Never mutates the defaults. One error string per violation; an empty
 * error list means the settings are valid.
 */
export function resolveSettings(raw: Record<string, unknown>): { settings: ResolvedSettings; errors: string[] } {
  const { merged, errors } = mergeRawSettings(raw);

  if (typeof merged.switchMargin !== "number" || !Number.isFinite(merged.switchMargin) || merged.switchMargin < 0 || merged.switchMargin > 1) {
    errors.push(`switchMargin: must be a number in [0, 1], got ${JSON.stringify(merged.switchMargin)}`);
  }
  if (typeof merged.priceSwitchFraction !== "number" || !Number.isFinite(merged.priceSwitchFraction) || merged.priceSwitchFraction < 0 || merged.priceSwitchFraction > 1) {
    errors.push(`priceSwitchFraction: must be a number in [0, 1], got ${JSON.stringify(merged.priceSwitchFraction)}`);
  }
  if (typeof merged.writeFallbackChains !== "boolean") {
    errors.push(`writeFallbackChains: must be a boolean, got ${JSON.stringify(merged.writeFallbackChains)}`);
  }
  if (!Number.isInteger(merged.fallbackChainDepth) || merged.fallbackChainDepth < 0) {
    errors.push(`fallbackChainDepth: must be an integer >= 0, got ${JSON.stringify(merged.fallbackChainDepth)}`);
  }
  if (typeof merged.fallbackQualityFloor !== "number" || !Number.isFinite(merged.fallbackQualityFloor) || merged.fallbackQualityFloor < 0 || merged.fallbackQualityFloor > 1) {
    errors.push(`fallbackQualityFloor: must be a number in [0, 1], got ${JSON.stringify(merged.fallbackQualityFloor)}`);
  }
  if (typeof merged.activateDefaultOnEmptySession !== "boolean") {
    errors.push(
      `${ACTIVATE_DEFAULT_KEY}: must be a boolean, got ${JSON.stringify(merged.activateDefaultOnEmptySession)}`,
    );
  }
  if (merged.errorReporting !== "off" && merged.errorReporting !== "ask" && merged.errorReporting !== "auto") {
    errors.push(`errorReporting: must be one of off, ask, auto, got ${JSON.stringify(merged.errorReporting)}`);
  }
  if (merged.selection !== "value" && merged.selection !== "cheapest") {
    errors.push(`selection: must be one of value, cheapest, got ${JSON.stringify(merged.selection)}`);
  }
  if (typeof merged.qualityFloor !== "number" || !Number.isFinite(merged.qualityFloor) || merged.qualityFloor < 0 || merged.qualityFloor > 1) {
    errors.push(`qualityFloor: must be a number in [0, 1], got ${JSON.stringify(merged.qualityFloor)}`);
  }
  validateProviderPriority(merged as unknown as Record<string, unknown>, "", errors);
  validateProviderBonus(merged as unknown as Record<string, unknown>, "", errors);
  validateProviderDiscounts(merged as unknown as Record<string, unknown>, errors);

  // The per-task token profile: null (no profile), or a record whose two counts
  // are finite numbers >= 0. One error string per violation.
  const tokenProfile: unknown = merged.tokenProfile;
  if (tokenProfile !== null) {
    if (!isRecord(tokenProfile)) {
      errors.push(`tokenProfile: must be null or an object with inputTokens/outputTokens, got ${JSON.stringify(tokenProfile)}`);
    } else {
      for (const key of ["inputTokens", "outputTokens"] as const) {
        const v = tokenProfile[key];
        if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
          errors.push(`tokenProfile.${key}: must be a number >= 0, got ${JSON.stringify(v)}`);
        }
      }
    }
  }

  // Global capability flags (`features.<id>`): an unknown id or a non-boolean
  // value aborts the run (a typo must never silently do nothing). A non-record
  // `features` is reset so the per-role expansion below always gets a map.
  if (!isRecord(merged.features)) {
    errors.push(`features: must be an object, got ${JSON.stringify(merged.features)}`);
    merged.features = {};
  } else {
    for (const [id, v] of Object.entries(merged.features)) {
      if (featureById(id) === null) errors.push(`features.${id} is not a known capability`);
      if (typeof v !== "boolean") errors.push(`features.${id}: must be a boolean, got ${JSON.stringify(v)}`);
    }
  }

  for (const [name, rdef] of Object.entries(merged.roles)) {
    if (!isRecord(rdef)) {
      errors.push(`role ${name}: must be an object with weights/required, got ${JSON.stringify(rdef)}`);
      delete merged.roles[name];
      continue;
    }
    if (rdef.enabled !== undefined && typeof rdef.enabled !== "boolean") {
      errors.push(`role ${name}: enabled must be a boolean, got ${JSON.stringify(rdef.enabled)}`);
    }
    if (rdef.locked !== undefined && typeof rdef.locked !== "boolean") {
      errors.push(`role ${name}: locked must be a boolean, got ${JSON.stringify(rdef.locked)}`);
    }
    // enabled: false opts the role out of the resolved set entirely (shipped
    // opt-in roles); a user override to true re-enables it.
    if (rdef.enabled === false) {
      delete merged.roles[name];
      continue;
    }
    // weights: null opts the role out of the resolved set entirely.
    if (rdef.weights == null) {
      delete merged.roles[name];
      continue;
    }
    if (!isRecord(rdef.weights)) {
      errors.push(`role ${name}: weights must be an object or null, got ${JSON.stringify(rdef.weights)}`);
      delete merged.roles[name];
      continue;
    }
    let sum = 0;
    for (const [metric, w] of Object.entries(rdef.weights)) {
      if (!isKnownMetric(metric)) errors.push(`role ${name}: unknown metric "${metric}"`);
      if (typeof w !== "number" || !Number.isFinite(w) || w <= 0) errors.push(`role ${name}: weight ${metric} must be a number > 0`);
      else sum += w;
    }
    if (sum > 1.01 || sum < 0.99) errors.push(`role ${name}: weights sum ${Number(sum.toFixed(4))}`);
    const weights = rdef.weights as Record<string, number>;
    // `required` arrives as an array from the plugin's own write path, but omp's
    // `/settings` Plugins tab writes the flat string form (`"general, price"`).
    // Coerce the comma-separated string to a trimmed, empty-dropped array before
    // the array/known-metric validation below.
    const requiredRaw: unknown = rdef.required;
    if (typeof requiredRaw === "string") {
      rdef.required = requiredRaw
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    }
    if (rdef.required === undefined) rdef.required = [];
    if (!Array.isArray(rdef.required) || rdef.required.some((k) => typeof k !== "string")) {
      errors.push(`role ${name}: required must be an array of metric names`);
      rdef.required = [];
    }
    for (const k of rdef.required) {
      // `required` is the eligibility gate (metric must be non-null to rank), not a
      // weight — the shipped defaults require `throughput` without weighting it, so
      // membership in the known-metric set is the check, not presence in `weights`.
      if (!isKnownMetric(k)) errors.push(`role ${name}: required "${k}" is not a known metric`);
    }
    if (rdef.filters !== undefined) {
      if (!isRecord(rdef.filters)) errors.push(`role ${name}: filters must be an object`);
      else {
        if (rdef.filters.image !== undefined && typeof rdef.filters.image !== "boolean") {
          errors.push(`role ${name}: filters.image must be a boolean`);
        }
        if (rdef.filters.tools !== undefined && typeof rdef.filters.tools !== "boolean") {
          errors.push(`role ${name}: filters.tools must be a boolean`);
        }
        for (const key of ["minContextTokens", "minOutputTokens", "maxPriceUsdPerM", "preferredMinThroughput"] as const) {
          const v = rdef.filters[key];
          if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v < 0)) {
            errors.push(`role ${name}: filters.${key} must be a number ≥ 0`);
          }
        }
      }
    }
    if (rdef.thinking !== undefined && (typeof rdef.thinking !== "string" || !(rdef.thinking in SUFFIX_LEVELS))) {
      errors.push(`role ${name}: thinking must be one of ${Object.keys(SUFFIX_LEVELS).join(", ")}`);
      delete rdef.thinking;
    }
    if (rdef.lambda !== undefined) {
      if (typeof rdef.lambda !== "number" || !Number.isFinite(rdef.lambda) || rdef.lambda < 0) {
        errors.push(`role ${name}: lambda must be a number ≥ 0`);
        delete rdef.lambda;
      }
    }
    if (rdef.cacheHitRate !== undefined) {
      if (typeof rdef.cacheHitRate !== "number" || !Number.isFinite(rdef.cacheHitRate) || rdef.cacheHitRate < 0 || rdef.cacheHitRate > 1) {
        errors.push(`role ${name}: cacheHitRate must be a number in [0, 1]`);
        delete rdef.cacheHitRate;
      }
    }
    if (rdef.selection !== undefined && rdef.selection !== "value" && rdef.selection !== "cheapest") {
      errors.push(`role ${name}: selection must be one of value, cheapest`);
      delete rdef.selection;
    }
    if (rdef.qualityFloor !== undefined) {
      if (typeof rdef.qualityFloor !== "number" || !Number.isFinite(rdef.qualityFloor) || rdef.qualityFloor < 0 || rdef.qualityFloor > 1) {
        errors.push(`role ${name}: qualityFloor must be a number in [0, 1]`);
        delete rdef.qualityFloor;
      }
    }
    // providerPin is a provider slug (may be tiered like `deepinfra/fp8`); `@`
    // and `:` are the selector's own delimiters, so they cannot appear in it.
    if (rdef.providerPin !== undefined) {
      if (
        typeof rdef.providerPin !== "string" ||
        rdef.providerPin.length === 0 ||
        rdef.providerPin.includes("@") ||
        rdef.providerPin.includes(":")
      ) {
        errors.push(`role ${name}: providerPin must be a non-empty string without "@" or ":"`);
        delete rdef.providerPin;
      }
    }
    // Per-role capability flags (`roles.<role>.features.<id>`): an unknown id or
    // a non-boolean value aborts the run, naming the role and the key.
    if (rdef.features !== undefined) {
      if (!isRecord(rdef.features)) {
        errors.push(`role ${name}: features must be an object`);
        delete rdef.features;
      } else {
        for (const [id, v] of Object.entries(rdef.features)) {
          if (featureById(id) === null) errors.push(`role ${name}: features.${id} is not a known capability`);
          if (typeof v !== "boolean") errors.push(`role ${name}: features.${id} must be a boolean, got ${JSON.stringify(v)}`);
        }
      }
    }
    if (rdef.preferOwnProvider !== undefined && typeof rdef.preferOwnProvider !== "boolean") {
      errors.push(`role ${name}: preferOwnProvider must be a boolean, got ${JSON.stringify(rdef.preferOwnProvider)}`);
    }
    if (rdef.description === undefined) rdef.description = "";
    // Provider priority/bonus: the same forms and rules as the global keys,
    // then the authored-wins fill from the global (the `expandFeatures`
    // pattern) — a role that does not set them follows the global.
    validateProviderPriority(rdef as unknown as Record<string, unknown>, `role ${name}: `, errors);
    validateProviderBonus(rdef as unknown as Record<string, unknown>, `role ${name}: `, errors);
    rdef.providerPriority ??= [...merged.providerPriority];
    rdef.providerBonus ??= merged.providerBonus;
    // The resolved def is the EFFECTIVE def: the authored def with the enabled
    // flags' recommended knobs filled in (explicit keys win; `features` stripped).
    merged.roles[name] = expandFeatures(rdef, merged.features);
  }

  return { settings: merged, errors };
}

export type RoleKind = "default" | "plugin" | "user";

export type UniverseEntry = { kind: RoleKind; enabled: boolean; locked: boolean; def: RoleDef };

/** Every role the plugin knows: shipped DEFAULT_ROLES (disabled included) union
 *  roles present in the raw plugin settings map. Never mutates inputs. */
export function roleUniverse(raw: Record<string, unknown>, resolved: Record<string, RoleDef>): Record<string, UniverseEntry> {
  const { merged } = mergeRawSettings(raw);
  const rolesRaw = (merged as unknown as Record<string, unknown>).roles;
  const mergedRoles = isRecord(rolesRaw) ? (rolesRaw as Record<string, unknown>) : {};

  const entry = (name: string): UniverseEntry => {
    // Effective def = shipped default merged with the raw overrides (the merge
    // half never prunes disabled roles). A malformed override falls back to the
    // shipped def so the UI always has a def to render.
    const rawDef = mergedRoles[name];
    const def = (isRecord(rawDef) ? rawDef : DEFAULT_ROLES[name] ?? { description: "", weights: {}, required: [] }) as RoleDef;
    const enabled = name in resolved;
    // Provenance, not state: a shipped role is `default` while enabled and
    // `plugin` once it ships opt-in/disabled; anything else is lock-file-only.
    const kind: RoleKind = !(name in DEFAULT_ROLES) ? "user" : enabled ? "default" : "plugin";
    return { kind, enabled, locked: (def as RoleDef & { locked?: boolean }).locked === true, def };
  };

  // Insertion order: DEFAULT_ROLES order first, then lock-file-only names in
  // first-seen order (merged.roles already leads with the shipped keys).
  const out: Record<string, UniverseEntry> = {};
  for (const name of Object.keys(DEFAULT_ROLES)) out[name] = entry(name);
  for (const name of Object.keys(mergedRoles)) if (!(name in out)) out[name] = entry(name);
  return out;
}

