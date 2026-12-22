# Architecture

Maintainer map of the `omp-llm-role` plugin: how the modules fit together, the
runtime contract they must satisfy, and the invariants a change must not break.

- User-facing install/usage: [`../../README.md`](../../README.md).
- How it is verified: [`testing.md`](testing.md).
- Where the numbers come from: [`data-sources.md`](data-sources.md).

## Module map

Every tracked source file, with its role and the symbols a caller depends on.

### CLI entry points (`src/cli/`, Node, type-stripping)

The two surfaces that have no omp command. Everything else is reached through
the extension's `/refresh-roles`, `/explore-roles` and `/create-agent`.

| File | Role |
|---|---|
| `src/cli/llm-role-rank.ts` | Report surface. Thin CLI over `src/engine.ts`: parses `--top/--json/--out/--refresh/--all/--url`, calls `loadRankData` + `reportRankings` (shipped defaults, no provider discounts), renders the per-role markdown tables and the suggested `modelRoles` YAML (resolved through `resolveVariant`). Exports `formatRankings`, `formatModelRolesYaml`, `reportRoles`, `reportRankings`; `main()` runs only when the module is the entry point. |
| `src/cli/create-role.ts` | `node src/cli/create-role.ts --name <role> --weights m=w,...` — writes one validated role into the settings lock file through `writeRoleSettings`. |

### `src/` core

| File | Role / key exports |
|---|---|
| `src/engine.ts` | Ranking engine shared by CLI and plugin. Fetch/cache chain per source, cardinal transforms, value scoring. Exports `loadRankData`, `computeRankings`, `buildModels`, `rankRole`, `paretoFrontier`, `barSelection` (the cheapest-above-bar pick for `cheapest` mode), `pickOrder` (its pick comparator), `cardinalMetric`, `roleLambda`, `thinkingPriceFactor`, `CAPABILITY_FILL`, `SUFFIX_LEVELS`, `THINKING_LADDER`, `THINKING_TOKEN_OVERHEAD`, `parseFindData`, `parseModelPage`, `narrowEndpointRecord`, `buildOpenRouterEnrichment`, `applyOpenRouterData`, `hasEndpointFilters`, `routePassesEndpointFilters`, `modelPassesEndpointFilters`, `endpointFilterDrops`, the route-price accessors (`routeInputPrice`, `routeEffectivePrice`, `routeOutputPrice`, `blendOutputPrice`), `applyDesignPercentiles`, `applyWritingScores`, `extractFlight`, `extractJsonArray`, the cache readers/writers, and the `Model`/`RoleDef`/`Ranked`/`RankData`/`OpenRouterEndpointRecord`/`SelectionMode`/`BarSelection` types. Re-exports `normalizeDesignId` and `parseWritingEvidence` from the benchmark-source registry. `loadRankData` takes optional `onProgress` (a per-source step event: before the leaderboard fetch, before the OpenRouter find fetch, per completed model page with `done`/`total`, before Design Arena, before the writing leaderboard, and before each external benchmark source) and `cacheDir` (the daily-cache directory, defaulting to the repo cache and threaded into every cache read/write, including the writing and external `loadBenchmarkScores` calls) — the hermetic progress seam (spec #160). |
| `src/benchmark-sources.ts` | The benchmark-source registry: the single source of truth for which sources exist, what metric each feeds, and how to fetch/parse/join each. Exports `BENCHMARK_SOURCES` (the shipped static sources), `resolveBenchmarkSource`, `declaredSourceForLink`, `sourceForMetric`, `parseBenchmarkPayload`, `parseBenchmarkPayloadMeta`, `loadBenchmarkScores`, `applyBenchmarkScores`, `joinBenchmarkScores`, `normalizeMetricKey`, `externalMetricKey`, `normalizeDesignId`, `parseWritingEvidence`, `parseLlmStatsBenchmark`, `parseBenchmarkCatalog`, `loadBenchmarkCatalog`, `cachedSourceInfo`, `catalogMetric`, `SHIPPED_CATALOG_METRICS`, the declarative-source surface (`SourceDeclaration`, `validateDeclaration`, `parseSourceDeclaration`, `loadDeclaredSources`, `saveDeclaredSource`, `declaredSourcesPath`, `declarationToSource`, `executeDeclaration`, `llmStatsBenchmarkDeclaration`, `genericBenchmarkSource`, `dryRunDeclaration`), the fetch helpers (`fetchJson`, `fetchText`), and the `BenchmarkSource`/`JoinRule`/`BenchmarkScores`/`BenchmarkPayloadMeta`/`FocusSourceInfo`/`BenchmarkCatalogEntry`/`DeclarationDryRun` types. Imports `engine.ts` for types only, so there is no runtime cycle. |
| `src/settings.ts` | Shipped defaults and the settings merge/validate path. Exports `DEFAULT_ROLES`, `DEFAULT_SETTINGS`, `SHIPPED_AGENTS`, `KNOWN_METRICS`, `isKnownMetric` (a shipped key or an external `<ns>:<local>`), `PLUGIN_SETTINGS_PATH`, `ACTIVATE_DEFAULT_KEY`, `deriveSettingsSchema`, `readPluginSettingsMap`, `resolveSettings`, `roleUniverse`, `globalSettingsOf` (the global, non-`roles.` projection of `ResolvedSettings`), `deepMergeInto`, `findProjectAnchor`, `projectLockPath`, and the `ResolvedSettings`/`GlobalSettings`/`PluginSettingSchema`/`UniverseEntry`/`RoleKind` types. `ResolvedSettings` carries `tokenProfile` (`{ inputTokens, outputTokens } | null`, default `null`) — the user-set per-task token profile the explorer's per-task price falls back to when a role has no recorded usage; validated to finite numbers ≥ 0, schema rows `tokenProfile.inputTokens`/`tokenProfile.outputTokens`. `readPluginSettingsMap` merges the project lock file (`projectLockPath(cwd)` = `<cwd>/.omp/plugins/omp-plugins.lock.json`, omp's project dir with **no walk-up**) over the user-level one; `findProjectAnchor` (the walk-up `.omp`/`.git` anchor) is kept only for the `/project-roles` divergence warning. |
| `src/agent-pins.ts` | Agent → pinned-role derivation. Exports `parseAgentPin` (first `@<role>` in the `model:` frontmatter) and `discoverAgentPins` (scans the shipped, user and project agent dirs; project > user > plugin). Drives the `task.disabledAgents` sync. |
| `src/availability.ts` | Key tier gate, catalog filter, variant resolution, the model probe, the auto-pin's route probe, the keyed-catalog availability primitive, and the allowed-providers whitelist harvest. The keyed source is the Bearer-authenticated `GET /api/v1/models` (the account setting "Filter the model catalog for API keys" makes it a per-key allowlist; set membership is the only signal), shared by the explorer and the updater's companion fast path. Exports `fetchKeyMeta`, `tierGate`, `filterCatalog`, `rankingIdOf`, `currentRankingId`, `resolveVariant`, `resolveProviderVariant` (the provider-scoped variant resolution: the OpenRouter tier path, or `providerCatalogIdFor` for a non-OpenRouter provider), `enrichCatalogData`, `probeModel`, `probeRoute` (the same one-token completion plus `provider: { only: [slug] }` — the auto-pin's routability gate; spec #90), `fetchAllowedProviders`, `providerAllowed`, `pruneRoutesToAllowed` (the one whitelist prune the updater, the as-written pool and the preview share), `computeKeyAvailability`, `fetchKeyAvailability`, `catalogFromOmpModelsJson`, `THINKING_LEVELS`, and the `CatalogEntry`/`KeyMeta`/`Tier`/`ProbeVerdict`/`KeyAvailability` types. |
| `src/ranking-id.ts` | The ranking-row identity leaf (spec #116): `rankingIdOf` (suffix after the last `/`, minus `:free`, minus one `-latest`) and `DATED_RE` (the trailing `-MMDD`/`-YYYYMMDD` pattern). No imports, so `availability.ts` and `provider-priority.ts` share one implementation without a cycle. |
| `src/provider-priority.ts` | The provider vocabulary (spec #116, per-path #150), pure (no I/O): the provider of a selector (`providerOf`), the per-model offers (`providerOffersFor`), the provider-scoped catalog id (`providerCatalogIdFor`), the role's capability gate (`requiredCapabilities` + `modelSupportsCapability`), the thinking gate (`openRouterThinkingLevel`, `thinkingSkipsFor`, `providerPassesGates`), and the provider's level suffix (`providerLevelSuffix`). Every provider offer is a serving path; there is no priority order, effective provider, bonus, or price-basis helper. Exports the `ProviderOffer`/`PriceSource` types. Imports `availability.ts`/`engine.ts` for **types only** (a runtime import would close a cycle — `availability.ts` calls into this module). |
| `src/provider-catalog.ts` | The omp subprocess seams and the daily provider-catalog cache (spec #116): `refreshProviderCatalog` (`omp models refresh <provider>`), `getProviderCatalog` (`omp models ls --json`, filtered to the provider), `readProviderCatalogCache`/`writeProviderCatalogCache` (`cache/provider-catalog-fetched-data.json`, fresh while the UTC day), `providerCatalogCachePath`, and `providerDiscovery` (a line-oriented `models.yml` scan — no runtime YAML dependency). Every seam is best-effort and never throws. |
| `src/config-edit.ts` | Surgical line-oriented YAML patch for `modelRoles` + `retry.fallbackChains` + `task.disabledAgents`, plus the atomic writer. Exports `parseConfig`, `patchConfig`, `writeConfigAtomic`, `ConfigEditError`, and the `ConfigPatch` type. No runtime YAML dependency. |
| `src/state.ts` | State/history/lock files under the agent dir, and agent-dir resolution. Exports `agentDir`, `loadState`, `saveState`, `appendHistory`, `acquireLock` (returns the owner token, or `null`), `releaseLock` (deletes only when the token still matches), `freshState`, and the `PluginState` type (which carries `managedDisabledAgents` — the `task.disabledAgents` names the plugin added). A stale (> 60s) lock is moved aside and its token re-read before it is broken, so a run that outlives the handler cannot break or delete a newer run's lock. |
| `src/usage-ledger.ts` | The per-role usage ledger (spec #81): an append-only jsonl file (`llm-role-usage.jsonl`, cap `USAGE_LEDGER_CAP = 2000` rows) beside the plugin's other state, one row per assistant turn. Exports `UsageRow`, `TokenProfile`, `USAGE_LEDGER_FILE`, `USAGE_LEDGER_CAP`, `appendUsageRow` (best-effort, never throws), `readUsageRows` (tolerant: missing/malformed → `[]`), `roleTokenProfile` (the role's median per-turn input/output counts via `agent-create.ts`'s `quantile` — the repo's one quantile convention — or `null`), and `resolveTokenProfile` (recorded usage → the `tokenProfile` setting → `null`). The caller owns the dir; the extension records into `resolveProjectDir() ?? agentDir()`, the explorer reads the active scope's dir. |
| `src/error-report.ts` | Opt-in reporting of **unexpected** plugin errors as GitHub issues on `Gott50/omp-llm-role` (the `errorReporting` setting). The plugin's only GitHub client and the only home for a fingerprint, a redaction rule, the agent-dir ledger (`ERROR_REPORT_LEDGER_FILE`) and the issue body. **Entry point:** `reportUnexpectedError(input, deps)` — the feature's one test seam (per-call input + fully injected `deps`; tests supply a fake `fetch`, clock, env, dir and token resolver). Also exports `defaultErrorReportDeps()` (production deps: resolved settings, global `fetch`, real clock, `agentDir`, the shipped manifest, `gh auth token`, the OS opener) and `resetErrorReportGuard()` (the in-process dedupe guard's test hook). Never throws, never rejects; a no-op when `errorReporting` is `off`. |
| `src/selection.ts` | The pure decision core shared by the updater and the explorer's preview (spec #109): the six-arm hysteresis ladder, the fallback-chain builder, the `task.disabledAgents` sync, and `previewSelection` — a probe-optimistic "what the updater would write" computed without a request and without a write. Exports `decide`, `buildChains`, `agentDisablePatch`, `cheaperInsideMargin`, `previewSelection`,   the shared per-mode/selector/chain-plan helpers (`ladderInputs`, `cheapestOrder`, `selectorFor`, `chainPlanFor`), the probe walk's window (`probeWindow`) and its cap (`probeBudget`, base `PROBE_BUDGET`), and the `Decision`/`DecisionReason`/`Candidate`/`ChainPlan`/`SelectorParts`/`SelectionPreview` types. `runUpdater` keeps the candidate building, the keyed prune, the probe walk, the route probe, the orchestration, the config read and the write; it calls into this module for the decision itself, so the preview and the run cannot drift. |
| `src/progress.ts` | The refresh progress contract (spec #160), pure and dual-runtime: the stable phase vocabulary (`RefreshPhase`/`RefreshProgress`), the one label table (`PHASE_LABELS`), the counter units, the widget key (`PROGRESS_WIDGET_KEY`), the bar (`progressBar`), the pure widget formatter (`progressLines` — header, bar + counter, current role + sub-step), and `createProgressRenderer(setWidget?)` — a best-effort renderer that writes above the editor and clears on `done`/`aborted`. A missing setter or a host throw is swallowed. |
| `src/updater.ts` | Orchestration: rank → tier gate → model probe → selection (value/cheapest) + hysteresis → auto-pin route probe → chains → agent-disable sync → config write. Exports `runUpdater`, `resolveProjectDir` (the project scope's `<cwd>/.omp` when it carries a non-empty `omp-llm-role` settings entry, else `null` — the same test the explorer's scope resolution and the extension's usage-ledger dir use), the `Deps`/`RunResult`/`Trigger` types, and re-exports `Decision`/`DecisionReason` from `src/selection.ts` (so existing importers keep working). Resolves the project scope (`<cwd>/.omp` when it carries an `omp-llm-role` settings entry) and scopes the config/state/history/lock to it. `RunResult.patch` carries the computed `ConfigPatch` whenever the run reached the patch construction — including a dry run — so the agreement test can compare the chains a dry run would write (a dry run writes no `config.yml` to read them from); it is absent on an abort and on a dry run that hits the day gate; a real day-gated run still returns the agent-disable-only sync patch. `RunResult.defect` is set on the exception-abort paths only (a `ConfigEditError`/self-check mismatch and the catch-all throw); the enumerated environment aborts leave it unset. `Deps.progress?(event)` is the optional refresh-progress seam (spec #160): the run emits `rankings` → `key` → `provider-catalog` (one event per provider, `done`/`total` advancing) → `availability` → `whitelist` → `roles` (one event per processed role, `done`/`total` over the non-locked roles, `role` naming it) → `chains` → `write` → `done`, or a single terminal `aborted`; nothing is emitted before the day-gate early return, and every call is guarded so a throwing renderer cannot abort the run. `Deps.now?()` is the injectable clock for the run budget (issue #163): `opts.budgetMs` sets a wall-clock deadline; at the deadline the run stops issuing new probes, keeps the unverified entries, notes the exhausted phase, and still writes the decision. |
| `src/extension.ts` | omp extension entry (default export). Registers `session_start` (`registerSessionStart`: main-agent day-gated run raced against `SESSION_START_DEADLINE_MS`; a run that outlives it finishes in the background), `/refresh-roles`, `/explore-roles` (in-process explorer), `/create-agent` (architect + benchmark-link resolution + catalog discovery), `/remove-agent`, `/project-roles` (profile architect + `setupProject` + in-process updater), and `session_shutdown`. Also subscribes to `session_start`, `retry_fallback_applied`, `retry_fallback_succeeded` and `turn_start` to keep the live model's display name suffixed with its provider pin (`src/provider-display.ts`); each handler mutates the live model's `name` in place and never calls `pi.setModel` (which would wipe omp's in-flight fallback state and clobber the thinking level). Owns `extDeps` (the extension's `Deps`) and the live-session model hook. Records the per-role usage ledger (spec #81) on `turn_end` and `session_shutdown` — one row per assistant turn read from `sessionManager.getBranch()`, into `resolveProjectDir() ?? agentDir()`, deduped by `ts|model` so the two hooks cannot double-record. Every unexpected command-handler throw and every `runUpdater` defect is routed through `src/error-report.ts`: `reportCommandError` for the six command-handler catch sites and `reportDefect` for a `runUpdater` result whose `defect` is set — each keeps the pre-existing one-line warning and adds the reporting module's own lines. Every `runUpdater` call is wrapped in a `finally` that clears the above-editor progress widget (`src/progress.ts`, key `omp-llm-role-refresh`); the renderer is a no-op without `ctx.hasUI`/`ctx.ui.setWidget` (print/headless, RPC `--no-ui`). |
| `src/guards.ts` | The package's one type guard: `isRecord`. |
| `src/provider-display.ts` | The provider display (spec #77): keep the live session model's `name` suffixed with its upstream provider, so omp's model segment renders e.g. `DeepSeek V4.1 Flash @coreweave/fp8` (an OpenRouter route) or `DeepSeek V4.1 Flash @flocta` (a direct provider). Pure and dual-runtime (no SDK import). Exports `providerPinOf` (the single `compat.openRouterRouting.only[0]`, else `compat.vercelGatewayRouting.only[0]`; else the model's own `provider` id when it is not an aggregator — `openrouter`/`vercel-ai-gateway` are the gateway, never a route; null otherwise), `providerPinOfSelector` (the trailing `@<slug>` of a selector, after stripping a thinking suffix), `withProviderSuffix` (strip any previous ` @<slug>` then append, idempotent), and `applyProviderDisplay` (mutate a record's `name`; no-op otherwise). |
| `src/role-settings.ts` | The one validated settings write path (validate → merge → backup → atomic write) and its removal half. Exports `validateRole`, `mergeSettings` (the role half and the global half in one merge), `mergeExport` (a thin wrapper over `mergeSettings(existing, { roles: dirty })`), `writeRoleSettings` (with an optional `opts.settings`), `mergeRemove`, `removeRoleSettings`, `GLOBAL_SETTING_KEYS` (the schema's non-`roles.` keys — the global delete-then-write set), `applyGlobalSettings` (that delete-then-write, shared with the explorer's preview), `timestamp`. Shared by the explorer's Export, `src/cli/create-role.ts`, `/create-agent` and `/remove-agent`. |
| `src/role-archetypes.ts` | Purpose → weight archetype table (10 sets) + keyword fitting. Exports `ARCHETYPES`, `FALLBACK_ARCHETYPE`, `fitArchetype`, `archetypeById`, and the `Archetype`/`ArchetypeMatch` types. |
| `src/agent-file.ts` | Agent `.md` rendering/placement. Exports `renderAgentFile`, `writeAgentFile`, `removeAgentFile`, `isReadOnlyTools`, `userAgentsDir`, `projectAgentsDir`, `READ_ONLY_TOOLS`, `RESERVED_AGENT_NAMES`, `AGENT_NAME_RE`, and the `AgentFileSpec`/`AgentWriteResult`/`AgentRemoveResult` types. |
| `src/agent-architect.ts` | omp's in-process architects: the agent-creation architect (`/create-agent`, `/agents` hub) and the project-profile architect (`/project-roles`). Exports `generateAgentSpec`, `generateProjectProfile`, `parseAgentSpec`, `parseProjectProfile`, `extractJsonObject`, `extractAssistantText`, and the `ArchitectOptions`/`ProjectArchitectOptions` types. Imports `@oh-my-pi/pi-coding-agent` **dynamically** (inside the runner), so the module is importable under plain Node. |
| `src/benchmark-author.ts` | Benchmark-source authoring for an unknown link: fetch the link, run an in-process architect (`src/prompts/benchmark-source-architect.md`) to propose a declarative source spec, and validate it. Imports `@oh-my-pi/pi-coding-agent` **dynamically** (inside the function). Exports `authorBenchmarkSource`, `parseSourceDeclarationJson`, and the `BenchmarkAuthorOptions` type. |
| `src/benchmark-discovery.ts` | Judge-backed benchmark relevance for `/create-agent` discovery: one `noul` (yes/no probability) question per catalog candidate, batched into a single judgment through omp's configured `judge` role (TypeSafe jev or its fallback chain). Extension-only (imports `@oh-my-pi/pi-coding-agent` and its `./judgment` subpath — the deeper `./judgment/standalone` path does not resolve under omp's SDK injection). The SDK is imported dynamically so a resolution failure degrades to "no discovery" instead of failing the whole extension load. Exports `judgeBenchmarkRelevance`. |
| `src/agent-create.ts` | `/create-agent` core: purpose → archetype → validated role → agent `.md`, plus the shared input parser and report formatter both hosts use. Exports `createAgent`, `resolveRole`, `parseCreateAgentInput` (flag form or free text), `parseCreateAgentArgs`, `tokenizeArgs`, `extractBenchmarks`, `extractBenchmarkLinks`, `applyFocusBenchmarks`, `assessFocusMetric`, `belowBarReason`, `focusCoverageOk`, `countMetricCoverage`, `quantile` (the repo's one quantile convention — the focus-axis dispersion stats and the usage ledger's per-turn median), `discoverBenchmarks`, `checkWeightMath`, `formatBenchmarks`, `formatArchetypes`, `formatCreateAgentReport`, `CREATE_AGENT_USAGE`, and the request/result types (incl. `FocusMetricAssessment`/`FocusCoverageEntry`/`FocusAssessor`). |
| `src/agent-remove.ts` | `/remove-agent` core: delete an agent `.md` and its role, plus the shared flag parser and report formatter. Exports `removeAgent`, `parseRemoveAgentArgs`, `formatRemoveAgentReport`, `REMOVE_AGENT_USAGE`, and the request/result types. Refuses shipped default roles. |
| `src/project-setup.ts` | `/project-roles` core: a discovered `ProjectProfile` → a project-scoped role set (kept shipped roles, dropped ones, new fitted roles) written to the project plugin settings lock file, plus the project agents for the new roles. All-or-nothing (every check — names, metrics, weight math, the `--force` gate, agent-file collisions — before any write), `--dry-run`. Exports `setupProject`, `parseProjectRolesArgs`, `parseRolesSpec`, `applyProfileOverrides`, `formatProjectRolesReport`, `PROJECT_ROLES_USAGE`, and the `ProjectProfile`/`ProposedRole`/`SetupProjectOpts`/`SetupProjectResult` types (the result carries an `archetypes` map). The plan report prints the capability flags each new role will author (`features: <id>=<on>`). Dual-runtime safe (no SDK import); the extension command does the LLM work and calls it. |

### `src/explorer/`

| File | Role / key exports |
|---|---|
| `src/explorer/boot.ts` | Shared explorer launcher: bind/port fallback, lock-file roles, browser open, close. Exports `startExplorer`, `EXPLORER_DEFAULT_PORT`, and the `ExplorerHandle`/`ExplorerBootOpts` types. Used by `/explore-roles`. `ExplorerBootOpts` carries the as-written pool's inputs (`tier`, `allowedProviders`, `reloadAllowedProviders`), the `tokenProfile` fallback, `agentDir` (the user scope's `config.yml`/state dir; a project scope reads its own `<root>/.omp`) and `usageDir` (the user-level ledger dir; a project scope reads its own `<root>/.omp` ledger). |
| `src/explorer/server.ts` | Zero-dependency HTTP surface (static SPA + JSON API). Exports `createExplorerServer` and the `ExplorerOpts` type. Endpoints: `GET /api/bootstrap` (carries `focusAssessments`, `poolMode`, `tokenProfile`, `settings`), `POST /api/scope`, `POST /api/pool` (switch the ranked pool, raw vs as-written), `POST /api/rank` (rows carry the display-only `perTask`; an optional `settings` re-ranks with the edited global flags), `POST /api/explain` (carries `leaderFlip`/`thinkingLevels`), `POST /api/preview` (the `SelectionPreview` the updater would write — read-only, probe-optimistic), `POST /api/export` (both halves in one write), `POST /api/refresh`. `ExplorerOpts` gains `getPoolInputs()`, `getPreviewInputs(scope)`, the `settings`/`raw` fields on `getState`, and the optional `getUsageRows(scope)`/`tokenProfile` seams. |
| `src/explorer/explain.ts` | Pure explanation layer: rank rows with baseline deltas, per-model decomposition, inverse-cardinal targets, the nine-axis focus assessment, and the display-only per-task price. Exports `rankRows`, `explainModel`, `perTaskPrice`, `inverseCardinal`, `focusMetricsOf`, `focusAssessments`, `METRIC_META`, `metricMeta`, `metricMetaFor`, `weightableMetrics`, and the `RankRow`/`Explanation`/`Contribution`/`Closing`/`MetricMeta`/`PerTaskPrice` types. `rankRows`/`explainModel` take a trailing optional `profile?: TokenProfile \| null`; `RankRow.perTask` and `Explanation.perTask` are `null` when no profile resolves or the model has no usable route price. |
| `src/explorer/levers.ts` | Pure price-lever readouts (spec #81): the leader-flip threshold and the thinking level's effect on the leader, both computed on the pool they are handed. Exports `leaderFlip`, `thinkingLevelEffect`, and the `LeaderFlip`/`ThinkingLevelRow` types. Reuses the engine's `roleLambda`/`rankRole`/`SUFFIX_LEVELS`/`thinkingPriceFactor` — never re-derives the math. |
| `src/explorer/pool.ts` | The as-written pool (spec #81; keyed-catalog prune: spec #103): the explorer's dataset filtered exactly as the updater filters it before ranking — the catalog/tier gate (`filterCatalog` + `resolveVariant`), the allowed-providers whitelist prune (`pruneRoutesToAllowed`), and the keyed-catalog prune (drop every model the account's key cannot run). Pure (never mutates its input). Exports `asWrittenPool`, and the `PoolMode`/`PoolInputs` types. |

### Assets and non-code

| Path | Role |
|---|---|
| `src/prompts/agent-creation-architect.md`, `src/prompts/agent-creation-user.md` | omp's architect prompts, shipped verbatim; read by `src/agent-architect.ts` via `new URL("./prompts/…", import.meta.url)`. |
| `src/prompts/benchmark-source-architect.md`, `src/prompts/benchmark-source-user.md` | The benchmark-source architect prompts; read by `src/benchmark-author.ts`. |
| `src/prompts/project-profile-architect.md`, `src/prompts/project-profile-user.md` | The `/project-roles` profile-discovery architect prompts; read by `src/agent-architect.ts`. |
| `web/index.html`, `web/app.js`, `web/style.css` | Explorer SPA — no framework, no build step, no external requests. Served by `src/explorer/server.ts`. |
| `agents/designer.md` | The shipped `designer` subagent, discovered from the plugin's extension root (`<ext>/agents/*.md`). Opt-in: kept in `task.disabledAgents` until `roles.designer.enabled=true`. |
| `skills/omp-llm-role-create-agent/SKILL.md` | Shipped skill, discovered from the plugin's `skills/` root. Hand-driven equivalent of `/create-agent`. |
| `package.json` | Plugin manifest: `omp.extensions`, `omp.settings` (the flat schema `deriveSettingsSchema` produces), the npm `files` whitelist. No runtime dependencies (`yaml` is dev-only). |
| `.omp-plugin/marketplace.json` | Self-hosted omp marketplace catalog (`gott50-plugins`). Its `plugins[0].version` must be bumped with `package.json`. |
| `LICENSE` | MIT. |
| `package-lock.json` | Lockfile for the dev-only `yaml` dependency. |
| `.gitignore` | Excludes `cache/`, `node_modules/` and `.DS_Store`. |
| `AGENTS.md` | Repo working agreement (update README/SPEC and commit after work). |
| `skills-lock.json` | Lock for the local `.agents/skills/` collection. |
| `.agents/skills/` | Local dev-skill collection (Matt Pocock skills); not part of the plugin's shipped surface. |
| `docs/agents/domain.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md` | Repo process docs (domain glossary, issue tracker, triage labels). |
| `docs/dev/testing.md` | The test-suite seam map and the live checks. |
| `docs/dev/architecture.md`, `docs/dev/data-sources.md` | This file and the data-source map. |
| `tests/` | `node --test tests/` fixtures — the seam map is in [`testing.md`](testing.md). |
| `docs/llm-role-rankings.md` | Generated report (regenerate with `--out`); the README's worked example. |
| `cache/*.json` | Daily UTC caches (gitignored; see [`data-sources.md`](data-sources.md)). |

## Variant resolution (ranking id → selector)

A ranking row (an llm-stats bare id) resolves to an `openrouter/*` catalog id by
matching the id after the last `/` (org prefix — including `~`-prefixed —
ignored), or after stripping a trailing `-latest`. Among the matches,
`resolveVariant` emits in order: **exact id** (bare or dated, whatever equals the
ranking id) → **newest dated id** (max trailing `-MMDD`/date suffix) → **bare
id** → `~org/…-latest` alias (last resort — a valid selector beats no update).
Never `:batch`; `:free` only on the free-tier branch of the tier gate. Ties
break lexicographically. The emitted selector is `openrouter/<catalogId>` for
the OpenRouter gateway; a candidate whose best path is a non-OpenRouter provider
is written `<provider>/<catalogId>` instead (spec #116; writes-and-state.md,
*Provider paths: selectors, chains and settings*).

## Data flow

One pipeline, driven by `runUpdater(trigger, deps, opts)` in `src/updater.ts`.
The omp extension injects the production `Deps`; tests inject fakes.

1. **Trigger.** `session_start` (day-gated, main agent only) or
   `/refresh-roles` (forced). The session-start handler races the run against a
   deadline shorter than omp's 30s handler budget (`SESSION_START_DEADLINE_MS =
   25s`) and passes a wall-clock run budget (`SESSION_START_RUN_BUDGET_MS =
   20s`); a run that outlives the deadline finishes in the background, and its
   completion work (defect report, progress clear, config write, model switch)
   is attached to the run promise, not the handler. The manual trigger passes no
   budget, so an explicit refresh stays thorough. `runUpdater` resolves the
   **project scope** first: when
   `<cwd>/.omp/plugins/omp-plugins.lock.json` carries an `omp-llm-role` settings
   entry, the config, the settings read, and the state/history/lock are scoped to
   `<cwd>/.omp` (the global `~/.omp/agent/config.yml` is never written in project
   mode); otherwise the global agent dir is used. It then loads `loadState()` and
   the raw settings (`deps.getSettings?.() ?? readPluginSettingsMap()`), then
   `resolveSettings(raw)`; any validation error aborts with no write.
2. **Agent-disable sync.** `agentDisablePatch` computes the
   `task.disabledAgents` adds/removes from `roleUniverse` + `discoverAgentPins`,
   plus a removal for any name in `state.managedDisabledAgents` whose agent file
   is gone (e.g. `/remove-agent`) or whose role is no longer disabled. This sync
   is **not** day-gated: on a same-day session it is the only write.
3. **Rank.** `deps.getRankData?.() ?? loadRankData({ roles: settings.roles })`.
   `loadRankData` runs the per-source cache → fetch → stale-cache chain and
   returns `RankData` (models + match counts). A throw aborts (llm-stats is
   fatal only when no stale cache exists; OpenRouter/Design Arena/writing are
   non-fatal).
4. **Tier gate.** `deps.getToken()` → `deps.getKeyMeta?.(token) ??
   fetchKeyMeta(token)` → `tierGate` → `"billed" | "free" | "none"`; `"none"`
   aborts.
5. **Provider catalog refresh.** For each non-OpenRouter provider omp has set up
   (`providerIds()` from `models.yml`), the run refreshes the provider's catalog
   once per UTC day — a best-effort
   `omp models refresh <provider>` then `omp models ls --json` filtered to the
   provider (`providerMergedCatalog` in `src/updater.ts`, seams in
   `src/provider-catalog.ts`) — and replaces the session catalog's rows for that
   provider with the fresh ones. A provider whose `models.yml` entry has no
   `discovery` block is **static**: both subprocesses are skipped, the session
   rows are used, and the discovery snippet is noted once (issue #166). A failed
   refresh or read degrades to the session
   catalog with a note; the fresh rows are cached in
   `cache/provider-catalog-fetched-data.json` (data-sources.md, *omp catalog —
   provider availability*). The merged catalog is what
   `filterCatalog(mergedCatalog, tier)` narrows and what the enrichment and the
   ranking see.
6. **Catalog + probe.** The session catalog (`deps.getCatalog()`) is merged with
   the daily provider refresh (step 5) into `mergedCatalog`;
   `filterCatalog(mergedCatalog, tier)` narrows it, `rowById` is built from the
   eligible rows, and `enrichCatalogData(rank.models, mergedCatalog)` keeps
   `thinkingLevels` OpenRouter-only and attaches each model's `providerOffers`
   (the per-provider catalog id, price, thinking list and input modalities, plus the OpenRouter row's own input as `catalogInput`) for every
   non-OpenRouter catalog provider; `rankRole` later picks the effective
   provider's list.
   **Whitelist prune.** The updater then harvests the account's
   allowed-providers privacy whitelist once per run
   (`deps.getAllowedProviders ? deps.getAllowedProviders(token, canaryModelId)
   : fetchAllowedProviders(token, canaryModelId)`, a canary 404 that bills no
   tokens) and, when it is non-null, replaces every model's route pool with the
   routes whose `providerSlug` matches a whitelist entry (`pruneRoutesToAllowed`
   — the one implementation the updater, the as-written pool and the preview
   share; prefix match `slug === entry || slug.startsWith(entry + "/")`,
   non-mutating). The prune is
   the single change point — `roleRoute`, `bestRoute`, `rankedRoutes` and
   `endpointFilteredModel` all read `m.routes` — so the soft basis, the auto-pin
   and the fallback chains all become whitelist-aware. A `null` whitelist (no
   whitelist set, harvest failed) leaves every pool untouched. The run notes
   `OpenRouter allowed-providers whitelist active — N providers; M/T routes pruned`
   (M pruned of T total; or `… whitelist: no whitelist`). The whitelist and
   keyed-catalog notes are emitted only when their stable signature changes
   (issue #169): the provider set and pruned/non-pruned state for the whitelist,
   the filter state and keyed count for the keyed catalog. The drifting public
   model count and total route count are deliberately excluded from the change
   test.
   Per role, candidates are
   `resolveVariant`-resolved and then verified by a bounded `probeModel` walk
   (current selector first, then rank order; budget
   `probeBudget(fallbackChainDepth)` — base `PROBE_BUDGET = 12`, plus
   `CHAIN_PROBE_HEADROOM = 8` above the chain depth, session-start ceiling 24,
   manual uncapped; verdicts cached per run). Only the narrow
   no-allowed-providers 404
   disqualifies; every
   other failure (5xx, timeout, unknown model) counts as usable and stays in
   omp's runtime-fallback domain. Blocked candidates are excluded and recorded on
   the decision.
7. **Selection + hysteresis.** The six-arm ladder is `decide(...)` in
   `src/selection.ts` (the same function the explorer's preview calls):
   `no-current` → adopt; ineligible current →
   `adopted`; best beats current by the run's **effective margin** → `switched`;
   inside it but `cheaperInsideMargin` → `switched-cost`; else `kept-margin` /
   `kept-eligible`. The effective margin is the resolved `settings.switchMargin`,
   unless `opts.switchMargin` (a number) overrides it for this run —
   `/refresh-roles --no-margin` passes `0`, which makes `kept-margin` and
   `switched-cost` unreachable and leaves every pool member switching to its
   leader. The override replaces the hysteresis input only: it is never written
   to the lock file or the state, `resolveSettings` still validates the
   configured value, and `priceSwitchFraction` keeps its configured value. It is
   not persisted, so the next run uses the configured margin again; the row it
   writes records the override (see
   [`writes-and-state.md`](writes-and-state.md)).
   In `cheapest` mode (`selection: "cheapest"`) the same ladder runs with a
   different challenger and predicates: the challenger is the bar-clearing pick
   (`barSelection` over the role's usable pool — catalog/tier gate +
   allowed-providers prune + keyed-catalog prune), `switched` means the incumbent
   fell below the bar (`qualityFloor × anchor.q`, anchor = the pool's highest-`q`
   candidate), and the margin is **cost-side only** — `switchMargin` is not
   consulted; `priceSwitchFraction` (default `0.5`) is the only margin, and `0`
   disables the cost-side switch. The rule and its decision table are in
   scoring.md, *Selection rule — the cheapest model above the bar*.
   **Provider paths (per-path #150).** The ladder compares the merged rows'
   honest `value` in value mode, and `pickOrder` compares `priceEff` in cheapest
   mode, so a provider change is a normal switch under the same margin. The
   candidate's best path decides the selector:
   `openrouter/<catalog-id>[@<slug>][:<level>]` for the gateway,
   `<provider>/<catalog-id>[:<level>]` for a non-OpenRouter provider
   (scoring.md, *Provider paths*; writes-and-state.md, *Provider paths:
   selectors, chains and settings*).
8. **Route pin (auto-pin).** With the `providerPinning` capability on and no
   manual `providerPin`, the chosen model's `rankedRoutes` order is walked and
   each candidate is probed with `probeRoute` (a one-token completion bound to
   the slug; optional seam `deps.probeRoute?`, DI like `probeModel`); the first
   route that is not `blocked` becomes the `@<slug>` pin. `unknown` counts as
   usable; a model whose every candidate is rejected (or whose probe budget ran
   out) drops the pin — the selector stays bare and `Decision.pinDropped` is set.
   Verdicts are cached per run by `catalogId@slug`; the walk spends at most
   `probeBudget(fallbackChainDepth)` new probes per role (base
   `ROUTE_PROBE_BUDGET = 12`, plus `CHAIN_PROBE_HEADROOM = 8` above the chain
   depth, session-start ceiling 24, manual uncapped; issue #164), and the chain
   loop issues
   them in batches of up to 12 in parallel to fit the 30s handler budget. The
   wall-clock run budget (issue #163) is an additional bound: before each newly
   issued probe in the model walk, the cheapest-mode loop, the auto-pin walk and
   the chain verification, the run checks its deadline. At the deadline it stops
   issuing probes, notes the exhausted phase, the budget and (for a per-role
   walk) the role, and still writes the decision. The route walks (auto-pin, chain) keep an unverified route as
   usable; the model probe walk simply stops, so its pool is the probed subset.
   Cached verdicts are free and are never blocked. With the capability off, the
   primary selector is bare (`openrouter/<id>[:level]`, no `@<slug>`) and no
   route probe is spent; the ranking is per-path regardless. It never runs for a
   manual pin, a locked or disabled role, a non-OpenRouter selector or a model
   with no candidate route. Contract:
   [`writes-and-state.md`](writes-and-state.md), *The provider-pin
   auto-configuration*.
9. **Suffix.** Append the **effective** level — `roles.<role>.thinking` clamped
   to the chosen catalog row's `thinking[]` by `effectiveThinkingLevel` (the
   largest level at or below the pin, else the model's lowest; a non-thinking
   model runs `off`). The written selector always carries a level, so the
   session default never applies.
10. **Chains.** `buildChains(...)` in `src/selection.ts` (shared with the
   preview) computes, for every managed role, `chainUpserts` (bare key → the next
   `fallbackChainDepth` paths in the per-path rank order below the chosen path
   whose own `q` is at least `fallbackQualityFloor × primary.q`, each value the
   path's own selector) and `chainPrunes` (plugin-written keys no longer
   referenced). The list is the per-path candidate list minus the key-blocked and
   probe-`blocked` candidates; an unprobed candidate stays eligible, so the chain
   can reach a path below the probe window (writes-and-state.md, *Chain shape*).
   A key claimed by more than one role stays level-free. The same model on
   another provider can precede a different model. A pinned primary (the key
   carries a trailing `@<slug>`) appends the same model unpinned as the last
   entry (spec #172), beyond `fallbackChainDepth`, so a dead route degrades to
   the same model; it has no route and costs no probe.

11. **Config patch.** `writePatch` acquires the refresh lock (an owner token:
    pid + per-run nonce), reads `config.yml`, `patchConfig` (surgical,
    self-checked), `writeConfigAtomic` (mtime-guarded tmp+rename, 3 conflict
    retries). Zero changes → no write, no mtime change. The lock is released
    only when its content is still this run's token, and a stale (> 60s) lock is
    broken only after the token is re-read and confirmed, so a run that outlives
    the handler can neither break a live run's lock nor delete a newer run's
    lock.
12. **State + history.** `saveState` (day gate, managed roles, last selectors,
    plugin-written chain keys, managed `task.disabledAgents` names, previous
    `modelRoles` snapshot, persisted route verdicts) and `appendHistory` (one
    row per completed run). The route-verdict cache is loaded before the role
    loop, pruned to the current catalog's keys and the 24h TTL, and saved after
    the run (issue #165).
13. **Live-session coupling.** When `default` actually changed and
    `activateDefaultOnEmptySession` is set, `deps.applySessionModel?.(selector,
    previous)` hands the new selector to the host (extension only).

Inside `loadRankData` the engine runs: `buildModels` (llm-stats rows) →
OpenRouter enrichment (`parseFindData` → `loadEndpointPages` →
`buildOpenRouterEnrichment` → `applyOpenRouterData`) → Design Arena
(`loadDesignArenaBoards` → `buildDesignArenaIndex` → `mergeDesignElo` →
`applyDesignPercentiles`) → writing (`loadBenchmarkScores` → `applyWritingScores`,
both from the registry) → the external-metric loop (every metric a ranked role
weights that the plugin does not ship: `sourceForMetric` → `loadBenchmarkScores`
→ `applyBenchmarkScores`; `opts.roles === undefined` fetches every declared
source). `computeRankings` then calls `rankRole` per role, which uses
`cardinalMetric`, `roleLambda`, `thinkingPriceFactor` and `CAPABILITY_FILL`;
`paretoFrontier` marks the report's `★` rows.

## The decision core (`src/selection.ts`, spec #109)

The updater's decision and the explorer's preview are the same code, so the
preview cannot drift from the run. The extraction boundary:

- **What moved into `src/selection.ts`** — the six-arm hysteresis ladder
  (`decide`), the fallback-chain builder (`buildChains` — the shared-key claims,
  the quality floor, the auto-pin route expansion with the pinned slug excluded
  by slug, the manual/no-pin path, the thinking suffix per target, the dedup and
  the prune), the `task.disabledAgents` sync (`agentDisablePatch`, now taking the
  discovered `pins` as a parameter so the preview stays pure), the cost-side
  escape (`cheaperInsideMargin`), and `previewSelection` — a probe-optimistic
  "what the updater would write" computed without a request and without a write.
  The per-mode parameterization (`ladderInputs` — the challenger, the incumbent
  and the two switch predicates), the cheapest mode's bar-clearing order
  (`cheapestOrder`), the selector assembly (`selectorFor`), the chain-plan
  construction (`chainPlanFor`) and the probe walk's window (`probeWindow`,
  beside the shared `probeBudget`, base `PROBE_BUDGET`) live here too, so the
  run and the preview share one implementation of each. The allowed-providers prune
  (`pruneRoutesToAllowed`) lives in `src/availability.ts`, beside
  `providerAllowed`.
- **What stayed in `runUpdater`** — the candidate building (`computeRankings` +
  `resolveVariant`), the keyed prune, the probe walk, the route probe, the
  orchestration, the config read and the write. `runUpdater` calls into the
  module for the decision itself and re-exports `Decision`/`DecisionReason`, so
  existing importers keep working.
- **`RunResult.patch`** carries the computed `ConfigPatch` whenever the run
  reached the patch construction — including a dry run — so the agreement test
  can compare the chains a dry run would write (a dry run writes no `config.yml`
  to read them from). It is absent on an abort and on a dry run that hits the
  day gate; a real day-gated run still returns the agent-disable-only sync
  patch.
- **`previewSelection`'s inputs** are the resolved settings (with the edited
  globals already expanded into each role def), the as-written pool's `RankData`,
  the tier-eligible catalog, the availability overlay, the scope's current
  selectors (from its `config.yml`), the scope's state (`managedRoles`,
  `pluginWrittenChainKeys`, `managedDisabledAgents`), the discovered agent pins
  (a filesystem scan the caller harvests) and the raw settings map (for
  `roleUniverse`). It returns `{decisions, chains, chainPrunes, roleRemovals,
  agentDisableAdds, agentDisableRemoves, skipped}`.
- **The preview is probe-optimistic**: every candidate in the pre-walk set is
  treated as clean, so the walk's window is the prefix of the walk order its stop
  condition admits (`probeWindow` — the incumbent first, then rank order, capped
  at `probeBudget(fallbackChainDepth)`, base `PROBE_BUDGET`), no candidate is
  ever probe-blocked, and the auto-pin takes the route leader. The written pin
  can therefore differ (a later route, or none) and a probe-blocked candidate can
  leave the pool — both are labelled, not simulated. The agreement test
  (`tests/selection-preview.test.ts`) pins the probe-clean case against a real
  dry run.

## Dual-runtime contract

The same modules run in two hosts:

- **omp extension** — in-process under **Bun**, inside omp. Entry:
  `package.json` → `omp.extensions` → `./src/extension.ts`.
- **CLI** — under **Node ≥ 23.6 type-stripping** (this machine: Node 26). No
  bun/deno/tsx, no build step.

Rules every module must satisfy:

- Only `node:` builtins and the global `fetch`. No third-party runtime imports.
- Relative imports carry an explicit `.ts` extension (`./engine.ts`), because
  Node type-stripping does not resolve extensionless specifiers.
- No build step and no runtime dependencies (`yaml` is dev-only, used by tests
  to validate patch output with the real parser).
- Node type-stripping does **not** typecheck: a property-name typo surfaces as
  `undefined` at runtime, not a compile error. Run the script after edits and
  sanity-check stderr match/eligible counts.

The one deliberate exception is the SDK import in `src/agent-architect.ts` and
`src/benchmark-author.ts`: they import `@oh-my-pi/pi-coding-agent` (the
**package root** only — subpath imports do not resolve in the compiled binary)
**dynamically, inside the runner function**. A static import would be fatal to
the whole `extension.ts` load (it would kill every plugin command, not just the
architect); dynamic, the modules — and `src/extension.ts` — stay importable
under plain Node (the command registration is testable) and a resolution failure
degrades to the caller's error path. The architect is still **extension-only in
practice**: it is only called from the extension. The tests import
`src/agent-create.ts`, which never imports the architect.

## Injected `Deps`

`src/updater.ts` defines the adapter both hosts implement, so the orchestration
has no host coupling:

```ts
type Deps = {
  getToken(): Promise<string>;          // extension: modelRegistry.getApiKeyForProvider("openrouter")
  getCatalog(): Promise<CatalogEntry[]>;// extension: ctx.modelRegistry.getAvailable()
  notify(lines: string[]): void;        // extension: ctx.ui.notify (+ stderr when !hasUI)
  nowUtcDay(): string;
  // DI seams for tests; production defaults to the engine and the lock-file settings.
  getRankData?(): Promise<RankData>;
  getSettings?(): Promise<Record<string, unknown>>;
  getKeyMeta?(token: string): Promise<KeyMeta>;
  probeModel?(token: string, catalogId: string): Promise<ProbeVerdict>;
  probeRoute?(token: string, catalogId: string, providerSlug: string): Promise<ProbeVerdict>;
  getAllowedProviders?(token: string, modelId: string): Promise<Set<string> | null>;
  // Host coupling (extension only): apply a concrete selector to the live session model.
  applySessionModel?(selector: string, previous: string | null): Promise<void>;
};
```

The extension's `extDeps` normalizes two omp registry differences: the key comes
from `getApiKeyForProvider("openrouter")` (`getApiKey` returns `undefined`
there), and registry rows carry `thinking` as an effort object
(`{ mode, efforts[], … }`) which `extDeps` flattens to the CLI's `string[]`
before `catalogFromOmpModelsJson`.

## Entry points

- **Extension** (`src/extension.ts`, default export): `session_start`
  (`registerSessionStart`: main agent only; races
  `runUpdater("session-start", extDeps(pi, ctx), { budgetMs })` against
  `SESSION_START_DEADLINE_MS`, so a run that outlives the deadline finishes in
  the background and its completion work still runs), `/refresh-roles`
  (`runUpdater("manual", …, { force: true })`, plus `switchMargin: 0` when the
  user passes `--no-margin`), `/explore-roles` (in-process
  `startExplorer`), `/create-agent` (architect → `createAgent` → in-process
  `runUpdater`), `/remove-agent` (`removeAgent` → in-process `runUpdater`),
  `/project-roles` (profile architect → `setupProject` → in-process
  `runUpdater`), `session_shutdown` (closes the explorer handle). The provider
  display adds four event subscriptions — `session_start`,
  `retry_fallback_applied`, `retry_fallback_succeeded` and `turn_start` — each
  applying the live model's provider pin to its `name` (see
  [`quirks.md`](quirks.md) for why `turn_start` is the self-healing hook).
- **CLI**: `src/cli/llm-role-rank.ts` (report), `src/cli/create-role.ts`
  (authoring). The updater and explorer have no CLI shim — they run through
  `/refresh-roles` and `/explore-roles`.

## Engine refactor contract

`src/engine.ts` is the shared engine; `src/cli/llm-role-rank.ts` is a thin CLI over it.

- `loadRankData(opts?: { refresh?; url?; roles?; extraMetrics? }): Promise<RankData>`
  — the per-source cache → fetch → stale-cache chain. `opts.roles` names the roles
  the caller will rank: a role-exclusive source is fetched only when some role
  weights its metric — Design Arena (`website`), the writing leaderboard
  (`writing`), and every external metric (a declared source or the generic
  llm-stats benchmark). `opts.extraMetrics` adds metrics no role weights and also
  forces the `website`/`writing` fetches. `undefined` roles = fetch every declared
  source. The explorer passes the resolved roles **plus** the shipped keys
  (`Object.keys(KNOWN_METRICS)`), so its dataset is a superset of any def the UI
  can rank — without it a role weighting an undeclared generic benchmark
  (`bench:<id>`) would rank on a dataset missing that metric and disagree with the
  updater.
- `src/benchmark-sources.ts` is the registry: `resolveBenchmarkSource(link)` maps
  a link to a source, `sourceForMetric(metric)` maps a metric back, and
  `loadBenchmarkScores`/`applyBenchmarkScores` are the shared cache chain and
  join. A new source is one registry entry (or one declaration), not a new branch
  in the engine.
- `computeRankings(models, roles): Record<string, Ranked[]>` — cardinal
  fixed-anchor transforms + quality composite `q` + value `q − λ·priceEff` +
  eligibility (`required` non-null, billed price). `roles` comes from resolved
  settings, not a hardcoded table.
- `src/cli/llm-role-rank.ts` keeps its CLI, flags, report format and suggested-YAML
  output; its suggested `modelRoles` block resolves through the same
  catalog/variant logic the plugin uses (`openrouter/<id>` selectors).

Verification after any engine change: `node src/cli/llm-role-rank.ts --top 5`, then check
stderr `openrouter: matched N/<pool> models (throughput), M priced`, the
`openrouter endpoints: K/L model pages` line, and the per-role eligible counts.

## Shipped layout (do not break)

- **Extension discovery**: `package.json` → `omp.extensions: ["./src/extension.ts"]`.
- **Settings schema**: `package.json` → `omp.settings` is the flat, dotted key
  set `deriveSettingsSchema()` produces; a test asserts the two match. omp's
  `/settings` → Plugins tab renders and writes these keys directly.
- **npm tarball**: ships exactly the `files` whitelist in `package.json`
  (`src`, `web`, `agents`, `skills`, `docs/dev`, `docs/llm-role-rankings.md`).
  Caches and tests stay out.
- **Agent discovery**: `agents/designer.md` is found from the plugin's extension
  root (`<ext>/agents/*.md`); a user/project copy overrides it.
- **Skill discovery**: `skills/omp-llm-role-create-agent/SKILL.md` is found from
  the plugin's `skills/` root.
- **Architect prompts**: `src/prompts/*.md` are plugin assets read relative to
  `src/agent-architect.ts` / `src/benchmark-author.ts`; they are not importable
  from omp.
- **Declared benchmark sources**: `benchmark-sources.json` under the agent dir
  (`agentDir()`), written by the `/create-agent` authoring step and read by the
  engine's external-metric loop. Data, not code.
- **Explorer SPA**: `web/` is served by `src/explorer/server.ts`; the extension
  resolves it as `new URL("../web", import.meta.url)`.
- **Marketplace**: `.omp-plugin/marketplace.json` lists the repo itself
  (`source: "./"`); bump its `plugins[0].version` together with `package.json`.
- **No runtime dependencies**: `config-edit.ts` reads and self-checks the config
  line-oriented, so marketplace installs (which never install package
  dependencies) work.

## Invariants a maintainer must not break

- **One write path per artifact.** Roles go through `writeRoleSettings` (and
  `removeRoleSettings` for deletion); the config through `patchConfig` +
  `writeConfigAtomic`; agent files through `writeAgentFile` (and
  `removeAgentFile` for deletion); the error-report ledger through `writeLedger`
  in `src/error-report.ts` (temp + rename). Nothing else writes those files.
- **Surgical config edits.** Only managed role lines, managed chain keys and the
  plugin-managed `task.disabledAgents` names change; comments, blank lines and
  unknown keys stay byte-identical. A no-change run writes nothing.
- **Flat dotted keys are canonical** in the settings lock file (omp's
  `/settings` shallow-merges and does not flatten nested objects). The reader
  accepts both flat and nested; the writer emits flat.
- **`required` is the eligibility gate, not a weight** — validation checks it
  against `isKnownMetric`, not against `weights`.
- **An external metric key is dot-free** (`<namespace>:<local>`) — the flat
  dotted settings path splits on `.`, so a dotted key mis-nests on read-back.
  `isKnownMetric` (`src/settings.ts`) is the pure name check; the registry is the
  engine-side resolver (`sourceForMetric`), and `settings.ts` never imports it.
- **`model:` is always the chain `@<role>, @default`** — a bare `@<role>` is a
  literal pattern when the role is absent and hard-fails.
- **`thinking` is not written into agent frontmatter** — the role's `thinking`
  field already sets and prices the effort.
- **The engine is the only ranking math.** The explorer never reimplements
  `value = q − λ·$/M`; it calls `rankRole`/`explainModel`.

## Non-goals

- **First-party provider selectors.** The plugin emits `openrouter/*` selectors
  only — the ranking's price/throughput are OpenRouter-derived and the key is an
  OpenRouter key.
- **Non-OpenRouter scoring sources.**
- **A `/rollback` command.** `llm-role-state.json` snapshots the previous
  `modelRoles` block as a manual rollback aid; there is no command.
- **Auto-tuning `switchMargin`.**
- **A generic benchmark scraper** that auto-detects a payload with no user
  review — the declarative source + authoring step is the mechanism.
- **A UI for browsing/editing benchmark sources** — the source file is edited by
  hand or by the authoring step; the explorer's role editor gains the external
  metrics already in use.
- **Changing the cardinal transform classes** — external metrics are normalized
  to 0–1 at parse time.
- **Re-ranking or re-fetching beyond the daily UTC cache chain.**

Weight editing is the explorer's Export, `src/cli/create-role.ts` or
`/create-agent` (all validate through `resolveSettings`); role/agent removal is
`/remove-agent` (through `removeRoleSettings`).
