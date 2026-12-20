llm-stats.com best-fit ranking per omp model role — 474 models, 2026-12-20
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

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.803 | 0.865 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    80 | 1.0M |     0.527 |      0.143 |    0.100 |      0.076 |     0.020 |
|  2 | 0.800 | 0.817 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.11 |    — |    — |   118 | 1.0M |     0.499 |      0.134 |    0.091 |      0.067 |     0.026 |
|  3 | 0.782 | 0.784 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.40 |    — |    — |   134 | 1.0M |     0.471 |      0.129 |    0.087 |      0.067 |     0.031 |
|  4 | 0.779 | 0.784 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   144 | 1.0M |     0.478 |      0.125 |    0.088 |      0.068 |     0.025 |
|  5 | 0.771 | 0.775 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   164 | 1.0M |     0.462 |      0.129 |    0.085 |      0.068 |     0.032 |
|  6 | 0.767 | 0.809 | GPT-6.2 Sol                | OpenAI                | openrouter | $7.43 |    — |    — |    66 | 1.1M |     0.494 |      0.137 |    0.091 |      0.070 |     0.018 |
|  7 | 0.766 | 0.786 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   172 | 1.0M |     0.477 |      0.127 |    0.085 |      0.066 |     0.030 |
|  8 | 0.761 | 0.764 | GLM-5.3                    | Zhipu AI              | openrouter | $0.57 |    — |    — |    78 | 1.0M |     0.467 |      0.127 |    0.083 |      0.066 |     0.020 |
|  9 | 0.759 | 0.842 | Gemini 4 Carbon            | Google                | openrouter | $14.9 |    — |    — |    49 | 1.0M |     0.514 |      0.144 |    0.096 |      0.070 |     0.017 |
| 10 | 0.754 | 0.759 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.88 |    — |    — |   236 | 256k |     0.454 |      0.130 |    0.081 |      0.063 |     0.032 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 146 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.831 | 0.853 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   134 | 1.0M |    0.400 |     0.246 |      0.117 |      0.090 |
|  2 | 0.828 | 0.850 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.52 |    — |    — |   164 | 1.0M |    0.400 |     0.241 |      0.117 |      0.092 |
|  3 | 0.827 | 0.834 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.17 |    — |    — |   170 | 1.0M |    0.399 |     0.237 |      0.113 |      0.085 |
|  4 | 0.821 | 0.840 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   236 | 256k |    0.400 |     0.237 |      0.118 |      0.086 |
|  5 | 0.791 | 0.809 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   202 | 1.0M |    0.400 |     0.222 |      0.106 |      0.081 |
|  6 | 0.775 | 0.783 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.18 |    — |    — |   116 | 1.0M |    0.359 |     0.238 |      0.099 |      0.087 |
|  7 | 0.771 | 0.776 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |   109 | 1.0M |    0.400 |     0.209 |      0.097 |      0.070 |
|  8 | 0.766 | 0.783 | MiniMax M3                 | MiniMax                   | openrouter | $0.41 |    — |    — |   186 | 1.0M |    0.400 |     0.213 |      0.100 |      0.070 |
|  9 | 0.755 | 0.760 | ★ Qwen4-35B-A3B            | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   129 | 983k |    0.384 |     0.215 |      0.090 |      0.071 |
| 10 | 0.753 | 0.834 | Muse Spark 1.3             | Meta                      | openrouter | $2.00 |    — |    — |   172 | 1.0M |    0.380 |     0.249 |      0.115 |      0.090 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 146 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc | base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.843 | 0.886 | ★ Gemini 4 Neon            | Google      | openrouter | $16.3 |    — |    — |    80 | 1.0M |     0.608 |      0.143 |    0.108 |     0.027 |
|  2 | 0.827 | 0.843 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $5.92 |    — |    — |   118 | 1.0M |     0.575 |      0.134 |    0.099 |     0.034 |
|  3 | 0.807 | 0.865 | Gemini 4 Carbon            | Google      | openrouter | $21.7 |    — |    — |    49 | 1.0M |     0.593 |      0.144 |    0.104 |     0.023 |
|  4 | 0.805 | 0.807 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |    — |   134 | 1.0M |     0.543 |      0.129 |    0.094 |     0.041 |
|  5 | 0.801 | 0.805 | ERNIE 5.5 Flash Preview    | Baidu       | openrouter | $1.34 |    — |    — |   144 | 1.0M |     0.552 |      0.125 |    0.095 |     0.033 |
|  6 | 0.800 | 0.829 | GPT-6.2 Sol                | OpenAI      | openrouter | $10.9 |    — |    — |    66 | 1.1M |     0.570 |      0.137 |    0.098 |     0.024 |
|  7 | 0.796 | 0.811 | ★ Muse Spark 1.3           | Meta        | openrouter | $5.43 |    — |    — |   172 | 1.0M |     0.551 |      0.127 |    0.092 |     0.040 |
|  8 | 0.792 | 0.796 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $1.42 |    — |    — |   164 | 1.0M |     0.533 |      0.129 |    0.092 |     0.042 |
|  9 | 0.782 | 0.788 | GLM-5.3                    | Zhipu AI    | openrouter | $2.35 |    — |    — |    78 | 1.0M |     0.539 |      0.127 |    0.090 |     0.031 |
| 10 | 0.780 | 0.781 | ★ MiniMax M3.1 Flash       | MiniMax     | openrouter | $0.46 |    — |    — |   170 | 1.0M |     0.524 |      0.125 |    0.090 |     0.042 |

## @vision — Image understanding: vision index dominates
eligible: 83 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.778 | 0.800 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.11 |    — |    — |   118 | 1.0M |     0.398 |     0.190 |     0.141 |     0.044 |     0.026 |
|  2 | 0.731 | 0.734 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.40 |    — |    — |   134 | 1.0M |     0.351 |     0.179 |     0.130 |     0.043 |     0.030 |
|  3 | 0.721 | 0.746 | Kimi K3                    | Moonshot AI               | openrouter | $3.72 |    — |    — |    77 | 1.0M |     0.371 |     0.180 |     0.135 |     0.043 |     0.018 |
|  4 | 0.718 | 0.794 | Gemini 4 Neon              | Google                    | openrouter | $11.1 |    — |    — |    80 | 1.0M |     0.378 |     0.200 |     0.149 |     0.047 |     0.020 |
|  5 | 0.716 | 0.719 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    67 | 1.0M |     0.361 |     0.171 |     0.131 |     0.037 |     0.019 |
|  6 | 0.716 | 0.718 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   164 | 1.0M |     0.342 |     0.176 |     0.129 |     0.043 |     0.029 |
|  7 | 0.714 | 0.716 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.26 |    — |    — |   116 | 1.0M |     0.349 |     0.174 |     0.130 |     0.036 |     0.028 |
|  8 | 0.711 | 0.737 | Muse Spark 1.1             | Meta                      | openrouter | $3.71 |    — |    — |   157 | 1.0M |     0.370 |     0.172 |     0.133 |     0.037 |     0.025 |
|  9 | 0.706 | 0.757 | GPT-6.1 Sol                | OpenAI                    | openrouter | $7.43 |    — |    — |    48 | 1.1M |     0.378 |     0.186 |     0.134 |     0.042 |     0.017 |
| 10 | 0.704 | 0.710 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.88 |    — |    — |   236 | 256k |     0.332 |     0.173 |     0.131 |     0.043 |     0.031 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 146 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.778 | 0.840 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |    — |   172 | 1.0M |   0.698 |    0.100 |     0.042 |
|  2 | 0.755 | 0.761 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.40 |    — |    — |   134 | 1.0M |   0.688 |    0.030 |     0.043 |
|  3 | 0.753 | 0.760 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    67 | 1.0M |   0.658 |    0.075 |     0.027 |
|  4 | 0.749 | 0.763 | ★ Beam 1.0                 | Reflection AI             | openrouter | $0.83 |    — |    — |   202 | 1.0M |   0.622 |    0.096 |     0.044 |
|  5 | 0.749 | 0.764 | ★ ERNIE 5.5 Flash Preview  | Baidu                     | openrouter | $0.91 |    — |    — |   144 | 1.0M |   0.699 |    0.030 |     0.035 |
|  6 | 0.744 | 0.796 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.11 |    — |    — |   118 | 1.0M |   0.729 |    0.030 |     0.036 |
|  7 | 0.740 | 0.746 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   164 | 1.0M |   0.675 |    0.030 |     0.041 |
|  8 | 0.734 | 0.739 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.32 |    — |    — |   170 | 1.0M |   0.664 |    0.030 |     0.044 |
|  9 | 0.733 | 0.736 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.16 |    — |    — |   116 | 1.0M |   0.666 |    0.030 |     0.039 |
| 10 | 0.732 | 0.741 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.57 |    — |    — |    78 | 1.0M |   0.683 |    0.030 |     0.028 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 146 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.869 | 0.891 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   134 | 1.0M |      0.415 |     0.370 |      0.105 |
|  2 | 0.867 | 0.874 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.17 |    — |    — |   170 | 1.0M |      0.415 |     0.358 |      0.101 |
|  3 | 0.862 | 0.883 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.52 |    — |    — |   164 | 1.0M |      0.415 |     0.363 |      0.105 |
|  4 | 0.858 | 0.878 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   236 | 256k |      0.415 |     0.357 |      0.105 |
|  5 | 0.827 | 0.845 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   202 | 1.0M |      0.415 |     0.335 |      0.095 |
|  6 | 0.813 | 0.821 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.18 |    — |    — |   116 | 1.0M |      0.373 |     0.359 |      0.089 |
|  7 | 0.812 | 0.817 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |   109 | 1.0M |      0.415 |     0.315 |      0.087 |
|  8 | 0.808 | 0.825 | MiniMax M3                 | MiniMax                   | openrouter | $0.41 |    — |    — |   186 | 1.0M |      0.415 |     0.321 |      0.089 |
|  9 | 0.798 | 0.804 | ★ Qwen4-35B-A3B            | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   129 | 983k |      0.399 |     0.324 |      0.081 |
| 10 | 0.796 | 0.817 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.51 |    — |    — |    96 | 262k |      0.398 |     0.335 |      0.084 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 146 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.924 | 0.942 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   134 | 1.0M |      0.583 |     0.358 |
|  2 | 0.922 | 0.928 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.17 |    — |    — |   170 | 1.0M |      0.582 |     0.346 |
|  3 | 0.917 | 0.935 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.52 |    — |    — |   164 | 1.0M |      0.583 |     0.351 |
|  4 | 0.913 | 0.918 | ★ Muse Ember 1.1           | Meta                      | openrouter | $0.14 |    — |    — |   264 | 1.0M |      0.583 |     0.334 |
|  5 | 0.913 | 0.929 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   236 | 256k |      0.583 |     0.345 |
|  6 | 0.893 | 0.908 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   202 | 1.0M |      0.583 |     0.324 |
|  7 | 0.883 | 0.888 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |   109 | 1.0M |      0.583 |     0.304 |
|  8 | 0.880 | 0.893 | MiniMax M3                 | MiniMax                   | openrouter | $0.41 |    — |    — |   186 | 1.0M |      0.583 |     0.310 |
|  9 | 0.871 | 0.907 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $1.09 |    — |    — |    96 | 262k |      0.583 |     0.324 |
| 10 | 0.869 | 0.874 | ★ Qwen4-35B-A3B            | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   129 | 983k |      0.560 |     0.313 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 146 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.733 | 0.756 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.11 |    — |    — |   118 | 1.0M |    0.215 |      0.133 |      0.130 |     0.230 |     0.047 |
|  2 | 0.732 | 0.735 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.40 |    — |    — |   134 | 1.0M |    0.206 |      0.131 |      0.125 |     0.217 |     0.056 |
|  3 | 0.726 | 0.731 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   164 | 1.0M |    0.202 |      0.134 |      0.125 |     0.213 |     0.057 |
|  4 | 0.722 | 0.728 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   144 | 1.0M |    0.207 |      0.134 |      0.122 |     0.221 |     0.045 |
|  5 | 0.721 | 0.804 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    80 | 1.0M |    0.236 |      0.149 |      0.139 |     0.243 |     0.037 |
|  6 | 0.704 | 0.707 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   170 | 1.0M |    0.196 |      0.123 |      0.121 |     0.210 |     0.057 |
|  7 | 0.703 | 0.730 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   172 | 1.0M |    0.202 |      0.130 |      0.124 |     0.221 |     0.055 |
|  8 | 0.702 | 0.709 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.88 |    — |    — |   236 | 256k |    0.191 |      0.125 |      0.126 |     0.210 |     0.057 |
|  9 | 0.700 | 0.709 | GLM-5.3                    | Zhipu AI              | openrouter | $1.24 |    — |    — |    78 | 1.0M |    0.197 |      0.130 |      0.124 |     0.216 |     0.043 |
| 10 | 0.689 | 0.745 | GPT-6.2 Sol                | OpenAI                | openrouter | $7.43 |    — |    — |    66 | 1.1M |    0.215 |      0.137 |      0.133 |     0.228 |     0.032 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 146 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.807 | 0.854 | ★ Muse Spark 1.3           | Meta                  | openrouter | $3.71 |    — |    — |   172 | 1.0M |     0.649 |    0.080 |      0.125 |
|  2 | 0.786 | 0.791 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.40 |    — |    — |   134 | 1.0M |     0.639 |    0.024 |      0.127 |
|  3 | 0.777 | 0.787 | Beam 1.0                   | Reflection AI         | openrouter | $0.83 |    — |    — |   202 | 1.0M |     0.578 |    0.078 |      0.131 |
|  4 | 0.773 | 0.782 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   164 | 1.0M |     0.627 |    0.024 |      0.131 |
|  5 | 0.770 | 0.809 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.11 |    — |    — |   118 | 1.0M |     0.677 |    0.024 |      0.107 |
|  6 | 0.769 | 0.773 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   170 | 1.0M |     0.617 |    0.024 |      0.131 |
|  7 | 0.765 | 0.777 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   144 | 1.0M |     0.649 |    0.024 |      0.103 |
|  8 | 0.761 | 0.772 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.88 |    — |    — |   236 | 256k |     0.616 |    0.024 |      0.131 |
|  9 | 0.758 | 0.761 | ★ GLM-5.3-Flash            | Zhipu AI              | openrouter | $0.26 |    — |    — |   116 | 1.0M |     0.619 |    0.024 |      0.118 |
| 10 | 0.749 | 0.752 | ★ Muse Ember 1.1           | Meta                  | openrouter | $0.26 |    — |    — |   264 | 1.0M |     0.596 |    0.024 |      0.131 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 103 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.818 | 0.827 | ★ Inkling 2 Small          | Thinking Machines Lab | openrouter | $0.88 |    — |    — |   236 | 256k |     0.260 |     0.050 |     0.133 |      0.181 |     0.205 |    — |
|  2 | 0.810 | 0.842 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.11 |    — |    — |   118 | 1.0M |     0.285 |     0.051 |     0.160 |      0.148 |     0.197 | 1284 |
|  3 | 0.805 | 0.813 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.75 |    — |    — |   134 | 1.0M |     0.269 |     0.049 |     0.141 |      0.181 |     0.173 |    — |
|  4 | 0.795 | 0.803 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |    — |   164 | 1.0M |     0.264 |     0.049 |     0.137 |      0.181 |     0.172 |    — |
|  5 | 0.790 | 0.828 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   172 | 1.0M |     0.273 |     0.049 |     0.125 |      0.172 |     0.209 | 1256 |
|  6 | 0.764 | 0.766 | ★ Muse Ember 1.1           | Meta                  | openrouter | $0.26 |    — |    — |   264 | 1.0M |     0.251 |         — |     0.123 |      0.181 |     0.212 |    — |
|  7 | 0.755 | 0.793 | Muse Spark Open            | Meta                  | openrouter | $3.71 |    — |    — |   186 | 1.0M |     0.248 |     0.044 |     0.138 |      0.178 |     0.185 |    — |
|  8 | 0.742 | 0.780 | Kimi K3                    | Moonshot AI           | openrouter | $3.72 |    — |    — |    77 | 1.0M |     0.270 |     0.049 |     0.148 |      0.104 |     0.208 | 1260 |
|  9 | 0.739 | 0.742 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.26 |    — |    — |   116 | 1.0M |     0.261 |     0.042 |     0.140 |      0.162 |     0.137 |    — |
| 10 | 0.730 | 0.767 | MiMo-V2.6-Pro              | Xiaomi                | openrouter | $3.68 |    — |    — |    52 | 1.0M |     0.260 |     0.048 |     0.129 |      0.139 |     0.192 |    — |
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
  task: "openrouter/moonshotai/kimi-k3.1-pro@wafer/us:low"
  advisor: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:low"
  designer: "openrouter/thinkingmachines/inkling-2-small@reka:medium"
