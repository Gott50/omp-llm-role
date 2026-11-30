llm-stats.com best-fit ranking per omp model role — 456 models, 2026-11-30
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
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 150/456, priced 149; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 142 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                    | org         | prov       |   $/M |  disc |   base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | ------------------------ | ----------- | ---------- | ----: | ----: | -----: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.882 | 0.882 | ★ Gemini 4 Neon          | Google      | flocta     | $0.00 | −100% |  $6.00 |    55 | 1.0M |     0.537 |      0.151 |    0.103 |      0.076 |     0.016 |
|  2 | 0.881 | 0.881 | GPT-6.2 Astra            | OpenAI      | flocta     | $0.00 | −100% | $16.00 |    43 | 1.1M |     0.532 |      0.158 |    0.102 |      0.076 |     0.014 |
|  3 | 0.857 | 0.857 | Gemini 4 Carbon          | Google      | flocta     | $0.00 | −100% |  $4.00 |    37 | 1.0M |     0.523 |      0.153 |    0.100 |      0.070 |     0.012 |
|  4 | 0.831 | 0.831 | GPT-6.2 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $4.00 |    65 | 1.1M |     0.503 |      0.147 |    0.095 |      0.069 |     0.017 |
|  5 | 0.816 | 0.816 | Gemini 4 Argon           | Google      | flocta     | $0.00 | −100% |  $4.00 |    41 | 1.0M |     0.497 |      0.144 |    0.094 |      0.068 |     0.013 |
|  6 | 0.814 | 0.831 | Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.17 |     — |      — |    99 | 1.0M |     0.506 |      0.143 |    0.094 |      0.066 |     0.021 |
|  7 | 0.804 | 0.804 | GPT-5.6 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $8.00 |    71 | 1.1M |     0.489 |      0.142 |    0.090 |      0.064 |     0.018 |
|  8 | 0.801 | 0.803 | DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.45 |     — |      — |   125 | 1.0M |     0.477 |      0.139 |    0.091 |      0.066 |     0.030 |
|  9 | 0.796 | 0.796 | Claude Opus 5            | Anthropic   | flocta     | $0.00 | −100% | $10.00 |    64 | 1.0M |     0.494 |      0.136 |    0.090 |      0.059 |     0.017 |
| 10 | 0.791 | 0.793 | DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.35 |     — |      — |   171 | 1.0M |     0.467 |      0.138 |    0.089 |      0.068 |     0.030 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 142 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.836 | 0.846 | ★ DeepSeek-V4.1-Flash    | DeepSeek                  | openrouter | $0.24 |    — |    — |   171 | 1.0M |    0.385 |     0.244 |      0.125 |      0.092 |
|  2 | 0.835 | 0.846 | ★ MiniMax M3.1 Flash     | MiniMax                   | openrouter | $0.26 |    — |    — |   175 | 1.0M |    0.400 |     0.240 |      0.121 |      0.085 |
|  3 | 0.830 | 0.843 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.32 |    — |    — |   125 | 1.0M |    0.378 |     0.249 |      0.125 |      0.090 |
|  4 | 0.813 | 0.822 | ★ MiMo-V2.6-Flash        | Xiaomi                    | openrouter | $0.23 |    — |    — |    97 | 1.0M |    0.400 |     0.227 |      0.112 |      0.083 |
|  5 | 0.801 | 0.819 | Beam 1.0                 | Reflection AI             | openrouter | $0.44 |    — |    — |   405 | 1.0M |    0.400 |     0.225 |      0.113 |      0.081 |
|  6 | 0.788 | 0.807 | Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   161 | 256k |    0.361 |     0.239 |      0.120 |      0.086 |
|  7 | 0.779 | 0.801 | Qwen3.8-27B              | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    97 | 262k |    0.400 |     0.226 |      0.103 |      0.072 |
|  8 | 0.776 | 0.779 | ★ GLM-5.3-Flash          | Zhipu AI                  | openrouter | $0.08 |    — |    — |   102 | 1.0M |    0.344 |     0.241 |      0.107 |      0.086 |
|  9 | 0.774 | 0.780 | ★ Inkling 2 Mini         | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    83 | 1.0M |    0.394 |     0.212 |      0.103 |      0.071 |
| 10 | 0.743 | 0.778 | GLM-5.3                  | Zhipu AI                  | openrouter | $0.88 |    — |    — |    97 | 1.0M |    0.318 |     0.247 |      0.124 |      0.089 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 142 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                    | org         | prov       |   $/M |  disc |   base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | ------------------------ | ----------- | ---------- | ----: | ----: | -----: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.903 | 0.903 | ★ Gemini 4 Neon          | Google      | flocta     | $0.00 | −100% |  $6.00 |    55 | 1.0M |     0.620 |      0.151 |    0.112 |     0.021 |
|  2 | 0.901 | 0.901 | GPT-6.2 Astra            | OpenAI      | flocta     | $0.00 | −100% | $16.00 |    43 | 1.1M |     0.614 |      0.158 |    0.110 |     0.018 |
|  3 | 0.880 | 0.880 | Gemini 4 Carbon          | Google      | flocta     | $0.00 | −100% |  $4.00 |    37 | 1.0M |     0.603 |      0.153 |    0.108 |     0.016 |
|  4 | 0.853 | 0.853 | GPT-6.2 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $4.00 |    65 | 1.1M |     0.581 |      0.147 |    0.103 |     0.023 |
|  5 | 0.843 | 0.860 | Kimi K3.1 Pro            | Moonshot AI | openrouter | $6.49 |     — |      — |    99 | 1.0M |     0.584 |      0.143 |    0.102 |     0.030 |
|  6 | 0.837 | 0.837 | Gemini 4 Argon           | Google      | flocta     | $0.00 | −100% |  $4.00 |    41 | 1.0M |     0.574 |      0.144 |    0.101 |     0.018 |
|  7 | 0.829 | 0.829 | GPT-5.6 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $8.00 |    71 | 1.1M |     0.564 |      0.142 |    0.098 |     0.024 |
|  8 | 0.827 | 0.827 | Claude Opus 5            | Anthropic   | flocta     | $0.00 | −100% | $10.00 |    64 | 1.0M |     0.570 |      0.136 |    0.097 |     0.023 |
|  9 | 0.825 | 0.828 | DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.86 |     — |      — |   125 | 1.0M |     0.551 |      0.139 |    0.098 |     0.040 |
| 10 | 0.816 | 0.816 | GPT-6.1 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $4.00 |    40 | 1.1M |     0.567 |      0.136 |    0.096 |     0.017 |

## @vision — Image understanding: vision index dominates
eligible: 81 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                    | org         | prov       |   $/M |  disc |   base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | ------------------------ | ----------- | ---------- | ----: | ----: | -----: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.804 | 0.804 | ★ Gemini 4 Neon          | Google      | flocta     | $0.00 | −100% |  $6.00 |    55 | 1.0M |     0.384 |     0.204 |     0.150 |     0.050 |     0.016 |
|  2 | 0.784 | 0.784 | Claude Opus 5            | Anthropic   | flocta     | $0.00 | −100% | $10.00 |    64 | 1.0M |     0.393 |     0.188 |     0.141 |     0.045 |     0.017 |
|  3 | 0.781 | 0.802 | Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.17 |     — |      — |    99 | 1.0M |     0.399 |     0.193 |     0.142 |     0.047 |     0.021 |
|  4 | 0.760 | 0.760 | Gemini 4 Argon           | Google      | flocta     | $0.00 | −100% |  $4.00 |    41 | 1.0M |     0.373 |     0.189 |     0.137 |     0.048 |     0.013 |
|  5 | 0.759 | 0.759 | Gemini 4 Carbon          | Google      | flocta     | $0.00 | −100% |  $4.00 |    37 | 1.0M |     0.354 |     0.199 |     0.143 |     0.050 |     0.012 |
|  6 | 0.757 | 0.757 | GPT-6.1 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $4.00 |    40 | 1.1M |     0.377 |     0.187 |     0.135 |     0.045 |     0.013 |
|  7 | 0.751 | 0.751 | GPT-5.6 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $8.00 |    71 | 1.1M |     0.362 |     0.186 |     0.138 |     0.047 |     0.018 |
|  8 | 0.737 | 0.737 | GPT-5.5                  | OpenAI      | flocta     | $0.00 | −100% | $11.25 |    68 | 1.1M |     0.375 |     0.173 |     0.129 |     0.043 |     0.018 |
|  9 | 0.736 | 0.739 | DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.45 |     — |      — |   125 | 1.0M |     0.351 |     0.182 |     0.131 |     0.046 |     0.030 |
| 10 | 0.732 | 0.757 | Kimi K3                  | Moonshot AI | openrouter | $3.72 |     — |      — |    87 | 1.0M |     0.371 |     0.182 |     0.136 |     0.046 |     0.022 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 142 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model            | org       | prov       |   $/M |  disc |   base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | ---------------- | --------- | ---------- | ----: | ----: | -----: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.906 | 0.906 | ★ Gemini 4 Neon  | Google    | flocta     | $0.00 | −100% |  $6.00 |    55 | 1.0M |   0.785 |    0.098 |     0.022 |
|  2 | 0.873 | 0.873 | Gemini 4 Carbon  | Google    | flocta     | $0.00 | −100% |  $4.00 |    37 | 1.0M |   0.764 |    0.092 |     0.017 |
|  3 | 0.840 | 0.840 | Gemini 4 Argon   | Google    | flocta     | $0.00 | −100% |  $4.00 |    41 | 1.0M |   0.727 |    0.095 |     0.019 |
|  4 | 0.839 | 0.839 | GPT-5.6 Sol      | OpenAI    | flocta     | $0.00 | −100% |  $8.00 |    71 | 1.1M |   0.715 |    0.098 |     0.026 |
|  5 | 0.827 | 0.827 | GPT-6.2 Astra    | OpenAI    | flocta     | $0.00 | −100% | $16.00 |    43 | 1.1M |   0.778 |    0.030 |     0.019 |
|  6 | 0.790 | 0.790 | GPT-6.2 Sol      | OpenAI    | flocta     | $0.00 | −100% |  $4.00 |    65 | 1.1M |   0.735 |    0.030 |     0.024 |
|  7 | 0.790 | 0.790 | Gemini 3.8 Flash | Google    | flocta     | $0.00 | −100% |  $1.50 |    89 | 1.0M |   0.676 |    0.086 |     0.028 |
|  8 | 0.782 | 0.782 | Gemini 3.7 Flash | Google    | flocta     | $0.00 | −100% |  $1.50 |    80 | 1.0M |   0.659 |    0.096 |     0.027 |
|  9 | 0.777 | 0.839 | Muse Spark 1.3   | Meta      | openrouter | $3.71 |     — |      — |    91 | 1.0M |   0.707 |    0.100 |     0.032 |
| 10 | 0.777 | 0.777 | Claude Opus 5    | Anthropic | flocta     | $0.00 | −100% | $10.00 |    64 | 1.0M |   0.722 |    0.030 |     0.024 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 142 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.876 | 0.886 | ★ MiniMax M3.1 Flash     | MiniMax                   | openrouter | $0.26 |    — |    — |   175 | 1.0M |      0.415 |     0.362 |      0.108 |
|  2 | 0.870 | 0.880 | ★ DeepSeek-V4.1-Flash    | DeepSeek                  | openrouter | $0.24 |    — |    — |   171 | 1.0M |      0.400 |     0.368 |      0.112 |
|  3 | 0.868 | 0.881 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.32 |    — |    — |   125 | 1.0M |      0.393 |     0.376 |      0.113 |
|  4 | 0.849 | 0.858 | ★ MiMo-V2.6-Flash        | Xiaomi                    | openrouter | $0.23 |    — |    — |    97 | 1.0M |      0.415 |     0.342 |      0.100 |
|  5 | 0.838 | 0.856 | Beam 1.0                 | Reflection AI             | openrouter | $0.44 |    — |    — |   405 | 1.0M |      0.415 |     0.340 |      0.101 |
|  6 | 0.826 | 0.848 | Qwen3.8-27B              | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    97 | 262k |      0.415 |     0.340 |      0.093 |
|  7 | 0.824 | 0.844 | Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   161 | 256k |      0.375 |     0.360 |      0.108 |
|  8 | 0.815 | 0.821 | ★ Inkling 2 Mini         | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    83 | 1.0M |      0.409 |     0.320 |      0.092 |
|  9 | 0.815 | 0.818 | ★ GLM-5.3-Flash          | Zhipu AI                  | openrouter | $0.08 |    — |    — |   102 | 1.0M |      0.358 |     0.364 |      0.096 |
| 10 | 0.780 | 0.862 | Muse Spark Open          | Meta                      | openrouter | $2.00 |    — |    — |   196 | 1.0M |      0.413 |     0.348 |      0.101 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 142 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                    | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | ------------------------ | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.925 | 0.934 | ★ MiniMax M3.1 Flash     | MiniMax                   | openrouter | $0.26 |    — |    — |   175 | 1.0M |      0.583 |     0.351 |
|  2 | 0.911 | 0.933 | DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.66 |    — |    — |   171 | 1.0M |      0.577 |     0.356 |
|  3 | 0.907 | 0.915 | ★ MiMo-V2.6-Flash        | Xiaomi                    | openrouter | $0.23 |    — |    — |    97 | 1.0M |      0.583 |     0.331 |
|  4 | 0.904 | 0.915 | DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.32 |    — |    — |   125 | 1.0M |      0.551 |     0.363 |
|  5 | 0.898 | 0.912 | Beam 1.0                 | Reflection AI             | openrouter | $0.44 |    — |    — |   405 | 1.0M |      0.583 |     0.329 |
|  6 | 0.895 | 0.913 | Qwen3.8-27B              | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    97 | 262k |      0.583 |     0.329 |
|  7 | 0.879 | 0.883 | ★ Inkling 2 Mini         | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    83 | 1.0M |      0.574 |     0.309 |
|  8 | 0.860 | 0.875 | Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   161 | 256k |      0.527 |     0.348 |
|  9 | 0.852 | 0.854 | ★ GLM-5.3-Flash          | Zhipu AI                  | openrouter | $0.08 |    — |    — |   102 | 1.0M |      0.502 |     0.352 |
| 10 | 0.850 | 0.916 | Muse Spark Open          | Meta                      | openrouter | $2.00 |    — |    — |   196 | 1.0M |      0.580 |     0.336 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 142 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                    | org         | prov       |   $/M |  disc |   base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | ------------------------ | ----------- | ---------- | ----: | ----: | -----: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.816 | 0.816 | ★ Gemini 4 Neon          | Google      | flocta     | $0.00 | −100% |  $6.00 |    55 | 1.0M |    0.244 |      0.149 |      0.146 |     0.248 |     0.029 |
|  2 | 0.814 | 0.814 | GPT-6.2 Astra            | OpenAI      | flocta     | $0.00 | −100% | $16.00 |    43 | 1.1M |    0.241 |      0.149 |      0.153 |     0.246 |     0.025 |
|  3 | 0.784 | 0.784 | Gemini 4 Carbon          | Google      | flocta     | $0.00 | −100% |  $4.00 |    37 | 1.0M |    0.236 |      0.137 |      0.148 |     0.241 |     0.022 |
|  4 | 0.767 | 0.767 | GPT-6.2 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $4.00 |    65 | 1.1M |    0.224 |      0.136 |      0.143 |     0.232 |     0.032 |
|  5 | 0.751 | 0.755 | DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.45 |     — |      — |   125 | 1.0M |    0.215 |      0.131 |      0.135 |     0.221 |     0.054 |
|  6 | 0.748 | 0.748 | Gemini 4 Argon           | Google      | flocta     | $0.00 | −100% |  $4.00 |    41 | 1.0M |    0.222 |      0.133 |      0.140 |     0.230 |     0.024 |
|  7 | 0.746 | 0.748 | DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.35 |     — |      — |   171 | 1.0M |    0.210 |      0.133 |      0.134 |     0.216 |     0.055 |
|  8 | 0.742 | 0.768 | Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.41 |     — |      — |    99 | 1.0M |    0.224 |      0.130 |      0.139 |     0.234 |     0.041 |
|  9 | 0.736 | 0.736 | GPT-5.6 Sol              | OpenAI      | flocta     | $0.00 | −100% |  $8.00 |    71 | 1.1M |    0.214 |      0.125 |      0.138 |     0.226 |     0.033 |
| 10 | 0.724 | 0.728 | GLM-5.3                  | Zhipu AI    | openrouter | $0.57 |     — |      — |    97 | 1.0M |    0.206 |      0.129 |      0.133 |     0.219 |     0.042 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 142 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                    | org           | prov       |   $/M |  disc |   base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | ------------------------ | ------------- | ---------- | ----: | ----: | -----: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.875 | 0.875 | ★ Gemini 4 Neon          | Google        | flocta     | $0.00 | −100% |  $6.00 |    55 | 1.0M |     0.729 |    0.079 |      0.066 |
|  2 | 0.834 | 0.834 | Gemini 4 Carbon          | Google        | flocta     | $0.00 | −100% |  $4.00 |    37 | 1.0M |     0.710 |    0.074 |      0.050 |
|  3 | 0.819 | 0.819 | GPT-5.6 Sol              | OpenAI        | flocta     | $0.00 | −100% |  $8.00 |    71 | 1.1M |     0.664 |    0.079 |      0.076 |
|  4 | 0.807 | 0.807 | Gemini 4 Argon           | Google        | flocta     | $0.00 | −100% |  $4.00 |    41 | 1.0M |     0.675 |    0.076 |      0.055 |
|  5 | 0.803 | 0.803 | GPT-6.2 Astra            | OpenAI        | flocta     | $0.00 | −100% | $16.00 |    43 | 1.1M |     0.723 |    0.024 |      0.056 |
|  6 | 0.791 | 0.797 | DeepSeek-V4.1-Flash-1017 | DeepSeek      | openrouter | $0.45 |     — |      — |   125 | 1.0M |     0.648 |    0.024 |      0.124 |
|  7 | 0.785 | 0.796 | Beam 1.0                 | Reflection AI | openrouter | $0.81 |     — |      — |   405 | 1.0M |     0.587 |    0.078 |      0.131 |
|  8 | 0.785 | 0.831 | Muse Spark 1.3           | Meta          | openrouter | $3.71 |     — |      — |    91 | 1.0M |     0.657 |    0.081 |      0.093 |
|  9 | 0.781 | 0.781 | Gemini 3.8 Flash         | Google        | flocta     | $0.00 | −100% |  $1.50 |    89 | 1.0M |     0.628 |    0.069 |      0.084 |
| 10 | 0.781 | 0.785 | DeepSeek-V4.1-Flash      | DeepSeek      | openrouter | $0.35 |     — |      — |   171 | 1.0M |     0.635 |    0.024 |      0.126 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 98 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M |  disc |   base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ----: | -----: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.814 | 0.818 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.45 |     — |      — |   125 | 1.0M |     0.273 |     0.053 |     0.141 |      0.171 |     0.181 |    — |
|  2 | 0.812 | 0.812 | ★ Gemini 4 Neon            | Google      | flocta     | $0.00 | −100% |  $6.00 |    55 | 1.0M |     0.307 |     0.058 |     0.154 |      0.091 |     0.202 | 1297 |
|  3 | 0.796 | 0.831 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.41 |     — |      — |    99 | 1.0M |     0.290 |     0.055 |     0.160 |      0.129 |     0.198 | 1293 |
|  4 | 0.776 | 0.776 | Claude Opus 5              | Anthropic   | flocta     | $0.00 | −100% | $10.00 |    64 | 1.0M |     0.283 |     0.052 |     0.157 |      0.099 |     0.185 | 1234 |
|  5 | 0.773 | 0.811 | Kimi K3                    | Moonshot AI | openrouter | $3.72 |     — |      — |    87 | 1.0M |     0.274 |     0.053 |     0.149 |      0.127 |     0.208 | 1266 |
|  6 | 0.772 | 0.772 | Gemini 4 Carbon            | Google      | flocta     | $0.00 | −100% |  $4.00 |    37 | 1.0M |     0.299 |     0.058 |     0.142 |      0.069 |     0.204 |    — |
|  7 | 0.772 | 0.772 | GPT-5.6 Sol                | OpenAI      | flocta     | $0.00 | −100% |  $8.00 |    71 | 1.1M |     0.280 |     0.054 |     0.145 |      0.104 |     0.188 | 1158 |
|  8 | 0.767 | 0.767 | Gemini 4 Hydrogen          | Google      | flocta     | $0.00 | −100% |  $3.00 |   133 | 1.0M |     0.264 |     0.041 |     0.125 |      0.137 |     0.199 |    — |
|  9 | 0.764 | 0.802 | Muse Spark Open            | Meta        | openrouter | $3.71 |     — |      — |   196 | 1.0M |     0.253 |     0.048 |     0.138 |      0.180 |     0.184 |    — |
| 10 | 0.761 | 0.761 | Gemini 4 Argon             | Google      | flocta     | $0.00 | −100% |  $4.00 |    41 | 1.0M |     0.285 |     0.055 |     0.149 |      0.076 |     0.196 | 1279 |
focus: website — coverage 141/456 (30.9%) ok; dispersion 0.993 ok; composition ok; freshness 0.0mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "flocta/vertex_ai/gemini-4-neon:medium"
  smol: "openrouter/deepseek/deepseek-v4.1-flash@coreweave/fp8:off"
  slow: "flocta/vertex_ai/gemini-4-neon:high"
  vision: "flocta/vertex_ai/gemini-4-neon:medium"
  plan: "flocta/vertex_ai/gemini-4-neon:medium"
  commit: "openrouter/minimax/minimax-m3.1-flash@digitalocean:off"
  tiny: "openrouter/minimax/minimax-m3.1-flash@digitalocean:off"
  task: "flocta/vertex_ai/gemini-4-neon:medium"
  advisor: "flocta/vertex_ai/gemini-4-neon:medium"
  designer: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:low"
