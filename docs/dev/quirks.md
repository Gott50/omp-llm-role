# Quirks

Debugging-only oddities and gotchas that are **not** contracts. If a fact is a
contract the implementation MUST satisfy, it belongs in the topic doc that owns
it ([`architecture.md`](architecture.md), [`scoring.md`](scoring.md),
[`writes-and-state.md`](writes-and-state.md), …); if it is user-facing, it
belongs in [`../../README.md`](../../README.md). This file is the home for the
things that only bite someone changing or debugging the code.

## Data sources and joins

- **llm-stats' leaderboard page no longer carries its dataset.** The page's
  flight payload now says `"initialData":"$undefined"`; the rows come from
  `api.zeroeval.com/leaderboard/models/full` and the `index_*` scores from
  `api.zeroeval.com/leaderboard/indexes/compact`. The old RSC extraction
  (`extractFlight` + `extractJsonArray(flight, '"initialData":')`) still exists
  for the OpenRouter model pages (`"queries":`), not for the leaderboard.
- **OpenRouter p50 values are rolling routed-traffic windows** (30 minutes for
  the `find` table, longer and per-provider for the model pages): tok/s numbers
  and close score orderings shift between runs. A captured payload is not ground
  truth — re-fetch before debugging join logic.
- **The OpenRouter join is by slug suffix only** (llm-stats `model_id` (bare) ==
  `slug.split("/")[1]`). Models whose llm-stats id has no OpenRouter counterpart
  — or no route with throughput data on the model page or in the find table's
  30-minute window — are unranked.
- **The find table's route and the page's record for the same endpoint id can
  disagree** by a few percent (price revisions, status flips, p50 windows) — the
  page copy wins the pool merge; the find row joins only when the page does not
  list its endpoint id at all.
- **`index_*` scores are interval-scale** (observed −16..+60, can be negative);
  the fixed affine anchors (−20→0, +60→1) handle it.

## Availability

- **The probe's disqualifying 404 is account-level, not transient.** `probeModel`
  and `probeRoute` block on the three 404 bodies that name a deterministic
  account/request-shape restriction: the legacy "No allowed providers are
  available for the selected model …" body, the guardrail/ZDR data-policy body,
  and the newer "No endpoints found … Every candidate endpoint was removed
  during routing" body (tier rows the request did not opt into, the
  allowed-providers whitelist, a BYOK-only endpoint with no key). Every other
  failure (5xx, timeout, unknown model, a 404 with any other body) counts as
  usable and stays in omp's runtime-fallback domain. The giant "Filter by
  Allowed Providers removed …" list in the routing body is the complement of
  `provider.only`, not the whitelist — never parse it as one. The account's
  allowed-providers whitelist is
  enforced per serving endpoint, so the **org prefix is not a valid filter**:
  aggregator-org models (`deepseek/*`, `z-ai/*`, `inclusionai/*`) run via
  whitelisted third-party endpoints while `openai/*` and `anthropic/*` fail on
  first-party-only routing.

## Capability fill

- **The fill can invert against the covered field.** The capability fill
  (`CAPABILITY_FILL`, 0.195) is the percentile implied by the *uncovered*
  cohort's mean general index, which sits above the bottom of the covered
  field — so a covered model in the bottom ~8% of the field scores *below* a
  model with no Design Arena data at all. Measured 2026-10-03: 4 of the 51
  covered in-pool models (24 of 121 across all models). This is a
  debugging-only oddity, not a contract; the fill is deliberately conservative
  and a regression fill was rejected (see the `applyDesignPercentiles` comment).

## The 1/price² blend

- **The blend renormalizes throughput over the routes that have p50 data**,
  which biases toward providers currently getting traffic; a stable route with
  no recent requests contributes price weight but no throughput. A degraded
  cheapest route (status ≠ 0) drops out of the blend entirely until it recovers
  — its traffic shifts to the next-cheapest providers, exactly what the router
  does, but the price can jump (e.g. `deepseek-v4-flash`'s $0.044/M
  `open-inference` route sat at status −5 on 2026-09-30, leaving the $0.13 blend
  of the remaining routes).
- **The blend weights routes by the documented default-strategy formula (1/p²),
  not by the page's observed request counts**: the counts aggregate ALL
  OpenRouter traffic (`:nitro`/`:floor` and `sort` users included), so they
  estimate a random request's experience, not this account's default routing.
  The two estimators diverge where capacity binds — on a live deepseek-v4-flash
  probe, `gmicloud/fp8` ($0.1137) carried 37% of observed requests vs 12% at
  1/p², making the traffic-weighted blend $0.138 / 55 tok/s vs the shipped
  $0.133 / 46. Revisit if live cost/throughput diverges from the ranking.

## Selection and the probe walk

- **In value mode, `fallbackChainDepth: 0` freezes a role on its incumbent.** The
  probe walk probes the incumbent first and stops as soon as
  `1 + fallbackChainDepth` clean candidates exist, so at depth `0` the window is
  the incumbent alone: the challenger IS the incumbent, the ladder reads
  `kept-eligible`, and a value leader that beats it by the margin is never
  adopted. The window is the walk's, not the whole usable set — the explorer's
  preview computes the same window (`probeWindow` in `src/selection.ts`), so the
  two agree. Cheapest mode is unaffected: its pick is the cheapest bar-clearing
  candidate, probed on demand, and its incumbent is looked up in the usable set.
  Raise `fallbackChainDepth` to let the walk see past the incumbent.

## Caches

- **Freshness is the UTC day, not a TTL.** Every cache is fresh while its
  `fetchedAt` is the current UTC day; the chain is fresh cache → live fetch
  (writes cache) → stale cache → no enrichment. An empty/unusable OpenRouter
  payload is never cached, so the next run retries. An llm-stats fetch failure
  is fatal only when no stale cache exists (the stale cache is the last resort);
  OpenRouter, Design Arena and writing failures are non-fatal.
- **`loadRankData` refetches on a stale UTC day.** Offline analysis that must
  reuse a captured payload has to bypass `loadRankData` (or pin the cache's
  `fetchedAt` to today) — otherwise a run after midnight silently hits the
  network and the numbers move under you.

## Settings deep-merge

- **A shipped weight cannot be deleted, only parked.** Plugin settings are
  overrides deep-merged over `DEFAULT_ROLES`, so a metric the shipped default
  weights survives the merge even if the override omits it — and the sum check
  then fails. The explorer's `×` therefore parks an inherited metric at
  `EPSILON = 0.001` (`web/app.js`) instead of deleting the key; `Normalize`
  rescales the ε too. Metrics the user added are deleted outright. The same
  merge applies to `thinking`: a role whose shipped default (or lock file) sets
  a level cannot be returned to bare by omitting the key, so the editor's
  thinking picker offers only the seven concrete levels (no bare option) and
  always writes a level.
- **A hand-written nested global object is deleted with the flat keys.** The lock
  file's convention is flat dotted keys (`tokenProfile.inputTokens`,
  `features.costCap`), but a hand edit can nest them (`tokenProfile: {…}`,
  `features: {…}`). `resolveSettings` reads both, so a nested object is live
  until a write: the global half's delete-then-write (`applyGlobalSettings` in
  `src/role-settings.ts`) removes the nested parent along with the flat keys, and
  the explorer's preview calls the same helper, so the preview never resolves a
  global Export would delete.

## The thinking clamp

- **`effectiveThinkingLevel` mirrors omp's `clampThinkingLevelForModel` except
  for two known divergences** (both out of scope per spec #128, recorded as
  limits, not defects). (a) omp resolves `thinking.effortMap` aliasing *before*
  the floor rule — a gateway that answers `medium` as `high` runs the alias —
  but the plugin's catalog row carries only the level list, not the effortMap,
  so a model with an effortMap can be priced at the pin while omp runs the
  alias. The data is not reachable today: `omp models ls --json` serializes
  only `thinking.efforts` (`getSupportedEfforts`), never the map, and the
  plugin reads no other omp source. On the 2026-11-28 catalog 0 of 475 rows
  expose an effortMap, and the only non-empty maps in omp's internal cache are
  identity (`{"max":"max"}` on the three Kimi K3 rows), so the divergence is
  latent with a zero blast radius. (b) omp's loop assumes the advertised list
  is sorted ascending (it breaks at the first level above the pin), while the
  plugin takes the true max at or below the pin, so an unsorted list can
  differ. The plugin's own `thinking[]` rows are sorted, so (b) is latent.

## Benchmark sources

- **An external metric key must be dot-free.** The flat dotted settings path
  splits on `.` (`setNested(patchObj, key.split("."), value)`), so a metric key
  containing `.` mis-nests on read-back — the real llm-stats id
  `alpacaeval-2.0` would become `...weights.bench:alpacaeval-2: {0: w}` and
  silently vanish. `normalizeMetricKey` maps `.` to `_`, so the metric is
  `bench:alpacaeval-2_0` while the source keeps the raw id for the fetch URL.
- **The raw id cannot be reconstructed from the metric key**, so a generic
  llm-stats benchmark is persisted as a declaration in
  `benchmark-sources.json`; the engine's `sourceForMetric` falls back to the
  local part as the raw id only when no declaration exists (correct for a
  dot-free id, wrong for a dotted one).
- **`api.zeroeval.com/leaderboard/benchmarks/<id>` is case- and
  separator-sensitive**: `alpacaeval-2.0` returns 200, `alpacaeval-2_0` and
  `ALPACAEVAL-2.0` return 404. The declaration's `fetch.url` must carry the raw
  id exactly as the site spells it. The generic path normalizes the id to the
  metric key (`deepswe-1.1` → `bench:deepswe-1_1`), so the updater's metric-key
  fallback would fetch the normalized (404-ing) URL; the declaration
  `catalogBenchmarkDeclaration` builds at discovery/authoring time is what
  carries the raw id, and without it the metric is dead weight.
- **A capability-filled generic benchmark bypasses the coverage gate.** The
  generic llm-stats source (`genericBenchmarkSource` / `llmStatsBenchmarkDeclaration`)
  declares `fill: 0.195`, and `focusCoverageOk` returns `ok` for any metric whose
  `metricFill > 0` — so a `bench:<id>` metric with 1 covered model reports
  `coverage.status = "ok"` and is rejected (if at all) on dispersion,
  composition or freshness, never on coverage. Measured 2026-10-06: `bench:supergpqa`
  covers 20/400 (5.0%) and still reports `status=ok`. The coverage floor only
  binds fill-0 metrics. Do not read `coverage.status = "ok"` as "well covered".
- **The per-benchmark endpoint caps `entries` at 20** (`BENCHMARK_ENTRY_CAP`),
  regardless of `limit`/`offset`/`page`/`per_page`, so a generic `bench:<id>`
  metric can never load more and no pagination loop helps. `total_models` still
  reports the full set, so `loaded < total` marks a capped load and the coverage
  count is the loadable count, never the catalog's `model_count`.

## Runtime

- **Node type-stripping does not typecheck**: property-name typos surface as
  `undefined` at runtime, not compile errors. Always run the script after edits
  and sanity-check stderr match counts and eligible counts.
- **omp's extension registry differs from its CLI JSON in two spots** (adapted
  in `src/extension.ts` only): the key comes from
  `modelRegistry.getApiKeyForProvider("openrouter")` (`getApiKey` returns
  `undefined` there), and registry rows carry `thinking` as an effort object
  (`{mode, efforts[], …}`) which `extDeps` normalizes to the CLI's string array.
  In print/headless mode `ctx.ui.notify` is a no-op, so the extension mirrors
  decisions and aborts to stderr.
- **omp's `session_start` handler budget is 30s and is not configurable.** A
  cold refresh can outlast it (the probe/verification phases dominate; the
  leaderboard fetch is bounded at 4s). The handler now races the run against a
  25s deadline and the run finishes in the background; its completion work
  (defect report, progress-widget clear, config write, model switch) is attached
  to the run promise, not the handler. The run budget (20s) stops *new* probes
  but cannot cancel an in-flight probe (the probe's own timeout is 20s), so the
  run can finish a few seconds after the handler returns. A run that finishes
  after the first prompt skips the model switch (the empty-conversation guard),
  which is the intended tradeoff. A subagent session skips the refresh entirely
  (`ctx.agent.kind !== "main"`), so a short-lived child cannot start a run that
  is cut off mid-flight.
- **A running omp session keeps the old in-process plugin code.** After a plugin
  update (or a `link` to a changed tree), a session that was already running
  still executes the module it loaded at start; a write from that stale code can
  revert a newer write. Restart the session after updating the plugin.
- **omp's restore-to-primary is silent to extensions.** After a fallback
  cooldown, omp restores the primary model at prompt admission
  (`#maybeRestoreRetryFallbackPrimary`) with **no** session event, and
  `model_changed` is not delivered to extensions — so a display derived from the
  fallback events alone would keep the fallback's provider pin after a restore.
  The provider display (`src/provider-display.ts`) therefore re-derives the pin
  from the live model on `turn_start`, which *is* extension-delivered and fires
  after the restore. The same re-derive covers a manual `/model` change (with a
  one-turn lag). The primary and a fallback may be the same registry object
  (same model id, different route), so the strip-then-append is idempotent and
  reads the pin from the live model's routing block, never a cached value.
  `retry_fallback_applied`/`retry_fallback_succeeded` are also emitted for
  **advisor** fallbacks, where only the advisor's model changes and the session
  model is untouched, so the event's selector is trusted only when it names the
  live session model (`liveModelIsSelector`); otherwise the pin is re-derived
  from the live model's routing block.
- **A direct provider's route is its provider id, not a compat pin.** A
  non-aggregator omp provider (`flocta`, a `models.yml` entry with its own
  `baseUrl`) has no `compat.openRouterRouting` block — its selector prefix
  (`flocta/<id>`) *is* the route. `providerPinOf` therefore falls back to the
  model's own `provider` id when no compat pin is present, but only for a
  non-aggregator: `openrouter`/`vercel-ai-gateway` are the gateway, so their own
  id is never shown (an unpinned OpenRouter model stays bare). The provider's
  catalog rows and `models.yml` carry no quantization field, so the honest
  suffix is `@flocta`, never a fabricated `@flocta/<quant>`.
- **`omp -p` dispatches registered slash commands on omp 19.3.0+** — verified
  2026-11-29 on omp 19.3.0 that `omp -p "/refresh-roles --help"` runs the
  registered handler (the usage block appeared and `config.yml` was untouched).
  On older versions (18.4.8) print mode sent the leading `/name` as a *prompt*
  to the model, so the handler never ran and `ctx.ui.notify` was a no-op anyway;
  use `--mode rpc` there: pipe
  `{"id":1,"type":"prompt","message":"/create-agent …"}` on stdin and the
  handler's `console.error` output (the `!hasUI` mirror in `notifyLines`) lands on
  stderr; `get_available_commands` confirms registration. Verified this way for
  `/create-agent` and `/explore-roles` (omp 18.4.8).
- **An idle undici keep-alive socket keeps the CLI process alive.** After the
  live fetches, `process._getActiveHandles()` shows a `TLSSocket` to
  openrouter.ai (plus raw sockets) with **zero active requests**: undici's
  global keep-alive pool holds the connection open, so the event loop never
  drains and `node src/cli/llm-role-rank.ts --all --out …` writes the report and
  then hangs. It reproduces with all-OK pages (no failed fetch needed), needs
  only a handful of requests, and is openrouter.ai-specific (the same fetches to
  example.com exit cleanly). Cancelling non-OK response bodies is necessary but
  not sufficient; the CLI therefore exits explicitly after the write
  (`exitAfterFlush` in `src/cli/llm-role-rank.ts`), flushing stdout/stderr first
  so piped output is not truncated. Do not "fix" a hang by removing that exit.

## Repository plumbing

- **The https credential cannot *introduce* a workflow change.** `origin` is
  https and its credential is a `gh` OAuth token with scopes
  `admin:public_key, gist, read:org, repo` — no `workflow` — so a push that adds
  or modifies `.github/workflows/*` is rejected ("refusing to allow an OAuth App
  to create or update workflow … without `workflow` scope"), and the REST
  contents API is rejected the same way. The check is a diff against the ref's
  base, not a property of the ref: a new branch or tag whose commit already
  contains the workflow, with `main` also containing it, pushes fine over https
  (verified 2026-10-08). So only the commit that lands a workflow edit needs the
  SSH route — `git push git@github.com:Gott50/omp-llm-role.git main` — and
  because that bypasses the `origin` remote it leaves `refs/remotes/origin/main`
  stale, which makes `scripts/release.ts cut` refuse ("HEAD is not origin/main")
  until `git fetch origin` runs.

## Historical

- **Bare roles were priced as if thinking were free** (fixed 2026-09-30).
  `rankRole` charges the level factor only when the model will run the role's
  level, so a bare role was priced at the billed blend ×1 while the session
  `defaultThinkingLevel` billed ~1.86× at run time — the ranking under-stated
  its cost, and a model whose catalog supports the level was priced differently
  from one that does not. Every shipped role now carries a concrete level
  (`default`/`vision`/`plan`/`task`/`advisor`/`designer` → `medium`, `slow` →
  `high`, `smol`/`commit`/`tiny` → `off`), so the ranking prices what runs.
  (Superseded 2026-11-28, spec #128: the level is now the role's pin **clamped**
  to each model's advertised range by `effectiveThinkingLevel`, and the written
  selector always carries that effective level — a model whose catalog lacks the
  pin runs its own lower level, never a bare selector. The old `auto` pin is
  gone: `auto` is a meta level omp decides per turn, so it cannot be pinned; a
  legacy `auto` in a lock file resolves to `medium`.)
- **`designarena.ai/robots.txt` disallows `/api/`** for `User-Agent: *` and the
  leaderboard route is `/api/leaderboard` — the daily fetch targets a
  disallowed path by explicit owner decision (robots.txt read as advisory
  for crawlers, not API clients). If the route starts failing
  (401/403/404), the non-fatal fallback leaves the ranking on the OpenRouter
  mirror alone; the designer-pool design count then reverts to the mirror-only
  42/87.
