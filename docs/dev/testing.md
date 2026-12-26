# Testing

How the plugin is verified: the unit suite (`node --test tests/`, run by the
pre-commit hook) and the live checks that need a real omp session and a real
OpenRouter key. Node type-stripping does not typecheck, so a green suite plus a
real run is the gate — see [`quirks.md`](quirks.md).

## Unit seams

Each seam names the test file that covers it and the scenarios it must keep
passing.

1. **Engine metrics** (`engine-metrics.test.ts`) — `buildModels` maps every
   leaderboard field into `metrics`; an absent field stays null (0-filled, not
   imputed); every metric has a `METRIC_META` entry with the right kind; the
   affine/identity transforms; a role weighting a new metric ranks it.
2. **Tier gate** (`tier-gate.test.ts`) — paid+credit → billed-only; free-tier
   key → `:free`-only; zero budget both branches → abort; non-openrouter
   providers filtered.
3. **Variant resolution** (`variant-resolution.test.ts`) — exact/dated/bare/alias
   ordering; `:batch` never emitted; `:free` only on the free branch; org
   prefixes (incl. `~`) ignored; ties lexicographic.
4. **Surgical edit** (`config-edit.test.ts`) — commented config, unknown keys,
   missing roles upsert, chain-key replace-in-place (no duplicate YAML keys),
   unchanged file → zero-byte diff and no mtime change; structural surprises
   rejected; the empty-collection spellings omp's own writer emits (a null token
   on the key line, a flow `[]`/`{}` on its own indented line — and an empty
   *parent* block, `task:`/`retry:` + `  {}`) read as empty and are normalized
   into the block form on write, with a prune-only patch creating nothing (issue
   #54); a sibling `retry.*` key neither aborts the chain scan nor swallows an
   appended chain key (issue #55); the patched output parses as real YAML.
5. **Hysteresis** (`hysteresis.test.ts`, `refresh-roles-args.test.ts`) —
   no-current adopt; ineligible current switch; margin-below keep; margin-above
   switch; `switchMargin: 0` always takes best; cost override
   (`switched-cost`); `priceSwitchFraction: 0` keeps the margin in charge; an
   inside-margin challenger short of the fraction stays kept; the day gate. The
   per-run `switchMargin` override (spec #99, `/refresh-roles --no-margin`): a
   challenger inside the configured margin switches to the leader with the
   override and stays `kept-margin` without it; an already-best incumbent stays
   `kept-eligible` and the run writes nothing at all (the config comes back
   byte-identical); the adopted path, a locked role and a disabled role are
   untouched; the chain is rebuilt from the newly chosen selector; the override
   does not outlive its run (three runs in one agent dir — state, lock and the
   written config — where a carried-over 0 would move the third run's leader) and
   is never written to the lock or the state; it still stamps the day gate and
   still aborts on an out-of-range **configured** margin; a non-finite override is
   ignored, so the configured margin applies with no note line and no history
   field; the notification's `switchMargin ignored for this run (--no-margin)`
   line and the row's `switchMargin` field appear only when the override is
   active. The parser (`parseRefreshRolesArgs`): `--no-margin` → the override, no
   args → none, any other token (including `--no-margin=0.05`) → the usage line
   and **no run**; `--dry-run` → `{ dryRun: true }` and the handler hands the
   updater `{ force: true, dryRun: true }` (with `--no-margin` too, as
   `{ force: true, dryRun: true, switchMargin: 0 }`); `--help`/`-h` → the help
   outcome, the handler prints the usage block and never calls the runner; the
   completion provider offers every flag on an empty prefix, filters on `--n`,
   and returns `null` past the first flag (`--no-margin `) and on no match. The
   day gate's dry-run counterpart: after a forced run stamps the day, a same-day
   forced dry run still returns non-empty decisions and writes nothing, while a
   same-day unforced dry run returns none. The handler hands the parsed opts to
   the updater, and the extension still registers `/refresh-roles` with its
   siblings.
6. **Chain pruning + the quality floor** (`chain-pruning.test.ts`,
   `chain-quality-floor.test.ts`) — plugin-written stale keys removed;
   owner-written keys preserved; `writeFallbackChains: false`; a role that left
   the managed set is pruned. The per-path chain (issue #153): the primary is
   the chosen path; the fallbacks are the next `fallbackChainDepth` paths in
   rank order whose own `q` clears `fallbackQualityFloor × primary.q`; the same
   model on another provider can precede a different model; a shared key stays
   level-free; the primary path is excluded from its own chain; an out-of-range
   floor is a settings error that writes nothing; and a `kept-margin` role's
   chain is built from the kept path's `q` and the paths below it, with the
   selector and the decision reason unaffected. The fallback-chain safety net
   (spec #172): a pinned primary appends the same model unpinned as the last
   entry, beyond `fallbackChainDepth` (depth 0 → the single safety-net entry,
   depth 2 → two ranked + safety); it keeps the primary's level (level-free for
   a shared key); an unpinned or direct-provider primary gets none; an unpinned
   original already among the ranked fallbacks is moved to last, not duplicated;
   and `writeFallbackChains: false` still writes no chain.
7. **Chain suffixes** (`chain-suffix.test.ts`) — chain values carry the target's
   own effective level, the key stays bare; an entry without thinking support
   runs `off`; two roles on one model share a level-free chain.
8. **Probe gate** (`probe-gate.test.ts`) — 200 → ok; the no-allowed-providers /
   guardrail / ZDR / routing-filter-removal 404 → blocked; any other failure →
   usable; a `400` from the
   tool-less `probeModel`
   → `unknown` (the `400 -> blocked` arm is scoped to the tool-bearing route
   probe, so a tool-less model probe cannot block the whole model); blocked best
   → next adopted; blocked current → replaced; a probe-`blocked` candidate never
   enters a chain
   (`fallback chains contain only probe-clean candidates`); verdicts cached across
   roles; all-blocked → role untouched with a note. The chain follows the
   per-path rank order; a kept role's chain is filled from the paths below the
   kept path; the walk still stops at `1 + fallbackChainDepth` clean candidates.
   Spec #159 (chain route verification): the fallback chain's OpenRouter entries
   are route-verified with the same `probeRoute` verdicts (seam 36), cached per
   `catalogId@slug` across roles and the auto-pin; a `blocked` entry is dropped;
   a chain with no usable entries is not written (a pinned primary still writes
   at least the safety net). The safety-net entry (spec
   #172) has no route, so it is not route-probed and consumes no probe budget.
   Probing is LAZY — the loop stops once `fallbackChainDepth` entries that pass
   both the keep predicate and `fallbackQualityFloor` are kept, it does not probe
   every remaining candidate (3.0.1 regressed this; fixed in 3.0.2). Probes are
   issued in batches of up to 12 in parallel; the batch is the remaining need, so
   it does not over-probe. Below-floor
   candidates are never probed: they can never be chained, and counting them
   would end the window before the chain's real entries. Budget
   exhaustion (shared `probeBudget(fallbackChainDepth)`; base
   `ROUTE_PROBE_BUDGET` = 12, plus `CHAIN_PROBE_HEADROOM` = 8 above the chain
   depth, session-start ceiling 24, manual uncapped) leaves
   later candidates unverified and
   the run notes the cap and the unverified count
   (`route-verification budget exhausted`). The fallback-chain walk counts only
   the probes it actually issued (issue #170): a batch whose workers skip their
   probe at the wall-clock deadline does not consume the per-role budget, so the
   "budget exhausted" number reflects the work done and a deadline-skipped batch
   emits no spurious count note. The count note names the binding cap (the
   session-start ceiling when it is the smaller one, the configured budget
   otherwise), the manual budget and the `/refresh-roles` advice only when a
   manual run would verify more, and the persisted-verdict continuation (issue
   #168). The wall-clock note names the role whose walk it stopped
   (`(@<role>)`); the provider-catalog refresh has no role. The
   primary is never probed for a manual `providerPin` or a model with no route
   data, but the chain entries still are (`mutedPrimaryRun` helper).
9. **Keyed catalog** (`keyed-catalog.test.ts`) — key-blocked candidates pruned
   from the walk; only candidates in neither catalog are probed; key-blocked
   never in a chain; no-filter/unavailable degrade to the probe walk. The
   keyed-catalog note is emitted only when its stable signature changes
   (`active:<keyedCount>`, `no-filter`, `unavailable`; the drifting public count
   is excluded), stored in `notedKeyedCatalog`; a dry run does not persist it,
   and a state file without the field prints (issue #169).
10. **Key availability** (`key-availability.test.ts`) — proper subset → active;
    equal sets → no-filter; empty → unavailable; a keyed id absent from public →
    no-filter; aliases collapse; two parallel GETs, one authenticated; never
    throws.
11. **Allowed-providers whitelist** (`allowed-providers.test.ts`,
    `whitelist.test.ts`) — `fetchAllowedProviders` parses the 404 body's
    "permits only:" list into a set and returns `null` for a 200, a 404 without
    the clause, or a transport throw, with the canary request shape (POST,
    bearer, `provider.only`, `max_tokens: 1`); the updater prunes every model's
    route pool to allowed providers before ranking, so a blocked best route
    falls to the next-best allowed route as the auto-pin, the chain carries only
    allowed routes, a bare entry matches a tiered slug by prefix, the notify line
    reports the active whitelist and the pruned count (or "no whitelist"), and a
    `null` whitelist reproduces today's output byte-for-byte. The whitelist note
    is emitted only when its stable signature changes (`none`, or
    `providers:<sorted slugs>:pruned:<0|1>`; the drifting total route count is
    excluded), stored in `notedWhitelist`; a dry run does not persist it (issue
    #169).
12. **Endpoint ceilings** (`endpoint-ceilings.test.ts`) — the narrower reads
    context/output/tools, a missing field is null; a failing route drops, a null
    field is kept; a model with no capable route is ineligible; a filtered role
    is priced on the surviving pool; `maxPriceUsdPerM` caps the thinking-adjusted
    price. The decision line caps a long `endpoint-blocked` list at 5 ids with
    `… +M more`; identical lists across roles are deduped into one run-level
    note (the per-role lines omit the part), including the non-`notifyAll`
    session-start branch; a unique list keeps its own line.
13. **Route pricing (provider pin)** (`route-pricing.test.ts`) — a pinned role
    prices the matching route, not the blend; a tiered pin matches verbatim;
    `maxPriceUsdPerM` caps the route price; throughput is the route p50 with a
    blend fallback; no matching route → ineligible; the `@<slug>` selector and
    chain carry the pin; a pin matching no route leaves the role unchanged. The
    route-ordering score (spec #71): `rankedRoutes` orders by the value-for-money
    score `vfm = wT·tNorm − wP·pNorm` (a throughput-heavy role picks a faster
    route than a price-heavy role); the soft `filters.preferredMinThroughput`
    floor sorts a below-floor route last **without dropping it**; a route with no
    p50 uses the model's blended throughput (for both the score and the floor
    check); equal scores break by `providerSlug` then `id`; `explainModel`'s
    `autoPin` is the score-max route — the auto-pin's first **candidate**, which
    the updater probes before writing it (spec #90).
14. **Thinking price** (`thinking-price.test.ts`) — bare/off unadjusted; a level
    scales only thinking-capable models; the frontier uses the effective price;
    `resolveSettings` validates thinking and rejects the legacy `suffixes` map;
    catalog `thinking[]` wins over the OR flag; the `effectiveThinkingLevel`
    clamp table (pin in range, between, above, below, a gap, empty, no catalog,
    `off`); a legacy `auto` resolves to `medium` and an omitted level fills
    `medium`.
15. **OpenRouter blend** (`openrouter-blend.test.ts`) — price/throughput are the
    `1/price²`-weighted means over the page routes; flex/priority/degraded/free/
    `:batch` stay out; throughput renormalizes; the find-row fallback; the weight
    follows the input price.
16. **Writing metric** (`writing.test.ts`) — `parseWritingEvidence` keys finite
    scores and rejects junk; `applyWritingScores` fills uncovered models; a
    covered model ranks above an uncovered one.
17. **Benchmark sources** (`benchmark-sources.test.ts`) — `resolveBenchmarkSource`
    maps an llm-stats benchmark page, a bare id, the writing leaderboard and a
    Design Arena link, `null` for an unknown host; `normalizeMetricKey` is
    dot-free; `parseBenchmarkPayload` reads the llm-stats `entries[]` and writing
    evidence shapes and rejects junk; `parseBenchmarkPayloadMeta` reads the
    per-entry `self_reported`/`verified` flags (19/20 → `trust`, no flag → `null`,
    no entries shape → `null`); `parseBenchmarkCatalog` carries `isCommunity`,
    `modality` and the maintenance fields (`updatedAt`/`versionCount`/
    `latestVersionRowCount`/`starCount`, each `null` when missing or non-finite);
    the catalog cache rejects a pre-`isCommunity`/`modality`/maintenance cache
    (and an empty one); the scores cache rejects a cache lacking the `meta` key
    (and accepts `meta: null`);
    `applyBenchmarkScores` fills uncovered
    models; `loadBenchmarkScores` follows fresh → live → stale with a temp cache
    dir and an injected fetch; a declaration executes (payload path, id/score
    fields, `scoreMax`, join) and a metric colliding with a shipped key is
    rejected; `dryRunDeclaration` reports coverage/leader and rejects a zero-join;
    `extractBenchmarkLinks` pulls URLs from prose.
18. **Agent creation** (`create-agent.test.ts`) — a purpose fits the expected
    archetype; a `--weights` set violating Σ(non-price) = 1 − w_price is refused;
    an existing agent file without `--force` is refused and writes no role;
    `--dry-run` writes neither file; an architect `spec` replaces the
    description/body; `applyFocusBenchmarks` gives a named benchmark a decisive
    share, is a no-op for the archetype's own specialist set, and keeps both
    invariants; the nine-axis gate (the maintenance, provenance and cross-source
    axes are annotations, never a drop).
19. **Agent removal** (`remove-agent.test.ts`) — the role's lock-file keys and the
    agent file are deleted (backup written); a shipped default role, a reserved
    name and an invalid name are refused; nothing-to-remove errors; `--dry-run`
    writes nothing; the updater drops `modelRoles.<n>` and the plugin-managed
    `task.disabledAgents` entry.
20. **Agent pins / disable** (`agent-pins.test.ts`, `agent-disable.test.ts`) —
    `parseAgentPin` takes the first `@role`; `discoverAgentPins` scans the three
    scopes, most specific wins; the sync is not day-gated; an unrelated entry
    keeps its position; an unknown role is never added.
21. **Role enable / lock** (`role-enable.test.ts`, `role-lock.test.ts`) —
    disabling drops the role from the resolved set and its `modelRoles` line; a
    locked role is not switched and its chain survives the prune; unlocking
    restores the switch.
22. **Settings** (`settings.test.ts`, `settings-schema.test.ts`,
    `role-settings.test.ts`) — opt-in roles;
    `priceSwitchFraction` range; flat/nested merge; `required` as string or
    array; an external metric key is weightable, a dotted one rejected;
    `package.json` `omp.settings` deep-equals `deriveSettingsSchema()`. The
    `providerPinning` preset sets `preferOwnProvider: true` +
    `filters.preferredMinThroughput: 50` (the registry row and the expanded def
    agree), an explicit `filters.preferredMinThroughput` beats the preset, and
    the schema carries the `roles.<role>.filters.preferredMinThroughput` row
    (number, min 0, default 0). The `tokenProfile` setting (spec #81) defaults to
    `null`, accepts a record with finite `inputTokens`/`outputTokens` ≥ 0, and
    rejects a non-record or a negative/non-finite field; the schema carries the
    `tokenProfile.inputTokens`/`tokenProfile.outputTokens` rows (number, min 0).
    The global write path (spec #109):
    `GLOBAL_SETTING_KEYS` is exactly the schema's non-`roles.` keys (and includes
    `switchMargin`, `tokenProfile.inputTokens` and `features.costCap`);
    `mergeSettings` writes a global key, deletes a cleared one, normalizes a
    nested global object away with the flat keys, and preserves `plugins`, the
    `config` escape hatch and sibling settings; `tokenProfile` and `features`
    round-trip as flat dotted keys that resolve; `mergeExport` is
    `mergeSettings` with only the role half.
23. **Explorer** (`explorer.test.ts`, `explorer-scopes.test.ts`) — rank deltas;
    contributions sum to `q`; `inverseCardinal` round-trips; Export preserves
    siblings and normalizes nested roles; the scope switcher; the availability
    overlay. The per-task price (spec #81): `rankRows`/`explainModel` fill
    `perTask` from a supplied profile and leave it `null` without one; the
    `POST /api/pool` toggle returns the gated/pruned dataset in `as-written` mode
    and the full one in `raw`; the bootstrap payload carries `poolMode` and
    `tokenProfile`; the explain response carries `leaderFlip`/`thinkingLevels`.
    The auto-pin indicator (spec #90): `explainModel`'s `autoPin` is the route the
    updater's walk pins when the `preferOwnProvider` capability is on and every
    route probes clean, and it deliberately differs from the written pin when the
    walk skips a blocked leader — the panel names the *candidate*. The selection surface (spec #103): the rank payload's
    `selection` names the prospective pick and the bar (`anchor`/`anchorQ`/`floor`/
    `bar`) in `cheapest` mode, marks the value leader as `pick` with `bar: null` in
    `value` mode (the anchor stays the highest-`q` model in either mode), and a
    per-role `selection`/`qualityFloor` beats the scope's global; each row's
    `excludedByBar` flags the candidates under the bar. The per-path surface
    (issue #154): the merged row equals the model's best path (same `q`, `value`,
    `priceEff`, provider, price source and discount); the unmerged ranks are
    1..N by value with no frozen model rank (`baselineRank`/`delta` null); a
    provider discount is carried on the path row and the merged row; the rank
    payload's `eligible` is the active view's count with `modelCount`/`pathCount`
    always both; and the merge toggle does not change the preview payload. The settings surface
    (spec #109 — the spec's second seam, the explorer HTTP surface, driven with a
    fake `ExplorerOpts`): `readScopeRoles` returns the scope's
    authored/resolved/default global settings and the merged raw map; `scopeDir`
    resolves a project scope to `<root>/.omp` and the user scope to the agent
    dir; `readScopeConfig` reads the scope's own `config.yml` `modelRoles` and
    yields an empty map for a missing or unparseable config; a project scope's
    raw settings are the project lock merged over the user-level lock; the
    bootstrap payload carries the scope's global settings; `POST /api/preview`
    returns the decisions for the edited settings, names the roles it could not
    decide, applies the keyed prune inside the candidate set (not to the
    dataset), drops the scope's flat `roles.*` keys so a cleared pin cannot
    survive, resolves the scope's committed globals when `settings` is absent,
    and deletes a hand-written nested global parent (`features`, `tokenProfile`)
    with the flat keys; a project scope's preview reads its own state,
    `config.yml` and agents dir, and the user scope's preview harvests the
    session cwd's project agent pins and reads its `config.yml`/state from the
    agent dir (not the ledger dir); `POST /api/export` writes a global key and a
    role key in one lock file, and also writes the per-path role selectors and
    chains into the scope's `config.yml` (a merged Export writes the same chain —
    the toggle is view-only; a chain-write failure is reported as a partial
    success); an out-of-range `switchMargin` is refused with
    `switchMargin: must be a number in [0, 1]` and no write; `startExplorer`
    serves the preview from the scope's lock file and `config.yml` and writes
    nothing.
24. **Project scope** (`project-updater.test.ts`, `project-setup.test.ts`,
    `project-roles-command.test.ts`) — project mode scopes config/state/history/
    lock to `<cwd>/.omp`; the day gate is per scope; the registry write;
    `setupProject` add/drop/keep, `--dry-run`, `--force`; the command is
    registered.
25. **Session model** (`session-model.test.ts`) — the hook fires only after a real
    write on a real `default` change; a dry run and a kept default skip it; a
    throwing hook is contained.
26. **Docs** (`docs.test.ts`) — every relative markdown link resolves; no
    reference to a moved doc; the CHANGELOG shape; `package.json` `files` entries
    exist; the README has no dev-only headings.
27. **Architect provenance** (`architect-provenance.test.ts`) — the vendored
    prompt header matches `ARCHITECT_PROMPT_VERSION` and the version named in
    [`agent-authoring.md`](agent-authoring.md).
28. **Architect retry** (`agent-architect.test.ts`) — a malformed architect
    response is retried once and the parsed spec returned; an always-malformed
    run throws carrying the raw output; a `run()` failure propagates with no
    retry.
29. **Error reporting** (`error-report.test.ts`) — `reportUnexpectedError`
    through its one entry point with fully injected deps: `off` → no fetch, no
    ledger write, `action: "off"`; `auto` + token → exactly one create whose body
    carries the fingerprint marker, plugin version, runtime, platform, label and
    stack, with the `bug`/`needs-triage` labels; redaction (home dir → `~`,
    `node_modules` prefix → `<pkg>/`, `sk-…`/`ghp_…`/`Bearer …` → `<redacted>`)
    leaves nothing token-shaped in the title, body or URL; dedupe (an open match
    is commented on, never a second create; a closed match on a later day
    creates a fresh issue linking the old one); caps (the 4th distinct
    fingerprint in one UTC day, and a fingerprint already created earlier the
    same day even when its issue is closed, are both `suppressed` with no
    request; a later UTC day re-creates the regression); permission fall-through
    (`401`/`403`/`404` from the search or the create → `offered`, the creation
    counters untouched); no token → no HTTP at all, an `issues/new` URL whose
    query carries the title, body and labels opened exactly once; token
    resolution (`GITHUB_TOKEN` → `GH_TOKEN` → the injected `gh` executor, with a
    throwing or empty `gh` falling through to the URL path); containment (a
    rejected fetch, a 500, a timeout and a malformed JSON body each → `failed`,
    one notify line, no throw); fingerprint stability (a varying id inside the
    message with the same first stack frame dedupes, a different label does not);
    `ask` (a `confirm(true)` surfaces the payload and files exactly once, a
    `confirm(false)` or a headless session sends nothing and offers the URL — it
    never silently falls back to `auto`); an unrecognized `errorReporting` value
    fails closed (no fetch, no ledger, `action: "off"`); a defect **string** (as
    `reportDefect` passes it) is fingerprinted by its message, so two distinct
    aborts under one label differ; the in-process guard; and a ledger that
    tolerates junk and truncates a pathological stack — including a multi-byte
    one — to the 64 KB **byte** budget. `defaultErrorReportDeps()` is inert
    under the test runner (`NODE_TEST_CONTEXT`), so the suite can never file or
    comment on an issue; tests that exercise reporting inject deps.
30. **CI/CD** (`ci.test.ts`) — the workflow parses and declares both jobs with
    `release` needing `test`; the `test` job's command is identical to the
    pre-commit hook's; the tag trigger covers every CHANGELOG tag link and the
    package version; `.node-version` is the file the workflow reads; the release
    job declares `id-token: write` and references no npm token; the release job
    runs the `notes` guard before `npm publish` and both steps name the same
    notes file; the four lockstep version fields agree; no tracked file lives
    under `cache/`; and
    `scripts/release.ts` against fixture repos — `due`'s exit codes, `notes`'s
    five refusals and its exact section body, `cut --dry-run` writing nothing,
    and `cut` bumping the four fields, cutting the changelog, committing and
    tagging while refusing a dirty tree, an existing tag, an empty
    `## [Unreleased]` and a HEAD that is not `origin/main`.
31. **Auto-pin** (`auto-pin.test.ts`) — the selector gains the `@<slug>` of the
    first route in the role's `vfm` order that the route probe does not reject
    (spec #90): a `blocked` leader pins the next route and records the skipped
    slug (`routeBlockedSlugs`); `unknown` is usable and stays pinned; every route
    blocked writes a bare selector and sets `pinDropped`; the notify lines carry
    `; route-blocked: …` and `; pin dropped (no routable route)`; an all-blocked
    pool issues at most `probeBudget(fallbackChainDepth)` probes (base
    `ROUTE_PROBE_BUDGET`); a session-start depth-20 chain caps at the ceiling, a
    manual depth-20 chain is uncapped and verifies the full chain, and a depth-2
    chain keeps the base; the model probe walk issues >12 probes at depth 20;
    the count note names both caps and the persistence path, the wall-clock note
    names the role; a deadline-skipped batch issues fewer probes than the batch
    size and emits no spurious count note (issued-only accounting, issue #170);
    the persisted route-verdict cache
    (`route-verdict-cache.test.ts`, issue #165) makes a second run probe entries
    the first left unverified, re-probes a 24h-stale verdict, never persists
    `unknown` (a stale verdict re-probed as `unknown` drops the old row), caps
    at 500 rows, loads an old state file without the new fields, and prunes a
    verdict for a model no longer in the catalog; the static-catalog note is
    emitted once, reappears after the `discovery` block is removed, and the set
    is pruned when the provider is removed; the wall-clock run budget
    (issue #163) stops the walk before a route is probed, and that unprobed
    route is usable, so the first unprobed route is pinned as unverified rather
    than dropping the pin; a verdict cached for one role
    is reused by another; two blocked routes sharing a provider slug are recorded
    once; and the capability off, a manual pin, a locked role, a disabled role and
    a model with no gate-passing route never consult the probe (a throwing stub
    proves it) and leave the config byte-identical. A kept incumbent's route is
    re-verified: a `blocked` kept route re-pins the next clean route, records the
    slug, and rebuilds the chain under the new key (the old key's chain is not
    preserved). The chain-entry route
    verification (spec #159): a chain entry whose route is `blocked` (the `400`
    verdict) is dropped from the written chain and the chain's next entry is the
    next usable route; a chain with no usable entries is not written (a pinned
    primary still writes at least the safety net); the chain
    reuses the auto-pin's `catalogId@slug` verdict cache, so a route shared by
    the pin and a chain entry is probed once and the run stays within
    `probeBudget(fallbackChainDepth)`. The chain carries every
    gate-passing route of the primary except the pinned **slug** (not the pinned
    position) then of each fallback model, in score order (the `vfm` route
    score desc, spec #71), deduped by
    provider slug; a degraded / over-`maxPriceUsdPerM` / endpoint-filter-failing /
    whitelist-blocked route is excluded; the manual pin wins (its chain is the
    fallback models only, every value carrying the manual slug) and the no-pin
    path is bare (fallback models only); a re-run is idempotent and a pin change
    prunes the old key. Since spec #95 the chain's fallback **models** come from
    the ranked candidate list below the chosen model with the quality floor
    (item 6) rather than the probe window, so the fixtures price each route at its
    model's own price plus its position — routes all priced `1..n` would collapse
    every model to one effective price and the floor would drop the weaker
    fallbacks at equal price.
32. **Provider display** (`provider-display.test.ts`,
    `provider-display-wiring.test.ts`) — `providerPinOf` reads the single
    `openRouterRouting.only[0]` (else `vercelGatewayRouting`), preferring
    OpenRouter, and returns null for a missing/empty/multi-entry block or a
    non-string entry; when no compat pin is present it falls back to the model's
    own `provider` id for a direct (non-aggregator) provider, and returns null
    for an aggregator (`openrouter`/`vercel-ai-gateway`) or a missing provider;
    `providerPinOfSelector` parses the trailing `@<slug>` with
    and without a thinking suffix and returns null without one;
    `withProviderSuffix` appends, strips a previous suffix, is idempotent, and
    returns the base name for a null pin; `applyProviderDisplay` mutates a
    record's `name` and no-ops on a non-record or a non-string name. The wiring
    (a fake `pi`/`ctx` recording handlers) suffixes the live model on
    `session_start` (an OpenRouter pin, and a direct provider's id), applies the
    pin parsed from `event.to` on
    `retry_fallback_applied` (falling back to the live model's routing block),
    applies the pin from `event.model` on `retry_fallback_succeeded`, re-derives
    from the live model on `turn_start` (the silent-restore case), strips when
    neither source carries a pin, never calls `pi.setModel`, and contains a
    throwing live-model read.
33. **Usage ledger** (`usage-ledger.test.ts`, `usage-ledger-wiring.test.ts`) —
    `appendUsageRow` writes one row with the expected fields; `readUsageRows`
    degrades to `[]` on a missing/malformed file and skips an unparseable or
    wrongly-shaped line; the cap holds (the newest `USAGE_LEDGER_CAP` rows
    survive a compaction); `roleTokenProfile` is the role's median per-turn
    counts (or `null` with no rows) and `resolveTokenProfile` prefers the
    recorded usage over the setting. The wiring (a fake `pi`/`ctx` with a
    `sessionManager.getBranch()`) records one row per assistant turn on
    `turn_end` and `session_shutdown`, dedupes by `ts|model` so the two hooks
    cannot double-record, writes into `resolveProjectDir() ?? agentDir()`, and
    contains a throwing branch read.
34. **Explorer price levers** (`explorer-levers.test.ts`) — `leaderFlip` returns
    the min-λ threshold over the strictly cheaper challengers, the current
    `wPrice`, the distance and the challenger; `null` when no cheaper challenger
    exists; the degenerate case (value leader = quality leader) is handled by the
    same min formula, not `0/0`. `thinkingLevelEffect` returns one row per level
    with the engine's own factor and the leader at that level, and `null` for a
    bare role.
35. **As-written pool** (`explorer-pool.test.ts`) — `asWrittenPool` applies the
    catalog/tier gate (`resolveVariant`), the allowed-providers prune
    (`pruneRoutesToAllowed`), and the keyed-catalog prune (spec #103: a key-blocked
    model is dropped, a model in neither keyed set is kept, and an inactive
    keyed record prunes nothing even with a non-empty `blocked` set); it leaves
    the routes untouched on a `null` whitelist, yields an empty pool on
    `tier: "none"`, and never mutates its input. The raw path keeps every row
    with its `key` verdict, and the as-written leader is the model the updater
    picks when the value leader is key-blocked.
36. **Route probe** (`route-probe.test.ts`) — `probeRoute` sends the exact
    one-token completion shape (POST, bearer, `max_tokens: 1`, `provider: { only:
    [slug] }`) plus the real tool-definition payload (a minimal function tool
    whose `parameters` carry `strict: true` and an `anyOf`-null property, spec
    #159): 200 → `ok`; the no-allowed-providers / guardrail / ZDR /
    routing-filter-removal 404 → `blocked`; a `400` from the tool-bearing probe
    → `blocked` (the provider
    rejects the real request shape);
    a 404 with any other body, a 5xx, a 429 and a transport throw → `unknown`
    (usable). The walk that consumes it (skip a `blocked` route, accept
    `unknown`, drop the pin when nothing is clean, the per-role budget, the
    cross-role verdict cache) is covered by the auto-pin cases above.
37. **Cheapest selection** (`selection-cheapest.test.ts`) — a full `runUpdater`
    run with injected deps, asserting the written selector and the decision
    reason. `value` (the default) writes the value leader, byte-identical to an
    explicit `value`; `cheapest` picks the cheap bar-clearing candidate over a
    20× value leader; an under-bar incumbent is dropped with no margin
    (`switched`); a bar-clearing incumbent undercut by less than
    `priceSwitchFraction` is kept (`kept-margin`) and by more is switched
    (`switched-cost`); `priceSwitchFraction: 0` keeps it; a probe-blocked
    incumbent is adopted away from, not kept; the anchor is the max-`q`
    candidate, not the value leader; equal-price equal-quality candidates
    tie-break on `model.id` ascending; `qualityFloor` `0` selects the cheapest
    usable candidate and `1` the anchor; a key-blocked cheap candidate is never
    selected; a probe-blocked pick falls through to the next-cheapest
    bar-clearing candidate, and a role whose every bar-clearing candidate is
    probe-blocked is left untouched; the fallback chain is byte-identical with
    the mode on and off; a locked role and a manual `providerPin` keep their
    meaning; two runs on the same data write the same selector. `barSelection`
    itself: an empty pool has no selection, the anchor is the max-`q` row, `good`
    keeps the pool's rank order, ties break on higher `q` then `model.id`
    ascending, `qualityFloor` `0`/`1` admit every row / only the anchor, and the
    pool is never mutated.
38. **The pure decision module** (`selection-preview.test.ts`, spec #109) —
    `previewSelection` tested directly with fixtures (a synthetic dataset, a fake
    availability overlay, a fake current-selector map, a fake state, fake agent
    pins). The six ladder arms driven by `switchMargin` / `priceSwitchFraction` /
    the current selector; the dataset is the raw pool (the allowed-providers
    prune only), so the keyed prune inside `previewSelection` drops a candidate
    the dataset keeps — the pick differs from the dataset's leader and
    `keyBlockedCount` is 1 (the issue #104 case); the chain's quality floor at 0,
    0.9 and 1; a shared chain key
    claimed by two roles stays level-free (and each decision carries the chain
    key its chain is filed under); a disabled role appears in
    `roleRemovals`, an agent whose pinned role is disabled in `agentDisableAdds`,
    a previously-managed name whose role is re-enabled in `agentDisableRemoves`;
    a locked role, a role with no eligible candidate and a pin that matches no
    route each appear in `skipped` with a reason; the preview issues no request
    (a throwing global `fetch` is never reached); `RunResult.patch` carries the
    computed patch on a dry run and is absent on an abort. **The agreement test**
    (the one that pins "the preview is the updater's decision"): `previewSelection`
    and a real `runUpdater("manual", deps, { dryRun: true })` with
    `probeModel`/`probeRoute` stubbed to `"ok"` produce the same decisions and
    chains on the same fixture — including the auto-pin chain, a shared chain
    key, a kept pinned role whose existing chain lacks the safety net (both
    rebuild it), and the `fallbackChainDepth: 0` window (the incumbent alone, so
    a kept role reads `kept-eligible` in both). Without it the preview would be a
    second implementation. The preview's
    HTTP surface (the spec's second seam) is covered in the Explorer seam (23).

39. **Provider paths** (`provider-priority.test.ts`, `provider-catalog.test.ts`,
    `provider-enrichment.test.ts`, `cli-report.test.ts`, `explorer-spa.test.ts`,
    spec #116) — the pure provider module with fixtures: an empty list adds no
    provider paths (OpenRouter routes only); a single provider, a multi-provider
    list, a model offered by several providers (its best path by value), a model
    offered by none (stays in the OpenRouter pool); a provider with a known price
    (`reference`), an unknown price (the `openrouter-proxy`), and no routable row;
    the dated-id match; the `auto` exclusion; and the provider-scoped thinking
    join (a provider's level never leaks into another provider's selector). The catalog seams (`provider-catalog.test.ts`):
    `refreshProviderCatalog`/`getProviderCatalog` with an injected exec (a
    non-zero exit / unparseable payload → `null`, an empty array is a valid "no
    rows"), the daily cache (`readProviderCatalogCache` fresh only on the same
    UTC day, `writeProviderCatalogCache` sorted keys), `providerCatalogCachePath`,
    and `providerDiscovery` (a `discovery` block → `"discovery"`, a static entry →
    `"static"`, an absent file/provider → `"unknown"`). The enrichment
    (`provider-enrichment.test.ts`): `enrichCatalogData` keeps
    `thinkingLevels` OpenRouter-only and attaches `providerOffers` for every
    non-OpenRouter catalog provider; `rankRole` picks the best path's provider
    list.
    The CLI report (`cli-report.test.ts`): the suggested YAML uses the merged
    row's provider selector (`<provider>/<catalog-id>` for a non-OpenRouter
    provider, `openrouter/<catalog-id>@<slug>` for the gateway route) and the
    module's entry guard (`main()` only when run directly); the report row is
    the model's best path (provider, price, discount, `q`, `value`). The
    report's ranking step (`reportRankings`) ignores the lock's
    `providerDiscounts`, so a tuned lock leaves the report byte-identical. The SPA
    (`explorer-spa.test.ts`): the provider column with its price-source marker,
    the explain provider lines, and
    the settings/role-editor inputs. The updater's daily refresh (once per day,
    best-effort, the fresh-catalog use, the session-catalog fallback, the
    static-provider and no-rows notes) is covered by the updater seam (item 31's
    fake-deps harness). **The provider-priority agreement fixture** in
    `selection-preview.test.ts` extends the preview-vs-run agreement (item 38) to
    a provider-priority case, so the preview and the run cannot drift on the
    provider, the selector or the chain. **The provider-discounts seam**
    (`provider-discounts.test.ts`, issue #151) covers the 0.9 → 10% reference
    price, the unchanged proxy path, the discounted `maxPriceUsdPerM` cap, and
    the legacy warn/strip; `settings.test.ts` covers the record/JSON-string
    validation and `provider-catalog.test.ts` covers `providerIds`.

40. **Per-path ranking** (`per-path.test.ts`, issues #137/#150) — the real
    ranking: `rankPaths` expands each eligible model into its gate-passing
    OpenRouter routes (`openrouter@<slug>`) and its non-OpenRouter provider
    offers, plus one blend path when no route passes. Every path row carries its
    own `q` (from its own throughput) and `value = q − λ·priceEff` (from its own
    price), sorted value desc → `priceEff` asc → model id asc → path id asc with
    no dedup. The merged view (`rankRole`) is the model's best path by value,
    pinned by a golden fixture; a test asserts the merged row equals the best
    path. A pinned role has exactly one path (the pinned route, no provider
    offers); a pinned image role whose gateway row is text-only is ineligible.
    The discount map applies only to a `reference` path and can flip the merged
    provider. `rankPathRows` carries `path`, `routeSlug` and the path's own rank.
    The explorer toggle (`POST /api/merge`, the SPA checkbox, the per-path
    table/explain, the bounded view) and the Export's chain write (the per-path
    selectors and chains into the scope's `config.yml`, a merged Export writing
    the same chain, a custom role's chain preserved, a chain-write failure
    reported as a partial success) are covered in the Explorer seam (23) and the
    SPA seam (39). The toggle's state preservation (issue #143) is covered by a
    server test that `POST /api/merge` returns the same authored settings/roles
    as bootstrap, and a static SPA assertion that the handler does not call
    `applyBootstrap` and re-renders from state. The updater's preserve rule (a
    kept role's existing chain is not rewritten) is covered in the
    chain-pruning seam (6).

41. **Refresh progress** (`updater-progress.test.ts`, `engine-progress.test.ts`,
    `progress.test.ts`, spec #160) — the updater's event sequence through a
    `Deps.progress` collector on the fake-deps harness: a full run emits
    `rankings` → `key` → `provider-catalog` (one event per provider,
    `done`/`total` advancing) → `availability` → `whitelist` → `roles` (one
    event per processed role, `done` advancing, `total` the non-locked role
    count, `role` naming it) → `chains` → `write` → `done`; a day-gated run
    emits nothing; an abort path emits one terminal `aborted` and no `done`; a
    locked role is excluded from the roles total; a throwing `progress`
    callback does not abort the run and the run still writes. The engine's
    per-source steps (`loadRankData` with a stubbed `globalThis.fetch` and a
    temp `cacheDir`): the leaderboard step, the OpenRouter find step, per-page
    endpoint steps with a rising `done` and a fixed `total`, and the Design
    Arena/writing/external steps when the roles weight them — never the repo's
    real cache. The pure formatter (`progressLines`): the phase label, the bar
    and counter for a determinate event, the role and sub-step, the terminal
    states, and a counter-less phase omitting the bar line;
    `createProgressRenderer` clears on `done`/`aborted`, no-ops without a
    setter, and swallows a host throw.

42. **Leaderboard source** (`leaderboard-source.test.ts`) — `loadRankData`
    against a stubbed `globalThis.fetch` serving the current page shape
    (`"initialData":"$undefined"`) and the zeroeval endpoints: the rows come
    from `leaderboard/models/full`, the `index_*` scores from
    `leaderboard/indexes/compact` (`mergeIndexScores`), a model absent from a
    board gets null, the dead page is never fetched, and the merged rows are
    what the daily cache stores; a failed fetch falls back to a stale cache
    instead of aborting. `engine-metrics.test.ts` keeps the non-OK body-cancel
    contract for both responses.

43. **Run budget, lock owner, session-start deadline** (`refresh-budget.test.ts`,
    `session-start.test.ts`, issue #163) — the updater's injected `Deps.now`
    clock advances deterministically: a slow probe stub exhausts the budget, the
    run still writes, the note names the phase and the budget, and the day gate
    and history row are still stamped; a second role reuses the first role's
    cached verdicts after the budget is spent and still decides; the
    provider-catalog refresh is skipped under the budget and the session catalog
    is used. The lock: a stale (> 60 s) lock is broken only after its token is
    re-read, a live lock is not broken, a release never deletes a newer run's
    lock, and a run that cannot acquire the lock does not write. The extracted
    `registerSessionStart` with a stub runner: a run that outlives the deadline
    lets the handler resolve and the run's completion (the widget clear) still
    runs; a run that settles is awaited and its defect reported; a throwing run
    is contained as a warning; a subagent session skips the refresh; the run
    receives the session-start budget.

## Live checks

- **Refresh progress widget (spec #160)** — a cold session start (empty
  `cache/`) shows the above-editor widget (phase, counter, current role) and
  clears it when the run finishes; `/refresh-roles` in a TUI session shows it
  for the forced run; a same-day session start shows nothing (the day gate
  emits no event); print mode (`omp -p`) and RPC `--no-ui` show nothing (no
  `setWidget`).

- **Merge-providers toggle (issues #142/#143/#150)** — boot the explorer
  (`omp --mode rpc`, send `/explore-roles --no-open --port <n>`), then
  `POST /api/merge {merge:false}` and `POST /api/rank` for a role, and again with
  `{merge:true}`: the unmerged view is the per-path ranking (ranks 1..N by
  value, each path row's `q`/`value` its own), the merged row equals the model's
  best path, and the `/api/merge` response's `settings`/`roles` equal
  `/api/bootstrap` (unsaved edits survive).
- **`/refresh-roles` options (issue #140)** — `omp -p "/refresh-roles --help"`
  prints `Usage: /refresh-roles [--no-margin] [--dry-run] [--help]`; `--dry-run`
  reports `no changes … (dry run)`; `--bogus` returns `unknown flag "--bogus"`;
  `--dry-run --no-margin` combines; the `config.yml` hash is unchanged in all
  four. The completion dropdown itself needs a TUI (typing `/refresh-roles `);
  the provider is unit-tested.
- **Dry-run isolation (issue #169)** — a live
  `omp -p "/refresh-roles --dry-run"` cannot isolate the dry-run path: the
  `session_start` handler fires in the same process and writes state (one
  `session-start` history row, no `manual` row), so the state file and the
  interleaved notes come from the session-start run. Dry-run non-persistence is
  proven by the direct `runUpdater(..., { dryRun: true })` call and the unit
  test (`keyed-catalog.test.ts`), not by the live recipe.
- **CLI exits after writing (issue #139)** — copy the installed plugin outside
  `node_modules`, `rm -rf cache`, then
  `perl -e 'alarm 900; exec @ARGV' node src/cli/llm-role-rank.ts --all --out /tmp/report.md`:
  it must exit 0 well before the alarm and write a non-empty report. A hang here
  is the undici keep-alive regression (see [`quirks.md`](quirks.md)).
- **E2E refresh** — `omp plugin link .` → new omp session → observe the day-gated
  run; `/refresh-roles` → verify the `config.yml` diff + notification; a second
  same-day session → no-op; a forced `/refresh-roles` matches the in-session
  decisions; `/refresh-roles --no-margin` → the notification carries
  `switchMargin ignored for this run (--no-margin)`, every role whose incumbent is
  in its candidate pool moves to that pool's leader, the history row carries
  `switchMargin: 0`, and the **next** session-start run uses the configured margin
  again; `/refresh-roles --oops` → the usage line and no run at all;
  `/explore-roles --no-open` → `curl` the notified port for
  `/api/bootstrap`, a repeat invocation keeps the same port, and the port is
  released when the session ends.
- **Agent creation** — `/create-agent` in a session (RPC mode dispatches slash
  commands) → the architect authors the body, the updater line
  `@<n>: (unset) -> <selector>` + `modelRoles.<n>` land in `config.yml`, then a
  headless spawn whose record reads
  `{"agent":"<n>","agentSource":"user","modelRole":"<n>"}` with `resolvedModel`
  equal to the role's selector.
- **Benchmark sources** — a role weighting `bench:<id>` fetches the source and
  ranks on it; the explorer's `/api/bootstrap` lists the external metric with its
  derived metadata.
- **Agent removal** — `/remove-agent --name <n>` in a session deletes both
  artifacts and the updater pass removes the config entries.
- **Explorer pool / per-task / levers** — `/explore-roles` in a session with a
  recorded usage ledger: confirm the header's pool toggle switches the table
  between the raw and as-written pools (the model count and the leader change),
  the `$/task` column renders a value (or `—` with no profile), and the explain
  panel shows the per-task breakdown and the **Price levers** section (the
  leader-flip line and the per-level leader table). Verify in headless Chromium
  (the SPA is not unit-tested).
- **Explorer settings editor / preview** — `/explore-roles` with no role
  selected: the Settings panel lists every global knob with its effective value
  and shipped default; edit `switchMargin` and confirm the Preview panel's
  decisions change (a role that was `kept-margin` becomes `switched`), the
  `no visual impact` note sits on `activateDefaultOnEmptySession` and
  `errorReporting`, and Export is enabled with only a global setting dirty.
  Export, then confirm the lock file gained the flat dotted key and the next
  `/refresh-roles` uses it. Confirm the preview is read-only (the `config.yml`
  mtime does not move) and that a role the preview could not decide is listed
  with its reason rather than a blank row. Verify in headless Chromium (the SPA
  is not unit-tested).
- **Usage ledger** — run a real omp turn, then confirm `llm-role-usage.jsonl`
  gained one row per assistant turn (the model, the role, the provider, the
  token counts, the cost) in the plugin's state dir (`<project>/.omp` in project
  mode, `agentDir()` otherwise), and that the explorer's `$/task` column then
  fills for that role. A session with no completed turn writes no rows.
- **CI/CD** — push a branch and open a PR (or push to `main`) and `gh run watch`
  the `test` job green; push a tag that disagrees with the package version and
  confirm the `release` job fails in the `notes` guard *before* any publish;
  run the release job against an already-cut tag
  (`gh workflow run ci.yml --ref v<version>`) and confirm npm's `gitHead` equals
  the tag commit, `dist-tags.latest` moved, and the GitHub Release body is that
  version's CHANGELOG section. See [`ci.md`](ci.md).
