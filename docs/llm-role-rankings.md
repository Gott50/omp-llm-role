llm-stats.com best-fit ranking per omp model role — 462 models, 2026-12-08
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
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 148/462, priced 148; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 141 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.866 | 0.882 | ★ Gemini 4 Neon            | Google      | flocta     | $2.79 | −75% |  $6.00 |    51 | 1.0M |     0.536 |      0.151 |    0.103 |      0.076 |     0.015 |
|  2 | 0.838 | 0.859 | Gemini 4 Carbon            | Google      | flocta     | $3.71 | −75% |  $8.00 |    42 | 1.0M |     0.523 |      0.153 |    0.100 |      0.070 |     0.013 |
|  3 | 0.837 | 0.878 | GPT-6.2 Astra              | OpenAI      | flocta     | $7.43 | −75% | $16.00 |    33 | 1.1M |     0.531 |      0.158 |    0.102 |      0.076 |     0.011 |
|  4 | 0.819 | 0.829 | ★ GPT-6.2 Sol              | OpenAI      | flocta     | $1.86 | −75% |  $4.00 |    57 | 1.1M |     0.502 |      0.147 |    0.095 |      0.069 |     0.016 |
|  5 | 0.809 | 0.827 | Kimi K3.1 Pro              | Moonshot AI | openrouter | $3.16 |    — |      — |    47 | 1.0M |     0.506 |      0.144 |    0.095 |      0.067 |     0.015 |
|  6 | 0.800 | 0.805 | ★ ERNIE 5.5 Flash Preview  | Baidu       | openrouter | $0.91 |    — |      — |   122 | 1.0M |     0.487 |      0.136 |    0.091 |      0.068 |     0.023 |
|  7 | 0.797 | 0.798 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.20 |    — |      — |   106 | 1.0M |     0.476 |      0.138 |    0.091 |      0.066 |     0.027 |
|  8 | 0.795 | 0.815 | Gemini 4 Argon             | Google      | flocta     | $3.71 | −75% |  $8.00 |    31 | 1.0M |     0.497 |      0.145 |    0.094 |      0.068 |     0.011 |
|  9 | 0.787 | 0.788 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $0.31 |    — |      — |   143 | 1.0M |     0.466 |      0.138 |    0.089 |      0.067 |     0.028 |
| 10 | 0.778 | 0.790 | Kimi K3                    | Moonshot AI | flocta     | $2.14 | −75% |  $6.00 |    90 | 1.0M |     0.477 |      0.139 |    0.088 |      0.066 |     0.020 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 141 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.821 | 0.843 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   106 | 1.0M |    0.379 |     0.248 |      0.125 |      0.090 |
|  2 | 0.808 | 0.823 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.36 |    — |    — |    66 | 1.0M |    0.388 |     0.241 |      0.107 |      0.086 |
|  3 | 0.806 | 0.833 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.66 |    — |    — |   143 | 1.0M |    0.373 |     0.243 |      0.125 |      0.092 |
|  4 | 0.804 | 0.813 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.23 |    — |    — |   128 | 1.0M |    0.368 |     0.240 |      0.121 |      0.084 |
|  5 | 0.799 | 0.819 | Beam 1.0                   | Reflection AI             | openrouter | $0.47 |    — |    — |   238 | 1.0M |    0.400 |     0.225 |      0.112 |      0.081 |
|  6 | 0.782 | 0.802 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |    99 | 256k |    0.357 |     0.238 |      0.120 |      0.086 |
|  7 | 0.763 | 0.785 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    74 | 262k |    0.384 |     0.225 |      0.103 |      0.072 |
|  8 | 0.743 | 0.763 | ERNIE 5.5 Flash Preview    | Baidu                     | openrouter | $0.49 |    — |    — |   122 | 1.0M |    0.294 |     0.254 |      0.123 |      0.093 |
|  9 | 0.741 | 0.823 | Muse Spark Open            | Meta                      | openrouter | $2.00 |    — |    — |   223 | 1.0M |    0.400 |     0.230 |      0.113 |      0.080 |
| 10 | 0.740 | 0.760 | GPT-5.6 Luna               | OpenAI                    | openrouter | $0.50 |    — |    — |   100 | 1.1M |    0.349 |     0.224 |      0.111 |      0.076 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 141 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                     | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | ------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.891 | 0.902 | ★ Gemini 4 Neon           | Google      | flocta     | $4.07 | −75% |  $6.00 |    51 | 1.0M |     0.619 |      0.151 |    0.112 |     0.020 |
|  2 | 0.868 | 0.882 | Gemini 4 Carbon           | Google      | flocta     | $5.43 | −75% |  $8.00 |    42 | 1.0M |     0.603 |      0.153 |    0.108 |     0.018 |
|  3 | 0.868 | 0.896 | GPT-6.2 Astra             | OpenAI      | flocta     | $10.9 | −75% | $16.00 |    33 | 1.1M |     0.613 |      0.158 |    0.110 |     0.015 |
|  4 | 0.843 | 0.850 | ★ GPT-6.2 Sol             | OpenAI      | flocta     | $2.71 | −75% |  $4.00 |    57 | 1.1M |     0.579 |      0.147 |    0.102 |     0.022 |
|  5 | 0.835 | 0.850 | Kimi K3.1 Pro             | Moonshot AI | openrouter | $6.01 |    — |      — |    47 | 1.0M |     0.584 |      0.144 |    0.103 |     0.020 |
|  6 | 0.824 | 0.827 | ★ ERNIE 5.5 Flash Preview | Baidu       | openrouter | $1.34 |    — |      — |   122 | 1.0M |     0.561 |      0.136 |    0.099 |     0.031 |
|  7 | 0.822 | 0.826 | DeepSeek-V4.1-Flash-1017  | DeepSeek    | openrouter | $1.42 |    — |      — |   106 | 1.0M |     0.549 |      0.138 |    0.098 |     0.040 |
|  8 | 0.821 | 0.835 | Gemini 4 Argon            | Google      | flocta     | $5.43 | −75% |  $8.00 |    31 | 1.0M |     0.574 |      0.145 |    0.102 |     0.014 |
|  9 | 0.809 | 0.827 | Claude Opus 5             | Anthropic   | flocta     | $6.79 | −75% | $10.00 |    69 | 1.0M |     0.569 |      0.137 |    0.097 |     0.024 |
| 10 | 0.808 | 0.815 | GPT-6.1 Sol               | OpenAI      | flocta     | $2.71 | −75% |  $4.00 |    41 | 1.1M |     0.566 |      0.136 |    0.096 |     0.017 |

## @vision — Image understanding: vision index dominates
eligible: 79 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |   base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.784 | 0.803 | ★ Gemini 4 Neon            | Google                    | flocta     | $2.79 | −75% |  $6.00 |    51 | 1.0M |     0.384 |     0.204 |     0.150 |     0.050 |     0.015 |
|  2 | 0.775 | 0.796 | Kimi K3.1 Pro              | Moonshot AI               | openrouter | $3.16 |    — |      — |    47 | 1.0M |     0.399 |     0.192 |     0.142 |     0.047 |     0.015 |
|  3 | 0.752 | 0.784 | Claude Opus 5              | Anthropic                 | flocta     | $4.64 | −75% | $10.00 |    69 | 1.0M |     0.393 |     0.188 |     0.141 |     0.045 |     0.018 |
|  4 | 0.744 | 0.757 | ★ GPT-6.1 Sol              | OpenAI                    | flocta     | $1.86 | −75% |  $4.00 |    41 | 1.1M |     0.377 |     0.187 |     0.135 |     0.045 |     0.013 |
|  5 | 0.735 | 0.760 | Gemini 4 Carbon            | Google                    | flocta     | $3.71 | −75% |  $8.00 |    42 | 1.0M |     0.354 |     0.199 |     0.143 |     0.051 |     0.013 |
|  6 | 0.734 | 0.736 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.20 |    — |      — |   106 | 1.0M |     0.352 |     0.181 |     0.131 |     0.046 |     0.027 |
|  7 | 0.732 | 0.757 | Gemini 4 Argon             | Google                    | flocta     | $3.71 | −75% |  $8.00 |    31 | 1.0M |     0.373 |     0.189 |     0.137 |     0.048 |     0.010 |
|  8 | 0.729 | 0.755 | Kimi K3                    | Moonshot AI               | openrouter | $3.72 |    — |      — |    90 | 1.0M |     0.371 |     0.182 |     0.135 |     0.046 |     0.021 |
|  9 | 0.724 | 0.727 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |      — |    68 | 1.0M |     0.362 |     0.174 |     0.131 |     0.040 |     0.019 |
| 10 | 0.721 | 0.723 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.34 |    — |      — |    66 | 1.0M |     0.349 |     0.176 |     0.130 |     0.039 |     0.029 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 141 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |  base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.857 | 0.904 | ★ Gemini 4 Neon            | Google                    | flocta     | $2.79 | −75% | $6.00 |    51 | 1.0M |   0.784 |    0.098 |     0.021 |
|  2 | 0.812 | 0.874 | Gemini 4 Carbon            | Google                    | flocta     | $3.71 | −75% | $8.00 |    42 | 1.0M |   0.764 |    0.092 |     0.019 |
|  3 | 0.779 | 0.841 | Muse Spark 1.3             | Meta                      | openrouter | $3.71 |    — |     — |   120 | 1.0M |   0.706 |    0.100 |     0.035 |
|  4 | 0.778 | 0.789 | ★ Gemini 3.8 Flash         | Google                    | flocta     | $0.70 | −75% | $1.50 |    94 | 1.0M |   0.674 |    0.086 |     0.029 |
|  5 | 0.775 | 0.836 | Gemini 4 Argon             | Google                    | flocta     | $3.71 | −75% | $8.00 |    31 | 1.0M |   0.727 |    0.095 |     0.015 |
|  6 | 0.769 | 0.781 | Gemini 3.7 Flash           | Google                    | flocta     | $0.70 | −75% | $1.50 |    88 | 1.0M |   0.656 |    0.096 |     0.028 |
|  7 | 0.764 | 0.771 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |     — |    68 | 1.0M |   0.668 |    0.076 |     0.027 |
|  8 | 0.761 | 0.764 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.20 |    — |     — |   106 | 1.0M |   0.696 |    0.030 |     0.038 |
|  9 | 0.759 | 0.774 | ERNIE 5.5 Flash Preview    | Baidu                     | openrouter | $0.91 |    — |     — |   122 | 1.0M |   0.711 |    0.030 |     0.033 |
| 10 | 0.756 | 0.787 | GPT-6.2 Sol                | OpenAI                    | flocta     | $1.86 | −75% | $4.00 |    57 | 1.1M |   0.734 |    0.030 |     0.023 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 141 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.859 | 0.881 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   106 | 1.0M |      0.394 |     0.375 |      0.112 |
|  2 | 0.848 | 0.863 | ★ GLM-5.3-Flash            | Zhipu AI                  | openrouter | $0.36 |    — |    — |    66 | 1.0M |      0.403 |     0.364 |      0.096 |
|  3 | 0.843 | 0.853 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.23 |    — |    — |   128 | 1.0M |      0.382 |     0.362 |      0.108 |
|  4 | 0.840 | 0.867 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.66 |    — |    — |   143 | 1.0M |      0.387 |     0.367 |      0.112 |
|  5 | 0.836 | 0.855 | Beam 1.0                   | Reflection AI             | openrouter | $0.47 |    — |    — |   238 | 1.0M |      0.415 |     0.339 |      0.101 |
|  6 | 0.819 | 0.838 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |    99 | 256k |      0.371 |     0.359 |      0.108 |
|  7 | 0.809 | 0.831 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    74 | 262k |      0.399 |     0.339 |      0.092 |
|  8 | 0.781 | 0.863 | Muse Spark Open            | Meta                      | openrouter | $2.00 |    — |    — |   223 | 1.0M |      0.415 |     0.347 |      0.101 |
|  9 | 0.780 | 0.800 | GPT-5.6 Luna               | OpenAI                    | openrouter | $0.50 |    — |    — |   100 | 1.1M |      0.363 |     0.338 |      0.099 |
| 10 | 0.778 | 0.799 | ERNIE 5.5 Flash Preview    | Baidu                     | openrouter | $0.49 |    — |    — |   122 | 1.0M |      0.306 |     0.383 |      0.110 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 141 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.905 | 0.917 | ★ GLM-5.3-Flash          | Zhipu AI                  | openrouter | $0.36 |    — |    — |    66 | 1.0M |      0.565 |     0.352 |
|  2 | 0.898 | 0.916 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   106 | 1.0M |      0.553 |     0.362 |
|  3 | 0.896 | 0.911 | Beam 1.0                 | Reflection AI             | openrouter | $0.47 |    — |    — |   238 | 1.0M |      0.583 |     0.328 |
|  4 | 0.879 | 0.887 | ★ MiniMax M3.1 Flash     | MiniMax                   | openrouter | $0.23 |    — |    — |   128 | 1.0M |      0.536 |     0.350 |
|  5 | 0.877 | 0.899 | DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.66 |    — |    — |   143 | 1.0M |      0.544 |     0.355 |
|  6 | 0.875 | 0.912 | Qwen3.8-27B              | Alibaba Cloud / Qwen Team | openrouter | $1.12 |    — |    — |    74 | 262k |      0.583 |     0.328 |
|  7 | 0.852 | 0.868 | Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |    99 | 256k |      0.521 |     0.348 |
|  8 | 0.852 | 0.919 | ★ Muse Spark Open        | Meta                      | openrouter | $2.00 |    — |    — |   223 | 1.0M |      0.583 |     0.335 |
|  9 | 0.824 | 0.833 | GPT OSS 120B             | OpenAI                    | openrouter | $0.26 |    — |    — |    80 | 131k |      0.583 |     0.249 |
| 10 | 0.821 | 0.876 | Gemini 3.6 Flash         | Google                    | openrouter | $1.65 |    — |    — |   163 | 1.0M |      0.555 |     0.321 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 141 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.794 | 0.815 | ★ Gemini 4 Neon            | Google      | flocta     | $2.79 | −75% |  $6.00 |    51 | 1.0M |    0.244 |      0.149 |      0.147 |     0.248 |     0.028 |
|  2 | 0.760 | 0.788 | Gemini 4 Carbon            | Google      | flocta     | $3.71 | −75% |  $8.00 |    42 | 1.0M |    0.236 |      0.137 |      0.149 |     0.241 |     0.024 |
|  3 | 0.754 | 0.809 | GPT-6.2 Astra              | OpenAI      | flocta     | $7.43 | −75% | $16.00 |    33 | 1.1M |    0.241 |      0.149 |      0.153 |     0.246 |     0.020 |
|  4 | 0.750 | 0.764 | ★ GPT-6.2 Sol              | OpenAI      | flocta     | $1.86 | −75% |  $4.00 |    57 | 1.1M |    0.224 |      0.136 |      0.143 |     0.232 |     0.029 |
|  5 | 0.747 | 0.753 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |      — |   106 | 1.0M |    0.214 |      0.130 |      0.134 |     0.220 |     0.055 |
|  6 | 0.742 | 0.749 | ERNIE 5.5 Flash Preview    | Baidu       | openrouter | $0.91 |    — |      — |   122 | 1.0M |    0.216 |      0.134 |      0.132 |     0.225 |     0.042 |
|  7 | 0.740 | 0.743 | ★ DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.31 |    — |      — |   143 | 1.0M |    0.210 |      0.133 |      0.134 |     0.215 |     0.051 |
|  8 | 0.734 | 0.757 | Kimi K3.1 Pro              | Moonshot AI | openrouter | $3.16 |    — |      — |    47 | 1.0M |    0.224 |      0.132 |      0.139 |     0.234 |     0.028 |
|  9 | 0.718 | 0.746 | Gemini 4 Argon             | Google      | flocta     | $3.71 | −75% |  $8.00 |    31 | 1.0M |    0.222 |      0.133 |      0.141 |     0.230 |     0.019 |
| 10 | 0.718 | 0.721 | MiniMax M3.1 Flash         | MiniMax     | openrouter | $0.43 |    — |      — |   128 | 1.0M |    0.204 |      0.122 |      0.130 |     0.213 |     0.053 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 141 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org           | prov       |   $/M | disc |  base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | ------------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.836 | 0.871 | ★ Gemini 4 Neon            | Google        | flocta     | $2.79 | −75% | $6.00 |    51 | 1.0M |     0.728 |    0.079 |      0.063 |
|  2 | 0.793 | 0.839 | Gemini 4 Carbon            | Google        | flocta     | $3.71 | −75% | $8.00 |    42 | 1.0M |     0.710 |    0.074 |      0.055 |
|  3 | 0.792 | 0.839 | Muse Spark 1.3             | Meta          | openrouter | $3.71 |    — |     — |   120 | 1.0M |     0.656 |    0.081 |      0.102 |
|  4 | 0.786 | 0.796 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek      | openrouter | $0.75 |    — |     — |   106 | 1.0M |     0.647 |    0.024 |      0.124 |
|  5 | 0.783 | 0.794 | Beam 1.0                   | Reflection AI | openrouter | $0.88 |    — |     — |   238 | 1.0M |     0.585 |    0.078 |      0.131 |
|  6 | 0.773 | 0.782 | ★ Gemini 3.8 Flash         | Google        | flocta     | $0.70 | −75% | $1.50 |    94 | 1.0M |     0.626 |    0.069 |      0.086 |
|  7 | 0.773 | 0.779 | ★ GLM-5.3-Flash            | Zhipu AI      | openrouter | $0.51 |    — |     — |    66 | 1.0M |     0.628 |    0.024 |      0.127 |
|  8 | 0.770 | 0.782 | ERNIE 5.5 Flash Preview    | Baidu         | openrouter | $0.91 |    — |     — |   122 | 1.0M |     0.661 |    0.024 |      0.096 |
|  9 | 0.770 | 0.773 | ★ DeepSeek-V4.1-Flash      | DeepSeek      | openrouter | $0.31 |    — |     — |   143 | 1.0M |     0.633 |    0.024 |      0.116 |
| 10 | 0.765 | 0.770 | MiniMax M3.1 Flash         | MiniMax       | openrouter | $0.43 |    — |     — |   128 | 1.0M |     0.625 |    0.024 |      0.121 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 97 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |  base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.806 | 0.814 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |     — |   106 | 1.0M |     0.272 |     0.053 |     0.141 |      0.171 |     0.176 |    — |
|  2 | 0.785 | 0.844 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $5.71 |    — |     — |    47 | 1.0M |     0.289 |     0.055 |     0.160 |      0.139 |     0.201 | 1286 |
|  3 | 0.780 | 0.809 | Gemini 4 Neon              | Google      | flocta     | $2.79 | −75% | $6.00 |    51 | 1.0M |     0.307 |     0.058 |     0.154 |      0.087 |     0.204 | 1296 |
|  4 | 0.771 | 0.809 | Muse Spark Open            | Meta        | openrouter | $3.71 |    — |     — |   223 | 1.0M |     0.252 |     0.048 |     0.138 |      0.181 |     0.190 |    — |
|  5 | 0.769 | 0.807 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |     — |   120 | 1.0M |     0.276 |     0.052 |     0.127 |      0.141 |     0.212 | 1259 |
|  6 | 0.766 | 0.804 | Kimi K3                    | Moonshot AI | openrouter | $3.72 |    — |     — |    90 | 1.0M |     0.273 |     0.053 |     0.149 |      0.121 |     0.208 | 1261 |
|  7 | 0.761 | 0.766 | ★ GLM-5.3-Flash            | Zhipu AI    | openrouter | $0.51 |    — |     — |    66 | 1.0M |     0.264 |     0.045 |     0.140 |      0.175 |     0.141 |    — |
|  8 | 0.745 | 0.752 | Gemini 3.8 Flash           | Google      | flocta     | $0.70 | −75% | $1.50 |    94 | 1.0M |     0.264 |     0.047 |     0.144 |      0.119 |     0.178 | 1201 |
|  9 | 0.745 | 0.776 | Gemini 3.6 Flash           | Google      | openrouter | $3.06 |    — |     — |   163 | 1.0M |     0.241 |     0.041 |     0.142 |      0.172 |     0.179 | 1159 |
| 10 | 0.743 | 0.781 | Gemini 4 Carbon            | Google      | flocta     | $3.71 | −75% | $8.00 |    42 | 1.0M |     0.299 |     0.059 |     0.142 |      0.076 |     0.205 | 1304 |
focus: website — coverage 142/462 (30.7%) ok; dispersion 0.993 ok; composition ok; freshness 0.0mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "flocta/vertex_ai/gemini-4-neon:medium"
  smol: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  slow: "flocta/vertex_ai/gemini-4-neon:high"
  vision: "flocta/vertex_ai/gemini-4-neon:medium"
  plan: "flocta/vertex_ai/gemini-4-neon:medium"
  commit: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  tiny: "openrouter/z-ai/glm-5.3-flash@reka:off"
  task: "flocta/vertex_ai/gemini-4-neon:medium"
  advisor: "flocta/vertex_ai/gemini-4-neon:medium"
  designer: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:low"
