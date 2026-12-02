llm-stats.com best-fit ranking per omp model role — 456 models, 2026-12-02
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
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 149/456, priced 148; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 141 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.854 | 0.885 | ★ Gemini 4 Neon            | Google      | flocta     | $5.57 | −50% |  $6.00 |    74 | 1.0M |     0.537 |      0.151 |    0.103 |      0.076 |     0.019 |
|  2 | 0.817 | 0.859 | Gemini 4 Carbon            | Google      | flocta     | $7.43 | −50% |  $8.00 |    44 | 1.0M |     0.523 |      0.153 |    0.100 |      0.070 |     0.014 |
|  3 | 0.811 | 0.831 | ★ GPT-6.2 Sol              | OpenAI      | flocta     | $3.71 | −50% |  $4.00 |    66 | 1.1M |     0.503 |      0.147 |    0.095 |      0.069 |     0.018 |
|  4 | 0.810 | 0.829 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.41 |    — |      — |    74 | 1.0M |     0.506 |      0.143 |    0.094 |      0.066 |     0.019 |
|  5 | 0.800 | 0.801 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.25 |    — |      — |   104 | 1.0M |     0.477 |      0.139 |    0.091 |      0.066 |     0.028 |
|  6 | 0.799 | 0.882 | GPT-6.2 Astra              | OpenAI      | flocta     | $14.9 | −50% | $16.00 |    45 | 1.1M |     0.532 |      0.158 |    0.102 |      0.076 |     0.014 |
|  7 | 0.789 | 0.791 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $0.35 |    — |      — |   155 | 1.0M |     0.467 |      0.138 |    0.089 |      0.068 |     0.029 |
|  8 | 0.782 | 0.786 | GLM-5.3                    | Zhipu AI    | openrouter | $0.69 |    — |      — |    97 | 1.0M |     0.474 |      0.137 |    0.087 |      0.066 |     0.023 |
|  9 | 0.778 | 0.798 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |      — |   128 | 1.0M |     0.484 |      0.136 |    0.089 |      0.065 |     0.024 |
| 10 | 0.773 | 0.814 | Gemini 4 Argon             | Google      | flocta     | $7.43 | −50% |  $8.00 |    33 | 1.0M |     0.497 |      0.144 |    0.094 |      0.068 |     0.011 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 141 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.834 | 0.856 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.52 |    — |    — |   155 | 1.0M |    0.395 |     0.244 |      0.125 |      0.092 |
|  2 | 0.813 | 0.821 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.17 |    — |    — |   104 | 1.0M |    0.356 |     0.249 |      0.125 |      0.090 |
|  3 | 0.800 | 0.819 | Beam 1.0                   | Reflection AI             | openrouter | $0.47 |    — |    — |   306 | 1.0M |    0.400 |     0.225 |      0.113 |      0.081 |
|  4 | 0.798 | 0.808 | MiniMax M3.1 Flash         | MiniMax                   | openrouter | $0.24 |    — |    — |   140 | 1.0M |    0.362 |     0.240 |      0.121 |      0.085 |
|  5 | 0.779 | 0.801 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    88 | 262k |    0.400 |     0.226 |      0.103 |      0.072 |
|  6 | 0.778 | 0.786 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.19 |    — |    — |   109 | 1.0M |    0.351 |     0.241 |      0.107 |      0.086 |
|  7 | 0.777 | 0.796 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   121 | 256k |    0.351 |     0.239 |      0.120 |      0.086 |
|  8 | 0.771 | 0.778 | MiMo-V2.6-Flash            | Xiaomi                    | openrouter | $0.18 |    — |    — |    72 | 1.0M |    0.356 |     0.227 |      0.112 |      0.083 |
|  9 | 0.754 | 0.759 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    72 | 1.0M |    0.373 |     0.212 |      0.103 |      0.071 |
| 10 | 0.730 | 0.750 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.48 |    — |    — |    97 | 1.0M |    0.290 |     0.247 |      0.124 |      0.089 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 141 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.885 | 0.907 | ★ Gemini 4 Neon            | Google      | flocta     | $8.14 | −50% |  $6.00 |    74 | 1.0M |     0.620 |      0.151 |    0.112 |     0.025 |
|  2 | 0.854 | 0.882 | Gemini 4 Carbon            | Google      | flocta     | $10.9 | −50% |  $8.00 |    44 | 1.0M |     0.603 |      0.153 |    0.108 |     0.018 |
|  3 | 0.844 | 0.901 | GPT-6.2 Astra              | OpenAI      | flocta     | $21.7 | −50% | $16.00 |    45 | 1.1M |     0.614 |      0.158 |    0.110 |     0.019 |
|  4 | 0.839 | 0.853 | ★ GPT-6.2 Sol              | OpenAI      | flocta     | $5.43 | −50% |  $4.00 |    66 | 1.1M |     0.581 |      0.147 |    0.103 |     0.023 |
|  5 | 0.838 | 0.855 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $6.49 |    — |      — |    74 | 1.0M |     0.584 |      0.143 |    0.102 |     0.025 |
|  6 | 0.824 | 0.825 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.47 |    — |      — |   104 | 1.0M |     0.551 |      0.139 |    0.098 |     0.037 |
|  7 | 0.812 | 0.815 | DeepSeek-V4.1-Flash        | DeepSeek    | openrouter | $1.42 |    — |      — |   155 | 1.0M |     0.539 |      0.138 |    0.096 |     0.042 |
|  8 | 0.809 | 0.823 | Muse Spark 1.3             | Meta        | openrouter | $5.43 |    — |      — |   128 | 1.0M |     0.559 |      0.136 |    0.096 |     0.032 |
|  9 | 0.806 | 0.834 | Gemini 4 Argon             | Google      | flocta     | $10.9 | −50% |  $8.00 |    33 | 1.0M |     0.574 |      0.144 |    0.101 |     0.015 |
| 10 | 0.805 | 0.808 | GLM-5.3                    | Zhipu AI    | openrouter | $1.31 |    — |      — |    97 | 1.0M |     0.547 |      0.137 |    0.094 |     0.031 |

## @vision — Image understanding: vision index dominates
eligible: 79 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |   base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.777 | 0.800 | ★ Kimi K3.1 Pro            | Moonshot AI               | openrouter | $3.41 |    — |      — |    74 | 1.0M |     0.399 |     0.193 |     0.142 |     0.047 |     0.019 |
|  2 | 0.769 | 0.807 | ★ Gemini 4 Neon            | Google                    | flocta     | $5.57 | −50% |  $6.00 |    74 | 1.0M |     0.384 |     0.204 |     0.150 |     0.050 |     0.018 |
|  3 | 0.736 | 0.738 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.25 |    — |      — |   104 | 1.0M |     0.351 |     0.182 |     0.131 |     0.046 |     0.028 |
|  4 | 0.732 | 0.757 | GPT-6.1 Sol                | OpenAI                    | flocta     | $3.71 | −50% |  $4.00 |    43 | 1.1M |     0.377 |     0.187 |     0.135 |     0.045 |     0.013 |
|  5 | 0.729 | 0.754 | Kimi K3                    | Moonshot AI               | openrouter | $3.72 |    — |      — |    82 | 1.0M |     0.371 |     0.182 |     0.136 |     0.046 |     0.019 |
|  6 | 0.725 | 0.727 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |      — |    76 | 1.0M |     0.362 |     0.174 |     0.132 |     0.041 |     0.019 |
|  7 | 0.721 | 0.724 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.30 |    — |      — |   155 | 1.0M |     0.342 |     0.178 |     0.130 |     0.046 |     0.028 |
|  8 | 0.721 | 0.784 | Claude Opus 5              | Anthropic                 | flocta     | $9.29 | −50% | $10.00 |    64 | 1.0M |     0.393 |     0.188 |     0.141 |     0.045 |     0.017 |
|  9 | 0.720 | 0.746 | Muse Spark 1.1             | Meta                      | openrouter | $3.71 |    — |      — |   175 | 1.0M |     0.370 |     0.176 |     0.134 |     0.040 |     0.026 |
| 10 | 0.720 | 0.722 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.27 |    — |      — |   109 | 1.0M |     0.348 |     0.176 |     0.131 |     0.039 |     0.027 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 141 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |  base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.816 | 0.909 | ★ Gemini 4 Neon            | Google                    | flocta     | $5.57 | −50% | $6.00 |    74 | 1.0M |   0.785 |    0.098 |     0.026 |
|  2 | 0.780 | 0.842 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |     — |   128 | 1.0M |   0.707 |    0.100 |     0.034 |
|  3 | 0.766 | 0.789 | ★ Gemini 3.8 Flash         | Google                    | flocta     | $1.39 | −50% | $1.50 |    83 | 1.0M |   0.676 |    0.086 |     0.028 |
|  4 | 0.765 | 0.772 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |     — |    76 | 1.0M |   0.670 |    0.076 |     0.027 |
|  5 | 0.764 | 0.768 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.25 |    — |     — |   104 | 1.0M |   0.698 |    0.030 |     0.040 |
|  6 | 0.759 | 0.782 | Gemini 3.7 Flash           | Google                    | flocta     | $1.39 | −50% | $1.50 |    78 | 1.0M |   0.659 |    0.096 |     0.027 |
|  7 | 0.757 | 0.771 | Beam 1.0                   | Reflection AI             | openrouter | $0.81 |    — |     — |   306 | 1.0M |   0.631 |    0.096 |     0.043 |
|  8 | 0.751 | 0.875 | Gemini 4 Carbon            | Google                    | flocta     | $7.43 | −50% | $8.00 |    44 | 1.0M |   0.764 |    0.092 |     0.019 |
|  9 | 0.749 | 0.754 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.30 |    — |     — |   155 | 1.0M |   0.683 |    0.030 |     0.040 |
| 10 | 0.745 | 0.754 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.57 |    — |     — |    97 | 1.0M |   0.693 |    0.030 |     0.031 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 141 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.869 | 0.890 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.52 |    — |    — |   155 | 1.0M |      0.410 |     0.368 |      0.112 |
|  2 | 0.851 | 0.858 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.17 |    — |    — |   104 | 1.0M |      0.370 |     0.376 |      0.113 |
|  3 | 0.837 | 0.847 | MiniMax M3.1 Flash         | MiniMax                   | openrouter | $0.24 |    — |    — |   140 | 1.0M |      0.376 |     0.362 |      0.108 |
|  4 | 0.837 | 0.856 | Beam 1.0                   | Reflection AI             | openrouter | $0.47 |    — |    — |   306 | 1.0M |      0.415 |     0.340 |      0.101 |
|  5 | 0.826 | 0.848 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    88 | 262k |      0.415 |     0.340 |      0.093 |
|  6 | 0.817 | 0.825 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.19 |    — |    — |   109 | 1.0M |      0.365 |     0.364 |      0.096 |
|  7 | 0.813 | 0.832 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   121 | 256k |      0.364 |     0.360 |      0.108 |
|  8 | 0.805 | 0.812 | MiMo-V2.6-Flash            | Xiaomi                    | openrouter | $0.18 |    — |    — |    72 | 1.0M |      0.370 |     0.342 |      0.100 |
|  9 | 0.794 | 0.799 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    72 | 1.0M |      0.387 |     0.320 |      0.092 |
| 10 | 0.767 | 0.810 | GLM-5.2                    | Zhipu AI                  | openrouter | $1.07 |    — |    — |   121 | 1.0M |      0.367 |     0.344 |      0.100 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 141 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.914 | 0.932 | ★ DeepSeek-V4.1-Flash      | DeepSeek                  | openrouter | $0.52 |    — |    — |   155 | 1.0M |      0.576 |     0.356 |
|  2 | 0.896 | 0.912 | ★ Beam 1.0                 | Reflection AI             | openrouter | $0.47 |    — |    — |   306 | 1.0M |      0.583 |     0.329 |
|  3 | 0.895 | 0.913 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    88 | 262k |      0.583 |     0.329 |
|  4 | 0.876 | 0.882 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.17 |    — |    — |   104 | 1.0M |      0.519 |     0.363 |
|  5 | 0.870 | 0.878 | MiniMax M3.1 Flash         | MiniMax                   | openrouter | $0.24 |    — |    — |   140 | 1.0M |      0.528 |     0.351 |
|  6 | 0.859 | 0.868 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.30 |    — |    — |   109 | 1.0M |      0.516 |     0.352 |
|  7 | 0.848 | 0.853 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    72 | 1.0M |      0.544 |     0.309 |
|  8 | 0.844 | 0.850 | MiMo-V2.6-Flash            | Xiaomi                    | openrouter | $0.18 |    — |    — |    72 | 1.0M |      0.519 |     0.331 |
|  9 | 0.844 | 0.860 | Inkling 2 Small            | Thinking Machines Lab     | openrouter | $0.47 |    — |    — |   121 | 256k |      0.511 |     0.348 |
| 10 | 0.824 | 0.833 | GPT OSS 120B               | OpenAI                    | openrouter | $0.26 |    — |    — |    76 | 131k |      0.583 |     0.250 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 141 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   | prov       |   $/M | disc |  base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.779 | 0.821 | ★ Gemini 4 Neon            | Google                | flocta     | $5.57 | −50% | $6.00 |    74 | 1.0M |    0.244 |      0.149 |      0.146 |     0.248 |     0.034 |
|  2 | 0.750 | 0.752 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | openrouter | $0.25 |    — |     — |   104 | 1.0M |    0.215 |      0.131 |      0.135 |     0.221 |     0.051 |
|  3 | 0.744 | 0.750 | DeepSeek-V4.1-Flash        | DeepSeek              | openrouter | $0.75 |    — |     — |   155 | 1.0M |    0.210 |      0.133 |      0.134 |     0.216 |     0.057 |
|  4 | 0.739 | 0.767 | ★ GPT-6.2 Sol              | OpenAI                | flocta     | $3.71 | −50% | $4.00 |    66 | 1.1M |    0.224 |      0.136 |      0.143 |     0.232 |     0.032 |
|  5 | 0.736 | 0.761 | ★ Kimi K3.1 Pro            | Moonshot AI           | openrouter | $3.41 |    — |     — |    74 | 1.0M |    0.224 |      0.130 |      0.139 |     0.234 |     0.034 |
|  6 | 0.732 | 0.788 | Gemini 4 Carbon            | Google                | flocta     | $7.43 | −50% | $8.00 |    44 | 1.0M |    0.236 |      0.137 |      0.148 |     0.241 |     0.025 |
|  7 | 0.723 | 0.728 | GLM-5.3                    | Zhipu AI              | openrouter | $0.69 |    — |     — |    97 | 1.0M |    0.206 |      0.129 |      0.133 |     0.219 |     0.042 |
|  8 | 0.717 | 0.720 | MiniMax M3.1 Flash         | MiniMax               | openrouter | $0.44 |    — |     — |   140 | 1.0M |    0.203 |      0.123 |      0.130 |     0.213 |     0.052 |
|  9 | 0.710 | 0.738 | Muse Spark 1.3             | Meta                  | openrouter | $3.71 |    — |     — |   128 | 1.0M |    0.210 |      0.128 |      0.132 |     0.224 |     0.044 |
| 10 | 0.707 | 0.710 | Inkling 2 Small            | Thinking Machines Lab | openrouter | $0.44 |    — |     — |   121 | 256k |    0.197 |      0.125 |      0.129 |     0.211 |     0.047 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 141 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |  base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.816 | 0.886 | ★ Gemini 4 Neon            | Google                    | flocta     | $5.57 | −50% | $6.00 |    74 | 1.0M |     0.729 |    0.079 |      0.077 |
|  2 | 0.793 | 0.839 | ★ Muse Spark 1.3           | Meta                      | openrouter | $3.71 |    — |     — |   128 | 1.0M |     0.657 |    0.081 |      0.101 |
|  3 | 0.786 | 0.790 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.25 |    — |     — |   104 | 1.0M |     0.648 |    0.024 |      0.117 |
|  4 | 0.784 | 0.796 | ★ Beam 1.0                 | Reflection AI             | openrouter | $0.88 |    — |     — |   306 | 1.0M |     0.587 |    0.078 |      0.131 |
|  5 | 0.779 | 0.789 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.75 |    — |     — |   155 | 1.0M |     0.635 |    0.024 |      0.129 |
|  6 | 0.764 | 0.768 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.27 |    — |     — |   109 | 1.0M |     0.628 |    0.024 |      0.115 |
|  7 | 0.763 | 0.768 | MiniMax M3.1 Flash         | MiniMax                   | openrouter | $0.44 |    — |     — |   140 | 1.0M |     0.625 |    0.024 |      0.119 |
|  8 | 0.761 | 0.779 | Gemini 3.8 Flash           | Google                    | flocta     | $1.39 | −50% | $1.50 |    83 | 1.0M |     0.628 |    0.069 |      0.082 |
|  9 | 0.758 | 0.763 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.43 |    — |     — |    76 | 1.0M |     0.622 |    0.061 |      0.080 |
| 10 | 0.755 | 0.763 | GLM-5.3                    | Zhipu AI                  | openrouter | $0.69 |    — |     — |    97 | 1.0M |     0.644 |    0.024 |      0.095 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 96 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |  base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.806 | 0.808 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.25 |    — |     — |   104 | 1.0M |     0.273 |     0.053 |     0.141 |      0.161 |     0.181 |    — |
|  2 | 0.777 | 0.813 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $3.54 |    — |     — |    74 | 1.0M |     0.290 |     0.055 |     0.160 |      0.111 |     0.198 | 1292 |
|  3 | 0.770 | 0.827 | ★ Gemini 4 Neon            | Google      | flocta     | $5.57 | −50% | $6.00 |    74 | 1.0M |     0.307 |     0.058 |     0.154 |      0.106 |     0.202 | 1297 |
|  4 | 0.768 | 0.806 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |     — |   128 | 1.0M |     0.277 |     0.052 |     0.127 |      0.139 |     0.211 | 1264 |
|  5 | 0.760 | 0.806 | Kimi K3                    | Moonshot AI | openrouter | $4.54 |    — |     — |    82 | 1.0M |     0.274 |     0.053 |     0.149 |      0.124 |     0.207 | 1265 |
|  6 | 0.748 | 0.750 | GLM-5.3-Flash              | Zhipu AI    | openrouter | $0.27 |    — |     — |   109 | 1.0M |     0.265 |     0.045 |     0.140 |      0.159 |     0.142 |    — |
|  7 | 0.739 | 0.777 | Muse Spark Open            | Meta        | openrouter | $3.71 |    — |     — |   117 | 1.0M |     0.253 |     0.048 |     0.138 |      0.153 |     0.185 |    — |
|  8 | 0.732 | 0.746 | Gemini 3.8 Flash           | Google      | flocta     | $1.39 | −50% | $1.50 |    83 | 1.0M |     0.265 |     0.048 |     0.144 |      0.112 |     0.178 | 1204 |
|  9 | 0.729 | 0.758 | Gemini 4 Hydrogen          | Google      | flocta     | $2.79 | −50% | $3.00 |   112 | 1.0M |     0.264 |     0.041 |     0.125 |      0.128 |     0.199 |    — |
| 10 | 0.729 | 0.767 | Muse Spark 1.1             | Meta        | openrouter | $3.71 |    — |     — |   175 | 1.0M |     0.264 |     0.046 |     0.148 |      0.152 |     0.156 |    — |
focus: website — coverage 141/456 (30.9%) ok; dispersion 0.993 ok; composition ok; freshness 0.0mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter/<id>@<slug> for a route, <provider>/<id> for a provider offer); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "flocta/vertex_ai/gemini-4-neon:medium"
  smol: "openrouter/deepseek/deepseek-v4.1-flash@together:off"
  slow: "flocta/vertex_ai/gemini-4-neon:high"
  vision: "openrouter/moonshotai/kimi-k3.1-pro@wafer/us:low"
  plan: "flocta/vertex_ai/gemini-4-neon:medium"
  commit: "openrouter/deepseek/deepseek-v4.1-flash@together:off"
  tiny: "openrouter/deepseek/deepseek-v4.1-flash@together:off"
  task: "flocta/vertex_ai/gemini-4-neon:medium"
  advisor: "flocta/vertex_ai/gemini-4-neon:medium"
  designer: "openrouter/deepseek/deepseek-v4.1-flash-1017@wafer/mxfp4:low"
