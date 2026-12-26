# Releasing

`version` in `package.json` is the release switch — bump it, commit, then
publish through any channel (same tree, no build step). The repo is public
(flipped 2026-10-02) and 1.0.0 is published to npm (2026-10-03), so all three
channel URLs below resolve — see Status.

## When to bump, and to what

The version is a **release switch, not a per-commit counter**: bump it once per
published batch, at release cut. The trigger is the scope of `CHANGELOG.md`'s
`## [Unreleased]` section — what actually landed. An empty `## [Unreleased]`
owes no release; a non-empty one owes exactly one bump. Unimplemented open
issues (the GitHub tracker) never decide the number.

Pick the number with SemVer over the plugin's **public surface**: the plugin
settings (`roles.*`, `filters.*`, …), the commands (`/refresh-roles`,
`/explore-roles`, `/create-agent`, `/remove-agent`), the `config.yml` write
contract (`modelRoles`, `retry.fallbackChains`, `task.disabledAgents`), the CLI
flags, the shipped roles/agents, and the three install channels.

- **PATCH** (`1.0.x`) — a fix with no public-interface and no shipped-role
  behavior change (crash fix, cache parse fix, doc-only correction).
- **MINOR** (`1.x.0`) — any additive, backward-compatible change: a new optional
  setting, metric, role, agent, command or flag. **Ranking-output changes are
  minor too** (weights, price basis, sources): a ranking is data-dependent
  output, not a versioned interface, so a reweight or re-basis is minor even
  though every pick may move.
- **MAJOR** (`x.0.0`) — anything that invalidates an existing config or breaks
  an existing caller: removing or renaming a public setting; changing an
  existing setting's meaning so a previously valid config behaves differently;
  changing the `config.yml` patch shape, selector or chain format
  incompatibly; dropping an install channel or renaming the package; requiring
  a manual migration.
- **Corner case.** Making a declared-but-inert setting start enforcing its
  documented capability is a MINOR fix, not a MAJOR break — provided the key is
  not renamed and no shipped role sets it.

## How to cut a release

The cut is one command, `scripts/release.ts` — its subcommands, the lockstep
set, the refusals and the tag→publish contract are in [`ci.md`](ci.md). The
policy above decides the number; the script applies it:

```sh
node scripts/release.ts due                 # is a release owed? (exit 1 = no)
node scripts/release.ts cut minor --dry-run # review the target version + changelog diff
node scripts/release.ts cut minor           # bump, cut, commit, push, tag
```

`cut` bumps the four lockstep version fields, renames `## [Unreleased]` and
inserts a fresh one, rewrites the footer link refs, regenerates the committed
report, commits, pushes `main` and pushes the tag. The tag push publishes to npm
over OIDC and creates the GitHub Release — there is no local `npm publish` step
and no token. Verify the channels per "Install-route verification".

## Channels

- **npm**: `npm publish` (unscoped name). Users install with
  `omp plugin install omp-llm-role`; upgrades via
  `omp plugin upgrade omp-llm-role`.
- **git**: push (repo public). `omp plugin install github:Gott50/omp-llm-role`
  follows the default branch — tag `v<version>` for pinned refs.
- **marketplace**: `.omp-plugin/marketplace.json` lists the repo itself
  (`source: "./"`); bump its `plugins[0].version` together with
  `package.json` (install cache paths key on it, and `upgrade --all` only
  considers entries that declare a version). Users refresh with
  `omp plugin marketplace update gott50-plugins` and
  `omp plugin upgrade omp-llm-role@gott50-plugins`.

## Package-manager requirement

npm and git installs shell out to `bun install`, so **bun must be on PATH** for
those two channels. Marketplace installs need no package manager — the plugin
has no runtime dependencies (`yaml` is dev-only, used by tests to validate patch
output with the real parser).

## Tarball contents

The npm tarball ships exactly the `files` whitelist in `package.json`:

```
src, web, agents, skills,
docs/dev, docs/llm-role-rankings.md
```

Caches, tests and `.githooks` stay out. Gate: `node --test tests/` (the
pre-commit hook and CI both run it — see [`ci.md`](ci.md)).

## Changelog rules

`CHANGELOG.md` follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and is the source of truth for the release scope.

- Every **user-visible** change gets a line under `## [Unreleased]`, in the
  section that fits (`Added` / `Changed` / `Fixed` / `Removed`; add
  `Deprecated` / `Security` only when needed).
- **User-visible** = a user or maintainer would notice: ranking or config
  output, the settings surface, shipped roles/agents, commands, install routes,
  a contract or prompt version marker, or a doc fact that changed with the
  behavior. Internal-only work (refactors, tests, formatting, a
  `docs/dev`-only policy or research note) gets no entry.
- One entry per change: bold lead phrase, then what changed and why; end with
  `(issue #N)` / `(PR #N)` when one exists.
- Land the entry in the same commit as the change (see `AGENTS.md`).
- Never write a `## [<version>]` heading outside a release cut; never reword or
  move entries when cutting — rename the heading and keep them verbatim.

## Install-route verification

Install routes verified 2026-10-01 (omp 18.4.8): npm (local-registry
simulation of the packed tarball), git (local git daemon), marketplace (local
path, plus `marketplace update` + `upgrade` to a bumped catalog version), and
`link` — every post-install session run wrote `modelRoles` +
`retry.fallbackChains` and appended a history row.

## Status

- **3.5.0 published by CD 2026-12-26** (run 51918327741, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing,
  and the GitHub Release was created. Verified: `dist-tags.latest` = `3.5.0`,
  npm's `gitHead` = `ffacf7b` (the tag's commit), and the GitHub Release is
  present (`https://github.com/Gott50/omp-llm-role/releases/tag/v3.5.0`). The
  release carries the routing-filter-removal 404 in the probe's blocked pattern,
  so a BYOK-only or otherwise filtered provider no longer keeps a dead pin.
- **3.4.0 published by CD 2026-12-22** (run 51093247010, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing,
  and the GitHub Release was created. Verified: `dist-tags.latest` = `3.4.0`,
  npm's `gitHead` = `e2679b6` (the tag's commit), and the GitHub Release is
  present (`https://github.com/Gott50/omp-llm-role/releases/tag/v3.4.0`). The
  release carries the fallback-chain safety net (#172) and the
  `fallbackChainDepth` bound with probe headroom (#164).
- **3.3.0 published by CD 2026-12-20** (run 50610824859, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing,
  and the GitHub Release was created. Verified: `dist-tags.latest` = `3.3.0`,
  npm's `gitHead` = `2fcfc08` (the tag's commit), and the GitHub Release is
  present (`https://github.com/Gott50/omp-llm-role/releases/tag/v3.3.0`). The
  release carries the refresh-notification work: note gating (#169), the
  self-explanatory budget notes (#168), issued-only route-probe accounting
  (#170) and the conditional static-catalog suggestion (#171).
- **3.2.0 published by CD 2026-12-19** (run 50493540172, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing,
  and the GitHub Release was created. Verified: `dist-tags.latest` = `3.2.0`,
  npm's `gitHead` = `5ec18ff` (the tag's commit), and the GitHub Release is
  present (`https://github.com/Gott50/omp-llm-role/releases/tag/v3.2.0`). The
  release carries the refresh-notification and probe work: probe-budget scaling
  (#164), route-verdict persistence (#165), the static-provider catalog skip
  (#166) and the readable counts (#167).
- **3.1.3 published by CD 2026-12-10** (run 48509262800, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing,
  and the GitHub Release was created. Verified: `dist-tags.latest` = `3.1.3`,
  npm's `gitHead` = `b8fb2b2` (the tag's commit), the GitHub Release is present,
  and the published tarball's `docs/llm-role-rankings.md` has **0** `−75%` rows.
  The release carries the public-report discount isolation: the report CLI no
  longer reads the plugin lock and ranks the shipped defaults with no provider
  discounts, so a user's `providerDiscounts` cannot move the committed report.
- **3.1.2 published by CD 2026-12-10** (run 48505556483, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing,
  and the GitHub Release was created. Verified: npm's `gitHead` = `4612742` (the
  tag's commit) and the GitHub Release is present. The release carries the
  session-start wall-clock budget, the handler deadline race, the main-agent
  gate, and the owner-token refresh lock (issue #163). Its committed report was
  generated with the machine's `providerDiscounts`; 3.1.3 corrects that.
- **1.9.1 published by CD 2026-11-29** (run 46246438894, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation, and the GitHub Release was created. Verified:
  `dist-tags.latest` = `1.9.1`, npm's `gitHead` = `a055584` (the tag's commit),
  and the GitHub Release is present. The release carries the complete #139 fix —
  the CLI exits explicitly after flushing stdout/stderr, and every fetch site
  (llm-stats leaderboard, OpenRouter find, Design Arena, model pages) cancels a
  non-OK response body. Install smoke (throwaway `HOME`): npm install 1.9.1; the
  installed copy, run from outside `node_modules` with an empty `cache/`, exited
  **0 in 9 s** and wrote a 22,354-byte report (456 models, 10 role sections).
  Issue #139 closed with that evidence.
- **1.9.0 published by CD 2026-11-29** (run 46241440143, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation (transparency log
  `https://search.sigstore.dev/?logIndex=4173851118`), and the GitHub Release was
  created with the 1.9.0 CHANGELOG section as its body. Verified:
  `dist-tags.latest` = `1.9.0`, npm's `gitHead` = `83683f3` (the tag's commit),
  and the npm tarball is 65 files / 456.1 kB. The release carries
  `/refresh-roles --dry-run`/`--help`/completions (#140), the merge-providers
  toggle as a pure view switch with frozen model rank and preserved working state
  (#142/#143), and the first (insufficient) CLI body-cancel fix (#139). Install
  smoke (omp 19.3.0, throwaway `HOME`): npm install 1.9.0, `omp plugin doctor`
  4 ok / 0 warnings / 0 errors. Explorer e2e via `omp --mode rpc` +
  `/explore-roles --no-open --port 7799`: `POST /api/merge {merge:false}` → 771
  unmerged rows vs 143 merged, identical model id sequence and per-model rank,
  every path row's `q`/`value` equal to its model's merged values, and the
  `/api/merge` response's `settings`/`roles` byte-identical to bootstrap (no
  clobber). `/refresh-roles` e2e through `omp -p`: `--help` prints the usage
  block, `--dry-run` reports `no changes … (dry run)`, `--bogus` returns
  `unknown flag "--bogus"`, `--dry-run --no-margin` combines; the config hash was
  unchanged in all four. **The CLI live run failed**: with an empty `cache/`,
  `node src/cli/llm-role-rank.ts --all --out …` wrote the report and never exited
  (killed at 900 s, exit 142); `process._getActiveHandles()` showed an idle
  keep-alive `TLSSocket` to openrouter.ai. That is why 1.9.1 exists.
- **1.8.0 published by CD 2026-11-28** (run 46197994523, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation (transparency log
  `https://search.sigstore.dev/?logIndex=4165940564`), and the GitHub Release was
  created with the 1.8.0 CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.8.0`). Verified:
  `dist-tags.latest` = `1.8.0`, npm's `gitHead` = `c20291e` (the tag's commit),
  and the npm tarball is 65 files / 453.4 kB. The cut (`c20291e`, tagged
  `v1.8.0`) bumped the four lockstep fields, renamed `## [Unreleased]` to
  `## [1.8.0] - 2026-11-28`, and regenerated the report from the daily caches
  (456 models, matched 151/456, priced 150). The release carries the
  provider-aware ranking (issues #135–#137), merged to `main` before the cut
  (`f77bd24`, a separate push from the cut's own `f504755..c20291e`).
- **1.8.0 install routes smoke-tested** (2026-11-29, omp 19.2.1, throwaway
  `HOME`s, cwd outside the real home tree): npm
  (`omp plugin install omp-llm-role`), git
  (`omp plugin install github:Gott50/omp-llm-role`) and marketplace
  (`omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins`) each installed 1.8.0
  (`omp plugin doctor`: 4 ok / 0 warnings / 0 errors for npm and git; the
  marketplace install's one warning is the expected
  `package_manifest: Not created yet`), and each post-install session run
  (`omp -p "say ok"` with `OPENROUTER_API_KEY` from `omp token openrouter`) wrote
  `modelRoles` (9 roles), `retry.fallbackChains` (3 keys) and
  `task.disabledAgents: [designer]` into that HOME's `config.yml`, landed
  `llm-role-state.json` + `llm-role-history.jsonl` + `llm-role-usage.jsonl`, and
  answered `ok`. The npm-route installed copy carries the three new behaviors
  (`web/index.html` `#merge-providers`, `src/provider-priority.ts`
  `thinkingSkipsFor`, `src/explorer/explain.ts` `providerDelta`), and its CLI
  report (`node src/cli/llm-role-rank.ts --all --out …`) exits 0 and writes the
  200-line merged ranking — run from a copy outside `node_modules`, because
  Node 26 refuses type-stripping for a `.ts` entry under `node_modules`
  (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`); the plugin's own runtime is
  unaffected (omp loads it). The installed updater dry run
  (`runUpdater(…, { dryRun: true })` with `providerPriority: ["flocta"]`) picked
  flocta for `default`/`slow`/`plan`/`task` at their pin levels
  (medium/high/medium/medium) and kept OpenRouter for the rest — no role's
  effective level was lowered — and the installed explorer booted and served
  `POST /api/merge {merge:false}` (200, `mergeProviders: false`; `default` 122
  merged rows vs 664 unmerged, each row carrying `thinking`).
- **1.7.0 published by CD 2026-11-27** (run 46037913504, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation (transparency log
  `https://search.sigstore.dev/?logIndex=4150507659`), and the GitHub Release was
  created with the 1.7.0 CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.7.0`). Verified:
  `dist-tags.latest` = `1.7.0`, the SLSA provenance's `gitCommit` = `2405ac4`
  (the tag's commit), and the npm tarball's `omp.settings` carries the two new
  keys (`providerPriority`, `providerBonus`). The cut (`2405ac4`, tagged
  `v1.7.0`) bumped the four lockstep fields, renamed `## [Unreleased]` to
  `## [1.7.0] - 2026-11-27`, and regenerated the report from the daily caches
  (456 models, matched 152/456, priced 151). The release carries
  spec #116 (provider priority), merged to `main` immediately before the cut
  (`3a13248`, a separate push from the cut's own `3a13248..2405ac4`).
- **CI/CD landed 2026-10-08** (`fa7e546`, docs follow-ups `4f78ce2`, `1d20ef9`,
  `9244fdc`, `3c0125a`): every pull request and every `main` push runs the suite
  on GitHub (verified green on PR #57 and on the `main` pushes), and a `v*` tag
  push publishes to npm over OIDC and creates the GitHub Release. The guard was
  verified with a negative control — tag `v0.0.1` against version `1.1.0` failed
  in `notes` before any publish.
- **1.6.0 published by CD 2026-10-25** (run 40197223623, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation (transparency log
  `https://search.sigstore.dev/?logIndex=3461736889`), and the GitHub Release was
  created with the 1.6.0 CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.6.0`). Verified:
  `dist-tags.latest` = `1.6.0`, npm's `gitHead` = `82b2a29` (the tag's commit),
  and the publish step's log carries the direct-publish signature (`Publishing
  to https://registry.npmjs.org/ with tag latest and default access`, `Signed
  provenance statement`, `+ omp-llm-role@1.6.0`, 61 files / 399.6 kB). The cut
  (`82b2a29`, tagged `v1.6.0`) bumped the four lockstep fields, renamed
  `## [Unreleased]` to `## [1.6.0] - 2026-10-25`, and regenerated the report
  (408 models, matched 144/408, priced 144 — the pool moved 416 → 408 and eight
  leaders moved, `default`/`smol`/`slow`/`vision`/`commit`/`tiny`/`task`/
  `designer`, because the daily caches moved, not the code;
  `docs/dev/current-state.md` refreshed to the same measurement). The release
  carries two specs, merged to `main` before the cut: spec #109 (the explorer
  settings editor and decision preview) and spec #103 (the opt-in cheapest-model
  selection).
- **1.6.0 install routes smoke-tested** (2026-10-25, omp 18.12.6, throwaway
  `HOME`s, cwd outside the real home tree): npm
  (`omp plugin install omp-llm-role`), git
  (`omp plugin install github:Gott50/omp-llm-role`) and marketplace
  (`omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins`) each installed 1.6.0
  (`omp plugin doctor`: 4 ok / 0 warnings / 0 errors for npm and git; the
  marketplace install's one warning is the expected
  `package_manifest: Not created yet`). Each post-install session run
  (`omp -p "say ok"` with `OPENROUTER_API_KEY` from `omp token openrouter`) wrote
  `modelRoles` (9 roles), `retry.fallbackChains` (3 keys) and
  `task.disabledAgents: [designer]` into that HOME's `config.yml`, landed
  `llm-role-state.json` + `llm-role-history.jsonl` + `llm-role-usage.jsonl`, and
  answered `ok`. The three runs' picks differ (`default` →
  `deepseek-v4.1-flash` in the git run, `deepseek-v4.1-flash-1017` in the npm and
  marketplace runs) because the runs saw different live data — the keyed-catalog
  fetch returned 40 vs 41 blocked models — live-data variance, not a route
  defect; a repeat of the npm and git smokes read 408 models and 40 blocked in
  both and picked `deepseek-v4.1-flash` in both, so the variance is transient.
- **1.5.0 published by CD 2026-10-20** (run 39380792274, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation, and the GitHub Release was created with the
  1.5.0 CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.5.0`). Verified:
  `dist-tags.latest` = `1.5.0`, npm's `gitHead` = `f028779` (the tag's commit),
  and the publish step's log carries the direct-publish signature (`Publishing
  to https://registry.npmjs.org/ with tag latest and default access`, `Signed
  provenance statement`, `+ omp-llm-role@1.5.0`, 60 files / 358.1 kB). The cut
  (`f028779`, tagged `v1.5.0`) bumped the four lockstep fields, renamed
  `## [Unreleased]` to `## [1.5.0] - 2026-10-20`, and regenerated the report
  (416 models, matched 151/416, priced 149 — the pool moved 408 → 416 and six
  leaders moved, `default`/`smol`/`vision`/`commit`/`tiny`/`task`, because the
  daily caches moved, not the code; `docs/dev/current-state.md` refreshed to the
  same measurement).
  The release carries spec #99 (`/refresh-roles --no-margin`), merged to `main`
  immediately before the cut — a separate push (`eafb062..a4366b8`) from the
  cut's own (`a4366b8..f028779`).
- **1.5.0 install routes smoke-tested** (2026-10-20, omp 18.12.3, throwaway
  `HOME`s, cwd outside the real home tree): npm
  (`omp plugin install omp-llm-role`), git
  (`omp plugin install github:Gott50/omp-llm-role`) and marketplace
  (`omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins`) each installed 1.5.0
  (`omp plugin doctor`: 4 ok / 0 warnings / 0 errors for npm and git; the
  marketplace install reports 2 ok / 1 warning — the expected
  `package_manifest: Not created yet`, which also means doctor has no
  `plugin:omp-llm-role` line to enumerate). Each post-install session run
  (`omp -p "say ok"` with `OPENROUTER_API_KEY` from `omp token openrouter`) wrote
  `modelRoles` (9 roles), `retry.fallbackChains` (3 keys) and
  `task.disabledAgents: [designer]` into that HOME's `config.yml`, landed
  `llm-role-state.json` + `llm-role-history.jsonl` + `llm-role-usage.jsonl`, and
  answered `ok`.
- **1.4.0 published by CD 2026-10-19** (run 39310823843, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation (transparency log
  `https://search.sigstore.dev/?logIndex=3325500853`), and the GitHub Release
  was created with the 1.4.0 CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.4.0`). Verified:
  `dist-tags.latest` = `1.4.0`, npm's `gitHead` = `2f141c6` (the tag's commit),
  and the publish step's log carries the direct-publish signature (`Publishing
  to https://registry.npmjs.org/ with tag latest and default access`, `Signed
  provenance statement`, `+ omp-llm-role@1.4.0`, 60 files / 354.7 kB). The cut
  (`2f141c6`, tagged `v1.4.0`) bumped the four lockstep fields, renamed
  `## [Unreleased]` to `## [1.4.0] - 2026-10-19`, and regenerated the report
  (408 models, matched 149/408, priced 148 — byte-identical to the 1.3.0
  report, as expected: the chain is a write-side shape, not a ranking input).
  The release carries two specs, merged to `main` in the same push: spec #90
  (the routability-verified auto-pin) and spec #95 (the fallback chain's
  cheaper-or-equal guarantee with a quality floor).
- **1.4.0 install routes smoke-tested** (2026-10-19, omp 18.12.2, throwaway
  `HOME`s, cwd outside the real home tree): npm
  (`omp plugin install omp-llm-role`), git
  (`omp plugin install github:Gott50/omp-llm-role`) and marketplace
  (`omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins`) each installed 1.4.0
  (`omp plugin doctor`: 4 ok / 0 warnings / 0 errors for npm and git; the
  marketplace install's one warning is the expected
  `package_manifest: Not created yet`). The npm route's post-install session run
  (`omp -p "say ok"` with `OPENROUTER_API_KEY` from `omp token openrouter`) wrote
  `modelRoles` (9 roles), `retry.fallbackChains` (2 keys) and
  `task.disabledAgents: [designer]` into that HOME's `config.yml`, landed
  `llm-role-state.json` (day stamped, 9 managed roles), `llm-role-history.jsonl`
  and `llm-role-usage.jsonl`, and answered `ok`.
- **1.3.0 published by CD 2026-10-19** (run 39222193609, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation (`npm audit signatures`: 1 package has a
  verified attestation), and the GitHub Release was created with the 1.3.0
  CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.3.0`). Verified:
  `dist-tags.latest` = `1.3.0`, npm's `gitHead` = `55416d4` (the tag's commit),
  and the publish step's log carries the direct-publish signature (`Publishing
  to https://registry.npmjs.org/ with tag latest and default access`, `Signed
  provenance statement`, `+ omp-llm-role@1.3.0`). The cut (`55416d4`, tagged
  `v1.3.0`) bumped the four lockstep fields, renamed `## [Unreleased]` to
  `## [1.3.0] - 2026-10-19`, and regenerated the report (408 models, matched
  149/408, priced 148 — byte-identical to the 2026-10-18 report apart from its
  date line; `docs/dev/current-state.md` refreshed to the same measurement).
  The cut also carried the #89 fix (the `GIT_*` scrub in the pre-commit hook and
  `tests/ci.test.ts`), so the release commit went through the hook with the real
  repository untouched.
- **1.3.0 install routes smoke-tested** (2026-10-19, omp 18.12.2, throwaway
  `HOME`s, cwd outside the real home tree): npm
  (`omp plugin install omp-llm-role`), git
  (`omp plugin install github:Gott50/omp-llm-role`) and marketplace
  (`omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins`) each installed 1.3.0
  (`omp plugin doctor`: 4 ok / 0 warnings / 0 errors for npm and git; the
  marketplace install's one warning is the expected
  `package_manifest: Not created yet`, and it landed at
  `…/cache/plugins/gott50-plugins___omp-llm-role___1.3.0`). Each post-install
  session run (`omp -p "say ok"` with `OPENROUTER_API_KEY` from
  `omp token openrouter`) wrote `modelRoles` (9 roles),
  `retry.fallbackChains` and `task.disabledAgents: [designer]` into that HOME's
  `config.yml`, landed `llm-role-state.json` + `llm-role-history.jsonl` +
  `llm-role-usage.jsonl` (the spec #81 ledger, live for the first time), and
  answered.
- **1.2.0 published by CD 2026-10-12** (run 38299141569, tag push): the guard
  and the npm floor passed, `npm publish` completed over OIDC trusted publishing
  with a provenance attestation (`npm audit signatures`: 1 package has a
  verified attestation), and the GitHub Release was created with the 1.2.0
  CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.2.0`). Verified:
  `dist-tags.latest` = `1.2.0`, npm's `gitHead` = `50fce66` (the tag's commit),
  and the publish step's log carries the direct-publish signature (`Publishing
  to https://registry.npmjs.org/ with tag latest`, `Signed provenance
  statement`, `+ omp-llm-role@1.2.0`). The cut (`50fce66`, tagged `v1.2.0`)
  bumped the four lockstep fields, renamed `## [Unreleased]` to
  `## [1.2.0] - 2026-10-12`, and regenerated the report (408 models, matched
  150/408, priced 148; `docs/dev/current-state.md` refreshed to the same
  measurement).
- **1.2.0 install routes smoke-tested** (2026-10-12, omp 18.10.3, throwaway
  `HOME`s, cwd outside the real home tree): npm
  (`omp plugin install omp-llm-role`), git
  (`omp plugin install github:Gott50/omp-llm-role`) and marketplace
  (`omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins`) each installed 1.2.0
  (`omp plugin doctor`: 4 ok / 0 warnings / 0 errors for npm and git; the
  marketplace install's one warning is the expected
  `package_manifest: Not created yet`). Each post-install session run
  (`omp -p "say ok"` with `OPENROUTER_API_KEY` from `omp token openrouter`)
  wrote `modelRoles` (9 roles), `retry.fallbackChains` and
  `task.disabledAgents: [designer]` into that HOME's `config.yml`, landed
  `llm-role-state.json` + `llm-role-history.jsonl`, and answered. The npm-route
  run also exercised the spec #65 whitelist harvest live (`OpenRouter
  allowed-providers whitelist active — 11 providers; 542 routes pruned`).
- **1.1.0 published by CD 2026-10-09** (run 37897647817,
  `gh workflow run ci.yml --ref v1.1.0`): the guard and the npm floor passed,
  `npm publish` completed over OIDC trusted publishing with a provenance
  attestation (`npm audit signatures`: 0 invalid, 0 missing), and the GitHub
  Release was created with the 1.1.0 CHANGELOG section as its body
  (`https://github.com/Gott50/omp-llm-role/releases/tag/v1.1.0`). Verified:
  `dist-tags.latest` = `1.1.0`, npm's `gitHead` = `4f78ce2` (the tag's commit),
  `_npmUser` = `GitHub Actions` carrying the trusted-publisher OIDC config, the
  provenance statement in the transparency log at
  `https://search.sigstore.dev/?logIndex=3159690884`, and the tarball is 56
  files / 308.4 kB. The `v1.1.0` tag was repointed to
  `4f78ce2` first — its original commit predates the workflow file, so the
  dispatch was rejected (see [`ci.md`](ci.md)).
- **npm route smoke-tested for 1.1.0** (2026-10-09, omp 18.8.6, throwaway
  `HOME`, cwd outside the real home tree): `omp plugin install omp-llm-role`
  installed 1.1.0 from the registry (`omp plugin doctor`: 4 ok, 0 warnings,
  0 errors) and the post-install session run (`omp -p "say ok"` with
  `OPENROUTER_API_KEY` from `omp token openrouter`) wrote `modelRoles`
  (9 roles), `retry.fallbackChains` and `task.disabledAgents: [designer]` into
  that HOME's `config.yml`, landed `llm-role-state.json` +
  `llm-role-history.jsonl`, and answered.
- **1.1.0 cut 2026-10-08** (`c013918`, tagged `v1.1.0` — repointed to `4f78ce2`,
  see the publish bullet). `package.json` and
  `.omp-plugin/marketplace.json` bumped in lockstep (plus `package-lock.json`
  via `npm install --package-lock-only` — the repo keeps it in lockstep, see
  `8811309`), `## [Unreleased]` renamed to `## [1.1.0] - 2026-10-08`, and the
  report regenerated (407 models, matched 155/407, priced 153;
  `docs/dev/current-state.md` refreshed to the same measurement).
- **git + marketplace channels live and verified** (2026-10-08, omp 18.4.12,
  throwaway `HOME`s, cwd outside the real home tree):
  `omp plugin install github:Gott50/omp-llm-role` installed 1.1.0
  (`omp plugin doctor`: 4 ok, 0 warnings, 0 errors), and
  `omp plugin marketplace add Gott50/omp-llm-role` +
  `omp plugin install omp-llm-role@gott50-plugins` installed 1.1.0 into
  `…/cache/plugins/gott50-plugins___omp-llm-role___1.1.0`. Both routes then
  passed the post-install session smoke (`omp -p "say ok"` with
  `OPENROUTER_API_KEY` from `omp token openrouter`): the installed 1.1.0 wrote
  `modelRoles` (9 roles), `retry.fallbackChains` and
  `task.disabledAgents: [designer]` into that HOME's `config.yml`, landed
  `llm-role-state.json` + `llm-role-history.jsonl`, and the session answered.
- **1.0.0 on all three channels** (2026-10-03): `omp-llm-role@1.0.0` on npm
  (`dist-tags.latest` = `1.0.0`), tagged `v1.0.0` at `fe98b76` (npm's
  `gitHead`); all three routes verified end-to-end against the real URLs
  (omp 18.4.12, throwaway `HOME`s) — each post-install session run wrote
  `modelRoles` + `retry.fallbackChains` into that HOME's `config.yml` and
  landed the three daily caches in the installed copy.
- **Stray registry placeholder.** The registry also carries a `0.0.0-stage`
  version ("Temporary package placeholder for staged publishing", 334 B,
  published 2026-10-03). It is not from this tree and does not affect installs
  (`latest` is `1.9.1`).
- **Next release: none owed.** `## [Unreleased]` is empty — the 1.9.1 cut moved
  its entries under `## [1.9.1] - 2026-11-29`; the number comes from the
  Unreleased scope, not from the open issues.
