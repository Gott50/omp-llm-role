# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entry and version-bump policy: [`docs/dev/releasing.md`](docs/dev/releasing.md).

## [Unreleased]

## [3.5.0] - 2026-12-26

### Fixed

- **A routing-filtered provider no longer keeps a dead pin.** OpenRouter's newer
  404 body ("No endpoints found … Every candidate endpoint was removed during
  routing") was not matched by the probe's blocked pattern, so the
  kept-eligible re-verify treated a route the routing table had removed — a
  BYOK-only endpoint with no key, a tier row the request did not opt into, a
  whitelist exclusion — as usable and kept the pin. The pattern now matches that
  body, so the route is `blocked` and the walk moves to the next candidate.

## [3.4.0] - 2026-12-22

### Added

- **A pinned primary's fallback chain ends with the same model unpinned.** When
  a role's primary selector carries a provider pin (`openrouter/<id>@<slug>`),
  the written chain now appends the same catalog model on OpenRouter's own
  routing as its last entry, at the primary's thinking level. The ranked
  fallbacks are tried first; a dead or disallowed route then degrades to the
  same model instead of a different one. The safety net is additional to
  `fallbackChainDepth` (the ranked fallbacks still truncate to it), so a pinned
  primary always writes at least one entry — at `fallbackChainDepth: 0` the
  chain is the single safety-net entry. It applies to an auto-derived pin and a
  manual `providerPin`, is level-free for a shared key, is deduplicated against
  the ranked fallbacks (moved to last, never duplicated), and is not written for
  an unpinned or direct-provider primary. It has no route, so it costs no probe.
  (issue #172)

### Changed

- **`fallbackChainDepth` is bounded at 20, and the probe budget leaves the
  chain headroom.** The per-role budget is now `max(12, depth + 1 + 8)`: the
  `+8` pays for the auto-pin walk and the kept-route re-verify, which share the
  budget with the chain walk, so a depth-20 chain is verified at session start
  instead of leaving its tail unverified. The setting's schema and validation
  reject a depth above 20. A session-start run is still capped at 24; a manual
  `/refresh-roles` run is uncapped. The chain walk now probes exactly the
  remaining need per batch (up to 12 in flight) instead of at least the
  concurrency, so a shallow chain no longer over-probes and a deep chain
  finishes faster.

## [3.3.0] - 2026-12-20

### Changed

- **The keyed-catalog and whitelist notes appear only when they change.** Their
  stable signatures are stored in `llm-role-state.json`
  (`notedKeyedCatalog`/`notedWhitelist`), so an unchanged account no longer
  prints the same two lines every session. The drifting public model count and
  total route count are deliberately excluded from the change test; a changed
  filter, keyed count, provider set or pruned state still prints. A dry run does
  not persist the signatures. (issue #169)

- **The budget notes are self-explanatory.** The per-role "route-verification
  budget exhausted" note names the binding cap (the session-start ceiling when
  it is the smaller one, the configured budget otherwise), the manual budget and
  the `/refresh-roles` advice when a manual run would verify more, and the fact
  that persisted route verdicts let later runs continue. The wall-clock note
  names the role whose walk it stopped. No budget value changed. (issue #168)

- **The fallback-chain walk counts only the route probes it actually issued.**
  A batch whose workers skip their probe at the wall-clock deadline no longer
  consumes the per-role budget, so the "budget exhausted" number reflects the
  work done and a deadline-skipped batch does not emit a spurious count note.
  The walk still stops at the deadline and the run still writes. (issue #170)

- **The static-catalog note's discovery suggestion is conditional.** It now
  reads "if the endpoint serves a models list, add discovery: …", so a provider
  without a models-list route is not told to add a block that would fail the
  refresh. The provider name, model count, once-per-provider behavior and
  reappear-after-removal behavior are unchanged. (issue #171)

## [3.2.0] - 2026-12-19

### Changed

- **The refresh notification is readable again.** `endpoint-blocked` is capped
  at 5 ids with `… +M more` (the full list stays in the decision object), and
  identical lists across roles are deduped into one run-level note. The
  keyed-catalog note names the actual per-role probe cap, and the whitelist note
  shows the denominator (`M/T routes pruned`). (issue #167)

- **Static providers skip the daily catalog refresh.** A provider whose
  `models.yml` entry has no `discovery` block can only re-read the same list, so
  the run no longer spawns `omp models refresh`/`omp models ls` for it. It uses
  the session catalog rows and notes the discovery snippet once, with the model
  count; the provider is recorded in `notedStaticProviders` and pruned to the
  providers that are currently static, so removing a `discovery` block makes the
  note reappear. A provider with `discovery` keeps the live refresh. (issue
  #166)

- **Route verdicts persist across runs.** A deep fallback chain re-probed the
  same prefix every day and never reached the rest. `ok`/`blocked` verdicts now
  live in `llm-role-state.json` for 24h (pruned to the current catalog's
  `catalogId@slug` keys and capped at 500 rows); `unknown` is never persisted,
  so a transient 500/429 is retried. Cached verdicts are free, so each run
  reaches new entries. (issue #165)

- **The per-role probe budget scales with the fallback chain depth.** A fixed
  12-probe cap silently truncated a deep chain: the probe window is
  `1 + fallbackChainDepth`, so a depth-50 chain could never be verified. The
  budget is now `max(12, depth + 1)` and bounds both the model probe walk and
  the route walks (auto-pin, kept-route re-verify, chain verification), so one
  phase cannot starve the other silently. A session-start run (a wall-clock
  deadline) is capped at 24; a manual `/refresh-roles` run has no deadline and
  is uncapped, so it verifies the full chain. The budget-exhausted note names
  the binding cap and the number of unverified chain entries; the wall-clock
  note's `/refresh-roles` advice appears only when the manual budget is actually
  larger (depth > 23). (issue #164)

## [3.1.3] - 2026-12-10

### Fixed

- **The public ranking report no longer reads the machine's plugin lock.** The
  committed `docs/llm-role-rankings.md` is a shipped artifact; a user's
  `providerDiscounts` (and every other tuned setting) must not influence it. The
  CLI now ranks the shipped defaults with no provider discounts, so the report
  is reproducible from the shipped code and the live data.

## [3.1.2] - 2026-12-10

### Fixed

- **A cold session start no longer surfaces an extension-timeout error.** The
  refresh now takes a wall-clock budget: at the deadline it stops issuing new
  probes, keeps the entries it could not verify, notes the exhausted phase, and
  still writes the decision. The `session_start` handler races the run against a
  deadline shorter than omp's 30s handler budget and returns while the run
  finishes in the background; the run's notifications, defect report, progress
  widget and config write still happen. The refresh runs only in the main agent,
  and the refresh lock records an owner token so a run that outlives the handler
  cannot break or delete a newer run's lock. (issue #163)

## [3.1.1] - 2026-12-09

### Fixed

- **Ranking data loads again after the llm-stats page redesign.** The
  leaderboard page no longer server-renders its dataset (`"initialData"` is now
  `"$undefined"`), so `/refresh-roles` aborted with `No array after
  "\"initialData\":"`. The engine now reads the zeroeval backend directly:
  `leaderboard/models/full` for the rows and `leaderboard/indexes/compact` for
  the `index_*` scores, merged by `mergeIndexScores`. A failed fetch now falls
  back to a stale daily cache instead of aborting, so an upstream outage no
  longer blocks the write. The leaderboard fetch is bounded at 4s (a dead
  origin's 504 takes ~10s) and the chain route probes run in batches of 4, so
  `/refresh-roles` fits omp's 30s handler budget.
- The test suite no longer files tracker issues: `defaultErrorReportDeps()` is
  inert under Node's test runner (`NODE_TEST_CONTEXT`), so an error-path test
  cannot create or comment on a GitHub issue (#161, #162).

## [3.1.0] - 2026-12-02

### Added

- **Live refresh progress widget** — a refresh run (the day-gated session start
  or a forced `/refresh-roles`) now shows a widget above the editor naming the
  current phase, a determinate counter where one exists (ranking sources,
  provider catalogs, roles) and the role being processed, and clears it when
  the run finishes or aborts. The final notification remains the summary. It is
  a no-op in print/headless mode and in RPC `--no-ui`. (spec #160)

## [3.0.4] - 2026-12-02

### Fixed

- **Kept incumbents' routes are re-verified** — a role whose selector is kept
  now probes its pinned route before honoring the kept decision. A route that
  started rejecting the real request shape (a `400`) is re-pinned to the next
  clean route (or dropped) and the chain is rebuilt under the new key, instead
  of leaving a broken pin in place forever. `unknown` (a 5xx, a 429, a transport
  blip) keeps the pin, so a transient error never churns a working selector.
- **Guardrail/ZDR 404s count as blocked** — the route probe's `blocked` 404
  pattern now also matches OpenRouter's "guardrail restrictions and data policy"
  / "ZDR violation" body, so a route excluded by the account's privacy settings
  is skipped instead of being written as usable.

## [3.0.3] - 2026-12-02

### Fixed

- **Chain route verification's lazy window matches the chain builder** — the
  probe loop now stops at the first `fallbackChainDepth` candidates that pass
  both the keep predicate and `fallbackQualityFloor`, and starts where the
  chain's `after` set starts (including a chosen incumbent not in the pool).
  Previously a below-floor candidate counted toward the stop, so the window
  could end before the chain's real entries and write their routes unverified;
  below-floor candidates are also no longer probed at all.

## [3.0.2] - 2026-12-01

### Fixed

- **Chain route verification probes lazily** — stops once the chain has its
  `fallbackChainDepth` usable entries instead of probing every remaining
  candidate; a cold session-start refresh completes inside omp's 30s handler
  budget again (regression introduced in 3.0.1).

## [3.0.1] - 2026-12-01

### Fixed

- **Route verification sends the real tool shape** — the provider-route probe
  now sends the same strict tool definition the session sends (`strict: true`
  with an `anyOf`-null property), and a `400` from that tool-bearing route probe
  counts as `blocked` (the tool-less `probeModel` keeps `400` → `unknown`). The
  fallback chain is built only from routes the route probe accepts, reusing the
  same `catalogId@slug` verdict cache and `ROUTE_PROBE_BUDGET`; a blocked chain
  entry is dropped and a chain with no usable entries is not written. (issue
  #159)

## [3.0.0] - 2026-11-30

### Changed

- **`maxPriceUsdPerM` gates the discounted price** — the cap now applies after
  the provider discount, so a discounted reference path is admitted when its
  effective price is under the cap (previously the cap read the undiscounted
  reference price and dropped it). OpenRouter and proxy paths are unaffected
  (they are never discounted).

### Fixed

- **Provider-discounts tooltip** — the explorer's Settings tooltip now says the
  `maxPriceUsdPerM` cap gates the discounted price, matching the ranking and
  `docs/dev/scoring.md` (it previously said undiscounted).

## [2.0.0] - 2026-11-29

### Added

- **Provider discounts** — a global `providerDiscounts` record (provider id →
  fraction off, `0.9` = 90% off) replaces the price effect of provider priority.
  It applies only to a provider path priced on its own reference price; proxy
  and OpenRouter paths are never discounted, and `maxPriceUsdPerM` still gates
  the undiscounted price. The explorer's Settings panel has a provider-discounts
  editor, and the daily provider-catalog refresh now walks every provider omp
  has set up. Legacy `providerPriority`/`providerBonus` keys load with a warning
  and are stripped on the next settings write. (issue #151)

### Changed

- **Per-path scoring is the real ranking** — each (model, provider/route) pair
  now recomputes its own `q` from its own throughput and its own `priceEff` from
  its own price, with `value = q − λ·priceEff`; the merged view is the model's
  best path by value. A pinned role has exactly one serving path (the pinned
  route), and `preferOwnProvider` is now a write policy rather than a ranking
  basis. `rankPaths`/`rankRole` accept a provider-discount map (wired to a
  setting in #151). (issue #150)
- **Every config path writes the per-path ranking** — Preview, Export and the
  headless updater now build per-path candidates and write the chosen path's
  selector and the next `fallbackChainDepth` paths (gated by
  `fallbackQualityFloor`) as the chain. The explorer's merge-providers toggle is
  view-only; Export always writes the per-path selectors and chains. A kept
  decision preserves the incumbent's current selector (no forced rewrite), and
  a pinned role keeps its pinned route. (issue #153)
- **The explorer shows the per-path ranking and discounts** — the merged view is
  the model's best path (carrying that path's provider, price, throughput, `q`,
  `value`, price source and discount); the unmerged view is one row per path,
  ranked 1..N by value with no frozen model rank. The table gains a discount
  column, the explain panel shows the applied discount and the undiscounted
  reference price, and the header shows `N models · M paths` with the pick/bar
  readout naming the top path. The merge toggle is view-only. (issue #154)
- **The CLI report is the merged best-path-per-model view** — `rankRole` returns
  the best path per model; the report shows that path's provider, price,
  discount, `q` and `value`, and the generated `modelRoles` block carries the
  best path's `@<slug>` route. The report stays merged (the human summary); the
  per-path ranking is the real ranking. (issue #155)

### Removed

- **`providerPriority` and `providerBonus`** — removed end to end. The per-path
  ranking makes every provider offer a serving path, so there is no priority
  list or bonus to configure; `providerDiscounts` is the replacement. The keys
  are gone from the role def, the shipped defaults, the settings schema, the
  explorer Settings panel and role editor, the CLI report, and the README;
  `resolveSettings` no longer reads them, and the next settings write strips the
  global, flat per-role, and nested `roles.<name>` forms. (issue #152)

## [1.9.1] - 2026-11-29

### Fixed

- **The CLI report now exits after writing** — the 1.9.0 body-cancel fix was
  insufficient: undici's keep-alive pool holds an idle socket to openrouter.ai
  open, so the process stayed alive after the report was written. The CLI now
  exits explicitly after flushing its output, and every fetch site cancels a
  non-OK response body. (issue #139)

## [1.9.0] - 2026-11-29

### Added

- **`/refresh-roles` advertises its options** — `--dry-run` previews the
  per-role decisions and writes nothing, `--help`/`-h` prints the usage block
  and runs nothing, and typing `/refresh-roles ` opens an argument-completion
  dropdown listing every flag with a one-line description. (issue #140)

### Changed

- **The explorer's merge-providers toggle is a pure view switch** — unchecking
  it freezes every model's rank and groups its serving paths as sub-rows
  carrying the model's merged `q`/`value` (only price, throughput and provider
  differ per path), and it preserves unsaved role edits, edited global
  settings, the selection and the filters across the toggle. (issues #142, #143)

### Fixed

- **The CLI report no longer hangs after writing** — a model page that returns
  a non-OK status has its response body cancelled, so the run finishes instead
  of waiting on an unread stream. (issue #139)

## [1.8.0] - 2026-11-28

### Added

- **The explorer's merge-providers toggle** — a session-only checkbox beside
  `hide key-blocked` (default on = today's one-row-per-model view). Unchecked,
  every serving path — each OpenRouter route slug and each prioritized provider
  offer — is its own row with its own price, throughput, q and value; duplicate
  model names are allowed and the path is shown under the name. Above ~2000 rows
  the table keeps the top 5 paths per model and notes the truncation. The
  Preview panel follows the toggle (per-path primaries and per-path chains), and
  an unmerged Export also writes those chains into the scope's `config.yml`
  (through the updater's own patch path); the headless updater preserves a kept
  role's existing chain rather than reverting it. (issue #137)
- **The explorer explains the provider price delta** — a non-OpenRouter
  effective provider's rank table cell carries the honest value delta vs the
  OpenRouter blend (`Δ−0.012`), and the explain panel shows the two prices and
  the delta (`provider delta: flocta reference 0.525 vs OpenRouter 0.225 → value
  −0.012`). The math is unchanged (`value = q − λ·priceEff`); the delta only
  explains the rank. (issue #136)
- **The explorer shows the effective thinking level** — the model table gains a
  `thinking` column carrying the level each row is actually priced at (the
  role's pin clamped to the model's advertised range), and the explain panel
  shows the role's pin and, when the clamp moves it, the level the selected
  model runs. (spec #128)

### Changed

- **A prioritized provider never silently lowers a role's thinking level** — a
  non-OpenRouter provider whose own catalog row would run the role at a level
  strictly below the model's OpenRouter level is skipped for that role (the
  model falls to the next capable provider, usually OpenRouter). An empty
  `thinking: []` clamps to `off`, so a provider with no advertised levels is
  skipped for every thinking role and kept for `off` roles. The explorer's
  explain panel names each skipped provider. A non-OpenRouter selector whose
  effective level is `off` and whose row does not advertise `off` is written
  **bare** (no `:off`), so omp emits no reasoning parameter. (issue #135)
- **Every role is pinned to a concrete thinking level** — `auto` is removed from
  the role vocabulary (it is a meta level omp decides per turn, so it cannot be
  pinned). The shipped `auto` roles (`default`, `vision`, `plan`, `task`,
  `advisor`, `designer`) become `medium` (the same 1.5 token overhead, so the
  price factor is preserved); `slow` stays `high` and `smol`/`commit`/`tiny`
  stay `off`. The level a model actually runs is the role's pin **clamped** to
  the model's advertised range by the one pure seam `effectiveThinkingLevel`
  (mirroring omp's `clampThinkingLevelForModel`: the largest level at or below
  the pin, else the model's lowest; a non-thinking model runs `off`), and the
  ranking prices that level, the written selector carries it, and a
  single-claim fallback chain carries each target's own effective level. A
  legacy `auto` in a lock file resolves to `medium`, and a role that omits
  `thinking` resolves to `medium`, so every resolved def is pinned. (spec #128)

### Removed

- **`auto` as a role thinking level** — the role picker, the settings schema,
  the validator and the thinking-level effect table no longer offer it. The
  selector vocabulary keeps `auto` so a legacy `:auto` in an existing
  `config.yml` still splits. (spec #128)

### Fixed

- **A role that requires images no longer routes to a text-only provider** —
  the `filters.image` gate read only the model's own `multimodal` flag, which
  says nothing about the provider that serves it. The same model id can be
  image-capable on OpenRouter and text-only on a prioritized provider (flocta's
  `deepseek/deepseek-v4.1-flash` is: its own row is `input: ["text"]`, and its
  gateway answers `model_cannot_process_images`), so a `vision` role with that
  provider prioritized ranked — and would have written a selector for — a build
  that cannot see. Each provider offer now carries its catalog row's input
  modalities, and the role's required capabilities narrow its provider order
  (`providerOrderForRole`) before the effective provider, price basis and chain
  failovers are chosen, so the model falls back to the next capable provider (or
  is unranked when none is capable). The bonus keeps the full order's positions.
  The **OpenRouter arm is gated too**: the model's OpenRouter catalog row's own
  `input` list (now carried as `catalogInput`) wins over the llm-stats
  `multimodal` flag, so two models that flag calls multimodal but omp's gateway
  row calls text-only no longer pass an image role; with no OpenRouter row the
  flag remains authoritative. An unoffered provider and an empty narrowed order
  both remove the model from the role's pool, and the explorer says why. (spec
  #116 follow-up)

- **The model display shows a direct provider again** — the status-line model
  segment suffixed the live model's name only from an OpenRouter/vercel compat
  routing pin, so a model served by a **direct** omp provider (a non-aggregator
  `models.yml` entry such as `flocta`, whose selector prefix is the route and
  which carries no compat block) rendered with no provider at all. The display
  now falls back to the model's own provider id for a non-aggregator, so
  `flocta/deepseek/deepseek-v4.1-flash` renders `DeepSeek V4.1 Flash @flocta`.
  An aggregator's own id (`openrouter`, `vercel-ai-gateway`) is the gateway, not
  a route, so an unpinned OpenRouter model's display is unchanged. (spec #116
  follow-up)

## [1.7.0] - 2026-11-27

### Added

- **Provider priority: prefer any omp provider, with a soft bonus** — two new
  settings, `providerPriority` (an ordered list of omp provider ids, global with
  a per-role override; default `[]`) and `providerBonus` (`0`–`1`, default
  `0.05`), let the plugin pick models a prioritized provider actually offers,
  price them on that provider's catalog cost (a `reference` price, or the
  OpenRouter blend as a labelled `openrouter-proxy` when the provider has no own
  price), write the effective provider's selector
  (`<provider>/<catalog-id>[:<level>]` for a non-OpenRouter provider,
  `openrouter/<catalog-id>[@<slug>]` for the gateway), and build the fallback
  chain with the same model on its other providers first (omp's `openrouter/*`
  wildcard where it applies) then the next-best models. The bonus is applied in
  the **selection comparison only** — `value + providerBonus` in `value` mode,
  `priceEff × (1 − providerBonus)` in `cheapest` mode — never in `value`/`q`, so
  the displayed ranking stays honest. Each prioritized non-OpenRouter provider's
  catalog is refreshed daily through omp (`omp models refresh <provider>` then
  `omp models ls --json`, cached in `cache/provider-catalog-fetched-data.json`),
  best-effort with a session-catalog fallback and a note when the provider's
  `models.yml` entry has no `discovery` block. The explorer's rank table,
  explain view, preview, Settings panel and role editor, and the CLI report's
  suggested YAML, surface the effective provider, the price source and the
  bonus. Opt-in: an empty priority list and a zero bonus leave every selector,
  chain and ranking byte-identical. (spec #116)

### Changed

- **The CLI report's suggested `modelRoles` follows the provider priority** —
  `node src/cli/llm-role-rank.ts` reads the plugin settings, so each role's #1
  is written with the effective provider's selector (`<provider>/<id>` for a
  prioritized non-OpenRouter provider, `openrouter/<id>` otherwise) and the
  role's thinking level (`:level`) is appended when the effective provider's
  catalog row advertises it. Invalid plugin settings now abort the report with
  the errors on stderr instead of printing a block built on a half-valid lock.

## [1.6.0] - 2026-10-25

### Added

- **The explorer edits every setting and previews what the updater would write**
  — a **Settings panel** edits every global setting (`switchMargin`,
  `priceSwitchFraction`, `writeFallbackChains`, `fallbackChainDepth`,
  `fallbackQualityFloor`, `selection`, `qualityFloor`,
  `activateDefaultOnEmptySession`, `errorReporting`, `tokenProfile` and the
  global `features.<id>` flags) with the effective value, the shipped default, a
  dirty marker and a reset, reachable with no role selected; the per-role editor
  gains the five endpoint filters (`filters.tools`, `filters.minContextTokens`,
  `filters.minOutputTokens`, `filters.maxPriceUsdPerM`,
  `filters.preferredMinThroughput`) as first-class fields; and a **Preview
  panel** shows, for every managed role, the decision the updater would make —
  the model, the reason, the value and the best value, the fallback chain and
  the config side effects — computed on the updater's own candidate set
  regardless of the table's pool toggle. The preview is **probe-optimistic**: it
  never issues a request, so the preview's pin **reads as a candidate** — the
  first route the walk tries, not a promise of the written pin — and a
  probe-blocked candidate can leave the pool; both are labelled, not simulated.
  A role the preview could not decide (locked, no eligible candidate, a pin that
  matches no route) is listed with its reason. (spec #109)

- **`selection: "cheapest"` picks the cheapest model that clears a quality
  floor** — two new settings: `selection` (`"value"` | `"cheapest"`, default
  `"value"`) and `qualityFloor` (a number in `[0, 1]`, default `0.9`, inert in
  `"value"` mode), each overridable per role (`roles.<role>.selection` /
  `roles.<role>.qualityFloor`). In `"cheapest"` mode the anchor is the pool's
  highest-`q` candidate, the bar is `qualityFloor × anchor.q`, and the pick is
  the cheapest candidate at or above the bar (ties: higher `q`, then model id
  ascending); the incumbent is kept when it clears the bar and the challenger is
  not meaningfully cheaper, so the primary hysteresis is cost-side only
  (`priceSwitchFraction`; `switchMargin` is not consulted). The rule is opt-in —
  `selection` defaults to `"value"`, so an upgrade changes nothing until you ask
  — and the as-written pool now applies the keyed-catalog prune, so a model the
  key cannot run is dropped rather than ranked. (spec #103)

### Changed

- **The explorer's Export writes the global settings too** — the one validated
  write path gained a global half: the global keys are written as flat dotted
  keys with the same "make this match" semantics as the role half, so a cleared
  setting falls back to the shipped default rather than leaving a stale value,
  and an out-of-range global setting is refused with the offending key before
  any write. Export is enabled when a role **or** a global setting is dirty.
  (spec #109)

### Fixed

- **The explorer's preview now agrees with the run** — the preview's value-mode
  pool is the probe walk's window (the incumbent first, then rank order, stopping
  at `1 + fallbackChainDepth` clean candidates), not the whole usable set, so at
  `fallbackChainDepth: 0` a kept role reads `kept-eligible` in the preview
  exactly as the run reports it. The user-scope preview also harvests the session
  project's agent pins (the run's own `discoverAgentPins()` default), an absent
  `settings` resolves the scope's committed globals rather than the shipped
  defaults, and a hand-written nested global object (`tokenProfile`, `features`)
  is deleted with the flat keys, exactly as Export does. (spec #109)

## [1.5.0] - 2026-10-20

### Added

- **`/refresh-roles --no-margin` ignores `switchMargin` for that run** — the flag
  treats the configured value as `0` for the run's per-role hysteresis only, so
  every role whose current model is in its candidate pool adopts the pool leader
  (a role already holding the leader stays `kept-eligible`; a locked, disabled or
  out-of-pool-current role is unchanged, and `priceSwitchFraction` keeps its
  value). The override is never written to the lock file or the state, so the
  next session-start run uses the configured margin again; the notification notes
  `switchMargin ignored for this run (--no-margin)` and the history row records
  the effective `switchMargin` for auditing. An unrecognised token prints a usage
  line and runs nothing. (spec #99)

## [1.4.0] - 2026-10-19

### Changed

- **The `providerPinning` auto-pin verifies a route is routable before it writes
  it** — the daily update walks the chosen model's value-for-money route order
  and probes each candidate with a one-token completion bound to it
  (`provider: { only: [slug] }`), because OpenRouter's endpoints API can list a
  route as healthy (non-degraded, full `supported_parameters`, 100 % uptime)
  while its routing table excludes it — the pin then 404s on every request,
  including every fallback revert. Only the narrow no-allowed-providers 404 skips
  a route; a timeout, a 5xx, a 429 or a 404 with any other body counts as usable,
  so a transient blip never unpins a role. Verdicts are cached per run and the
  walk is capped at `ROUTE_PROBE_BUDGET = 12` probes per role. When no candidate
  is routable the pin is dropped and the selector stays bare, so OpenRouter
  routes the request itself instead of failing it; the fallback chain then
  carries every gate-passing route of the primary (the exclusion is by pinned
  slug, not by position — with a pin the leader can ride as a chain entry).
  Chain entries are not probed: one unroutable entry is survivable. The run
  notes name the rejected slugs (`; route-blocked: …`) and the dropped pin
  (`; pin dropped (no routable route)`), and the explorer's auto-pin line now
  reads as a **candidate** — the first route the walk tries, not a promise of the
  written pin. A manual `roles.<role>.providerPin` is untouched: never probed,
  never replaced. (spec #90)

- **The fallback chain's fallback models come from the role's ranking, with a
  quality floor** — the chain no longer only reorders the probe window (that
  window is `1 + fallbackChainDepth` models, the same size as the chain, so a
  reorder could never reach a cheaper model at rank 4 or deeper). The
  `fallbackChainDepth` fallback models are now drawn from the role's whole ranked
  candidate list below the chosen model: the **cheaper-or-equal** candidates that
  retain at least `fallbackQualityFloor` (new setting, default `0.9`; `0`
  disables the floor, `1` requires an exact quality match) of the chosen model's
  quality first, then the pricier ones, each bucket in value order, truncated to
  the depth — so a cheap primary gets cheap-or-equal fallbacks of comparable
  quality while a much weaker model is never chained, and the chain can still
  escalate to a pricier model when no cheaper-or-equal candidate clears the
  floor. Key-blocked and probe-blocked models are excluded; an unprobed candidate
  stays eligible (chain entries are still not probed). The chain key, length,
  route expansion, thinking levels and prune-on-pin-change are unchanged, as are
  the manual-`providerPin` and no-pin paths. (spec #95)

## [1.3.0] - 2026-10-19

### Added

- **The explorer ranks the as-written pool, shows a per-task price, and reads
  out the price levers** — the ranking UI gains a **pool toggle** (raw vs
  as-written), a **`$/task` column**, and two **price-lever readouts**. The
  as-written pool applies the same two filters the daily updater applies before
  ranking — the catalog/tier gate and the account's allowed-providers whitelist
  — so the leader the explorer shows is the model the updater will write (the
  raw pool's leader differed from the config's for 6 of 10 roles). The per-task
  price is `inputTokens·p_in + outputTokens·p_out·thinkingFactor` over the
  role's priced route, using the plugin's own recorded per-role usage (the
  median per-turn counts) or the new `tokenProfile` setting; it is
  **display-only** — the price axis stays `$/M` and the reported `$/M` keeps its
  billed 3:1 blend. The readouts are the **leader-flip threshold** (the price
  weight at which a cheaper challenger overtakes the leader, with the challenger
  named and the distance shown) and the **thinking level's effect** on the
  leader (the leader and price factor per level). A new append-only, capped,
  best-effort **usage ledger** (`llm-role-usage.jsonl`, one row per assistant
  turn) follows the plugin's state dir (`<project>/.omp` in project mode,
  `agentDir()` otherwise) and feeds the per-task column. (spec #81)

## [1.2.0] - 2026-10-12

### Added

- **The live provider route is shown in the model display** — when the live
  session model carries a provider pin (a hand-set `providerPin`, or the
  automatic pin the `providerPinning` capability writes), the plugin keeps the
  model object's `name` suffixed with the route, so omp's status-line model
  segment renders e.g. `DeepSeek V4.1 Flash @coreweave/fp8`. The suffix is
  applied on session start, refreshed on the two fallback events, and re-derived
  at the start of every turn — so it self-heals after omp silently restores the
  primary model following a fallback cooldown (which emits no session event).
  An unpinned model's display is unchanged, and the suffix is display-only: it
  rides the model object's `name`, so attribution, usage recording and model
  comparison are unaffected. (spec #77)
- **`providerPinning` now auto-configures the provider pin** — enabling the
  capability (`preferOwnProvider: true`) makes the daily updater bind each role's
  requests to its chosen model's **best provider route**: the selector gains the
  `@<slug>` suffix (`openrouter/<id>@<slug>:<level>`, which omp applies as
  `compat.openRouterRouting = { only: [slug] }`) and the fallback chain carries
  the primary model on every gate-passing route except the pinned best, then each
  fallback model on every gate-passing route, so a down provider fails over to
  another provider of the same model before the chain switches models. The route
  basis is the model's **best route** by the role's own value (the max-`vfm`
  route — the value-for-money score, with the soft 50 tok/s floor — among the
  filter-passing, non-degraded, priced routes, cap-respecting;
  ties by slug then id) — replacing the old own-lab slug-prefix match — and it
  stays **soft**: a model with no candidate route keeps the `1/price²` blend and
  is never dropped, so enabling the capability cannot shrink the eligible pool.
  The `maxPriceUsdPerM` gate is basis-independent — with no hard pin it caps the
  model's own blend price, not the soft route's, so the flag cannot change the
  eligible count — while the candidate-route filter keeps the written pin at or
  below the cap.
  A hand-set `roles.<role>.providerPin` overrides the automatic choice and stays
  a hard gate. The explorer gains a manual pin field and a read-only auto-pin
  indicator, and Export rejects a pin that matches no route in the loaded
  dataset. Every flag still ships off, so a stock config is byte-identical.
  (spec #58)
- **Route selection is whitelist-aware** — the daily updater learns the account's
  OpenRouter **allowed-providers privacy whitelist** once per run (a canary
  request that bills no tokens) and narrows every model's route pool to allowed
  providers before ranking, so the `providerPinning` auto-pin, the fallback
  chains and the soft best-route basis never select a route the account cannot
  run (a route outside the whitelist 404s at request time). A manual
  `providerPin` on a blocked provider now drops the model with the whitelist as
  the cause. The run notes `OpenRouter allowed-providers whitelist active — N
  providers; M routes pruned` (or `… whitelist: no whitelist`). With no whitelist
  set — or when the harvest fails — behaviour is byte-identical to today.
  (spec #65)

### Changed

- **Provider routes are ordered by a value-for-money score with a soft
  throughput floor** — the auto-pin route basis changed from the route's own
  value (`q_route − λ·priceEff_route`) to a min/max-normalized **value-for-money
  score** `vfm = wT·tNorm − wP·pNorm` (`wT = wTput/(wPrice+wTput)`, `wP =
  wPrice/(wPrice+wTput)`; `tNorm`/`pNorm` min/max over the candidate set; ties by
  `providerSlug` then `id`), and a new **soft** `filters.preferredMinThroughput`
  floor (tok/s; `0`/absent = off) sorts routes below the floor last **without
  dropping them**. The `providerPinning` preset now recommends
  `{ preferOwnProvider: true, filters: { preferredMinThroughput: 50 } }`, and the
  auto-pin fallback chain is score-ordered. The old `routeValue` route sort key
  is deleted. The model-level ranking is unchanged (the report is not
  regenerated — the ranking CLI does not apply capability features and no shipped
  role sets `preferOwnProvider`). (spec #71)
- **Releases are cut by `scripts/release.ts` and delivered by the tag push** —
  `due` says whether `## [Unreleased]` owes a release, `notes <tag>` verifies a
  tag against the tree and prints its CHANGELOG section, and
  `cut <patch|minor|major>` bumps the four lockstep version fields, cuts the
  CHANGELOG, regenerates the rankings report, commits, pushes and tags in one
  step (with `--dry-run`). A `v*` tag push now publishes to npm over GitHub OIDC
  trusted publishing — no long-lived token — and creates the GitHub Release from
  the CHANGELOG section, and every pull request and `main` push runs the suite on
  GitHub with the same command the pre-commit hook runs. (issue #56)
- **The auto-pin fallback chain now carries every gate-passing provider route** —
  with `providerPinning` on, the chain no longer stops at three providers per
  model: the primary model contributes every gate-passing route except the pinned
  best, and each fallback model contributes every gate-passing route, in
  score order and deduped by provider slug, so a down provider fails over
  to another provider of the same model before the chain switches models. Chain
  length is data-driven (`(R_primary − 1) + Σ R_fallback`, the number of distinct
  gate-passing provider slugs per model) instead of the fixed
  `2 + 3·fallbackChainDepth`. The manual-`providerPin` and no-pin paths are
  unchanged. (issue #69)

## [1.1.0] - 2026-10-08

### Added

- **Opt-in error reporting: an unexpected plugin error becomes a GitHub issue**
  — a new `errorReporting` setting (`off` — the default — `ask`, `auto`) turns a
  genuinely unexpected failure into one structured report (plugin version,
  runtime, platform, the command that failed, error name/message/stack and a
  timestamp) filed on `Gott50/omp-llm-role`. `ask` shows the exact payload and
  files on confirmation, degrading to a notified prefilled `…/issues/new` URL in
  a session with no UI so it never uploads without asking; `auto` files without
  asking; `off` never files and is byte-identical to today's behaviour. A token
  (`GITHUB_TOKEN` → `GH_TOKEN` → `gh auth token`, never stored) uses the API,
  while no token — or a token that cannot write issues here — falls through to
  the prefilled-URL path. The payload is redacted (home directory → `~`,
  token-shaped strings → `<redacted>`) and never contains config contents, model
  selectors, prompts or history rows. A repeat occurrence comments on the
  existing **open** issue (a fingerprint marker dedupes it), a reappearance
  after the issue was closed opens a fresh one that links the old, and the path
  is capped (one open issue per fingerprint, one creation per fingerprint per
  UTC day, 3 creations per UTC day) so a crash loop cannot spam the tracker. The
  whole path is best-effort — wrapped, bounded by a timeout, and unable to
  affect the run it reports on. Only *exception* aborts are reported:
  `RunResult` now carries `defect`, set by the `ConfigEditError`/catch-all throw
  sites and left unset by the enumerated environment aborts (invalid settings,
  ranking data unavailable, tier `none`, lock, conflict, key-fetch failure), so
  those expected conditions stay notify-only. The ledger of what was filed,
  offered or suppressed lives in `llm-role-error-reports.json` under the agent
  dir. (issue #48)
- **Capability presets: one opt-in flag per capability** — a role can now turn on
  a whole capability with one named flag instead of hand-tuning its knobs. Four
  flags ship: `endpointCeilings` (`filters.tools: true`,
  `filters.minOutputTokens: 16384`), `cachePricing` (`cacheHitRate: 0.5`),
  `providerPinning` (`preferOwnProvider: true`) and `costCap`
  (`filters.maxPriceUsdPerM: 10`). The registry (`FEATURES` in
  `src/features.ts`) is the single source of truth for every surface, and
  `expandFeatures` is the single implementation of the precedence rule
  (`effective def = shipped default ⊕ preset(enabled flags) ⊕ explicit user
  keys`): a flag is on when `roles.<role>.features.<id>` is present (it wins
  either way) and otherwise when the global `features.<id>` is `true`, so a
  per-role `false` beats a global `true`; the preset fills only knobs the role
  does not already set, and an explicit key is merged last, so it always wins.
  The flags are settable from every role-authoring surface — `--feature <id,...>`
  on `create-role.ts`, `/create-agent` and `/project-roles`, with
  `--list-features` on the first two, and the explorer's new Features panel
  (tri-state per
  capability, recommended vs effective values, derived values marked; Export
  writes the flag, never the expanded knobs) — and the explorer's
  `/api/rank`/`/api/explain` expand the posted def with the scope's global flags
  before ranking, so the preview matches the baseline Δ. **Every flag ships off**
  and no shipped role sets one, so installing this change changes nothing until a
  user opts in (the resolved roles are byte-identical to `DEFAULT_ROLES`).
  `providerPinning`'s recommended setting is a **soft per-model policy**
  (`preferOwnProvider`), not a hard `providerPin`: it re-prices a model on its
  own lab's route where one exists (a slug-prefix match on the model's `orgId`,
  with the display `org` as a second try) — the route's billed price **and** its
  p50 throughput, the same basis a hard pin uses, so `q` moves as well as
  `priceEff` — and falls back to the `1/price²` blend
  otherwise, so it never makes a model ineligible — an org whose lab slug differs
  (`zai-org` → `z-ai`) keeps the blend rather than being mis-pinned. The hard
  `providerPin` (an explicit slug) is untouched. `minContextTokens` is
  deliberately not part of `endpointCeilings` (an absolute floor cannot express
  the video's fraction-of-the-model's-own-window complaint). (issue #40)
- **Cross-source axis on the focus-metric gate** — the ninth focus-metric axis
  cross-checks the plugin's own price/context against the zeroeval per-benchmark
  payload's **second, independent** set of the same quantities.
  `parseBenchmarkPayloadMeta` now reads each entry's `input_cost_per_million`/
  `output_cost_per_million`/`speed_rps`/`context_window` (each a finite number,
  else `null`) onto `BenchmarkPayloadMeta.crossSource`, keyed by the entry's
  `model_id` (`null` when no entry carried any of the four). The axis joins a
  pool model to its row **directly on the bare id** (the generic llm-stats
  benchmark's `entries[].model_id` is the llm-stats id, the same space as
  `Model.id`), compares zeroeval's 3:1 blend `(3·input + output)/4` against
  `m.price` and `row.context` against `m.context`, and reports the median
  relative divergence per axis against `PRICE_AGREEMENT_TOLERANCE` (0.5 — a
  **chosen, tunable heuristic**). `speedAgreement` is **informational only** and
  excluded from `status`: the units differ (zeroeval `speed_rps` is requests/s,
  the plugin's `throughput` is output tok/s) and re-deriving throughput from
  `speed_rps` is explicitly out of scope. The axis is an **annotation, never a
  gate** — `belowBarReason` has no cross-source branch, and it never feeds
  `price`/`weightPrice` or any ranking input (the `1/price²` blend is unchanged;
  a test pins `rankRole` byte-identical with the annotation on). The create
  report, the explorer focus table and the CLI report print the axis. (issue #38)
- **Provenance axis on the focus-metric gate** — the eighth focus-metric axis
  carries the benchmark's provenance: the owner (the catalog row's
  `dataset_org_id`, falling back to `dataset_slug`) and the source's own
  per-entry org mix (the dominant lab and its share, read from each row's
  `organization_id`, falling back to `provider_id`). `parseBenchmarkCatalog`
  reads the row's `dataset_id`/`dataset_org_id`/`dataset_slug` onto
  `BenchmarkCatalogEntry` (each `null` when absent, non-string or empty),
  `parseBenchmarkPayloadMeta` reads the per-entry org distribution onto
  `BenchmarkPayloadMeta.provenance`, and the catalog-cache shape guard now also
  requires all three dataset fields (a pre-#37 cache is refetched). The axis is
  the **source's own claim** about who publishes the benchmark and whose scores
  it carries — an independent cross-check on the pool-derived `composition` axis
  (whose rule is unchanged), with `compositionAgreement` recording whether the
  two concur (`disagree` when exactly one flags `below-bar`, `agree` when both or
  neither, `unknown` when the payload carries no org mix). It is an
  **annotation, never a gate** — `belowBarReason` has no provenance branch, so a
  vendor-populated source is warned but never drops a discovered candidate; it is
  `unknown` when there is neither an owner nor a payload org mix. The create
  report, the explorer focus table and the CLI report print the axis. (issue #37)
- **Maintenance axis on the focus-metric gate** — the seventh focus-metric axis
  carries the benchmark's own maintenance: the catalog row's `updated_at` age in
  months against `FOCUS_DATASET_STALENESS_MONTHS` (12), with `version_count` and
  `star_count` as supporting detail. `parseBenchmarkCatalog` reads the row's
  `updated_at`/`version_count`/`latest_version_row_count`/`star_count` onto
  `BenchmarkCatalogEntry` (each `null` when absent, non-string or non-finite),
  and the catalog-cache shape guard now also requires all four (a pre-#36 cache
  is refetched). This is the **dataset-date** axis, distinct from the model-date
  `freshness` axis: a benchmark whose dataset was last touched years ago but
  whose rows include one recent model passes freshness and is caught here. The
  axis is an **annotation, never a gate** — `belowBarReason` has no maintenance
  branch, so a stale dataset is warned but never drops a discovered candidate;
  it is `unknown` when the catalog row is absent or its `updated_at` is
  missing/unparseable. The create report, the explorer focus table and the CLI
  report print the axis. (issue #36)
- **Modality axis on the focus-metric gate** — the sixth focus-metric axis
  carries the benchmark's modality: the catalog row's `modality` (text/image/
  audio/video/multimodal) and the payload's per-entry `multimodal` share.
  `parseBenchmarkCatalog` reads the row's `modality` onto `BenchmarkCatalogEntry`
  (an open string, so an unknown value survives), `parseBenchmarkPayloadMeta`
  reads the per-entry `multimodal` flag onto `BenchmarkPayloadMeta.modality`, and
  the catalog-cache shape guard now also requires the field (a pre-#35 cache is
  refetched). The axis is an **annotation, never a gate**: there is no role
  modality field, so it is never `below-bar` and never a drop reason; it is
  `unknown` only when neither the catalog row nor the payload carries a modality
  signal. The create report, the explorer focus table and the CLI report print
  the axis. (issue #35)
- **Trust axis on the focus-metric gate** — the fifth focus-metric axis reads the
  benchmark payload's per-entry `self_reported` flag: a source whose covered
  entries are mostly self-reported (above `FOCUS_SELF_REPORTED_MAX_SHARE`, 0.5) is
  flagged, so a role author does not rank on vendor-submitted scores. The
  per-entry `verified` flag is carried but not gated (uniformly `false` upstream
  today). `parseBenchmarkPayloadMeta` reads the flags independently of the
  source's parser, `BenchmarkPayload`/`BenchmarkScores` carry the summary as
  `meta`, and the scores cache persists it. The catalog row's `is_community` now
  rides `BenchmarkCatalogEntry`, guarded by a catalog-cache shape check (a cache
  written before the field is refetched). A discovered candidate below-bar on
  trust is dropped non-fatally with a reason; a user-named metric is warned, never
  dropped; a payload with no entry flags (a declared/writing source) or an
  unloaded metric reports `trust: unknown`, never a silent `ok`. The create
  report, the explorer focus table and the CLI report print the axis. (issue #34)
- **Cache-read pricing in the cost axis** — a role may now declare an assumed
  cache-hit rate (`roles.<role>.cacheHitRate`, 0–1; `0`/absent = off) and its
  effective input price blends the endpoint's cache-read price with its full
  input price before the 3:1 billed blend and the thinking factor. The
  `OpenRouterEndpointRecord` gains `cacheReadPrice` (the endpoint's
  `pricing.input_cache_read`, read by the find payload and the model pages), and a
  new `routeEffectivePrice` accessor is shared by the blend, the pinned-route
  path and `roleMetricValue`. The `1/price²` weight basis stays the **listed**
  input price (the router's sort key), so a cheap cache on a lightly-weighted
  route cannot dominate; a route with no cache-read price keeps its full input
  price (missing data is not a silent discount); `maxPriceUsdPerM` caps the
  cache-adjusted `priceEff`; `explainModel` mirrors it and the SPA cost line
  marks `· cache <rate>`. With no rate set the ranking is byte-identical — the
  knob is opt-in and no shipped role sets it. Validation range is `[0, 1]`.
  (issue #30)
- **Explorer scope switcher** — the explorer is no longer user-level only. A
  **scope** is a role-config source: the user-level scope, or one project where
  `/project-roles` was used. The header lists every known scope — the user-level
  scope, the projects in a new global registry (`llm-role-projects.json` in the
  agent dir, written by the project-aware updater on any project-scoped run,
  before the day-gate early return, so a day-stamped no-op still registers), and
  the current session's project when its cwd has a project role config — and
  opens on the session's project when present, else user-level. Switching
  re-reads that scope's roles and universe from disk (a project scope resolves
  as the project lock merged over the user-level lock — the updater's own read)
  and points Export at that scope's lock file, with the same validate → backup →
  atomic write path; a project whose lock file is gone is shown disabled and
  cannot be selected. The ranking dataset is loaded once as the union of every
  known scope's resolved roles, so a metric only one scope weights (e.g. a
  project-only declared `bench:<id>`) is fetched and switching is free. New
  `POST /api/scope` endpoint; `GET /api/bootstrap` gains `scopes`/`activeScope`
  and its `lockPath` is the active scope's. (issue #28)
- **Endpoint capability ceilings as role filters** — a role may now gate its pool
  on the per-endpoint capability ceilings the model pages already carry:
  `filters.tools` (require a tool-capable route), `filters.minContextTokens` and
  `filters.minOutputTokens` (drop routes below the endpoint's `context_length` /
  `max_completion_tokens`), and `filters.maxPriceUsdPerM` (drop a model whose
  thinking-adjusted blend exceeds the cap). The gate runs on the eligible
  standard-tier route pool **before** the `1/price²` blend: a route failing any
  declared filter drops, a `null` capability field is kept (missing data is not a
  failure), and a model whose every route fails is ineligible — the single
  find-route fallback does not resurrect it. `minContextTokens` now filters the
  **endpoint** context, not the model-level `context`. A dropped model is
  recorded on the decision (`endpoint-blocked: …`) and explained by
  `explainModel`. No shipped role sets an endpoint filter. (issue #18)
- **Four-axis benchmark-quality gate** — `/create-agent` discovery now assesses
  each focus metric on four axes, not coverage alone: **coverage** (share of the
  pool carrying the metric), **dispersion** (IQR/median of the cardinal-normalized
  covered values — a saturated metric cannot separate models), **composition**
  (a pool org above 10% share absent from the covered set) and **freshness** (the
  newest covered model's release date against the pool's newest). A discovered
  candidate below-bar on any axis is dropped non-fatally with a reason naming the
  axis; a user-named metric is never dropped — it is annotated and warned. The
  gate probe-fetches each candidate's source and assesses the joined pool; an
  empty pool or an unloaded metric reports every axis `unknown`, never a silent
  `ok`. The create report prints the four signals, the explorer renders them in a
  focus table, and the CLI report annotates a role's focus metrics. (issue #17)
- **`/project-roles` command and a project-scoped updater** — a new command
  discovers the project's usecase from its own artifacts (README, package.json,
  AGENTS.md, docs listing, git log, file tree) through an in-process profile
  architect, proposes a project-scoped role set, authors the new roles' agents,
  and applies the project's `modelRoles` to `<cwd>/.omp/config.yml`. When the
  project carries its own `omp-llm-role` settings entry, the updater scopes the
  config, the settings read, and the state/history/lock to `<cwd>/.omp` — the
  global `~/.omp/agent/config.yml` is never written in project mode, and the day
  gate is per scope. `--dry-run` writes nothing; without `--force` an existing
  project role config is refused. The explorer stays user-level only. (issue #27)
- **Explorer key-availability marking** — the explorer now overlays every ranked
  model with a **usable** / **key-blocked** / **unknown** badge derived from the
  key-authenticated `GET /api/v1/models` (the account setting "Filter the model
  catalog for API keys" makes it a per-key allowlist; set membership is the only
  signal). A **hide key-blocked** toggle drops blocked rows, the header shows the
  allowlist size, and the explain panel names the reason. When the setting is off
  every badge reads *unknown* with a hint naming the OpenRouter setting. The mark
  is a read-only overlay — it never edits roles, reorders ranks or changes an
  Export. The shared `KeyAvailability` primitive (`computeKeyAvailability` /
  `fetchKeyAvailability` in `src/availability.ts`) is the same one the updater's
  fast path consumes.
- **Coverage-safe benchmark discovery in `/create-agent`** — discovery now
  refuses a benchmark that would turn the role's quality score into a coverage
  score: a fill-0 metric whose catalog coverage is below 35% of the ranking field
  is dropped (non-fatal, with a reason), while a capability-filled metric
  (`writing`/`website`/`bench:<id>`, fill 0.195) stays weightable at any coverage.
  The focus set is capped at 3 (priority order preserved) so one benchmark keeps
  a decisive share. The create report prints each focus metric's coverage and
  warns below the bar; `--dry-run` and `--json` carry the same signal (issue #11).
- **Differentiation warning** — the create report warns when the new role's top
  pick equals the `default` role's top pick, so a role that adds nothing is
  visible before it is wired.
- **Mapped the remaining llm-stats leaderboard fields** — `buildModels` now maps
  four more `index_*` scores (communication, finance, healthcare, legal; affine
  transform) and fifteen more 0–1 benchmark scores (`simpleqa_score`,
  `hle_score`, `mmmu_score`, `mmmu_pro_score`, `mmmlu_score`, `browsecomp_score`,
  `swe_bench_pro_score`, `mcp_atlas_score`, `apex_agents_score`, `osworld_score`,
  `scicode_score`, `screenspot_pro_score`, `charxiv_r_score`, `frontiermath_score`,
  `toolathlon_score`), all registered in `KNOWN_METRICS` and `METRIC_META` and
  keyed by their raw leaderboard field names. They are 0-filled by default and no
  shipped role weights them, so `DEFAULT_ROLES` is unchanged; `coding_arena_score`,
  `latency` and `context` stay unmapped. (issue #22)
- **Provider pinning (`roles.<role>.providerPin`)** — a role may pin its requests
  to one OpenRouter provider route; the plugin emits the pin as a trailing
  `@<slug>` on the selector (`openrouter/<id>@<slug>[:<level>]`, the thinking
  suffix after the slug), and every fallback-chain value carries it (the chain
  key stays level-free). Hysteresis strips the pin for identity, so a pinned
  current selector still resolves to its base ranking id. A pin that matches no
  route leaves the role **unchanged** — no selector or chain upsert, the existing
  chain preserved — with a notify naming the role and the pin. The explorer's
  Export round-trips `roles.<n>.providerPin` and the `/settings` schema exposes
  it. OpenRouter's `only` routing is exclusive, so a pinned request opts out of
  auto-Exacto tool routing — pinning is opt-in for that reason. (issue #19)
- **Route-aware pricing for pinned roles** — when `providerPin` is set, `rankRole`
  prices the model's matching route (exact, tiered-verbatim `providerSlug`)
  instead of the `1/price²` blend: the route's billed 3:1 price × the role's
  thinking factor, the route's p50 throughput (falling back to the blended
  throughput when the route has no p50, so a sparse route never zeroes it), and
  `maxPriceUsdPerM` capping the route price. A model with no matching route is
  ineligible for that role and is recorded (`providerPinDrops` →
  `Decision.pinBlocked`, rendered `; pin-blocked: …`); `explainModel` mirrors the
  gate and pricing. An unpinned role ignores `routes` and is unchanged.
  (issue #20)
- **Community flag on the trust axis** — the focus-metric trust axis now carries
  the catalog row's `is_community` flag as `community`, so a community-submitted
  benchmark is visible even when the payload half is absent (no per-entry flags).
  It is an annotation, never a gate: it never changes `status` and
  `belowBarReason` has no community branch. The create report, the CLI report and
  the explorer's trust cell render it. (issue #43)
- **`/project-roles` plan prints the authored capability flags** — the plan
  report now prints a `features: <id>=<on>,…` line under each new role whose def
  carries features, so a `--feature` run shows what it will author before the
  write. (issue #45)

### Changed

- **`providerPinning` coverage numbers corrected** — the measured lab-match
  coverage is 51 of the 149 routed models (33 exact `orgId`, 17 `orgId` prefix, 1
  display-`org` fallback), and 10 of 25 orgs match for no model; one org
  previously listed as unresolved resolves via the display-`org` fallback (org
  `Inception` → slug `inception`). Docs only. (issue #44)

- **Guardrail/alignment axis evaluated and not landed** — the catalog's
  guardrail/alignment entries were measured as a "completes the objective without
  tripping guardrails" axis and left unweighted: the semantically-relevant
  entries (`siren-agentdojo-*`, `automationbench-aa`) sit at one model, the
  best-covered candidate covers 5.0% of the field (7× below the 35% floor), and
  the safety/security entries that do carry data are collinear with `general`
  (r 0.89–1.00) — the 0-fill is a cost-promotion lottery that lands on models
  3–10× pricier. Numbers and verdict in `docs/dev/scoring.md`. (issue #31)
- **Per-task cost composite evaluated and deferred** — no per-task (or per-role)
  token profile exists: the published sources carry no per-task metric, omp's
  per-role usage is auxiliary-only (2 roles, 2 models), and the one per-model
  profile the plugin already has (OpenRouter analytics) is platform-wide
  aggregate traffic whose prompt/req is ~10–14× the plugin's own measured
  input/req, so landing it would price OpenRouter's workload mix, not the role's.
  The $/M price stays the price axis. Numbers and verdict in
  `docs/dev/scoring.md`. (issue #32)
- **Agentic multi-agent axes evaluated and not landed** — no source measures
  delegation, teams, handoffs, swarms, recovery or a2a: the catalog sweep returns
  zero hits, the one multi-agent eval (`acebench`) is below the 3-model floor,
  the per-benchmark endpoint's 20-entry cap makes the 35% coverage bar
  unreachable for any generic benchmark, and the agentic-adjacent candidates are
  collinear with the shipped `agents`/`tool_calling` indices. Numbers and verdict
  in `docs/dev/scoring.md`. (issue #33)
- **Truthfulness axis evaluated and not landed** — the llm-stats
  `simpleqa_score` was measured as a truthfulness axis and left unweighted: it
  covers 11.8% of the field (0/3 on the probe-walk-reachable pool), correlates
  0.68–0.89 with `general`, and the 0-fill flips the `default` leader to a model
  1.9× more expensive — a pure coverage lottery for exactly the models the
  selector chooses from. Numbers and verdict in `docs/dev/scoring.md`. (issue #24)
- **Blend weight basis aligned with the router's sort key** — the `1/price²`
  blend now weights routes by the **input (prompt) price** (the router's sort
  key) while reporting the **billed 3:1 in:out blend** under that distribution;
  previously both used the billed blend. Each route carries `weightPrice`
  (input-only $/M) alongside `price`, `parseFindData` emits a parallel
  `endpoint_weight_price` map, and a route with no input price drops from the
  pool. The endpoints cache rejects records lacking `weightPrice` and refetches.
  Basis verified against Tarun Chitra's *Caching Cheaters on OpenRouter*
  (2026-08-14): 64/64 informative splits picked the cheapest-input provider and
  the recovered inverse-square exponent is r = 1.968. (issue #21)
- **Domain-knowledge axis evaluated and not landed** — the llm-stats
  `index_finance`/`index_legal`/`index_healthcare` scores were measured as a
  domain-knowledge axis and left unweighted: they correlate 0.66–0.84 with
  `general`, the 0-fill flips the `default` leader on a coverage lottery, and the
  capability fill still flips it on the reachable pool. Numbers and verdict in
  `docs/dev/scoring.md`. (issue #23)
- **Updater keyed-catalog fast path** — the updater now consumes the shared
  `KeyAvailability` primitive: when the account's OpenRouter "Filter the model catalog
  for API keys" setting is on, allowed candidates skip the probe and key-blocked
  candidates are pruned from the probe walk (the budget counts candidates examined, so
  pre-seeding a blocked verdict would not save it); candidates in neither catalog are
  still probed. With the setting off or the fetch failing, the probe walk remains the
  sole gate — no abort path. Cheaper refreshes on accounts with provider restrictions.
- **Designer agent + role reconciled with the repo's contracts** — the shipped
  `designer` agent body now renders and inspects its own output (dev server →
  `browser.open` → `screenshot` at the project's real breakpoints, both themes,
  focus states), its `tools:` allowlist is trimmed to the design-relevant set
  (dropping `ida`/`security_scan`/`debug`/`github` and the memory/context tools),
  its font rule is scoped to projects with no type system, and its description
  reads as a routing rule. The `designer` role trims the collinear `code` weight
  (0.10 → 0.06, r = 0.890 with `website`) and moves the freed share to the
  independent `price`/`throughput` axes, and the `design` archetype now derives
  its weights from the shipped role by reference. Docs corrected: the engine
  comment points at `docs/dev/quirks.md`, which now documents the capability-fill
  inversion, the README caveat no longer claims absence is never a penalty, and
  the scoring doc's rule 7 carries the new numbers. (issue #12)
- **Role weight rebalance** — `plan`/`slow` drop the collinear, sparse `math`
  metric and move its share to the consolidated `general` axis
  (capability-preserving, so `slow`'s speed weight stays a tiebreaker);
  `default`/`slow`/`plan`/`advisor` merge the near-duplicate `general`+`reasoning`
  pair (r 0.984) into a single `general` weight as a pure relabel; and
  `smol`/`commit` raise their price weight to 0.45 so it actually binds (the
  value leader is no longer the quality leader). `plan`'s description drops
  `math` to match. (issue #13)
- **`plan` cost posture now binds on the reachable pool** — `plan`'s `price`
  weight is raised 0.12 → 0.25 (λ 0.00682 → 0.01667), rescaling the non-price
  weights (so `q` is unchanged), because the leader-flip threshold measured on
  the pool the account can actually run is w_price 0.2175 — below the old
  weight. The `plan` pick among reachable models becomes DeepSeek-V4.1-Flash
  (5.4× cheaper than Hy4 preview), while the full-pool #1 (Muse Spark 1.3) is
  unchanged; the flip rides on `long_context` imputation (DeepSeek has no
  llm-stats long-context evidence, so it scores the capability fill, not a
  measured weakness). The scoring doc's rule 6 now says which pool to measure
  the threshold on and documents the value-leader == quality-leader degenerate
  case. (issue #16)
- **`/create-agent` writes the agent file before the role** — an agent with no
  role is harmless (its `@<name>, @default` chain falls back to `@default`),
  while a role with no agent is a ranked-but-dead entry. A failed role write now
  rolls the agent file back — restoring the prior file on a `--force` re-create,
  else removing the new one — so a partial failure never leaves a dangling role,
  a retry needs no `--force`, and the user's prior agent is never destroyed.
- The `/create-agent` benchmark prompt now marks the metrics the role already
  weights (the "already in this role's weights" marker), so you do not re-add
  one.
- **Free-text benchmark extraction ignores the always-weighted backbone** —
  `general`/`price`/`throughput` are weighted by every archetype, so ordinary
  prose naming one no longer folds it in as a focus metric; `reasoning` stays
  extractable (not every archetype weights it).
- The vendored agent-creation architect prompt carries a source-version marker
  (`ARCHITECT_PROMPT_VERSION`), asserted by a test against the prompt header and
  the docs, so an omp upgrade surfaces as a failure rather than silent drift.
- **Maintainer docs: `docs/dev/spec.md` retired.** Its still-relevant content
  moved into the topic docs — the verification plan into a new
  `docs/dev/testing.md`, the non-goals into `architecture.md`, the
  key-metadata/tier-gate and variant-resolution contracts into
  `data-sources.md`/`architecture.md`, and the settings validation rules into the
  README. The docs index and `AGENTS.md` now point at `testing.md`.

### Fixed

- **A config whose empty managed collection is spelled the way omp writes it no
  longer refuses the whole run** — `parseConfig` read `task.disabledAgents: null`
  (and a serializer's indented `[]` / `{}` line under `modelRoles` or
  `retry.fallbackChains`) as a structural surprise, so `patchConfig` aborted with
  `config edit refused: disabledAgents: inline value is not supported (block
  sequence expected)` and **no role was ever refreshed** — on every session
  start, for a config that is valid YAML and means "no disabled agents". omp
  re-serializes `config.yml` through Bun's `YAML.stringify`, which spells an empty
  collection exactly that way, so those spellings now read as the empty
  collection and the patch path rewrites the placeholder line into the block form
  (`disabledAgents:` + `- "designer"`). Any other inline value on a managed key
  line (`disabledAgents: ["x"]`) still throws. (issue #54)
- **An empty parent block no longer produces YAML no parser accepts** — inserting
  a managed child key into `task:` + `  {}` / `retry:` + `  {}` (the spelling
  omp's writer emits for an empty block) put it *after* the `{}` line, producing
  YAML no parser accepts while the read-back self-check still passed: silent
  corruption. The child key now replaces the `{}` line, and a prune-only patch
  creates nothing. (issue #54)
- **A sibling key under `retry:` no longer aborts the run** — `chainEntries`
  scanned to the end of the `retry:` block instead of to the end of
  `retry.fallbackChains:`, so any other `retry.*` key (omp ships `retry.enabled`,
  `retry.maxRetries`, `retry.baseDelayMs`, …) threw `unexpected line in
  fallbackChains block` at read time — aborting every run with no write — and an
  appended chain key landed *after* the block. `blockEnd(lines, start, indent)`
  now stops at the key's own indent, so a sibling ends the block and a new chain
  key is written inside it. (issue #55)
- **The prefilled-URL path no longer loses a report when the 8 KB truncation
  would split a surrogate pair** — the URL body was cut on UTF-16 code units, so
  a non-BMP character (an emoji in a stack) straddling the cut left a lone
  surrogate and `encodeURIComponent` threw, turning the occurrence into a silent
  `failed` on the no-token path. It now truncates on code points and sanitizes
  lone surrogates to U+FFFD before encoding.
- **The ranking report states the λ formula correctly** — the CLI banner (and the
  `docs/llm-role-rankings.md` header it generates) read `λ = price-weight share ÷
  $20`, which is wrong by a factor `1/(1−w_price)`: `roleLambda` derives
  `w_price/(1−w_price)/P_REF_USD` (`P_REF_USD = 20`, `src/engine.ts:888`), so the
  `default` role's `w_price` 0.1 gives λ 0.00556, not 0.005. The header now reads
  `λ = w/(1−w) ÷ $20 (w = price weight)`. Prose-only: no ranking number moves.
- **The benchmark-scores cache shape guard now covers the payload meta** — a
  `cache/bench-<id>-fetched-data.json` written before the payload-meta fields
  (#34/#35/#37/#38) lacks the `meta` key, and `readScoresCache` accepted it, so
  the four payload-derived focus axes (trust, modality, provenance, cross-source)
  went silently inert until the next daily refetch. The guard now rejects a cache
  lacking the `meta` key and refetches; `meta: null` (a declared/writing payload)
  is still accepted. (issue #41)
- **Explorer focus table: the unassessed row now says how to assess it** — the
  row read "not assessed — reload to assess the edited definition", but a plain
  reload discards the editor's in-memory edit, so the message was wrong. It now
  reads "not assessed — Export, then reload to assess the edited definition".
  (issue #42)
- **`/create-agent` retries a malformed architect response once** — a parse
  failure now retries the architect once (a `run()` failure propagates
  immediately, since a second session would fail the same way), and the final
  error carries the raw architect output so the failure surfaces what the
  architect actually said. (issue #46)
- **Export now removes a role's stale keys** — `mergeExport` wrote the def's keys
  but never deleted the role's existing `roles.<name>.*` flat dotted keys, so a
  capability flag set back to inherit (or a cleared knob) stayed in the lock and
  the flag stayed on after a reload. `mergeExport` now deletes the role's
  existing keys first, so an Export means "make this role's keys match this def".
  (issue #47)
- **The endpoints cache shape guard now covers the cache-read price** — a
  `cache/openrouter-endpoints-fetched-data.json` written before #30 lacks
  `cacheReadPrice`, and `readEndpointsCache` accepted it, so every route's
  cache-read price read as `undefined` and a role's `cacheHitRate` was silently
  inert until the next daily refetch. The guard now rejects a cache whose
  records lack `cacheReadPrice` (alongside `weightPrice`/`contextLength`) and
  refetches, so the knob takes effect on the first run after the upgrade.
  (issue #30)
- **Explorer: `gpqa`'s "what would it take" target ignored the chance anchor** —
  `inverseCardinal` returned the normalized target unchanged for `gpqa`, but the
  forward transform is chance-anchored (`(v−0.25)/0.75`), so a role author was
  told to reach a 0.50 pass rate when the model actually needs 0.625. The
  inverse now reads the engine's `BENCHMARK_CHANCE` table (now exported) and
  returns `t·(1−chance)+chance` for a chance-anchored metric, so forward and
  inverse agree for every weightable metric; a round-trip property test over
  every `KNOWN_METRICS` key guards it. (issue #29)
- **Endpoint filters now gate the priced route pool, not just eligibility** —
  `rankRole` narrowed a model's eligibility to "has at least one route clearing
  the role's filters", but still priced it on the `1/price²` blend over the
  **unfiltered** pool, so a `filters.tools` (or `minContextTokens`/
  `minOutputTokens`) role ranked a model on its cheap incapable routes. The role
  is now priced on the blend over the routes that survive the filters — the pool
  the router would actually choose from (`blendRoutePool` /
  `endpointFilteredModel`, issue #18) — and `explainModel`/the explorer rows
  carry the same effective price. No shipped role declares an endpoint filter,
  so the default ranking is unchanged.
- **`/project-roles` failed on a project with no `.omp` yet** — the atomic
  writer wrote its `<path>.llm-role-tmp` sibling without creating the target's
  directory, so the first project-scoped write into `<cwd>/.omp/plugins/` (which
  omp does not create until something writes there) died with
  `ENOENT: ... omp-plugins.lock.json.llm-role-tmp`. `writeConfigAtomic` now
  `mkdir -p`s the target's directory, which also covers the project `config.yml`
  and the project agents dir.
- **Explorer dataset now carries role-weighted benchmarks** — the explorer
  loaded its ranking data with `loadRankData({})`, which fetches declared
  benchmark sources only. A role weighting a generic llm-stats benchmark
  (`bench:<id>`, e.g. `bench:alignbench`) therefore ranked on a dataset missing
  that metric, so the explorer disagreed with the updater (and `/refresh-roles`)
  for that role. The explorer now loads with the resolved roles plus the shipped
  keys (`loadRankData({ roles, extraMetrics: Object.keys(KNOWN_METRICS) })`), so
  its dataset is a superset of any def the UI can rank; `extraMetrics` also
  forces the `website`/`writing` fetches even when no role weights them.
- **Generic llm-stats benchmarks: dotted ids and the 20-entry cap** — a dotted
  catalog id (`deepswe-1.1`) normalizes to the metric key `bench:deepswe-1_1`,
  which the updater's metric-key fallback could not turn back into the raw
  (200-returning) fetch URL, so the metric was dead weight; the new
  `catalogBenchmarkDeclaration` builds a declaration carrying the raw id in
  `fetch.url`, persisted at discovery/authoring time. The per-benchmark
  endpoint's hard 20-entry cap (`BENCHMARK_ENTRY_CAP`) is now surfaced as
  `loaded` vs `total_models` (`BenchmarkPayload = { scores, loaded, total }`,
  `annotateCappedLoad`), and `loadBenchmarkScores` returns the loadable count so
  the post-fetch coverage annotation uses it instead of the catalog's
  `model_count`. No pagination — the API caps at 20. (issue #25)

## [1.0.0] - 2026-10-01

First release. The plugin ranks today's LLM leaderboard into best-fit picks for
each omp model role and applies them to `~/.omp/agent/config.yml` daily.
Published to git + marketplace on 2026-10-01 and to npm on 2026-10-03 (all three
install routes verified end-to-end).

### Added

- Ranking engine (`src/engine.ts`) shared by the CLI report and the plugin:
  llm-stats + OpenRouter ingestion, cardinal transforms, value scoring
  (`q − λ·$/M`), the Pareto frontier, and hysteresis.
- omp plugin (`src/extension.ts`): a day-gated `session_start` refresh plus the
  `/refresh-roles`, `/explore-roles` and `/create-agent` commands.
- Surgical `config.yml` patch for `modelRoles` + `retry.fallbackChains`, with
  atomic write and stale-chain pruning.
- OpenRouter key tier gate and catalog filter; variant resolution
  (exact → dated → bare → `-latest`).
- Interactive explorer (`/explore-roles`, `node explore.ts`): per-role ranking
  tables, per-model decomposition, weight/required/thinking tuning, Export.
- `create-role.ts` / `create-agent.ts` and the shipped
  `omp-llm-role-create-agent` skill: add a role, or an agent + role + wiring.
- Shipped `designer` role and agent (opt-in), the Design Arena `website`
  metric, and the writing leaderboard `writing` metric.
- npm / git / marketplace install routes and the self-hosted
  `.omp-plugin/marketplace.json` catalog.
- **Benchmark discovery in `/create-agent`** — when you give a purpose, the
  command now finds the llm-stats catalog benchmarks relevant to it and ranks
  the new role on them, instead of only the benchmarks you name. The relevance
  decision is a typed judgment through omp's configured `judge` role (TypeSafe
  jev or its fallback chain): the catalog is filtered by coverage, ranked by
  lexical overlap with the purpose, and the judge picks the direct measures. A
  discovered benchmark that maps to a shipped metric uses it (`WritingBench` →
  `writing`); any other becomes a generic `bench:<id>` metric. Discovery is
  non-fatal (a catalog or judge failure just skips it) and skippable with
  `--no-discover`; an explicit `--benchmarks` list wins over it (issue #10).
- **Benchmark links in `/create-agent`** — the command now resolves a benchmark
  link to a metric and ranks the new role on it. A link to any llm-stats
  benchmark page (`llm-stats.com/benchmarks/<id>`) resolves to that benchmark; a
  link to the writing leaderboard resolves to the existing `writing` metric; a
  link to a provider the plugin has never seen is authored into a declarative
  source spec (fetch → in-process architect → dry-run coverage/leader → confirm
  → save), so nothing is added to your config without your say-so. A named
  benchmark takes a decisive share of the weights (the focus-share fit) instead
  of being diluted, and the generated agent body names the benchmark its model
  was chosen on. New `--yes` flag accepts a proposed source without prompting.
- **Benchmark-source registry** (`src/benchmark-sources.ts`) — the single source
  of truth for which benchmark sources exist, what metric each feeds, and how to
  fetch/parse/join each. External metrics are namespaced `<namespace>:<local>`
  (dot-free, so they never mis-nest in the flat dotted settings path), fetched
  through the same daily cache chain as every other source, and rendered in the
  explorer and the report without a second hand-maintained table. A user-level
  `benchmark-sources.json` declares a provider as data, not code.
- **`/create-agent` free-text form** — the command now accepts a plain-language
  request (`/create-agent i want an agent for writing. use the writing related
  Benchmarks in the Leaderboard <url>`) as well as the flag form. The architect's
  identifier becomes the agent/role name, and any benchmark the request names
  (whole-word, `_`/`-`/space interchangeable) is folded into the weights.
  Trailing flags still apply, so `/create-agent <request> --dry-run` previews.
- **Role universe in the explorer** — the explorer now lists every role the
  plugin knows (built-in + shipped + user-defined), not just the ranked ones,
  and each role has an enable/disable toggle that writes `roles.<name>.enabled`
  through the validated role write path (issues #1–#2).
- **Locked roles** — a role can be locked so the updater ranks it but never
  rewrites its selector or fallback chain; the lock lives in the plugin
  settings and is honoured by the hysteresis step (issue #3).
- **Pin-derived `task.disabledAgents`** — the plugin derives the disabled-agent
  set from the agents' `model:` pins: an agent whose pinned role is disabled is
  added to `task.disabledAgents`, and removed when the role is enabled. The
  shipped `designer` agent is therefore opt-in (issue #4).
- **`/settings` schema + flat dotted keys** — `package.json` → `omp.settings`
  exposes the plugin's settings to omp's `/settings` → Plugins tab, and the
  plugin's write path emits flat dotted keys so the UI shows real values
  (issue #5).
- **`/remove-agent`** — the inverse of `/create-agent`: deletes an agent `.md`
  and its model role in one command. It removes the role's lock-file keys
  (backup + atomic write), deletes the agent file from the user and/or project
  scope, then runs the updater in-process so `modelRoles.<name>` and the
  plugin-managed `task.disabledAgents` entry are dropped. Shipped default roles
  are refused (use the explorer's "Reset to shipped default"). The plugin now
  tracks the `task.disabledAgents` names it added (`managedDisabledAgents` in
  state) so a removed agent leaves no stale entry.

### Changed

- **Cleaner role descriptions + cost-aware fallback chains** — `/create-agent`
  now writes the architect's `whenToUse` as the role's `description` (the
  one-line purpose when no architect ran), so the explorer and the report show a
  clean label instead of the raw prompt; benchmark links are stripped from the
  purpose before the archetype fit, so a pasted URL path cannot bias the
  archetype. The fallback chain now prefers candidates priced at or below the
  chosen model (filling any remaining depth with the next-best by value), so an
  availability fallback no longer raises the bill (issue #9).
- **Repository is public, all install routes live.** `Gott50/omp-llm-role` was
  flipped from private to public (2026-10-02), so the git
  (`omp plugin install github:Gott50/omp-llm-role`) and marketplace
  (`omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins`) install routes work against
  the real URLs, and `omp-llm-role` was published to npm (2026-10-03) so
  `omp plugin install omp-llm-role` works too. All three were verified
  end-to-end against the real URLs (omp 18.4.12, throwaway HOMEs).
- The normative spec moved to `docs/dev/spec.md`; maintainer docs split into
  `docs/dev/` and the README is now user-only (issue #6).
- **Project root cleanup.** The generated report moved to
  `docs/llm-role-rankings.md` (linked from the README as a worked example); the
  two CLI entry points moved to `src/cli/` (`llm-role-rank.ts`,
  `create-role.ts`); the daily caches moved into the gitignored `cache/` dir.

### Removed

- The `update-roles.ts`, `explore.ts` and `create-agent.ts` CLI shims — they
  duplicated the `/refresh-roles`, `/explore-roles` and `/create-agent`
  commands. Use the commands instead.

### Fixed

- **Explorer reload after Export** — the explorer served the role universe it
  read at boot, so enabling a role (e.g. `designer`) and reloading the page
  showed it disabled again until the server restarted. Every request now
  re-reads the lock file (`getState()`), so a reload reflects the Export.

[Unreleased]: https://github.com/Gott50/omp-llm-role/compare/v3.5.0...HEAD
[3.5.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.5.0
[3.4.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.4.0
[3.3.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.3.0
[3.2.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.2.0
[3.1.3]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.1.3
[3.1.2]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.1.2
[3.1.1]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.1.1
[3.1.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.1.0
[3.0.4]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.0.4
[3.0.3]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.0.3
[3.0.2]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.0.2
[3.0.1]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.0.1
[3.0.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v3.0.0
[2.0.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v2.0.0
[1.9.1]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.9.1
[1.9.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.9.0
[1.8.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.8.0
[1.7.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.7.0
[1.6.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.6.0
[1.5.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.5.0
[1.4.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.4.0
[1.3.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.3.0
[1.2.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.2.0
[1.1.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.1.0
[1.0.0]: https://github.com/Gott50/omp-llm-role/releases/tag/v1.0.0
