# flocta thinking levels — true capability or omp catalog gap?

Resolves [#130](https://github.com/Gott50/omp-llm-role/issues/130).

flocta's omp catalog (`cache/provider-catalog-fetched-data.json`) advertises
`thinking: []` and `reasoning: false` on **all 62 rows**. The plugin's
`effectiveThinkingLevel` treats an empty list as authoritative → `"off"`. This
note asks whether that empty list is flocta's **true capability** (flocta cannot
run reasoning for these models) or an **omp catalog gap** (the provider's
`models.yml` row lacks reasoning metadata).

This is a **research note**, not a contract. It records what flocta's own API
reports and what live requests accept, measured 2026-11-28 against
`https://api.staging.flocta.ai`.

## Method

Three independent sources, cross-checked:

1. **flocta native roster** — `GET https://api.staging.flocta.ai/v1/models`
   (86 rows). Each row carries `capabilities.reasoning_control` =
   `{ wire, levels: {<level>: <wire-value>}, default, summary }` or `null`.
   This is flocta's own authoritative capability metadata.
2. **Live chat probes** — `POST /openai/v1/chat/completions` with a minimal
   `{ model, messages, max_tokens, reasoning_effort }` body, one request per
   catalog model. A level the model offers returns `200`; a level it does not
   returns `400` with the offered set in the message. `usage.completion_tokens_details.reasoning_tokens`
   confirms reasoning actually ran.
3. **omp catalog** — `omp models ls --json` (the source of
   `cache/provider-catalog-fetched-data.json`), plus OpenRouter's live
   `/api/v1/models` `reasoning.supported_efforts` for the same model ids.

The native roster is the ground truth: it is flocta's own declaration, and the
live probes confirm it is enforced (see below).

## Findings

### 1. The native roster advertises real reasoning levels on 36 of 62 rows

`capabilities.reasoning_control` is non-null on **36** of the 62 catalog rows,
with concrete selectable levels (`none`/`minimal`/`low`/`medium`/`high`/`xhigh`/`max`).
The remaining **26** rows have `reasoning_control: null` — flocta offers no
selectable level for them.

### 2. Live probes confirm the native roster is enforced, not decorative

- A level the roster lists is accepted: `openai/gpt-5.5` + `low` → `200`,
  `7` reasoning tokens; `vertex_ai/gemini-3.5-flash` + `low` → `200`, `112`
  reasoning tokens; `mistralai/mistral-large-4-0` + `high` → `200`, `119`
  reasoning tokens.
- A level the roster omits is rejected with the offered set:
  `openai/gpt-5.5` + `max` → `400` *"does not offer the thinking level 'max'.
  It offers: none, low, medium, high, xhigh."*;
  `vertex_ai/gemini-3.5-flash` + `xhigh` → `400` *"offers: low, medium, high."*;
  `mistralai/mistral-large-4-0` + `low` → `400` *"offers: none, high."*
- A model with `reasoning_control: null` rejects **every** level:
  `z-ai/glm-5.3` + `low` → `400` *"offers no choice of thinking level. Leave
  the thinking level on Auto for this model."* (same for `openai/gpt-oss-120b`,
  `qwen/*`, `moonshotai/kimi-k2.6`, the `ministral-*` family, …).

### 3. `reasoning_effort: "off"` is never a valid wire value

flocta rejects the literal `"off"` on every model:
`400 Unsupported value: 'reasoning_effort' does not support 'off'. Send one of
none, minimal, low, medium, high, xhigh, max, …`. The plugin's `:off` selector
is a plugin-level concept; omp must translate it (omit the field, or send
`none` where offered) — it must never emit the literal `"off"`.

### 4. The catalog's empty list is a gap on 36 rows, correct on 26

`omp models ls --json` reports `reasoning: false, thinking: null` for every
flocta row, because flocta's `models.yml` entry carries no `reasoning`/`thinking`
metadata and no `discovery` block. omp's `ModelSpec` **does** support both
(`packages/catalog/src/types.ts`: `reasoning?: boolean`, `thinking?: ThinkingConfig`
with `mode`/`efforts`/`defaultLevel`/`effortMap`), so the metadata is expressible
— it is simply absent. The catalog therefore under-reports flocta's capability
on the 36 rows that advertise levels, and is correct on the 26 that do not.

### 5. OpenRouter disagrees with flocta on several models

OR advertises reasoning for models flocta serves without a selectable level
(e.g. `openai/gpt-5.4-mini`, `openai/gpt-5.6-luna`, `z-ai/glm-5.3`,
`qwen/qwen3.8-27b`), and OR's effort set differs from flocta's on shared models
(OR `deepseek/deepseek-v4.1-flash-1017` offers `max/high/low/none`; flocta's
`deepseek/deepseek-v4.1-flash` offers only `none`). The two providers are
different deployments — flocta's roster, not OR's, governs what flocta accepts.

## Table

`catalog thinking` is the omp catalog value (identical `[]` on every row).
`native levels` is flocta's `capabilities.reasoning_control.levels`.
`live probe` is one request per model (a level the roster lists, else `low`).
`OR efforts` is OpenRouter's `reasoning.supported_efforts` for the matching id.

| flocta model | catalog thinking | native levels | live probe | OR efforts | verdict |
|---|---|---|---|---|---|
| `anthropic/claude-haiku-4.5` | `[]` | none | `none` → 200 OK | - | **catalog gap** |
| `anthropic/claude-haiku-5.5` | `[]` | none, low, medium, high, xhigh, max | `low` → 200 OK | max, xhigh, high, medium, low, none | **catalog gap** |
| `anthropic/claude-opus-4.6` | `[]` | none, low, medium, high, max | `low` → 200 OK | max, high, medium, low, none | **catalog gap** |
| `anthropic/claude-opus-4.7` | `[]` | none, low, medium, high, xhigh, max | `low` → 200 OK | max, xhigh, high, medium, low, none | **catalog gap** |
| `anthropic/claude-opus-4.8` | `[]` | none, low, medium, high, xhigh, max | `low` → 200 OK (36 tok) | max, xhigh, high, medium, low, none | **catalog gap** |
| `anthropic/claude-opus-5` | `[]` | none, low, medium, high, xhigh, max | `low` → 200 OK (30 tok) | max, xhigh, high, medium, low, none | **catalog gap** |
| `anthropic/claude-opus-5.5` | `[]` | low, medium, high, max | `low` → 200 OK (10 tok) | max, xhigh, high, medium, low | **catalog gap** |
| `anthropic/claude-sonnet-4.5` | `[]` | none | `none` → 200 OK | - | **catalog gap** |
| `anthropic/claude-sonnet-4.6` | `[]` | none, low, medium, high, max | `low` → 200 OK (40 tok) | max, high, medium, low, none | **catalog gap** |
| `anthropic/claude-sonnet-5.5` | `[]` | low, medium, high, max | `low` → 200 OK | max, xhigh, high, medium, low | **catalog gap** |
| `auto` | `[]` | — (none) | `low` → 200 OK | (no OR row) | true (router; no selectable level) |
| `deepseek/deepseek-v4-flash-0731` | `[]` | none | `none` → 200 OK | max, high, low, none | **catalog gap** |
| `deepseek/deepseek-v4.1-flash` | `[]` | none | `none` → 200 OK | max, high, low, none | **catalog gap** |
| `google/gemma-4-26b-a4b-it` | `[]` | — (none) | `low` → 400 rejected | - | true (no selectable level) |
| `google/gemma-4-31b-it` | `[]` | none | `none` → 200 OK | - | **catalog gap** |
| `meta-llama/llama-3.3-70b-instruct` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `mistralai/codestral-2508` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `mistralai/ministral-14b-2512` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `mistralai/ministral-3b-2512` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `mistralai/ministral-8b-2512` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `mistralai/mistral-large-4-0` | `[]` | none, high | `high` → 200 OK (119 tok) | high, none | **catalog gap** |
| `mistralai/mistral-medium-3-5` | `[]` | none, high | `high` → 200 OK (119 tok) | high, none | **catalog gap** |
| `mistralai/mistral-small-2603` | `[]` | none, high | `high` → 200 OK (119 tok) | high, none | **catalog gap** |
| `mistralai/mistral-small-3.2-24b-instruct` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `moonshotai/kimi-k2.6` | `[]` | — (none) | `low` → 400 rejected | - | true (no selectable level) |
| `moonshotai/kimi-k2.7-code` | `[]` | none | `none` → 200 OK | - | **catalog gap** |
| `moonshotai/kimi-k3` | `[]` | none | `none` → 200 OK | max, high, low, none | **catalog gap** |
| `openai/gpt-5.4` | `[]` | none, low, medium, high, xhigh | `low` → 200 OK (4 tok) | xhigh, high, medium, low, none | **catalog gap** |
| `openai/gpt-5.4-mini` | `[]` | — (none) | `low` → 400 rejected | xhigh, high, medium, low, none | true (no selectable level) |
| `openai/gpt-5.5` | `[]` | none, low, medium, high, xhigh | `low` → 200 OK (7 tok) | xhigh, high, medium, low, none | **catalog gap** |
| `openai/gpt-5.6-luna` | `[]` | — (none) | `low` → 400 rejected | max, xhigh, high, medium, low, none | true (no selectable level) |
| `openai/gpt-5.6-sol` | `[]` | none, low, medium, high, xhigh | `low` → 200 OK (26 tok) | max, xhigh, high, medium, low, none | **catalog gap** |
| `openai/gpt-5.6-terra` | `[]` | — (none) | `low` → 400 rejected | max, xhigh, high, medium, low, none | true (no selectable level) |
| `openai/gpt-6-astra` | `[]` | — (none) | `low` → 400 rejected | max, xhigh, high, medium, low | true (no selectable level) |
| `openai/gpt-6-luna` | `[]` | — (none) | `low` → 400 rejected | max, xhigh, high, medium, low, none | true (no selectable level) |
| `openai/gpt-6-sol` | `[]` | — (none) | `low` → 400 rejected | max, xhigh, high, medium, low, none | true (no selectable level) |
| `openai/gpt-6.1-sol` | `[]` | low, medium, high, xhigh | `low` → 200 OK (9 tok) | max, xhigh, high, medium, low | **catalog gap** |
| `openai/gpt-6.1-terra` | `[]` | low, medium, high | `low` → 200 OK (25 tok) | max, xhigh, high, medium, low, none | **catalog gap** |
| `openai/gpt-6.2-astra` | `[]` | low, medium, high | `low` → 200 OK | max, xhigh, high, medium, low | **catalog gap** |
| `openai/gpt-6.2-sol` | `[]` | low, medium, high | `low` → 200 OK | max, xhigh, high, medium, low | **catalog gap** |
| `openai/gpt-oss-120b` | `[]` | — (none) | `low` → 400 rejected | high, medium, low | true (no selectable level) |
| `openai/qwen3-235b-a22b-instruct` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `qwen/qwen3-235b-a22b-2507` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `qwen/qwen3-coder-next` | `[]` | — (none) | `low` → 400 rejected | (no OR row) | true (no selectable level) |
| `qwen/qwen3.5-397b-a17b` | `[]` | — (none) | `low` → 400 rejected | - | true (no selectable level) |
| `qwen/qwen3.6-35b-a3b` | `[]` | — (none) | `low` → 400 rejected | - | true (no selectable level) |
| `qwen/qwen3.8-2.4t-a95b` | `[]` | — (none) | `low` → 400 rejected | xhigh, medium, low | true (no selectable level) |
| `qwen/qwen3.8-27b` | `[]` | — (none) | `low` → 400 rejected | xhigh, medium, low, none | true (no selectable level) |
| `vertex_ai/gemini-3.1-flash-lite` | `[]` | minimal, low, medium, high | `low` → 200 OK (113 tok) | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-3.5-flash` | `[]` | low, medium, high | `low` → 200 OK (112 tok) | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-3.5-flash-lite` | `[]` | minimal, low, medium, high | `low` → 200 OK (115 tok) | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-3.7-flash` | `[]` | low, medium, high | `low` → 200 OK (112 tok) | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-3.8-flash` | `[]` | low, medium, high | `low` → 200 OK (111 tok) | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-4-argon` | `[]` | low, medium, high | `low` → 200 OK | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-4-carbon` | `[]` | low, medium, high | `low` → 200 OK | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-4-carbon-priority` | `[]` | low, medium, high | `low` → 200 OK | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-4-hydrogen` | `[]` | low, medium, high | `low` → 200 OK (117 tok) | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-4-neon` | `[]` | low, medium, high | `low` → 200 OK (120 tok) | (no OR row) | **catalog gap** |
| `vertex_ai/gemini-4-neon-priority` | `[]` | low, medium, high | `low` → 200 OK (120 tok) | (no OR row) | **catalog gap** |
| `z-ai/glm-5.2` | `[]` | — (none) | `low` → 400 rejected | xhigh, high, none | true (no selectable level) |
| `z-ai/glm-5.3` | `[]` | — (none) | `low` → 400 rejected | max, high, low | true (no selectable level) |
| `z-ai/glm-5.3-flash` | `[]` | — (none) | `low` → 400 rejected | max, high, low | true (no selectable level) |

## Verdict

**Mixed — predominantly a catalog gap.** The empty `thinking: []` is **not**
flocta's true capability:

- **36 of 62 rows — catalog gap.** flocta's native roster advertises concrete
  selectable levels and live requests accept them (e.g. `openai/gpt-5.5`,
  `anthropic/claude-opus-4.7`, `vertex_ai/gemini-3.5-flash`,
  `mistralai/mistral-large-4-0`). omp reports `thinking: null` only because
  flocta's `models.yml` entry carries no `reasoning`/`thinking` metadata and no
  `discovery` block — the capability is expressible in omp's `ModelSpec` but
  absent from the config.
- **26 of 62 rows — true.** flocta offers no selectable level
  (`reasoning_control: null`); every `reasoning_effort` is rejected with
  *"offers no choice of thinking level. Leave the thinking level on Auto."*
  The empty list is correct for these — though note the model still reasons at
  flocta's default (Auto), so `reasoning: false` is itself imprecise.

## Implications for the plugin

1. **The plugin's `:off` is a no-op on flocta today.** Because the catalog says
   `reasoning: false`, omp never emits `reasoning_effort` for a flocta model, so
   flocta runs at its default (Auto) regardless of the pinned level. The pin
   only takes effect once flocta's `models.yml` rows carry `thinking` metadata.
2. **Never emit the literal `"off"`.** flocta rejects it on every model; the
   disable path must omit the field or send `none` where the model offers it.
3. **`none` is not universal.** Models such as `anthropic/claude-opus-5.5`,
   `vertex_ai/gemini-3.5-flash` and `openai/gpt-6.1-sol` do **not** offer
   `none`; a forced-off request must be clamped to their lowest level, not sent
   as `none`.
4. **A fix is a config change, not a code change.** Adding per-model
   `reasoning: true` + `thinking: { mode, efforts, defaultLevel }` to flocta's
   `models.yml` entry (or a `discovery` block) would let omp surface the real
   levels; the plugin's existing `effectiveThinkingLevel` clamp would then do
   the right thing.

## Reproduce

```sh
KEY=$(cat ~/.config/flocta/api-key)
# native roster (authoritative capability metadata)
curl -s -H "Authorization: Bearer $KEY" https://api.staging.flocta.ai/v1/models | jq '.models[] | {public_id, rc: .capabilities.reasoning_control}'
# live probe: a level the roster lists is accepted, one it omits is rejected
curl -s -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d '{"model":"openai/gpt-5.5","messages":[{"role":"user","content":"hi"}],"max_tokens":16,"reasoning_effort":"low"}' \
  https://api.staging.flocta.ai/openai/v1/chat/completions
# omp catalog (the empty list under test)
omp models ls --json | jq '.models[] | select(.provider=="flocta") | {id, reasoning, thinking}'
```
