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
Throughput + price: OpenRouter per-provider routes under the default price-based routing (weight 1/price² over stable standard-tier providers; p50 tok/s of routed traffic; $/M 3:1 in:out), throughput 149/462, priced 149; models without OpenRouter throughput or a billed route are not ranked.

## @default — Main workhorse: strong general coding-agent quality, sane cost
eligible: 142 — λ 0.00556 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.868 | 0.883 | ★ Gemini 4 Neon            | Google      | flocta     | $2.79 | −75% |  $6.00 |    62 | 1.0M |     0.536 |      0.151 |    0.103 |      0.076 |     0.017 |
|  2 | 0.839 | 0.860 | Gemini 4 Carbon            | Google      | flocta     | $3.71 | −75% |  $8.00 |    46 | 1.0M |     0.523 |      0.153 |    0.100 |      0.070 |     0.014 |
|  3 | 0.839 | 0.880 | GPT-6.2 Astra              | OpenAI      | flocta     | $7.43 | −75% | $16.00 |    40 | 1.1M |     0.531 |      0.158 |    0.102 |      0.076 |     0.013 |
|  4 | 0.819 | 0.829 | ★ GPT-6.2 Sol              | OpenAI      | flocta     | $1.86 | −75% |  $4.00 |    59 | 1.1M |     0.502 |      0.147 |    0.095 |      0.069 |     0.016 |
|  5 | 0.810 | 0.826 | Kimi K3.1 Pro              | Moonshot AI | openrouter | $2.86 |    — |      — |    50 | 1.0M |     0.506 |      0.144 |    0.095 |      0.067 |     0.015 |
|  6 | 0.802 | 0.807 | ★ ERNIE 5.5 Flash Preview  | Baidu       | openrouter | $0.91 |    — |      — |   149 | 1.0M |     0.487 |      0.136 |    0.091 |      0.068 |     0.025 |
|  7 | 0.799 | 0.803 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |      — |   108 | 1.0M |     0.476 |      0.138 |    0.091 |      0.066 |     0.032 |
|  8 | 0.797 | 0.818 | Gemini 4 Argon             | Google      | flocta     | $3.71 | −75% |  $8.00 |    40 | 1.0M |     0.497 |      0.145 |    0.094 |      0.068 |     0.013 |
|  9 | 0.787 | 0.789 | ★ DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.35 |    — |      — |   139 | 1.0M |     0.466 |      0.138 |    0.089 |      0.067 |     0.028 |
| 10 | 0.778 | 0.785 | GLM-5.3                    | Zhipu AI    | openrouter | $1.24 |    — |      — |    58 | 1.0M |     0.473 |      0.136 |    0.087 |      0.065 |     0.023 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 142 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.842 | 0.863 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   108 | 1.0M |    0.400 |     0.248 |      0.125 |      0.090 |
|  2 | 0.809 | 0.818 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.24 |    — |    — |   165 | 256k |    0.373 |     0.238 |      0.120 |      0.086 |
|  3 | 0.806 | 0.816 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.24 |    — |    — |   139 | 1.0M |    0.356 |     0.243 |      0.125 |      0.092 |
|  4 | 0.795 | 0.805 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.23 |    — |    — |   110 | 1.0M |    0.359 |     0.240 |      0.121 |      0.084 |
|  5 | 0.794 | 0.819 | Beam 1.0                   | Reflection AI             | openrouter | $0.60 |    — |    — |   241 | 1.0M |    0.400 |     0.225 |      0.112 |      0.081 |
|  6 | 0.789 | 0.803 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.36 |    — |    — |    93 | 1.0M |    0.368 |     0.241 |      0.107 |      0.086 |
|  7 | 0.769 | 0.791 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    71 | 262k |    0.391 |     0.225 |      0.103 |      0.072 |
|  8 | 0.767 | 0.787 | ERNIE 5.5 Flash Preview    | Baidu                     | openrouter | $0.49 |    — |    — |   149 | 1.0M |    0.318 |     0.254 |      0.123 |      0.093 |
|  9 | 0.747 | 0.768 | GPT-5.6 Luna               | OpenAI                    | openrouter | $0.50 |    — |    — |   106 | 1.1M |    0.357 |     0.224 |      0.111 |      0.076 |
| 10 | 0.746 | 0.751 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    81 | 1.0M |    0.364 |     0.212 |      0.104 |      0.071 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 142 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                     | org         | prov       |   $/M | disc |   base | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | ------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.894 | 0.904 | ★ Gemini 4 Neon           | Google      | flocta     | $4.07 | −75% |  $6.00 |    62 | 1.0M |     0.619 |      0.151 |    0.112 |     0.023 |
|  2 | 0.870 | 0.899 | GPT-6.2 Astra             | OpenAI      | flocta     | $10.9 | −75% | $16.00 |    40 | 1.1M |     0.613 |      0.158 |    0.110 |     0.017 |
|  3 | 0.869 | 0.883 | Gemini 4 Carbon           | Google      | flocta     | $5.43 | −75% |  $8.00 |    46 | 1.0M |     0.603 |      0.153 |    0.108 |     0.019 |
|  4 | 0.844 | 0.851 | ★ GPT-6.2 Sol             | OpenAI      | flocta     | $2.71 | −75% |  $4.00 |    59 | 1.1M |     0.579 |      0.147 |    0.102 |     0.022 |
|  5 | 0.837 | 0.863 | Kimi K3.1 Pro             | Moonshot AI | openrouter | $9.77 |    — |      — |    50 | 1.0M |     0.584 |      0.144 |    0.103 |     0.033 |
|  6 | 0.826 | 0.830 | ★ ERNIE 5.5 Flash Preview | Baidu       | openrouter | $1.34 |    — |      — |   149 | 1.0M |     0.561 |      0.136 |    0.099 |     0.033 |
|  7 | 0.824 | 0.838 | Gemini 4 Argon            | Google      | flocta     | $5.43 | −75% |  $8.00 |    40 | 1.0M |     0.574 |      0.145 |    0.102 |     0.017 |
|  8 | 0.824 | 0.828 | DeepSeek-V4.1-Flash-1017  | DeepSeek    | openrouter | $1.42 |    — |      — |   108 | 1.0M |     0.549 |      0.138 |    0.098 |     0.042 |
|  9 | 0.808 | 0.816 | GPT-6.1 Sol               | OpenAI      | flocta     | $2.71 | −75% |  $4.00 |    41 | 1.1M |     0.566 |      0.136 |    0.096 |     0.018 |
| 10 | 0.808 | 0.826 | Claude Opus 5             | Anthropic   | flocta     | $6.79 | −75% | $10.00 |    65 | 1.0M |     0.569 |      0.137 |    0.097 |     0.023 |

## @vision — Image understanding: vision index dominates
eligible: 80 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |   base | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | -----: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.786 | 0.805 | ★ Gemini 4 Neon            | Google                    | flocta     | $2.79 | −75% |  $6.00 |    62 | 1.0M |     0.384 |     0.204 |     0.150 |     0.050 |     0.017 |
|  2 | 0.776 | 0.796 | Kimi K3.1 Pro              | Moonshot AI               | openrouter | $2.86 |    — |      — |    50 | 1.0M |     0.399 |     0.192 |     0.142 |     0.047 |     0.014 |
|  3 | 0.752 | 0.784 | Claude Opus 5              | Anthropic                 | flocta     | $4.64 | −75% | $10.00 |    65 | 1.0M |     0.393 |     0.188 |     0.141 |     0.045 |     0.017 |
|  4 | 0.744 | 0.757 | ★ GPT-6.1 Sol              | OpenAI                    | flocta     | $1.86 | −75% |  $4.00 |    41 | 1.1M |     0.377 |     0.187 |     0.135 |     0.045 |     0.013 |
|  5 | 0.736 | 0.761 | Gemini 4 Carbon            | Google                    | flocta     | $3.71 | −75% |  $8.00 |    46 | 1.0M |     0.354 |     0.199 |     0.143 |     0.051 |     0.014 |
|  6 | 0.735 | 0.737 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.20 |    — |      — |   108 | 1.0M |     0.352 |     0.181 |     0.131 |     0.046 |     0.028 |
|  7 | 0.734 | 0.760 | Gemini 4 Argon             | Google                    | flocta     | $3.71 | −75% |  $8.00 |    40 | 1.0M |     0.373 |     0.189 |     0.137 |     0.048 |     0.013 |
|  8 | 0.728 | 0.753 | Kimi K3                    | Moonshot AI               | openrouter | $3.72 |    — |      — |    80 | 1.0M |     0.371 |     0.182 |     0.135 |     0.046 |     0.019 |
|  9 | 0.721 | 0.723 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | openrouter | $0.33 |    — |      — |    49 | 1.0M |     0.362 |     0.174 |     0.131 |     0.040 |     0.016 |
| 10 | 0.720 | 0.722 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.35 |    — |      — |   139 | 1.0M |     0.342 |     0.177 |     0.129 |     0.046 |     0.028 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 142 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc |  base | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ----: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.860 | 0.906 | ★ Gemini 4 Neon            | Google                    | flocta     | $2.79 | −75% | $6.00 |    62 | 1.0M |   0.784 |    0.098 |     0.024 |
|  2 | 0.814 | 0.876 | Gemini 4 Carbon            | Google                    | flocta     | $3.71 | −75% | $8.00 |    46 | 1.0M |   0.764 |    0.092 |     0.020 |
|  3 | 0.778 | 0.840 | Gemini 4 Argon             | Google                    | flocta     | $3.71 | −75% | $8.00 |    40 | 1.0M |   0.727 |    0.095 |     0.018 |
|  4 | 0.777 | 0.839 | Muse Spark 1.3             | Meta                      | openrouter | $3.71 |    — |     — |   117 | 1.0M |   0.706 |    0.100 |     0.033 |
|  5 | 0.775 | 0.787 | ★ Gemini 3.8 Flash         | Google                    | flocta     | $0.70 | −75% | $1.50 |    75 | 1.0M |   0.674 |    0.086 |     0.026 |
|  6 | 0.771 | 0.782 | Gemini 3.7 Flash           | Google                    | flocta     | $0.70 | −75% | $1.50 |    99 | 1.0M |   0.656 |    0.096 |     0.030 |
|  7 | 0.762 | 0.766 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.20 |    — |     — |   108 | 1.0M |   0.696 |    0.030 |     0.039 |
|  8 | 0.761 | 0.777 | ERNIE 5.5 Flash Preview    | Baidu                     | openrouter | $0.91 |    — |     — |   149 | 1.0M |   0.711 |    0.030 |     0.035 |
|  9 | 0.760 | 0.766 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | openrouter | $0.33 |    — |     — |    49 | 1.0M |   0.668 |    0.076 |     0.023 |
| 10 | 0.757 | 0.787 | ★ GPT-6.2 Sol              | OpenAI                    | flocta     | $1.86 | −75% | $4.00 |    59 | 1.1M |   0.734 |    0.030 |     0.023 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 142 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.881 | 0.902 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   108 | 1.0M |      0.415 |     0.375 |      0.112 |
|  2 | 0.845 | 0.855 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.24 |    — |    — |   165 | 256k |      0.388 |     0.359 |      0.108 |
|  3 | 0.839 | 0.849 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.24 |    — |    — |   139 | 1.0M |      0.370 |     0.367 |      0.112 |
|  4 | 0.834 | 0.844 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.23 |    — |    — |   110 | 1.0M |      0.373 |     0.362 |      0.108 |
|  5 | 0.831 | 0.855 | Beam 1.0                   | Reflection AI             | openrouter | $0.60 |    — |    — |   241 | 1.0M |      0.415 |     0.339 |      0.101 |
|  6 | 0.828 | 0.842 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.36 |    — |    — |    93 | 1.0M |      0.382 |     0.364 |      0.096 |
|  7 | 0.816 | 0.837 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    71 | 262k |      0.406 |     0.339 |      0.092 |
|  8 | 0.803 | 0.823 | ERNIE 5.5 Flash Preview    | Baidu                     | openrouter | $0.49 |    — |    — |   149 | 1.0M |      0.330 |     0.383 |      0.110 |
|  9 | 0.788 | 0.808 | GPT-5.6 Luna               | OpenAI                    | openrouter | $0.50 |    — |    — |   106 | 1.1M |      0.371 |     0.338 |      0.099 |
| 10 | 0.786 | 0.791 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    81 | 1.0M |      0.378 |     0.319 |      0.094 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 142 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                       | prov       |   $/M | disc | base | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ---------- | ----: | ---: | ---: | ----: | ---: | ---------: | --------: |
|  1 | 0.928 | 0.946 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | openrouter | $0.52 |    — |    — |   108 | 1.0M |      0.583 |     0.362 |
|  2 | 0.891 | 0.911 | Beam 1.0                   | Reflection AI             | openrouter | $0.60 |    — |    — |   241 | 1.0M |      0.583 |     0.328 |
|  3 | 0.884 | 0.892 | ★ Inkling 2 Small          | Thinking Machines Lab     | openrouter | $0.24 |    — |    — |   165 | 256k |      0.544 |     0.348 |
|  4 | 0.880 | 0.898 | Qwen3.8-27B                | Alibaba Cloud / Qwen Team | openrouter | $0.53 |    — |    — |    71 | 262k |      0.570 |     0.328 |
|  5 | 0.877 | 0.889 | GLM-5.3-Flash              | Zhipu AI                  | openrouter | $0.36 |    — |    — |    93 | 1.0M |      0.537 |     0.352 |
|  6 | 0.866 | 0.874 | ★ MiniMax M3.1 Flash       | MiniMax                   | openrouter | $0.23 |    — |    — |   110 | 1.0M |      0.524 |     0.350 |
|  7 | 0.866 | 0.874 | DeepSeek-V4.1-Flash        | DeepSeek                  | openrouter | $0.24 |    — |    — |   139 | 1.0M |      0.519 |     0.355 |
|  8 | 0.836 | 0.840 | ★ Inkling 2 Mini           | Thinking Machines Lab     | openrouter | $0.13 |    — |    — |    81 | 1.0M |      0.531 |     0.309 |
|  9 | 0.831 | 0.847 | GPT-5.6 Luna               | OpenAI                    | openrouter | $0.50 |    — |    — |   106 | 1.1M |      0.521 |     0.327 |
| 10 | 0.828 | 0.895 | Muse Spark Open            | Meta                      | openrouter | $2.00 |    — |    — |   179 | 1.0M |      0.559 |     0.335 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 142 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |   base | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | -----: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.798 | 0.818 | ★ Gemini 4 Neon            | Google      | flocta     | $2.79 | −75% |  $6.00 |    62 | 1.0M |    0.244 |      0.149 |      0.147 |     0.248 |     0.031 |
|  2 | 0.761 | 0.789 | Gemini 4 Carbon            | Google      | flocta     | $3.71 | −75% |  $8.00 |    46 | 1.0M |    0.236 |      0.137 |      0.149 |     0.241 |     0.026 |
|  3 | 0.757 | 0.813 | GPT-6.2 Astra              | OpenAI      | flocta     | $7.43 | −75% | $16.00 |    40 | 1.1M |    0.241 |      0.149 |      0.153 |     0.246 |     0.024 |
|  4 | 0.751 | 0.765 | ★ GPT-6.2 Sol              | OpenAI      | flocta     | $1.86 | −75% |  $4.00 |    59 | 1.1M |    0.224 |      0.136 |      0.143 |     0.232 |     0.030 |
|  5 | 0.750 | 0.756 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |      — |   108 | 1.0M |    0.214 |      0.130 |      0.134 |     0.220 |     0.057 |
|  6 | 0.746 | 0.752 | ERNIE 5.5 Flash Preview    | Baidu       | openrouter | $0.91 |    — |      — |   149 | 1.0M |    0.216 |      0.134 |      0.132 |     0.225 |     0.046 |
|  7 | 0.740 | 0.743 | ★ DeepSeek-V4.1-Flash      | DeepSeek    | openrouter | $0.35 |    — |      — |   139 | 1.0M |    0.210 |      0.133 |      0.134 |     0.215 |     0.051 |
|  8 | 0.736 | 0.774 | Kimi K3.1 Pro              | Moonshot AI | openrouter | $5.14 |    — |      — |    50 | 1.0M |    0.224 |      0.132 |      0.139 |     0.234 |     0.045 |
|  9 | 0.722 | 0.750 | Gemini 4 Argon             | Google      | flocta     | $3.71 | −75% |  $8.00 |    40 | 1.0M |    0.222 |      0.133 |      0.141 |     0.230 |     0.023 |
| 10 | 0.718 | 0.727 | GLM-5.3                    | Zhipu AI    | openrouter | $1.24 |    — |      — |    58 | 1.0M |    0.206 |      0.129 |      0.132 |     0.218 |     0.042 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 142 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org           | prov       |   $/M | disc |  base | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | ------------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.843 | 0.878 | ★ Gemini 4 Neon            | Google        | flocta     | $2.79 | −75% | $6.00 |    62 | 1.0M |     0.728 |    0.079 |      0.070 |
|  2 | 0.796 | 0.843 | Gemini 4 Carbon            | Google        | flocta     | $3.71 | −75% | $8.00 |    46 | 1.0M |     0.710 |    0.074 |      0.059 |
|  3 | 0.793 | 0.802 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek      | openrouter | $0.75 |    — |     — |   108 | 1.0M |     0.647 |    0.024 |      0.131 |
|  4 | 0.789 | 0.835 | Muse Spark 1.3             | Meta          | openrouter | $3.71 |    — |     — |   117 | 1.0M |     0.656 |    0.081 |      0.098 |
|  5 | 0.780 | 0.794 | Beam 1.0                   | Reflection AI | openrouter | $1.11 |    — |     — |   241 | 1.0M |     0.585 |    0.078 |      0.131 |
|  6 | 0.778 | 0.789 | ERNIE 5.5 Flash Preview    | Baidu         | openrouter | $0.91 |    — |     — |   149 | 1.0M |     0.661 |    0.024 |      0.104 |
|  7 | 0.770 | 0.774 | ★ DeepSeek-V4.1-Flash      | DeepSeek      | openrouter | $0.35 |    — |     — |   139 | 1.0M |     0.633 |    0.024 |      0.117 |
|  8 | 0.767 | 0.776 | ★ Gemini 3.7 Flash         | Google        | flocta     | $0.70 | −75% | $1.50 |    99 | 1.0M |     0.610 |    0.078 |      0.088 |
|  9 | 0.766 | 0.773 | GLM-5.3-Flash              | Zhipu AI      | openrouter | $0.51 |    — |     — |    93 | 1.0M |     0.628 |    0.024 |      0.121 |
| 10 | 0.765 | 0.774 | Gemini 3.8 Flash           | Google        | flocta     | $0.70 | −75% | $1.50 |    75 | 1.0M |     0.626 |    0.069 |      0.078 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 98 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         | prov       |   $/M | disc |  base | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | ----------- | ---------- | ----: | ---: | ----: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.815 | 0.823 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | openrouter | $0.75 |    — |     — |   108 | 1.0M |     0.272 |     0.053 |     0.141 |      0.181 |     0.176 |    — |
|  2 | 0.793 | 0.846 | ★ Kimi K3.1 Pro            | Moonshot AI | openrouter | $5.14 |    — |     — |    50 | 1.0M |     0.289 |     0.055 |     0.160 |      0.141 |     0.201 | 1285 |
|  3 | 0.791 | 0.819 | Gemini 4 Neon              | Google      | flocta     | $2.79 | −75% | $6.00 |    62 | 1.0M |     0.307 |     0.058 |     0.154 |      0.097 |     0.204 | 1296 |
|  4 | 0.764 | 0.802 | Muse Spark 1.3             | Meta        | openrouter | $3.71 |    — |     — |   117 | 1.0M |     0.276 |     0.052 |     0.127 |      0.135 |     0.212 | 1258 |
|  5 | 0.762 | 0.800 | Muse Spark Open            | Meta        | openrouter | $3.71 |    — |     — |   179 | 1.0M |     0.252 |     0.048 |     0.138 |      0.173 |     0.189 |    — |
|  6 | 0.757 | 0.796 | Kimi K3                    | Moonshot AI | openrouter | $3.72 |    — |     — |    80 | 1.0M |     0.273 |     0.053 |     0.149 |      0.112 |     0.208 | 1261 |
|  7 | 0.752 | 0.757 | ★ GLM-5.3-Flash            | Zhipu AI    | openrouter | $0.51 |    — |     — |    93 | 1.0M |     0.264 |     0.045 |     0.140 |      0.166 |     0.141 |    — |
|  8 | 0.748 | 0.786 | Gemini 4 Carbon            | Google      | flocta     | $3.71 | −75% | $8.00 |    46 | 1.0M |     0.299 |     0.059 |     0.142 |      0.081 |     0.205 | 1306 |
|  9 | 0.738 | 0.752 | Gemini 4 Hydrogen          | Google      | flocta     | $1.39 | −75% | $3.00 |   126 | 1.0M |     0.264 |     0.041 |     0.125 |      0.135 |     0.187 |    — |
| 10 | 0.738 | 0.745 | Gemini 3.7 Flash           | Google      | flocta     | $0.70 | −75% | $1.50 |    99 | 1.0M |     0.257 |     0.045 |     0.140 |      0.122 |     0.181 | 1191 |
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
  tiny: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:off"
  task: "flocta/vertex_ai/gemini-4-neon:medium"
  advisor: "flocta/vertex_ai/gemini-4-neon:medium"
  designer: "openrouter/deepseek/deepseek-v4.1-flash-1017@nebius/fp4:low"
