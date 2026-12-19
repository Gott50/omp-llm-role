llm-stats.com best-fit ranking per omp model role — 474 models, 2026-12-19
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
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 153/474, priced 153; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 146 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc | base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.804 | 0.866 | ★ Gemini 4 Neon            | Google      | openrouter | $11.1 |    — |    — |    77 | 1.0M |     0.527 |      0.143 |    0.100 |      0.076 |     0.021 |
|  2 | 0.800 | 0.817 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.11 |    — |    — |   114 | 1.0M |     0.499 |      0.134 |    0.091 |      0.067 |     0.026 |
|  3 | 0.782 | 0.784 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.46 |    — |    — |   141 | 1.0M |     0.471 |      0.129 |    0.087 |      0.067 |     0.031 |
|  4 | 0.780 | 0.785 | ★ ERNIE 5.5 Flash Preview  | Baidu       | openrouter | $0.91 |    — |    — |   159 | 1.0M |     0.478 |      0.125 |    0.088 |      0.068 |     0.026 |
|  5 | 0.771 | 0.775 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $0.75 |    — |    — |   162 | 1.0M |     0.462 |      0.129 |    0.085 |      0.068 |     0.032 |
|  6 | 0.767 | 0.808 | GPT-6.2 Sol                | OpenAI      | openrouter | $7.43 |    — |    — |    66 | 1.1M |     0.494 |      0.137 |    0.091 |      0.070 |     0.018 |
|  7 | 0.764 | 0.768 | GLM-5.3                    | Zhipu AI    | openrouter | $0.69 |    — |    — |   102 | 1.0M |     0.467 |      0.127 |    0.083 |      0.066 |     0.024 |
|  8 | 0.759 | 0.779 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |    — |   108 | 1.0M |     0.477 |      0.127 |    0.085 |      0.066 |     0.023 |
|  9 | 0.758 | 0.840 | Gemini 4 Carbon            | Google      | openrouter | $14.9 |    — |    — |    43 | 1.0M |     0.514 |      0.144 |    0.096 |      0.070 |     0.016 |
| 10 | 0.756 | 0.777 | Kimi K3                    | Moonshot AI | openrouter | $3.72 |    — |    — |   121 | 1.0M |     0.472 |      0.130 |    0.084 |      0.066 |     0.025 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 146 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.831 | 0.853 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   141 | 1.0M |    0.400 |     0.246 |      0.117 |      0.090 |
|  2 | 0.828 | 0.850 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.52 |    — |    — |   162 | 1.0M |    0.400 |     0.241 |      0.117 |      0.092 |
|  3 | 0.819 | 0.840 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.52 |    — |    — |   236 | 256k |    0.400 |     0.237 |      0.118 |      0.086 |
|  4 | 0.808 | 0.823 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.36 |    — |    — |   124 | 1.0M |    0.399 |     0.238 |      0.099 |      0.087 |
|  5 | 0.791 | 0.809 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   188 | 1.0M |    0.400 |     0.222 |      0.106 |      0.081 |
|  6 | 0.782 | 0.798 | MiMo-V2.6-Flash            | Xiaomi                    | openrouter | $0.39 |    — |    — |   103 | 1.0M |    0.387 |     0.224 |      0.103 |      0.084 |
|  7 | 0.774 | 0.781 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.17 |    — |    — |   127 | 1.0M |    0.346 |     0.237 |      0.113 |      0.085 |
|  8 | 0.771 | 0.776 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    88 | 1.0M |    0.400 |     0.209 |      0.097 |      0.070 |
|  9 | 0.770 | 0.776 | Qwen4-35B-A3B              | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   138 | 983k |    0.400 |     0.215 |      0.090 |      0.071 |
| 10 | 0.765 | 0.787 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |   114 | 262k |    0.400 |     0.222 |      0.093 |      0.072 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 146 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc | base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.843 | 0.886 | ★ Gemini 4 Neon            | Google      | openrouter | $16.3 |    — |    — |    77 | 1.0M |     0.608 |      0.143 |    0.108 |     0.027 |
|  2 | 0.827 | 0.842 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $5.92 |    — |    — |   114 | 1.0M |     0.575 |      0.134 |    0.099 |     0.034 |
|  3 | 0.806 | 0.863 | Gemini 4 Carbon            | Google      | openrouter | $21.7 |    — |    — |    43 | 1.0M |     0.593 |      0.144 |    0.104 |     0.022 |
|  4 | 0.805 | 0.808 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.87 |    — |    — |   141 | 1.0M |     0.543 |      0.129 |    0.094 |     0.041 |
|  5 | 0.803 | 0.806 | ERNIE 5.5 Flash Preview    | Baidu       | openrouter | $1.34 |    — |    — |   159 | 1.0M |     0.552 |      0.125 |    0.095 |     0.034 |
|  6 | 0.800 | 0.828 | GPT-6.2 Sol                | OpenAI      | openrouter | $10.9 |    — |    — |    66 | 1.1M |     0.570 |      0.137 |    0.098 |     0.023 |
|  7 | 0.792 | 0.796 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $1.42 |    — |    — |   162 | 1.0M |     0.533 |      0.129 |    0.092 |     0.042 |
|  8 | 0.787 | 0.802 | Muse Spark 1.3             | Meta        | openrouter | $5.43 |    — |    — |   108 | 1.0M |     0.551 |      0.127 |    0.092 |     0.031 |
|  9 | 0.785 | 0.789 | GLM-5.3                    | Zhipu AI    | openrouter | $1.31 |    — |    — |   102 | 1.0M |     0.539 |      0.127 |    0.090 |     0.032 |
| 10 | 0.780 | 0.799 | Kimi K3                    | Moonshot AI | openrouter | $7.08 |    — |    — |   121 | 1.0M |     0.545 |      0.130 |    0.091 |     0.033 |

## @vision — Image understanding: vision index dominates
eligible: 83 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.778 | 0.799 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.11 |    — |    — |   114 | 1.0M |     0.398 |     0.190 |     0.141 |     0.044 |     0.025 |
|  2 | 0.731 | 0.734 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.46 |    — |    — |   141 | 1.0M |     0.351 |     0.179 |     0.130 |     0.043 |     0.031 |
|  3 | 0.727 | 0.753 | Kimi K3                    | Moonshot AI               | openrouter | $3.72 |    — |    — |   121 | 1.0M |     0.371 |     0.180 |     0.135 |     0.043 |     0.024 |
|  4 | 0.718 | 0.794 | Gemini 4 Neon              | Google                    | openrouter | $11.1 |    — |    — |    77 | 1.0M |     0.378 |     0.200 |     0.149 |     0.047 |     0.020 |
|  5 | 0.716 | 0.719 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.51 |    — |    — |   124 | 1.0M |     0.349 |     0.174 |     0.130 |     0.036 |     0.031 |
|  6 | 0.716 | 0.719 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    58 | 1.0M |     0.361 |     0.171 |     0.131 |     0.037 |     0.018 |
|  7 | 0.715 | 0.718 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   162 | 1.0M |     0.342 |     0.176 |     0.129 |     0.043 |     0.029 |
|  8 | 0.711 | 0.736 | Muse Spark 1.1             | Meta                      | openrouter | $3.71 |    — |    — |   152 | 1.0M |     0.370 |     0.172 |     0.133 |     0.037 |     0.025 |
|  9 | 0.705 | 0.756 | GPT-6.1 Sol                | OpenAI                    | openrouter | $7.43 |    — |    — |    44 | 1.1M |     0.378 |     0.186 |     0.134 |     0.042 |     0.016 |
| 10 | 0.704 | 0.710 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.96 |    — |    — |   236 | 256k |     0.332 |     0.173 |     0.131 |     0.043 |     0.031 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 146 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.768 | 0.830 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |    — |   108 | 1.0M |   0.698 |    0.100 |     0.033 |
|  2 | 0.754 | 0.762 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.46 |    — |    — |   141 | 1.0M |   0.688 |    0.030 |     0.043 |
|  3 | 0.752 | 0.759 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    58 | 1.0M |   0.658 |    0.075 |     0.026 |
|  4 | 0.750 | 0.765 | ★ ERNIE 5.5 Flash Preview  | Baidu                     | openrouter | $0.91 |    — |    — |   159 | 1.0M |   0.699 |    0.030 |     0.036 |
|  5 | 0.749 | 0.763 | ★ Beam 1.0                 | Reflection AI             | openrouter | $0.83 |    — |    — |   188 | 1.0M |   0.622 |    0.096 |     0.044 |
|  6 | 0.743 | 0.795 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.11 |    — |    — |   114 | 1.0M |   0.729 |    0.030 |     0.036 |
|  7 | 0.740 | 0.746 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   162 | 1.0M |   0.675 |    0.030 |     0.041 |
|  8 | 0.736 | 0.746 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.57 |    — |    — |   102 | 1.0M |   0.683 |    0.030 |     0.033 |
|  9 | 0.734 | 0.739 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.33 |    — |    — |   124 | 1.0M |   0.666 |    0.030 |     0.042 |
| 10 | 0.731 | 0.777 | ★ Gemini 3.8 Flash         | Google                    | openrouter | $2.79 |    — |    — |    76 | 1.0M |   0.665 |    0.084 |     0.028 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 146 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.869 | 0.891 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   141 | 1.0M |      0.415 |     0.370 |      0.105 |
|  2 | 0.862 | 0.883 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.52 |    — |    — |   162 | 1.0M |      0.415 |     0.363 |      0.105 |
|  3 | 0.857 | 0.878 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.52 |    — |    — |   236 | 256k |      0.415 |     0.357 |      0.105 |
|  4 | 0.848 | 0.862 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.36 |    — |    — |   124 | 1.0M |      0.415 |     0.359 |      0.089 |
|  5 | 0.827 | 0.845 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   188 | 1.0M |      0.415 |     0.335 |      0.095 |
|  6 | 0.816 | 0.832 | MiMo-V2.6-Flash            | Xiaomi                    | openrouter | $0.39 |    — |    — |   103 | 1.0M |      0.402 |     0.337 |      0.092 |
|  7 | 0.815 | 0.820 | ★ Qwen4-35B-A3B            | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   138 | 983k |      0.415 |     0.324 |      0.081 |
|  8 | 0.812 | 0.817 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    88 | 1.0M |      0.415 |     0.315 |      0.087 |
|  9 | 0.812 | 0.834 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |   114 | 262k |      0.415 |     0.335 |      0.084 |
| 10 | 0.812 | 0.819 | MiniMax M3.1 Flash         | MiniMax                   | openrouter | $0.17 |    — |    — |   127 | 1.0M |      0.360 |     0.358 |      0.101 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 146 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.924 | 0.942 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   141 | 1.0M |      0.583 |     0.358 |
|  2 | 0.917 | 0.929 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.36 |    — |    — |   124 | 1.0M |      0.582 |     0.347 |
|  3 | 0.917 | 0.935 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.52 |    — |    — |   162 | 1.0M |      0.583 |     0.351 |
|  4 | 0.911 | 0.929 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.52 |    — |    — |   236 | 256k |      0.583 |     0.345 |
|  5 | 0.909 | 0.914 | ★ Muse Ember 1.1           | Meta                      | openrouter | $0.14 |    — |    — |   245 | 1.0M |      0.580 |     0.334 |
|  6 | 0.893 | 0.908 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   188 | 1.0M |      0.583 |     0.324 |
|  7 | 0.892 | 0.897 | ★ Qwen4-35B-A3B            | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   138 | 983k |      0.583 |     0.313 |
|  8 | 0.889 | 0.907 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |   114 | 262k |      0.583 |     0.324 |
|  9 | 0.883 | 0.888 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    88 | 1.0M |      0.583 |     0.304 |
| 10 | 0.878 | 0.891 | MiMo-V2.6-Flash            | Xiaomi                    | openrouter | $0.39 |    — |    — |   103 | 1.0M |      0.564 |     0.326 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 146 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.732 | 0.736 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.46 |    — |    — |   141 | 1.0M |    0.206 |      0.131 |      0.125 |     0.217 |     0.056 |
|  2 | 0.732 | 0.755 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.11 |    — |    — |   114 | 1.0M |    0.215 |      0.133 |      0.130 |     0.230 |     0.046 |
|  3 | 0.726 | 0.731 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   162 | 1.0M |    0.202 |      0.134 |      0.125 |     0.213 |     0.057 |
|  4 | 0.723 | 0.730 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   159 | 1.0M |    0.207 |      0.134 |      0.122 |     0.221 |     0.047 |
|  5 | 0.721 | 0.805 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    77 | 1.0M |    0.236 |      0.149 |      0.139 |     0.243 |     0.037 |
|  6 | 0.705 | 0.710 | GLM-5.3                    | Zhipu AI              | openrouter | $0.69 |    — |    — |   102 | 1.0M |    0.197 |      0.130 |      0.124 |     0.216 |     0.044 |
|  7 | 0.701 | 0.709 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   236 | 256k |    0.191 |      0.125 |      0.126 |     0.210 |     0.057 |
|  8 | 0.697 | 0.699 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   127 | 1.0M |    0.196 |      0.123 |      0.121 |     0.210 |     0.050 |
|  9 | 0.691 | 0.719 | Kimi K3                    | Moonshot AI           | openrouter | $3.72 |    — |    — |   121 | 1.0M |    0.199 |      0.130 |      0.126 |     0.218 |     0.045 |
| 10 | 0.690 | 0.718 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   108 | 1.0M |    0.202 |      0.130 |      0.124 |     0.221 |     0.042 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 146 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.786 | 0.792 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.46 |    — |    — |   141 | 1.0M |     0.639 |    0.024 |      0.128 |
|  2 | 0.779 | 0.825 | ★ Muse Spark 1.3           | Meta                  | openrouter | $3.71 |    — |    — |   108 | 1.0M |     0.649 |    0.080 |      0.096 |
|  3 | 0.777 | 0.787 | Beam 1.0                   | Reflection AI         | openrouter | $0.83 |    — |    — |   188 | 1.0M |     0.578 |    0.078 |      0.131 |
|  4 | 0.773 | 0.782 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   162 | 1.0M |     0.627 |    0.024 |      0.131 |
|  5 | 0.769 | 0.780 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   159 | 1.0M |     0.649 |    0.024 |      0.107 |
|  6 | 0.769 | 0.808 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.11 |    — |    — |   114 | 1.0M |     0.677 |    0.024 |      0.106 |
|  7 | 0.768 | 0.775 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.51 |    — |    — |   124 | 1.0M |     0.619 |    0.024 |      0.131 |
|  8 | 0.760 | 0.772 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   236 | 256k |     0.616 |    0.024 |      0.131 |
|  9 | 0.751 | 0.755 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   127 | 1.0M |     0.617 |    0.024 |      0.114 |
| 10 | 0.750 | 0.758 | GLM-5.3                    | Zhipu AI              | openrouter | $0.69 |    — |    — |   102 | 1.0M |     0.634 |    0.024 |      0.099 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 103 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.819 | 0.829 | ★ Inkling 2 Small          | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   236 | 256k |     0.260 |     0.050 |     0.133 |      0.181 |     0.206 |    — |
|  2 | 0.808 | 0.840 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.11 |    — |    — |   114 | 1.0M |     0.285 |     0.051 |     0.160 |      0.146 |     0.197 | 1284 |
|  3 | 0.804 | 0.812 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.75 |    — |    — |   141 | 1.0M |     0.269 |     0.049 |     0.141 |      0.181 |     0.172 |    — |
|  4 | 0.793 | 0.801 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   162 | 1.0M |     0.264 |     0.049 |     0.137 |      0.181 |     0.170 |    — |
|  5 | 0.779 | 0.817 | Kimi K3                    | Moonshot AI           | openrouter | $3.72 |    — |    — |   121 | 1.0M |     0.270 |     0.049 |     0.148 |      0.141 |     0.208 | 1260 |
|  6 | 0.763 | 0.765 | ★ Muse Ember 1.1           | Meta                  | openrouter | $0.26 |    — |    — |   245 | 1.0M |     0.251 |         — |     0.123 |      0.180 |     0.212 |    — |
|  7 | 0.760 | 0.798 | Muse Spark Open            | Meta                  | openrouter | $3.71 |    — |    — |   178 | 1.0M |     0.248 |     0.044 |     0.138 |      0.181 |     0.186 |    — |
|  8 | 0.755 | 0.760 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.51 |    — |    — |   124 | 1.0M |     0.261 |     0.042 |     0.140 |      0.180 |     0.137 |    — |
|  9 | 0.751 | 0.789 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   108 | 1.0M |     0.273 |     0.049 |     0.125 |      0.133 |     0.209 | 1256 |
| 10 | 0.739 | 0.777 | MiMo-V2.6-Pro              | Xiaomi                | openrouter | $3.68 |    — |    — |    59 | 1.0M |     0.260 |     0.048 |     0.129 |      0.148 |     0.192 |    — |
focus: website — coverage 151/474 (31.9%) ok; dispersion 0.993 ok; composition ok; freshness 0.0mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "openrouter/moonshotai/kimi-k3.1-pro@wafer/us:low"
  smol: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  slow: "openrouter/moonshotai/kimi-k3.1-pro@wafer/us:high"
  vision: "openrouter/moonshotai/kimi-k3.1-pro@wafer/us:low"
  plan: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:low"
  commit: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  tiny: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  task: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:low"
  advisor: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:low"
  designer: "openrouter/thinkingmachines/inkling-2-small@cerebras/fp16:medium"
