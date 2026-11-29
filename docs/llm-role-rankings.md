llm-stats.com best-fit ranking per omp model role — 456 models, 2026-11-29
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

|  # | value |     q | model                      | org         | prov       |   $/M | disc | base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.826 | 0.888 | ★ Gemini 4 Neon            | Google      | openrouter | $11.1 |    — |    — |    73 | 1.0M |     0.537 |      0.151 |    0.103 |      0.076 |     0.021 |
|  2 | 0.819 | 0.861 | ★ Gemini 4 Carbon          | Google      | openrouter | $7.43 |    — |    — |    41 | 1.0M |     0.523 |      0.153 |    0.100 |      0.070 |     0.016 |
|  3 | 0.813 | 0.832 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.41 |    — |    — |    92 | 1.0M |     0.506 |      0.143 |    0.094 |      0.066 |     0.022 |
|  4 | 0.802 | 0.804 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.45 |    — |    — |   142 | 1.0M |     0.477 |      0.139 |    0.091 |      0.066 |     0.031 |
|  5 | 0.796 | 0.837 | GPT-6.2 Sol                | OpenAI      | openrouter | $7.43 |    — |    — |    76 | 1.1M |     0.503 |      0.147 |    0.095 |      0.069 |     0.023 |
|  6 | 0.790 | 0.792 | ★ DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.35 |    — |    — |   159 | 1.0M |     0.467 |      0.138 |    0.089 |      0.068 |     0.030 |
|  7 | 0.784 | 0.787 | GLM-5.3                    | Zhipu AI    | openrouter | $0.57 |    — |    — |   103 | 1.0M |     0.474 |      0.137 |    0.087 |      0.066 |     0.024 |
|  8 | 0.777 | 0.798 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |    — |   110 | 1.0M |     0.484 |      0.136 |    0.089 |      0.065 |     0.024 |
|  9 | 0.775 | 0.817 | Gemini 4 Argon             | Google      | openrouter | $7.43 |    — |    — |    41 | 1.0M |     0.497 |      0.144 |    0.094 |      0.068 |     0.014 |
| 10 | 0.772 | 0.792 | Kimi K3                    | Moonshot AI | openrouter | $3.72 |    — |    — |    88 | 1.0M |     0.479 |      0.139 |    0.088 |      0.066 |     0.021 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 143 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.843 | 0.856 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.32 |    — |    — |   142 | 1.0M |    0.391 |     0.249 |      0.125 |      0.090 |
|  2 | 0.839 | 0.861 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.52 |    — |    — |   159 | 1.0M |    0.400 |     0.244 |      0.125 |      0.092 |
|  3 | 0.810 | 0.829 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   164 | 256k |    0.384 |     0.239 |      0.120 |      0.086 |
|  4 | 0.802 | 0.807 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.13 |    — |    — |   150 | 1.0M |    0.361 |     0.240 |      0.121 |      0.085 |
|  5 | 0.800 | 0.819 | Beam 1.0                   | Reflection AI             | openrouter | $0.47 |    — |    — |   344 | 1.0M |    0.400 |     0.225 |      0.113 |      0.081 |
|  6 | 0.783 | 0.795 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.30 |    — |    — |   108 | 1.0M |    0.360 |     0.241 |      0.107 |      0.086 |
|  7 | 0.779 | 0.801 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    91 | 262k |    0.400 |     0.226 |      0.103 |      0.072 |
|  8 | 0.778 | 0.783 | Inkling 2 Mini             | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    68 | 1.0M |    0.397 |     0.212 |      0.103 |      0.071 |
|  9 | 0.763 | 0.770 | DeepSeek-V4-Flash-0731     | DeepSeek                  | openrouter | $0.16 |    — |    — |   121 | 1.0M |    0.370 |     0.218 |      0.106 |      0.076 |
| 10 | 0.757 | 0.793 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.88 |    — |    — |   103 | 1.0M |    0.333 |     0.247 |      0.124 |      0.089 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 143 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc | base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.867 | 0.910 | ★ Gemini 4 Neon            | Google      | openrouter | $16.3 |    — |    — |    73 | 1.0M |     0.620 |      0.151 |    0.112 |     0.028 |
|  2 | 0.856 | 0.885 | ★ Gemini 4 Carbon          | Google      | openrouter | $10.9 |    — |    — |    41 | 1.0M |     0.603 |      0.153 |    0.108 |     0.021 |
|  3 | 0.842 | 0.859 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $6.49 |    — |    — |    92 | 1.0M |     0.584 |      0.143 |    0.102 |     0.029 |
|  4 | 0.832 | 0.861 | GPT-6.2 Sol                | OpenAI      | openrouter | $10.9 |    — |    — |    76 | 1.1M |     0.581 |      0.147 |    0.103 |     0.031 |
|  5 | 0.827 | 0.829 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.86 |    — |    — |   142 | 1.0M |     0.551 |      0.139 |    0.098 |     0.041 |
|  6 | 0.812 | 0.816 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $1.42 |    — |    — |   159 | 1.0M |     0.539 |      0.138 |    0.096 |     0.042 |
|  7 | 0.809 | 0.838 | Gemini 4 Argon             | Google      | openrouter | $10.9 |    — |    — |    41 | 1.0M |     0.574 |      0.144 |    0.101 |     0.018 |
|  8 | 0.808 | 0.822 | Muse Spark 1.3             | Meta        | openrouter | $5.43 |    — |    — |   110 | 1.0M |     0.559 |      0.136 |    0.096 |     0.032 |
|  9 | 0.807 | 0.813 | GLM-5.3                    | Zhipu AI    | openrouter | $2.38 |    — |    — |   103 | 1.0M |     0.547 |      0.137 |    0.094 |     0.035 |
| 10 | 0.796 | 0.815 | Kimi K3                    | Moonshot AI | openrouter | $7.08 |    — |    — |    88 | 1.0M |     0.553 |      0.139 |    0.095 |     0.028 |

## @vision — Image understanding: vision index dominates
eligible: 81 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.780 | 0.801 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.17 |    — |    — |    92 | 1.0M |     0.399 |     0.193 |     0.142 |     0.047 |     0.020 |
|  2 | 0.737 | 0.740 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.45 |    — |    — |   142 | 1.0M |     0.351 |     0.182 |     0.131 |     0.046 |     0.031 |
|  3 | 0.733 | 0.809 | ★ Gemini 4 Neon            | Google                    | openrouter | $11.1 |    — |    — |    73 | 1.0M |     0.384 |     0.204 |     0.150 |     0.050 |     0.021 |
|  4 | 0.730 | 0.756 | Kimi K3                    | Moonshot AI               | openrouter | $3.72 |    — |    — |    88 | 1.0M |     0.371 |     0.182 |     0.136 |     0.046 |     0.021 |
|  5 | 0.725 | 0.728 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    75 | 1.0M |     0.362 |     0.174 |     0.132 |     0.041 |     0.019 |
|  6 | 0.723 | 0.748 | Muse Spark 1.1             | Meta                      | openrouter | $3.71 |    — |    — |   238 | 1.0M |     0.370 |     0.176 |     0.134 |     0.040 |     0.029 |
|  7 | 0.722 | 0.724 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   159 | 1.0M |     0.342 |     0.178 |     0.130 |     0.046 |     0.029 |
|  8 | 0.720 | 0.721 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.16 |    — |    — |   108 | 1.0M |     0.348 |     0.176 |     0.131 |     0.039 |     0.027 |
|  9 | 0.712 | 0.762 | Gemini 4 Carbon            | Google                    | openrouter | $7.43 |    — |    — |    41 | 1.0M |     0.354 |     0.199 |     0.143 |     0.050 |     0.016 |
| 10 | 0.710 | 0.760 | Gemini 4 Argon             | Google                    | openrouter | $7.43 |    — |    — |    41 | 1.0M |     0.373 |     0.189 |     0.137 |     0.048 |     0.014 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 143 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.779 | 0.841 | ★ Muse Spark 1.3         | Meta                      | openrouter | $3.71 |    — |    — |   110 | 1.0M |   0.707 |    0.100 |     0.034 |
|  2 | 0.766 | 0.773 | ★ Qwen3.8 Flash          | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    75 | 1.0M |   0.670 |    0.076 |     0.027 |
|  3 | 0.764 | 0.772 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.45 |    — |    — |   142 | 1.0M |   0.698 |    0.030 |     0.043 |
|  4 | 0.757 | 0.772 | Beam 1.0                 | Reflection AI             | openrouter | $0.88 |    — |    — |   344 | 1.0M |   0.631 |    0.096 |     0.044 |
|  5 | 0.754 | 0.878 | ★ Gemini 4 Carbon        | Google                    | openrouter | $7.43 |    — |    — |    41 | 1.0M |   0.764 |    0.092 |     0.023 |
|  6 | 0.750 | 0.754 | ★ DeepSeek-V4.1-Flash    | DeepSeek                  | openrouter | $0.26 |    — |    — |   159 | 1.0M |   0.683 |    0.030 |     0.041 |
|  7 | 0.746 | 0.756 | GLM-5.3                  | Zhipu AI                  | openrouter | $0.57 |    — |    — |   103 | 1.0M |   0.693 |    0.030 |     0.033 |
|  8 | 0.746 | 0.799 | ★ Kimi K3.1 Pro          | Moonshot AI               | openrouter | $3.17 |    — |    — |    92 | 1.0M |   0.740 |    0.030 |     0.028 |
|  9 | 0.744 | 0.790 | ★ Gemini 3.8 Flash       | Google                    | openrouter | $2.79 |    — |    — |    77 | 1.0M |   0.676 |    0.086 |     0.028 |
| 10 | 0.742 | 0.743 | ★ GLM-5.3-Flash          | Zhipu AI                  | openrouter | $0.11 |    — |    — |   108 | 1.0M |   0.676 |    0.030 |     0.037 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 143 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.882 | 0.895 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.32 |    — |    — |   142 | 1.0M |      0.407 |     0.376 |      0.113 |
|  2 | 0.874 | 0.896 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.52 |    — |    — |   159 | 1.0M |      0.415 |     0.368 |      0.112 |
|  3 | 0.847 | 0.867 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   164 | 256k |      0.398 |     0.360 |      0.108 |
|  4 | 0.841 | 0.846 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.13 |    — |    — |   150 | 1.0M |      0.375 |     0.362 |      0.108 |
|  5 | 0.837 | 0.856 | Beam 1.0                   | Reflection AI             | openrouter | $0.47 |    — |    — |   344 | 1.0M |      0.415 |     0.340 |      0.101 |
|  6 | 0.826 | 0.848 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    91 | 262k |      0.415 |     0.340 |      0.093 |
|  7 | 0.822 | 0.834 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.30 |    — |    — |   108 | 1.0M |      0.374 |     0.364 |      0.096 |
|  8 | 0.819 | 0.824 | Inkling 2 Mini             | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    68 | 1.0M |      0.412 |     0.320 |      0.092 |
|  9 | 0.802 | 0.808 | DeepSeek-V4-Flash-0731     | DeepSeek                  | openrouter | $0.16 |    — |    — |   121 | 1.0M |      0.385 |     0.329 |      0.095 |
| 10 | 0.794 | 0.830 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.88 |    — |    — |   103 | 1.0M |      0.346 |     0.373 |      0.111 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 143 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.924 | 0.934 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.32 |    — |    — |   142 | 1.0M |      0.571 |     0.363 |
|  2 | 0.922 | 0.939 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.52 |    — |    — |   159 | 1.0M |      0.583 |     0.356 |
|  3 | 0.896 | 0.912 | Beam 1.0                   | Reflection AI             | openrouter | $0.47 |    — |    — |   344 | 1.0M |      0.583 |     0.329 |
|  4 | 0.895 | 0.913 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    91 | 262k |      0.583 |     0.329 |
|  5 | 0.892 | 0.908 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   164 | 256k |      0.559 |     0.348 |
|  6 | 0.883 | 0.888 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    68 | 1.0M |      0.579 |     0.309 |
|  7 | 0.873 | 0.878 | MiniMax M3.1 Flash         | MiniMax                   | openrouter | $0.13 |    — |    — |   150 | 1.0M |      0.527 |     0.351 |
|  8 | 0.868 | 0.877 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.30 |    — |    — |   108 | 1.0M |      0.525 |     0.352 |
|  9 | 0.853 | 0.858 | DeepSeek-V4-Flash-0731     | DeepSeek                  | openrouter | $0.16 |    — |    — |   121 | 1.0M |      0.540 |     0.318 |
| 10 | 0.828 | 0.895 | Muse Spark 1.1             | Meta                      | openrouter | $2.00 |    — |    — |   238 | 1.0M |      0.544 |     0.351 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 143 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.753 | 0.757 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.45 |    — |    — |   142 | 1.0M |    0.215 |      0.131 |      0.135 |     0.221 |     0.056 |
|  2 | 0.745 | 0.751 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   159 | 1.0M |    0.210 |      0.133 |      0.134 |     0.216 |     0.057 |
|  3 | 0.742 | 0.825 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    73 | 1.0M |    0.244 |      0.149 |      0.146 |     0.248 |     0.038 |
|  4 | 0.741 | 0.766 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.41 |    — |    — |    92 | 1.0M |    0.224 |      0.130 |      0.139 |     0.234 |     0.040 |
|  5 | 0.736 | 0.792 | ★ Gemini 4 Carbon          | Google                | openrouter | $7.43 |    — |    — |    41 | 1.0M |    0.236 |      0.137 |      0.148 |     0.241 |     0.029 |
|  6 | 0.725 | 0.734 | GLM-5.3                    | Zhipu AI              | openrouter | $1.25 |    — |    — |   103 | 1.0M |    0.206 |      0.129 |      0.133 |     0.219 |     0.048 |
|  7 | 0.722 | 0.777 | GPT-6.2 Sol                | OpenAI                | openrouter | $7.43 |    — |    — |    76 | 1.1M |    0.224 |      0.136 |      0.143 |     0.232 |     0.042 |
|  8 | 0.719 | 0.720 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.24 |    — |    — |   150 | 1.0M |    0.203 |      0.123 |      0.130 |     0.213 |     0.052 |
|  9 | 0.711 | 0.718 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.88 |    — |    — |   164 | 256k |    0.197 |      0.125 |      0.129 |     0.211 |     0.055 |
| 10 | 0.709 | 0.737 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   110 | 1.0M |    0.210 |      0.128 |      0.132 |     0.224 |     0.043 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 143 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.796 | 0.801 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.45 |    — |    — |   142 | 1.0M |     0.648 |    0.024 |      0.128 |
|  2 | 0.791 | 0.837 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |    — |   110 | 1.0M |     0.657 |    0.081 |      0.099 |
|  3 | 0.784 | 0.796 | Beam 1.0                   | Reflection AI             | openrouter | $0.88 |    — |    — |   344 | 1.0M |     0.587 |    0.078 |      0.131 |
|  4 | 0.781 | 0.790 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.75 |    — |    — |   159 | 1.0M |     0.635 |    0.024 |      0.131 |
|  5 | 0.765 | 0.771 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.42 |    — |    — |   108 | 1.0M |     0.628 |    0.024 |      0.118 |
|  6 | 0.765 | 0.768 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.24 |    — |    — |   150 | 1.0M |     0.625 |    0.024 |      0.118 |
|  7 | 0.762 | 0.777 | GLM-5.3                    | Zhipu AI                  | openrouter | $1.25 |    — |    — |   103 | 1.0M |     0.644 |    0.024 |      0.109 |
|  8 | 0.761 | 0.772 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.88 |    — |    — |   164 | 256k |     0.622 |    0.024 |      0.126 |
|  9 | 0.760 | 0.803 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.41 |    — |    — |    92 | 1.0M |     0.687 |    0.024 |      0.091 |
| 10 | 0.759 | 0.764 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    75 | 1.0M |     0.622 |    0.061 |      0.081 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 98 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.820 | 0.824 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.45 |    — |    — |   142 | 1.0M |     0.273 |     0.053 |     0.141 |      0.177 |     0.181 |    — |
|  2 | 0.792 | 0.827 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.41 |    — |    — |    92 | 1.0M |     0.290 |     0.055 |     0.160 |      0.125 |     0.198 | 1294 |
|  3 | 0.767 | 0.805 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   110 | 1.0M |     0.277 |     0.052 |     0.127 |      0.136 |     0.213 | 1265 |
|  4 | 0.765 | 0.804 | Kimi K3                    | Moonshot AI           | openrouter | $3.72 |    — |    — |    88 | 1.0M |     0.274 |     0.053 |     0.149 |      0.120 |     0.208 | 1267 |
|  5 | 0.758 | 0.796 | Muse Spark Open            | Meta                  | openrouter | $3.71 |    — |    — |   169 | 1.0M |     0.253 |     0.048 |     0.138 |      0.173 |     0.184 |    — |
|  6 | 0.750 | 0.754 | ★ GLM-5.3-Flash            | Zhipu AI              | openrouter | $0.42 |    — |    — |   108 | 1.0M |     0.265 |     0.045 |     0.140 |      0.163 |     0.142 |    — |
|  7 | 0.744 | 0.782 | Muse Spark 1.1             | Meta                  | openrouter | $3.71 |    — |    — |   238 | 1.0M |     0.264 |     0.046 |     0.148 |      0.168 |     0.155 |    — |
|  8 | 0.735 | 0.737 | ★ Inkling 2 Mini           | Thinking Machines Lab | openrouter | $0.24 |    — |    — |    68 | 1.0M |     0.232 |     0.043 |     0.118 |      0.179 |     0.164 |    — |
|  9 | 0.727 | 0.841 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    73 | 1.0M |     0.307 |     0.058 |     0.154 |      0.120 |     0.202 | 1299 |
| 10 | 0.720 | 0.749 | Gemini 3.8 Flash           | Google                | openrouter | $2.79 |    — |    — |    77 | 1.0M |     0.265 |     0.048 |     0.144 |      0.115 |     0.178 | 1206 |
focus: website — coverage 141/456 (30.9%) ok; dispersion 0.993 ok; composition ok; freshness 0.0mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "openrouter/moonshotai/kimi-k3.1-pro@wafer/us:low"
  smol: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  slow: "openrouter/moonshotai/kimi-k3.1-pro@wafer/us:high"
  vision: "openrouter/moonshotai/kimi-k3.1-pro@relace/fp4:low"
  plan: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:low"
  commit: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  tiny: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  task: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:low"
  advisor: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:low"
  designer: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:low"
