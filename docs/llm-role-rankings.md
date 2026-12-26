llm-stats.com best-fit ranking per omp model role — 487 models, 2026-12-26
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
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 155/487, priced 155; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 148 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.792 | 0.803 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $2.14 |    — |    — |    83 | 1.0M |     0.492 |      0.133 |    0.090 |      0.065 |     0.022 |
|  2 | 0.786 | 0.847 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    72 | 1.0M |     0.517 |      0.137 |    0.098 |      0.076 |     0.020 |
|  3 | 0.779 | 0.781 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.37 |    — |    — |   156 | 1.0M |     0.466 |      0.130 |    0.087 |      0.067 |     0.032 |
|  4 | 0.776 | 0.781 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   176 | 1.0M |     0.474 |      0.125 |    0.087 |      0.068 |     0.027 |
|  5 | 0.769 | 0.770 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.35 |    — |    — |   166 | 1.0M |     0.457 |      0.129 |    0.085 |      0.068 |     0.031 |
|  6 | 0.760 | 0.791 | Gemini Helium              | Google                | openrouter | $5.57 |    — |    — |    88 | 1.0M |     0.482 |      0.124 |    0.091 |      0.072 |     0.022 |
|  7 | 0.759 | 0.762 | GLM-5.3                    | Zhipu AI              | openrouter | $0.64 |    — |    — |   109 | 1.0M |     0.463 |      0.127 |    0.083 |      0.066 |     0.023 |
|  8 | 0.755 | 0.776 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   133 | 1.0M |     0.473 |      0.127 |    0.085 |      0.066 |     0.025 |
|  9 | 0.753 | 0.794 | GPT-6.2 Sol                | OpenAI                | openrouter | $7.43 |    — |    — |    77 | 1.1M |     0.484 |      0.133 |    0.089 |      0.069 |     0.020 |
| 10 | 0.747 | 0.752 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   228 | 256k |     0.448 |      0.130 |    0.080 |      0.063 |     0.032 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 148 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.840 | 0.851 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.26 |    — |    — |   156 | 1.0M |    0.400 |     0.243 |      0.117 |      0.090 |
|  2 | 0.833 | 0.843 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.24 |    — |    — |   166 | 1.0M |    0.395 |     0.238 |      0.117 |      0.092 |
|  3 | 0.816 | 0.837 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.52 |    — |    — |   228 | 256k |    0.400 |     0.234 |      0.118 |      0.086 |
|  4 | 0.808 | 0.815 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.17 |    — |    — |   162 | 1.0M |    0.385 |     0.234 |      0.113 |      0.084 |
|  5 | 0.800 | 0.816 | DeepSeek-V4.1-Flash-1214   | DeepSeek              | openrouter | $0.38 |    — |    — |   145 | 1.0M |    0.400 |     0.231 |      0.104 |      0.081 |
|  6 | 0.789 | 0.807 | Beam 1.0                   | Reflection AI         | openrouter | $0.44 |    — |    — |   166 | 1.0M |    0.400 |     0.221 |      0.105 |      0.081 |
|  7 | 0.785 | 0.799 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.36 |    — |    — |   102 | 1.0M |    0.378 |     0.236 |      0.099 |      0.086 |
|  8 | 0.784 | 0.790 | ★ Muse Ember 1.1           | Meta                  | openrouter | $0.14 |    — |    — |   260 | 1.0M |    0.400 |     0.223 |      0.087 |      0.080 |
|  9 | 0.780 | 0.796 | MiMo-V2.6-Flash            | Xiaomi                | openrouter | $0.39 |    — |    — |   117 | 1.0M |    0.388 |     0.221 |      0.103 |      0.083 |
| 10 | 0.771 | 0.775 | ★ Inkling 2 Mini           | Thinking Machines Lab | openrouter | $0.10 |    — |    — |   140 | 1.0M |    0.400 |     0.207 |      0.099 |      0.069 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 148 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc | base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.823 | 0.866 | ★ Gemini 4 Neon            | Google      | openrouter | $16.3 |    — |    — |    72 | 1.0M |     0.596 |      0.137 |    0.106 |     0.027 |
|  2 | 0.818 | 0.829 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $4.06 |    — |    — |    83 | 1.0M |     0.568 |      0.133 |    0.098 |     0.029 |
|  3 | 0.802 | 0.804 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.71 |    — |    — |   156 | 1.0M |     0.538 |      0.130 |    0.094 |     0.042 |
|  4 | 0.798 | 0.802 | ERNIE 5.5 Flash Preview    | Baidu       | openrouter | $1.34 |    — |    — |   176 | 1.0M |     0.546 |      0.125 |    0.095 |     0.036 |
|  5 | 0.793 | 0.850 | Gemini 4 Carbon            | Google      | openrouter | $21.7 |    — |    — |    44 | 1.0M |     0.585 |      0.142 |    0.103 |     0.021 |
|  6 | 0.788 | 0.790 | ★ DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.67 |    — |    — |   166 | 1.0M |     0.527 |      0.129 |    0.092 |     0.042 |
|  7 | 0.787 | 0.808 | Gemini Helium              | Google      | openrouter | $8.14 |    — |    — |    88 | 1.0M |     0.557 |      0.124 |    0.098 |     0.029 |
|  8 | 0.785 | 0.814 | GPT-6.2 Sol                | OpenAI      | openrouter | $10.9 |    — |    — |    77 | 1.1M |     0.558 |      0.133 |    0.097 |     0.026 |
|  9 | 0.784 | 0.798 | Muse Spark 1.3             | Meta        | openrouter | $5.43 |    — |    — |   133 | 1.0M |     0.545 |      0.127 |    0.092 |     0.034 |
| 10 | 0.779 | 0.782 | GLM-5.3                    | Zhipu AI    | openrouter | $1.21 |    — |    — |   109 | 1.0M |     0.534 |      0.127 |    0.090 |     0.030 |

## @vision — Image understanding: vision index dominates
eligible: 86 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.770 | 0.785 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $2.14 |    — |    — |    83 | 1.0M |     0.392 |     0.187 |     0.140 |     0.044 |     0.022 |
|  2 | 0.728 | 0.732 | ★ DeepSeek-V4.1-Flash-1214 | DeepSeek                  | openrouter | $0.48 |    — |    — |   145 | 1.0M |     0.367 |     0.168 |     0.127 |     0.038 |     0.031 |
|  3 | 0.726 | 0.729 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.37 |    — |    — |   156 | 1.0M |     0.348 |     0.177 |     0.129 |     0.043 |     0.031 |
|  4 | 0.718 | 0.746 | Kimi K3                    | Moonshot AI               | openrouter | $4.13 |    — |    — |   103 | 1.0M |     0.369 |     0.178 |     0.133 |     0.043 |     0.023 |
|  5 | 0.712 | 0.737 | Muse Spark 1.1             | Meta                      | openrouter | $3.71 |    — |    — |   270 | 1.0M |     0.369 |     0.170 |     0.131 |     0.036 |     0.030 |
|  6 | 0.711 | 0.713 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   166 | 1.0M |     0.338 |     0.174 |     0.128 |     0.043 |     0.031 |
|  7 | 0.710 | 0.713 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    50 | 1.0M |     0.359 |     0.170 |     0.129 |     0.037 |     0.018 |
|  8 | 0.710 | 0.712 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.26 |    — |    — |   102 | 1.0M |     0.347 |     0.172 |     0.128 |     0.036 |     0.028 |
|  9 | 0.700 | 0.707 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.96 |    — |    — |   228 | 256k |     0.332 |     0.170 |     0.130 |     0.043 |     0.031 |
| 10 | 0.697 | 0.747 | GPT-6.1 Sol                | OpenAI                    | openrouter | $7.43 |    — |    — |    47 | 1.1M |     0.372 |     0.183 |     0.133 |     0.042 |     0.018 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 148 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.764 | 0.826 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |    — |   133 | 1.0M |   0.691 |    0.100 |     0.036 |
|  2 | 0.750 | 0.756 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.37 |    — |    — |   156 | 1.0M |   0.681 |    0.030 |     0.044 |
|  3 | 0.745 | 0.781 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $2.14 |    — |    — |    83 | 1.0M |   0.719 |    0.030 |     0.031 |
|  4 | 0.745 | 0.759 | ★ Beam 1.0                 | Reflection AI             | openrouter | $0.83 |    — |    — |   166 | 1.0M |   0.618 |    0.096 |     0.044 |
|  5 | 0.745 | 0.760 | ★ ERNIE 5.5 Flash Preview  | Baidu                     | openrouter | $0.91 |    — |    — |   176 | 1.0M |   0.692 |    0.030 |     0.037 |
|  6 | 0.745 | 0.752 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |    — |    50 | 1.0M |   0.651 |    0.075 |     0.025 |
|  7 | 0.736 | 0.742 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.35 |    — |    — |   166 | 1.0M |   0.668 |    0.030 |     0.044 |
|  8 | 0.728 | 0.739 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.64 |    — |    — |   109 | 1.0M |   0.676 |    0.030 |     0.032 |
|  9 | 0.726 | 0.730 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.26 |    — |    — |   102 | 1.0M |   0.660 |    0.030 |     0.040 |
| 10 | 0.725 | 0.817 | Gemini Helium              | Google                    | openrouter | $5.57 |    — |    — |    88 | 1.0M |   0.705 |    0.082 |     0.030 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 148 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.877 | 0.888 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.26 |    — |    — |   156 | 1.0M |      0.415 |     0.367 |      0.105 |
|  2 | 0.865 | 0.875 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.24 |    — |    — |   166 | 1.0M |      0.410 |     0.360 |      0.105 |
|  3 | 0.852 | 0.873 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.52 |    — |    — |   228 | 256k |      0.415 |     0.352 |      0.106 |
|  4 | 0.846 | 0.853 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.17 |    — |    — |   162 | 1.0M |      0.400 |     0.352 |      0.101 |
|  5 | 0.841 | 0.857 | DeepSeek-V4.1-Flash-1214   | DeepSeek              | openrouter | $0.38 |    — |    — |   145 | 1.0M |      0.415 |     0.348 |      0.093 |
|  6 | 0.824 | 0.843 | Beam 1.0                   | Reflection AI         | openrouter | $0.44 |    — |    — |   166 | 1.0M |      0.415 |     0.333 |      0.095 |
|  7 | 0.824 | 0.830 | ★ Muse Ember 1.1           | Meta                  | openrouter | $0.14 |    — |    — |   260 | 1.0M |      0.415 |     0.337 |      0.078 |
|  8 | 0.822 | 0.837 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.36 |    — |    — |   102 | 1.0M |      0.392 |     0.356 |      0.089 |
|  9 | 0.813 | 0.829 | MiMo-V2.6-Flash            | Xiaomi                | openrouter | $0.39 |    — |    — |   117 | 1.0M |      0.403 |     0.333 |      0.093 |
| 10 | 0.812 | 0.816 | ★ Inkling 2 Mini           | Thinking Machines Lab | openrouter | $0.10 |    — |    — |   140 | 1.0M |      0.415 |     0.312 |      0.089 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 148 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.930 | 0.938 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.26 |    — |    — |   156 | 1.0M |      0.583 |     0.355 |
|  2 | 0.916 | 0.924 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.24 |    — |    — |   166 | 1.0M |      0.576 |     0.348 |
|  3 | 0.907 | 0.920 | DeepSeek-V4.1-Flash-1214   | DeepSeek                  | openrouter | $0.38 |    — |    — |   145 | 1.0M |      0.583 |     0.337 |
|  4 | 0.907 | 0.924 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.52 |    — |    — |   228 | 256k |      0.583 |     0.341 |
|  5 | 0.904 | 0.909 | ★ Muse Ember 1.1           | Meta                      | openrouter | $0.14 |    — |    — |   260 | 1.0M |      0.583 |     0.326 |
|  6 | 0.896 | 0.902 | MiniMax M3.1 Flash         | MiniMax                   | openrouter | $0.17 |    — |    — |   162 | 1.0M |      0.561 |     0.341 |
|  7 | 0.890 | 0.905 | Beam 1.0                   | Reflection AI             | openrouter | $0.44 |    — |    — |   166 | 1.0M |      0.583 |     0.322 |
|  8 | 0.887 | 0.889 | ★ Qwen4-35B-A3B            | Alibaba Cloud / Qwen Team | openrouter | $0.07 |    — |    — |   164 | 983k |      0.583 |     0.305 |
|  9 | 0.885 | 0.903 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |   125 | 262k |      0.583 |     0.320 |
| 10 | 0.883 | 0.895 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.36 |    — |    — |   102 | 1.0M |      0.551 |     0.344 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 148 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.733 | 0.736 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.37 |    — |    — |   156 | 1.0M |    0.206 |      0.131 |      0.126 |     0.215 |     0.057 |
|  2 | 0.726 | 0.728 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.35 |    — |    — |   166 | 1.0M |    0.202 |      0.134 |      0.125 |     0.211 |     0.057 |
|  3 | 0.723 | 0.739 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $2.14 |    — |    — |    83 | 1.0M |    0.214 |      0.128 |      0.129 |     0.227 |     0.040 |
|  4 | 0.722 | 0.729 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   176 | 1.0M |    0.207 |      0.133 |      0.122 |     0.219 |     0.048 |
|  5 | 0.706 | 0.789 | ★ Gemini 4 Neon            | Google                | openrouter | $11.1 |    — |    — |    72 | 1.0M |    0.232 |      0.149 |      0.133 |     0.239 |     0.037 |
|  6 | 0.700 | 0.705 | GLM-5.3                    | Zhipu AI              | openrouter | $0.64 |    — |    — |   109 | 1.0M |    0.197 |      0.129 |      0.124 |     0.214 |     0.041 |
|  7 | 0.698 | 0.740 | ★ Gemini Helium            | Google                | openrouter | $5.57 |    — |    — |    88 | 1.0M |    0.215 |      0.142 |      0.121 |     0.223 |     0.039 |
|  8 | 0.696 | 0.704 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   228 | 256k |    0.189 |      0.124 |      0.126 |     0.207 |     0.057 |
|  9 | 0.696 | 0.698 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   162 | 1.0M |    0.194 |      0.121 |      0.121 |     0.207 |     0.055 |
| 10 | 0.691 | 0.719 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   133 | 1.0M |    0.201 |      0.130 |      0.123 |     0.218 |     0.046 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 148 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.784 | 0.789 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.37 |    — |    — |   156 | 1.0M |     0.633 |    0.024 |      0.131 |
|  2 | 0.781 | 0.827 | ★ Muse Spark 1.3           | Meta                  | openrouter | $3.71 |    — |    — |   133 | 1.0M |     0.642 |    0.080 |      0.105 |
|  3 | 0.773 | 0.783 | Beam 1.0                   | Reflection AI         | openrouter | $0.83 |    — |    — |   166 | 1.0M |     0.574 |    0.078 |      0.131 |
|  4 | 0.770 | 0.775 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.35 |    — |    — |   166 | 1.0M |     0.621 |    0.024 |      0.130 |
|  5 | 0.767 | 0.778 | ERNIE 5.5 Flash Preview    | Baidu                 | openrouter | $0.91 |    — |    — |   176 | 1.0M |     0.643 |    0.024 |      0.111 |
|  6 | 0.758 | 0.785 | Kimi K3.1 Pro              | Moonshot AI           | openrouter | $2.14 |    — |    — |    83 | 1.0M |     0.669 |    0.024 |      0.092 |
|  7 | 0.755 | 0.762 | GLM-5.3-Flash              | Zhipu AI              | openrouter | $0.51 |    — |    — |   102 | 1.0M |     0.614 |    0.024 |      0.124 |
|  8 | 0.755 | 0.758 | ★ MiniMax M3.1 Flash       | MiniMax               | openrouter | $0.32 |    — |    — |   162 | 1.0M |     0.608 |    0.024 |      0.126 |
|  9 | 0.752 | 0.764 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   228 | 256k |     0.608 |    0.024 |      0.131 |
| 10 | 0.750 | 0.756 | DeepSeek-V4.1-Flash-1214   | DeepSeek              | openrouter | $0.48 |    — |    — |   145 | 1.0M |     0.601 |    0.024 |      0.130 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 105 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc | base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.816 | 0.826 | ★ Inkling 2 Small          | Thinking Machines Lab | openrouter | $0.96 |    — |    — |   228 | 256k |     0.256 |     0.050 |     0.133 |      0.181 |     0.206 |    — |
|  2 | 0.804 | 0.810 | ★ DeepSeek-V4.1-Flash-1214 | DeepSeek              | openrouter | $0.54 |    — |    — |   145 | 1.0M |     0.253 |     0.044 |     0.147 |      0.181 |     0.185 |    — |
|  3 | 0.804 | 0.807 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.37 |    — |    — |   156 | 1.0M |     0.267 |     0.049 |     0.139 |      0.181 |     0.171 |    — |
|  4 | 0.791 | 0.794 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | openrouter | $0.35 |    — |    — |   166 | 1.0M |     0.262 |     0.049 |     0.135 |      0.179 |     0.170 |    — |
|  5 | 0.791 | 0.812 | Kimi K3.1 Pro              | Moonshot AI           | openrouter | $2.14 |    — |    — |    83 | 1.0M |     0.282 |     0.051 |     0.157 |      0.126 |     0.196 | 1278 |
|  6 | 0.790 | 0.793 | ★ Muse Ember 1.1           | Meta                  | openrouter | $0.26 |    — |    — |   260 | 1.0M |     0.245 |     0.036 |     0.119 |      0.181 |     0.212 | 1243 |
|  7 | 0.761 | 0.803 | Kimi K3                    | Moonshot AI           | openrouter | $4.13 |    — |    — |   103 | 1.0M |     0.267 |     0.049 |     0.148 |      0.131 |     0.208 | 1255 |
|  8 | 0.759 | 0.797 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |    — |   133 | 1.0M |     0.270 |     0.048 |     0.124 |      0.145 |     0.209 | 1250 |
|  9 | 0.754 | 0.756 | ★ Mistral 5 Flash          | Mistral AI            | openrouter | $0.23 |    — |    — |   147 | 1.0M |     0.248 |     0.042 |     0.135 |      0.147 |     0.184 |    — |
| 10 | 0.751 | 0.752 | ★ Mistral 5 Nano           | Mistral AI            | openrouter | $0.11 |    — |    — |   199 | 1.0M |     0.242 |     0.042 |     0.132 |      0.162 |     0.174 |    — |
focus: website — coverage 154/487 (31.6%) ok; dispersion 0.994 ok; composition ok; freshness 0.1mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "openrouter/moonshotai/kimi-k3.1-pro@ornn:low"
  smol: "openrouter/deepseek/deepseek-v4.1-flash-1017@particle-ai/fp8:off"
  slow: "openrouter/moonshotai/kimi-k3.1-pro@ornn:high"
  vision: "openrouter/moonshotai/kimi-k3.1-pro@ornn:low"
  plan: "openrouter/deepseek/deepseek-v4.1-flash-1017@particle-ai/fp8:low"
  commit: "openrouter/deepseek/deepseek-v4.1-flash-1017@particle-ai/fp8:off"
  tiny: "openrouter/deepseek/deepseek-v4.1-flash-1017@particle-ai/fp8:off"
  task: "openrouter/deepseek/deepseek-v4.1-flash-1017@particle-ai/fp8:low"
  advisor: "openrouter/deepseek/deepseek-v4.1-flash-1017@particle-ai/fp8:low"
  designer: "openrouter/thinkingmachines/inkling-2-small@cerebras/fp16:medium"
