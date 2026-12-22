llm-stats.com best-fit ranking per omp model role — 485 models, 2026-12-22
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
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 156/485, priced 156; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 149 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.787 | 0.805 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.18 |    — |    — |    75 | 1.0M |     0.494 |      0.134 |    0.091 |      0.067 |     0.019 |
|  2 | 0.783 | 0.845 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    69 | 1.0M |     0.516 |      0.137 |    0.098 |      0.076 |     0.019 |
|  3 | 0.779 | 0.782 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.40 |    — |    — |   127 | 1.0M |     0.467 |      0.129 |    0.087 |      0.067 |     0.032 |
|  4 | 0.774 | 0.779 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   129 | 1.0M |     0.474 |      0.126 |    0.087 |      0.068 |     0.024 |
|  5 | 0.769 | 0.771 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.35 |    — |    — |   160 | 1.0M |     0.458 |      0.129 |    0.085 |      0.068 |     0.030 |
|  6 | 0.758 | 0.765 | GLM-5.3                    | Zhipu AI              | openrouter | $1.24 |    — |    — |    75 | 1.0M |     0.464 |      0.128 |    0.083 |      0.066 |     0.025 |
|  7 | 0.758 | 0.789 | Gemini Helium              | Google                | openrouter | $5.57 |    — |    — |   115 | 1.0M |     0.479 |      0.123 |    0.090 |      0.072 |     0.024 |
|  8 | 0.753 | 0.795 | GPT-6.2 Sol                | OpenAI                | openrouter | $7.43 |    — |    — |    64 | 1.1M |     0.483 |      0.133 |    0.089 |      0.069 |     0.021 |
|  9 | 0.753 | 0.774 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   102 | 1.0M |     0.473 |      0.126 |    0.085 |      0.066 |     0.024 |
| 10 | 0.751 | 0.756 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   196 | 256k |     0.451 |      0.130 |    0.080 |      0.063 |     0.032 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 149 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.839 | 0.850 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.28 |    — |    — |   127 | 1.0M |    0.399 |     0.244 |      0.117 |      0.090 |
|  2 | 0.824 | 0.831 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.17 |    — |    — |   139 | 1.0M |    0.400 |     0.234 |      0.113 |      0.083 |
|  3 | 0.823 | 0.833 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.24 |    — |    — |   160 | 1.0M |    0.385 |     0.239 |      0.117 |      0.092 |
|  4 | 0.818 | 0.839 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.52 |    — |    — |   196 | 256k |    0.400 |     0.235 |      0.118 |      0.086 |
|  5 | 0.789 | 0.807 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   173 | 1.0M |    0.400 |     0.221 |      0.105 |      0.081 |
|  6 | 0.783 | 0.789 | ★ Muse Ember 1.1           | Meta                      | openrouter | $0.14 |    — |    — |   273 | 1.0M |    0.400 |     0.225 |      0.083 |      0.081 |
|  7 | 0.774 | 0.788 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.36 |    — |    — |   101 | 1.0M |    0.367 |     0.236 |      0.099 |      0.086 |
|  8 | 0.769 | 0.774 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |   106 | 1.0M |    0.400 |     0.207 |      0.097 |      0.070 |
|  9 | 0.754 | 0.760 | Qwen4-35B-A3B              | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   126 | 983k |    0.390 |     0.211 |      0.090 |      0.069 |
| 10 | 0.744 | 0.761 | MiniMax M3                 | MiniMax                   | openrouter | $0.41 |    — |    — |   151 | 1.0M |    0.381 |     0.211 |      0.100 |      0.070 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 149 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc | base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.820 | 0.863 | ★ Gemini 4 Neon            | Google      | openrouter | $16.3 |    — |    — |    69 | 1.0M |     0.595 |      0.137 |    0.106 |     0.025 |
|  2 | 0.813 | 0.831 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $6.79 |    — |    — |    75 | 1.0M |     0.570 |      0.134 |    0.098 |     0.028 |
|  3 | 0.803 | 0.805 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |    — |   127 | 1.0M |     0.539 |      0.129 |    0.094 |     0.042 |
|  4 | 0.796 | 0.799 | ERNIE 5.5 Flash Preview    | Baidu       | openrouter | $1.34 |    — |    — |   129 | 1.0M |     0.547 |      0.126 |    0.095 |     0.032 |
|  5 | 0.792 | 0.849 | Gemini 4 Carbon            | Google      | openrouter | $21.7 |    — |    — |    36 | 1.0M |     0.584 |      0.142 |    0.102 |     0.020 |
|  6 | 0.789 | 0.791 | ★ DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.67 |    — |    — |   160 | 1.0M |     0.529 |      0.129 |    0.092 |     0.040 |
|  7 | 0.786 | 0.815 | GPT-6.2 Sol                | OpenAI      | openrouter | $10.9 |    — |    — |    64 | 1.1M |     0.557 |      0.133 |    0.096 |     0.028 |
|  8 | 0.785 | 0.806 | Gemini Helium              | Google      | openrouter | $8.14 |    — |    — |   115 | 1.0M |     0.553 |      0.123 |    0.098 |     0.032 |
|  9 | 0.781 | 0.795 | Muse Spark 1.3             | Meta        | openrouter | $5.43 |    — |    — |   102 | 1.0M |     0.546 |      0.126 |    0.092 |     0.031 |
| 10 | 0.780 | 0.786 | GLM-5.3                    | Zhipu AI    | openrouter | $2.35 |    — |    — |    75 | 1.0M |     0.535 |      0.128 |    0.090 |     0.033 |

## @vision — Image understanding: vision index dominates
eligible: 83 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.765 | 0.787 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.18 |    — |    — |    75 | 1.0M |     0.395 |     0.188 |     0.140 |     0.044 |     0.019 |
|  2 | 0.727 | 0.730 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.40 |    — |    — |   127 | 1.0M |     0.349 |     0.178 |     0.129 |     0.043 |     0.031 |
|  3 | 0.720 | 0.748 | Kimi K3                    | Moonshot AI               | openrouter | $4.13 |    — |    — |   114 | 1.0M |     0.370 |     0.178 |     0.134 |     0.043 |     0.024 |
|  4 | 0.712 | 0.714 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   160 | 1.0M |     0.339 |     0.174 |     0.128 |     0.043 |     0.030 |
|  5 | 0.710 | 0.713 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    57 | 1.0M |     0.360 |     0.170 |     0.130 |     0.037 |     0.017 |
|  6 | 0.710 | 0.711 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.16 |    — |    — |   101 | 1.0M |     0.347 |     0.172 |     0.129 |     0.036 |     0.027 |
|  7 | 0.709 | 0.734 | Muse Spark 1.1             | Meta                      | openrouter | $3.71 |    — |    — |   176 | 1.0M |     0.369 |     0.171 |     0.132 |     0.036 |     0.026 |
|  8 | 0.703 | 0.754 | GPT-6.1 Sol                | OpenAI                    | openrouter | $7.43 |    — |    — |    43 | 1.1M |     0.378 |     0.184 |     0.133 |     0.042 |     0.017 |
|  9 | 0.702 | 0.709 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.96 |    — |    — |   196 | 256k |     0.332 |     0.171 |     0.131 |     0.043 |     0.031 |
| 10 | 0.693 | 0.712 | Gemini 3.8 Flash           | Google                    | openrouter | $2.79 |    — |    — |    75 | 1.0M |     0.357 |     0.172 |     0.126 |     0.038 |     0.019 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 149 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.762 | 0.824 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |    — |   102 | 1.0M |   0.691 |    0.100 |     0.033 |
|  2 | 0.751 | 0.757 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.40 |    — |    — |   127 | 1.0M |   0.683 |    0.030 |     0.044 |
|  3 | 0.745 | 0.752 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    57 | 1.0M |   0.653 |    0.075 |     0.024 |
|  4 | 0.745 | 0.758 | ★ Beam 1.0                 | Reflection AI             | openrouter | $0.83 |    — |    — |   173 | 1.0M |   0.618 |    0.096 |     0.044 |
|  5 | 0.741 | 0.757 | ERNIE 5.5 Flash Preview    | Baidu                     | openrouter | $0.91 |    — |    — |   129 | 1.0M |   0.693 |    0.030 |     0.033 |
|  6 | 0.737 | 0.743 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   160 | 1.0M |   0.670 |    0.030 |     0.043 |
|  7 | 0.728 | 0.775 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $2.86 |    — |    — |    75 | 1.0M |   0.722 |    0.030 |     0.023 |
|  8 | 0.727 | 0.730 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.16 |    — |    — |   101 | 1.0M |   0.661 |    0.030 |     0.038 |
|  9 | 0.726 | 0.731 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.32 |    — |    — |   139 | 1.0M |   0.657 |    0.030 |     0.044 |
| 10 | 0.726 | 0.736 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.64 |    — |    — |    75 | 1.0M |   0.678 |    0.030 |     0.028 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 149 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.876 | 0.887 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.28 |    — |    — |   127 | 1.0M |      0.414 |     0.368 |      0.105 |
|  2 | 0.864 | 0.871 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.17 |    — |    — |   139 | 1.0M |      0.415 |     0.354 |      0.102 |
|  3 | 0.855 | 0.865 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.24 |    — |    — |   160 | 1.0M |      0.399 |     0.361 |      0.105 |
|  4 | 0.854 | 0.876 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.52 |    — |    — |   196 | 256k |      0.415 |     0.355 |      0.106 |
|  5 | 0.824 | 0.843 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   173 | 1.0M |      0.415 |     0.333 |      0.095 |
|  6 | 0.823 | 0.829 | ★ Muse Ember 1.1           | Meta                      | openrouter | $0.14 |    — |    — |   273 | 1.0M |      0.415 |     0.339 |      0.074 |
|  7 | 0.811 | 0.826 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.36 |    — |    — |   101 | 1.0M |      0.381 |     0.356 |      0.089 |
|  8 | 0.810 | 0.815 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |   106 | 1.0M |      0.415 |     0.313 |      0.087 |
|  9 | 0.799 | 0.804 | Qwen4-35B-A3B              | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   126 | 983k |      0.405 |     0.318 |      0.081 |
| 10 | 0.786 | 0.803 | MiniMax M3                 | MiniMax                   | openrouter | $0.41 |    — |    — |   151 | 1.0M |      0.396 |     0.318 |      0.089 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 149 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.928 | 0.937 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.28 |    — |    — |   127 | 1.0M |      0.582 |     0.356 |
|  2 | 0.920 | 0.925 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.17 |    — |    — |   139 | 1.0M |      0.583 |     0.342 |
|  3 | 0.909 | 0.926 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.52 |    — |    — |   196 | 256k |      0.583 |     0.343 |
|  4 | 0.907 | 0.911 | ★ Muse Ember 1.1           | Meta                      | openrouter | $0.14 |    — |    — |   273 | 1.0M |      0.583 |     0.328 |
|  5 | 0.906 | 0.927 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.66 |    — |    — |   160 | 1.0M |      0.579 |     0.349 |
|  6 | 0.890 | 0.905 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   173 | 1.0M |      0.583 |     0.322 |
|  7 | 0.881 | 0.886 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |   106 | 1.0M |      0.583 |     0.302 |
|  8 | 0.872 | 0.877 | Qwen4-35B-A3B              | Alibaba Cloud / Qwen Team | openrouter | $0.13 |    — |    — |   126 | 983k |      0.569 |     0.308 |
|  9 | 0.868 | 0.904 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $1.09 |    — |    — |    80 | 262k |      0.583 |     0.321 |
| 10 | 0.867 | 0.879 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.36 |    — |    — |   101 | 1.0M |      0.535 |     0.344 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 149 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.733 | 0.735 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.40 |    — |    — |   127 | 1.0M |    0.206 |      0.131 |      0.126 |     0.216 |     0.057 |
|  2 | 0.725 | 0.728 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.35 |    — |    — |   160 | 1.0M |    0.202 |      0.134 |      0.125 |     0.212 |     0.055 |
|  3 | 0.718 | 0.725 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   129 | 1.0M |    0.207 |      0.134 |      0.122 |     0.219 |     0.043 |
|  4 | 0.716 | 0.743 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.57 |    — |    — |    75 | 1.0M |    0.215 |      0.132 |      0.130 |     0.228 |     0.038 |
|  5 | 0.702 | 0.785 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    69 | 1.0M |    0.231 |      0.149 |      0.133 |     0.238 |     0.034 |
|  6 | 0.700 | 0.709 | GLM-5.3                    | Zhipu AI              | openrouter | $1.24 |    — |    — |    75 | 1.0M |    0.197 |      0.129 |      0.124 |     0.214 |     0.045 |
|  7 | 0.699 | 0.707 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   196 | 256k |    0.190 |      0.124 |      0.126 |     0.208 |     0.057 |
|  8 | 0.699 | 0.701 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   139 | 1.0M |    0.194 |      0.120 |      0.122 |     0.208 |     0.057 |
|  9 | 0.699 | 0.740 | Gemini Helium              | Google                | openrouter | $5.57 |    — |    — |   115 | 1.0M |    0.214 |      0.142 |      0.119 |     0.222 |     0.044 |
| 10 | 0.687 | 0.715 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   102 | 1.0M |    0.201 |      0.130 |      0.123 |     0.218 |     0.043 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 149 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.785 | 0.790 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.40 |    — |    — |   127 | 1.0M |     0.634 |    0.024 |      0.131 |
|  2 | 0.774 | 0.820 | ★ Muse Spark 1.3           | Meta                  | openrouter | $3.71 |    — |    — |   102 | 1.0M |     0.642 |    0.080 |      0.098 |
|  3 | 0.772 | 0.783 | Beam 1.0                   | Reflection AI         | openrouter | $0.83 |    — |    — |   173 | 1.0M |     0.574 |    0.078 |      0.131 |
|  4 | 0.768 | 0.773 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.35 |    — |    — |   160 | 1.0M |     0.622 |    0.024 |      0.126 |
|  5 | 0.762 | 0.766 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   139 | 1.0M |     0.610 |    0.024 |      0.131 |
|  6 | 0.755 | 0.767 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   196 | 256k |     0.612 |    0.024 |      0.131 |
|  7 | 0.755 | 0.767 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   129 | 1.0M |     0.644 |    0.024 |      0.098 |
|  8 | 0.753 | 0.759 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.51 |    — |    — |   101 | 1.0M |     0.614 |    0.024 |      0.120 |
|  9 | 0.747 | 0.817 | Gemini Helium              | Google                | openrouter | $5.57 |    — |    — |   115 | 1.0M |     0.651 |    0.066 |      0.099 |
| 10 | 0.741 | 0.757 | GLM-5.3                    | Zhipu AI              | openrouter | $1.24 |    — |    — |    75 | 1.0M |     0.630 |    0.024 |      0.102 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 104 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.818 | 0.827 | ★ Inkling 2 Small          | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   196 | 256k |     0.258 |     0.050 |     0.133 |      0.181 |     0.206 |    — |
|  2 | 0.803 | 0.807 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.40 |    — |    — |   127 | 1.0M |     0.267 |     0.049 |     0.140 |      0.180 |     0.170 |    — |
|  3 | 0.793 | 0.796 | ★ Muse Ember 1.1           | Meta                  | openrouter | $0.26 |    — |    — |   273 | 1.0M |     0.246 |     0.035 |     0.122 |      0.181 |     0.212 | 1236 |
|  4 | 0.786 | 0.790 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.35 |    — |    — |   160 | 1.0M |     0.262 |     0.049 |     0.136 |      0.174 |     0.169 |    — |
|  5 | 0.777 | 0.835 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $5.71 |    — |    — |    75 | 1.0M |     0.283 |     0.051 |     0.158 |      0.145 |     0.198 | 1276 |
|  6 | 0.768 | 0.810 | Kimi K3                    | Moonshot AI           | openrouter | $4.13 |    — |    — |   114 | 1.0M |     0.268 |     0.049 |     0.148 |      0.137 |     0.208 | 1254 |
|  7 | 0.750 | 0.788 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   102 | 1.0M |     0.271 |     0.048 |     0.125 |      0.135 |     0.209 | 1250 |
|  8 | 0.738 | 0.776 | Muse Spark Open            | Meta                  | openrouter | $3.71 |    — |    — |   154 | 1.0M |     0.247 |     0.044 |     0.138 |      0.164 |     0.183 |    — |
|  9 | 0.737 | 0.742 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.51 |    — |    — |   101 | 1.0M |     0.259 |     0.042 |     0.139 |      0.166 |     0.136 |    — |
| 10 | 0.726 | 0.763 | MiMo-V2.6-Pro              | Xiaomi                | openrouter | $3.68 |    — |    — |    55 | 1.0M |     0.257 |     0.048 |     0.129 |      0.138 |     0.192 |    — |
focus: website — coverage 152/485 (31.3%) ok; dispersion 0.993 ok; composition ok; freshness 0.1mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "openrouter/moonshotai/kimi-k3.1-pro@kt/mxfp4:low"
  smol: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:off"
  slow: "openrouter/moonshotai/kimi-k3.1-pro@fireworks/us/spot:high"
  vision: "openrouter/moonshotai/kimi-k3.1-pro@kt/mxfp4:low"
  plan: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:low"
  commit: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:off"
  tiny: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:off"
  task: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:low"
  advisor: "openrouter/deepseek/deepseek-v4.1-flash-1017@primeintellect:low"
  designer: "openrouter/thinkingmachines/inkling-2-small@cerebras/fp16:medium"
