llm-stats.com best-fit ranking per omp model role — 456 models, 2026-12-01
Value ranking per role: each metric is cardinal-normalized with fixed anchors
(no ranks): llm-stats index_* affine (v+20)/80 (interval scale, observed −16..+60),
benchmarks chance-anchored pass rates, throughput log-anchored 10..300 tok/s.
q = Σ weight × metric over the quality metrics (weights renormalized excluding
price); value = q − λ·$/M sorts each role. λ = w/(1−w) ÷ $20 (w = price weight), per-role
override via plugin settings roles.<role>.lambda. Metric columns show weighted
contributions and sum to q; — = metric missing (contributes 0).
Roles with a thinking level rank on the thinking-adjusted price: each model is
priced at the level it will actually run — the role's pin clamped to the model's
advertised range (the largest level at or below the pin, else the model's lowest;
a non-thinking model runs off) — and the written selector carries that level.
Abbr: gen=general rea=reasoning math=math ag=agents tool=tool_calling lc=long_context
sea=search vis=vision tput=throughput (code, mrcr as-is).
web=website: Design Arena `models-website` Elo as a percentile within the
design-covered field (the OpenRouter mirror merged with the keyless
designarena.ai board; an endpoint Elo is trusted only at >=300 battles).
Models without Design Arena data get the capability-consistent fill 0.195 —
the percentile implied by the uncovered cohort's mean general index — and are
marked ~ in the model column.
agon=Design Arena `agents/agon_webapps` Elo from the same endpoint: context
only, unweighted (22/87 of the designer pool, below the ~35–40% coverage
bar at which a metric earns weight).
★ = Pareto-frontier: no eligible model is both cheaper and better (q).
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 151/456, priced 150; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 143 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.852 | 0.883 | ★ Gemini 4 Neon            | Google      | flocta     | $5.57 | −50% |  $6.00 |    61 | 1.0M |     0.537 |      0.151 |    0.103 |      0.076 |     0.017 |
|  2 | 0.816 | 0.857 | Gemini 4 Carbon            | Google      | openrouter | $7.43 |    — |      — |    36 | 1.0M |     0.523 |      0.153 |    0.100 |      0.070 |     0.013 |
|  3 | 0.813 | 0.831 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.17 |    — |      — |    82 | 1.0M |     0.506 |      0.143 |    0.094 |      0.066 |     0.021 |
|  4 | 0.810 | 0.830 | GPT-6.2 Sol                | OpenAI      | flocta     | $3.71 | −50% |  $4.00 |    58 | 1.1M |     0.503 |      0.147 |    0.095 |      0.069 |     0.016 |
|  5 | 0.800 | 0.801 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.27 |    — |      — |   123 | 1.0M |     0.477 |      0.139 |    0.091 |      0.066 |     0.028 |
|  6 | 0.800 | 0.882 | GPT-6.2 Astra              | OpenAI      | flocta     | $14.9 | −50% | $16.00 |    47 | 1.1M |     0.532 |      0.158 |    0.102 |      0.076 |     0.014 |
|  7 | 0.788 | 0.792 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $0.75 |    — |      — |   148 | 1.0M |     0.467 |      0.138 |    0.089 |      0.068 |     0.030 |
|  8 | 0.785 | 0.788 | GLM-5.3                    | Zhipu AI    | openrouter | $0.55 |    — |      — |   112 | 1.0M |     0.474 |      0.137 |    0.087 |      0.066 |     0.024 |
|  9 | 0.777 | 0.798 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |      — |   121 | 1.0M |     0.484 |      0.136 |    0.089 |      0.065 |     0.024 |
| 10 | 0.774 | 0.816 | Gemini 4 Argon             | Google      | openrouter | $7.43 |    — |      — |    32 | 1.0M |     0.497 |      0.144 |    0.094 |      0.068 |     0.013 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 143 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.823 | 0.844 | ★ DeepSeek-V4.1-Flash    | DeepSeek                  | openrouter | $0.52 |    — |    — |   148 | 1.0M |    0.384 |     0.244 |      0.125 |      0.092 |
|  2 | 0.814 | 0.835 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   123 | 1.0M |    0.370 |     0.249 |      0.125 |      0.090 |
|  3 | 0.801 | 0.819 | ★ Beam 1.0               | Reflection AI             | openrouter | $0.44 |    — |    — |   360 | 1.0M |    0.400 |     0.225 |      0.113 |      0.081 |
|  4 | 0.789 | 0.808 | Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.45 |    — |    — |   138 | 256k |    0.362 |     0.239 |      0.120 |      0.086 |
|  5 | 0.785 | 0.790 | ★ MiniMax M3.1 Flash     | MiniMax                   | openrouter | $0.13 |    — |    — |    89 | 1.0M |    0.344 |     0.240 |      0.121 |      0.085 |
|  6 | 0.779 | 0.801 | Qwen3.8-27B              | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    93 | 262k |    0.400 |     0.226 |      0.103 |      0.072 |
|  7 | 0.773 | 0.784 | GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.26 |    — |    — |    97 | 1.0M |    0.349 |     0.241 |      0.107 |      0.086 |
|  8 | 0.764 | 0.773 | MiMo-V2.6-Flash          | Xiaomi                    | openrouter | $0.23 |    — |    — |    67 | 1.0M |    0.351 |     0.227 |      0.112 |      0.083 |
|  9 | 0.759 | 0.795 | GLM-5.3                  | Zhipu AI                  | openrouter | $0.88 |    — |    — |   112 | 1.0M |    0.335 |     0.247 |      0.124 |      0.089 |
| 10 | 0.722 | 0.766 | GLM-5.2                  | Zhipu AI                  | openrouter | $1.07 |    — |    — |   120 | 1.0M |    0.355 |     0.228 |      0.112 |      0.071 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 143 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.883 | 0.904 | ★ Gemini 4 Neon            | Google      | flocta     | $8.14 | −50% |  $6.00 |    61 | 1.0M |     0.620 |      0.151 |    0.112 |     0.022 |
|  2 | 0.852 | 0.881 | Gemini 4 Carbon            | Google      | openrouter | $10.9 |    — |      — |    36 | 1.0M |     0.603 |      0.153 |    0.108 |     0.017 |
|  3 | 0.845 | 0.902 | GPT-6.2 Astra              | OpenAI      | flocta     | $21.7 | −50% | $16.00 |    47 | 1.1M |     0.614 |      0.158 |    0.110 |     0.019 |
|  4 | 0.841 | 0.857 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $6.02 |    — |      — |    82 | 1.0M |     0.584 |      0.143 |    0.102 |     0.028 |
|  5 | 0.838 | 0.852 | ★ GPT-6.2 Sol              | OpenAI      | flocta     | $5.43 | −50% |  $4.00 |    58 | 1.1M |     0.581 |      0.147 |    0.103 |     0.022 |
|  6 | 0.824 | 0.825 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.50 |    — |      — |   123 | 1.0M |     0.551 |      0.139 |    0.098 |     0.037 |
|  7 | 0.811 | 0.814 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $1.42 |    — |      — |   148 | 1.0M |     0.539 |      0.138 |    0.096 |     0.040 |
|  8 | 0.808 | 0.823 | Muse Spark 1.3             | Meta        | openrouter | $5.43 |    — |      — |   121 | 1.0M |     0.559 |      0.136 |    0.096 |     0.032 |
|  9 | 0.808 | 0.837 | Gemini 4 Argon             | Google      | openrouter | $10.9 |    — |      — |    32 | 1.0M |     0.574 |      0.144 |    0.101 |     0.017 |
| 10 | 0.808 | 0.810 | GLM-5.3                    | Zhipu AI    | openrouter | $1.04 |    — |      — |   112 | 1.0M |     0.547 |      0.137 |    0.094 |     0.032 |

## @vision — Image understanding: vision index dominates
eligible: 81 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |   base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.780 | 0.802 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.17 |    — |      — |    82 | 1.0M |     0.399 |     0.193 |     0.142 |     0.047 |     0.020 |
|  2 | 0.767 | 0.805 | ★ Gemini 4 Neon            | Google                    | flocta     | $5.57 | −50% |  $6.00 |    61 | 1.0M |     0.384 |     0.204 |     0.150 |     0.050 |     0.017 |
|  3 | 0.736 | 0.737 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.27 |    — |      — |   123 | 1.0M |     0.351 |     0.182 |     0.131 |     0.046 |     0.028 |
|  4 | 0.731 | 0.756 | GPT-6.1 Sol                | OpenAI                    | flocta     | $3.71 | −50% |  $4.00 |    37 | 1.1M |     0.377 |     0.187 |     0.135 |     0.045 |     0.012 |
|  5 | 0.731 | 0.756 | Kimi K3                    | Moonshot AI               | openrouter | $3.72 |    — |      — |    89 | 1.0M |     0.371 |     0.182 |     0.136 |     0.046 |     0.021 |
|  6 | 0.725 | 0.728 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |      — |    79 | 1.0M |     0.362 |     0.174 |     0.132 |     0.041 |     0.020 |
|  7 | 0.720 | 0.746 | Muse Spark 1.1             | Meta                      | openrouter | $3.71 |    — |      — |   176 | 1.0M |     0.370 |     0.176 |     0.134 |     0.040 |     0.026 |
|  8 | 0.720 | 0.783 | Claude Opus 5              | Anthropic                 | flocta     | $9.29 | −50% | $10.00 |    61 | 1.0M |     0.393 |     0.188 |     0.141 |     0.045 |     0.017 |
|  9 | 0.720 | 0.725 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.75 |    — |      — |   148 | 1.0M |     0.342 |     0.178 |     0.130 |     0.046 |     0.030 |
| 10 | 0.719 | 0.721 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.37 |    — |      — |    97 | 1.0M |     0.348 |     0.176 |     0.131 |     0.039 |     0.027 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 143 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |  base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.814 | 0.907 | ★ Gemini 4 Neon            | Google                    | flocta     | $5.57 | −50% | $6.00 |    61 | 1.0M |   0.785 |    0.098 |     0.024 |
|  2 | 0.780 | 0.842 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |     — |   121 | 1.0M |   0.707 |    0.100 |     0.034 |
|  3 | 0.767 | 0.790 | ★ Gemini 3.8 Flash         | Google                    | flocta     | $1.39 | −50% | $1.50 |    88 | 1.0M |   0.676 |    0.086 |     0.028 |
|  4 | 0.766 | 0.773 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |     — |    79 | 1.0M |   0.670 |    0.076 |     0.028 |
|  5 | 0.763 | 0.768 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.27 |    — |     — |   123 | 1.0M |   0.698 |    0.030 |     0.039 |
|  6 | 0.759 | 0.782 | Gemini 3.7 Flash           | Google                    | flocta     | $1.39 | −50% | $1.50 |    81 | 1.0M |   0.659 |    0.096 |     0.027 |
|  7 | 0.759 | 0.772 | Beam 1.0                   | Reflection AI             | openrouter | $0.81 |    — |     — |   360 | 1.0M |   0.631 |    0.096 |     0.044 |
|  8 | 0.750 | 0.873 | Gemini 4 Carbon            | Google                    | openrouter | $7.43 |    — |     — |    36 | 1.0M |   0.764 |    0.092 |     0.018 |
|  9 | 0.748 | 0.757 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.55 |    — |     — |   112 | 1.0M |   0.693 |    0.030 |     0.034 |
| 10 | 0.746 | 0.799 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.17 |    — |     — |    82 | 1.0M |   0.740 |    0.030 |     0.029 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 143 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.857 | 0.879 | ★ DeepSeek-V4.1-Flash    | DeepSeek                  | openrouter | $0.52 |    — |    — |   148 | 1.0M |      0.398 |     0.368 |      0.112 |
|  2 | 0.851 | 0.873 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   123 | 1.0M |      0.385 |     0.376 |      0.113 |
|  3 | 0.838 | 0.856 | ★ Beam 1.0               | Reflection AI             | openrouter | $0.44 |    — |    — |   360 | 1.0M |      0.415 |     0.340 |      0.101 |
|  4 | 0.826 | 0.848 | Qwen3.8-27B              | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    93 | 262k |      0.415 |     0.340 |      0.093 |
|  5 | 0.826 | 0.844 | Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.45 |    — |    — |   138 | 256k |      0.376 |     0.360 |      0.108 |
|  6 | 0.823 | 0.829 | ★ MiniMax M3.1 Flash     | MiniMax                   | openrouter | $0.13 |    — |    — |    89 | 1.0M |      0.358 |     0.362 |      0.108 |
|  7 | 0.812 | 0.822 | GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.26 |    — |    — |    97 | 1.0M |      0.362 |     0.364 |      0.096 |
|  8 | 0.798 | 0.807 | MiMo-V2.6-Flash          | Xiaomi                    | openrouter | $0.23 |    — |    — |    67 | 1.0M |      0.365 |     0.342 |      0.100 |
|  9 | 0.796 | 0.832 | GLM-5.3                  | Zhipu AI                  | openrouter | $0.88 |    — |    — |   112 | 1.0M |      0.348 |     0.373 |      0.111 |
| 10 | 0.768 | 0.812 | GLM-5.2                  | Zhipu AI                  | openrouter | $1.07 |    — |    — |   120 | 1.0M |      0.368 |     0.344 |      0.100 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 143 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.898 | 0.915 | ★ DeepSeek-V4.1-Flash    | DeepSeek                  | openrouter | $0.52 |    — |    — |   148 | 1.0M |      0.559 |     0.356 |
|  2 | 0.898 | 0.912 | ★ Beam 1.0               | Reflection AI             | openrouter | $0.44 |    — |    — |   360 | 1.0M |      0.583 |     0.329 |
|  3 | 0.895 | 0.913 | Qwen3.8-27B              | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    93 | 262k |      0.583 |     0.329 |
|  4 | 0.886 | 0.903 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   123 | 1.0M |      0.540 |     0.363 |
|  5 | 0.861 | 0.876 | Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.45 |    — |    — |   138 | 256k |      0.528 |     0.348 |
|  6 | 0.852 | 0.861 | ★ GLM-5.3-Flash          | Zhipu AI                  | openrouter | $0.26 |    — |    — |    97 | 1.0M |      0.509 |     0.352 |
|  7 | 0.848 | 0.853 | ★ MiniMax M3.1 Flash     | MiniMax                   | openrouter | $0.13 |    — |    — |    89 | 1.0M |      0.502 |     0.351 |
|  8 | 0.836 | 0.843 | MiMo-V2.6-Flash          | Xiaomi                    | openrouter | $0.23 |    — |    — |    67 | 1.0M |      0.512 |     0.331 |
|  9 | 0.824 | 0.833 | GPT OSS 120B             | OpenAI                    | openrouter | $0.26 |    — |    — |    79 | 131k |      0.583 |     0.250 |
| 10 | 0.821 | 0.850 | GLM-5.3                  | Zhipu AI                  | openrouter | $0.88 |    — |    — |   112 | 1.0M |      0.489 |     0.361 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 143 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc |  base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.776 | 0.818 | ★ Gemini 4 Neon            | Google                | flocta     | $5.57 | −50% | $6.00 |    61 | 1.0M |    0.244 |      0.149 |      0.146 |     0.248 |     0.030 |
|  2 | 0.749 | 0.751 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.27 |    — |     — |   123 | 1.0M |    0.215 |      0.131 |      0.135 |     0.221 |     0.051 |
|  3 | 0.743 | 0.748 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |     — |   148 | 1.0M |    0.210 |      0.133 |      0.134 |     0.216 |     0.055 |
|  4 | 0.741 | 0.764 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.17 |    — |     — |    82 | 1.0M |    0.224 |      0.130 |      0.139 |     0.234 |     0.038 |
|  5 | 0.737 | 0.765 | ★ GPT-6.2 Sol              | OpenAI                | flocta     | $3.71 | −50% | $4.00 |    58 | 1.1M |    0.224 |      0.136 |      0.143 |     0.232 |     0.030 |
|  6 | 0.730 | 0.785 | Gemini 4 Carbon            | Google                | openrouter | $7.43 |    — |     — |    36 | 1.0M |    0.236 |      0.137 |      0.148 |     0.241 |     0.023 |
|  7 | 0.727 | 0.731 | GLM-5.3                    | Zhipu AI              | openrouter | $0.55 |    — |     — |   112 | 1.0M |    0.206 |      0.129 |      0.133 |     0.219 |     0.044 |
|  8 | 0.716 | 0.718 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.24 |    — |     — |    89 | 1.0M |    0.203 |      0.123 |      0.130 |     0.213 |     0.049 |
|  9 | 0.710 | 0.737 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |     — |   121 | 1.0M |    0.210 |      0.128 |      0.132 |     0.224 |     0.044 |
| 10 | 0.709 | 0.712 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.44 |    — |     — |   138 | 256k |    0.197 |      0.125 |      0.129 |     0.211 |     0.050 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 143 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |  base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.808 | 0.878 | ★ Gemini 4 Neon            | Google                    | flocta     | $5.57 | −50% | $6.00 |    61 | 1.0M |     0.729 |    0.079 |      0.069 |
|  2 | 0.792 | 0.838 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |     — |   121 | 1.0M |     0.657 |    0.081 |      0.100 |
|  3 | 0.786 | 0.789 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.27 |    — |     — |   123 | 1.0M |     0.648 |    0.024 |      0.116 |
|  4 | 0.785 | 0.796 | ★ Beam 1.0                 | Reflection AI             | openrouter | $0.81 |    — |     — |   360 | 1.0M |     0.587 |    0.078 |      0.131 |
|  5 | 0.776 | 0.785 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.75 |    — |     — |   148 | 1.0M |     0.635 |    0.024 |      0.126 |
|  6 | 0.764 | 0.781 | Gemini 3.8 Flash           | Google                    | flocta     | $1.39 | −50% | $1.50 |    88 | 1.0M |     0.628 |    0.069 |      0.084 |
|  7 | 0.762 | 0.778 | GLM-5.3                    | Zhipu AI                  | openrouter | $1.25 |    — |     — |   112 | 1.0M |     0.644 |    0.024 |      0.110 |
|  8 | 0.762 | 0.767 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.37 |    — |     — |    97 | 1.0M |     0.628 |    0.024 |      0.114 |
|  9 | 0.760 | 0.765 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |     — |    79 | 1.0M |     0.622 |    0.061 |      0.082 |
| 10 | 0.760 | 0.763 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.24 |    — |     — |    89 | 1.0M |     0.625 |    0.024 |      0.113 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 98 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |  base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.807 | 0.815 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |     — |   123 | 1.0M |     0.273 |     0.053 |     0.141 |      0.167 |     0.181 |    — |
|  2 | 0.788 | 0.820 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.17 |    — |     — |    82 | 1.0M |     0.290 |     0.055 |     0.160 |      0.118 |     0.198 | 1293 |
|  3 | 0.768 | 0.806 | Kimi K3                    | Moonshot AI | openrouter | $3.72 |    — |     — |    89 | 1.0M |     0.274 |     0.053 |     0.149 |      0.122 |     0.208 | 1265 |
|  4 | 0.767 | 0.805 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |     — |   121 | 1.0M |     0.277 |     0.052 |     0.127 |      0.138 |     0.211 | 1264 |
|  5 | 0.761 | 0.818 | Gemini 4 Neon              | Google      | flocta     | $5.57 | −50% | $6.00 |    61 | 1.0M |     0.307 |     0.058 |     0.154 |      0.096 |     0.204 | 1298 |
|  6 | 0.745 | 0.749 | ★ GLM-5.3-Flash            | Zhipu AI    | openrouter | $0.37 |    — |     — |    97 | 1.0M |     0.265 |     0.045 |     0.140 |      0.158 |     0.142 |    — |
|  7 | 0.736 | 0.774 | Muse Spark Open            | Meta        | openrouter | $3.71 |    — |     — |   117 | 1.0M |     0.253 |     0.048 |     0.138 |      0.150 |     0.185 |    — |
|  8 | 0.735 | 0.749 | Gemini 3.8 Flash           | Google      | flocta     | $1.39 | −50% | $1.50 |    88 | 1.0M |     0.265 |     0.048 |     0.144 |      0.116 |     0.178 | 1205 |
|  9 | 0.733 | 0.761 | Gemini 4 Hydrogen          | Google      | flocta     | $2.79 | −50% | $3.00 |   120 | 1.0M |     0.264 |     0.041 |     0.125 |      0.132 |     0.199 |    — |
| 10 | 0.728 | 0.766 | Muse Spark 1.1             | Meta        | openrouter | $3.71 |    — |     — |   176 | 1.0M |     0.264 |     0.046 |     0.148 |      0.152 |     0.155 |    — |
focus: website — coverage 141/456 (30.9%) ok; dispersion 0.993 ok; composition ok; freshness 0.0mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "flocta/vertex_ai/gemini-4-neon:medium"
  smol: "openrouter/deepseek/deepseek-v4.1-flash@together:off"
  slow: "flocta/vertex_ai/gemini-4-neon:high"
  vision: "openrouter/moonshotai/kimi-k3.1-pro@relace/fp4:low"
  plan: "flocta/vertex_ai/gemini-4-neon:medium"
  commit: "openrouter/deepseek/deepseek-v4.1-flash@together:off"
  tiny: "openrouter/deepseek/deepseek-v4.1-flash@together:off"
  task: "flocta/vertex_ai/gemini-4-neon:medium"
  advisor: "flocta/vertex_ai/gemini-4-neon:medium"
  designer: "openrouter/deepseek/deepseek-v4.1-flash-1017@coreweave/fp8:low"
