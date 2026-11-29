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

|  # | value |     q | model                      | org         |   $/M | tok/s |  ctx | gen 54.7% | code 18.9% | ag 12.6% | tool 10.5% | tput 3.2% |
| -: | ----: | ----: | -------------------------- | ----------- | ----: | ----: | ---: | --------: | ---------: | -------: | ---------: | --------: |
|  1 | 0.820 | 0.885 | ★ Gemini 4 Neon            | Google      | $11.6 |    73 | 1.0M |     0.537 |      0.151 |    0.103 |      0.076 |     0.018 |
|  2 | 0.815 | 0.858 | ★ Gemini 4 Carbon          | Google      | $7.76 |    41 | 1.0M |     0.523 |      0.153 |    0.100 |      0.070 |     0.013 |
|  3 | 0.810 | 0.831 | ★ Kimi K3.1 Pro            | Moonshot AI | $3.68 |    92 | 1.0M |     0.506 |      0.143 |    0.094 |      0.066 |     0.021 |
|  4 | 0.797 | 0.798 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | $0.23 |   142 | 1.0M |     0.477 |      0.139 |    0.091 |      0.066 |     0.025 |
|  5 | 0.789 | 0.833 | GPT-6.2 Sol                | OpenAI      | $7.83 |    76 | 1.1M |     0.503 |      0.147 |    0.095 |      0.069 |     0.019 |
|  6 | 0.786 | 0.788 | DeepSeek-V4.1-Flash        | DeepSeek    | $0.31 |   159 | 1.0M |     0.467 |      0.138 |    0.089 |      0.068 |     0.026 |
|  7 | 0.778 | 0.785 | GLM-5.3                    | Zhipu AI    | $1.26 |   103 | 1.0M |     0.474 |      0.137 |    0.087 |      0.066 |     0.022 |
|  8 | 0.775 | 0.796 | Muse Spark 1.3             | Meta        | $3.71 |   110 | 1.0M |     0.484 |      0.136 |    0.089 |      0.065 |     0.022 |
|  9 | 0.773 | 0.816 | Gemini 4 Argon             | Google      | $7.65 |    41 | 1.0M |     0.497 |      0.144 |    0.094 |      0.068 |     0.013 |
| 10 | 0.766 | 0.768 | MiniMax M3.1 Flash         | MiniMax     | $0.38 |   150 | 1.0M |     0.460 |      0.134 |    0.086 |      0.062 |     0.025 |

## @smol — Fast lightweight model: cheap and quick, still competent
eligible: 143 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                   |   $/M | tok/s |  ctx | tput 40% | gen 28.6% | code 17.1% | tool 14.3% |
| -: | ----: | ----: | -------------------------- | --------------------- | ----: | ----: | ---: | -------: | --------: | ---------: | ---------: |
|  1 | 0.798 | 0.819 | ★ Beam 1.0                 | Reflection AI         | $0.51 |   344 | 1.0M |    0.400 |     0.225 |      0.113 |      0.081 |
|  2 | 0.777 | 0.786 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | $0.22 |   159 | 1.0M |    0.326 |     0.244 |      0.125 |      0.092 |
|  3 | 0.770 | 0.777 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | $0.16 |   142 | 1.0M |    0.312 |     0.249 |      0.125 |      0.090 |
|  4 | 0.759 | 0.774 | Inkling 2 Small            | Thinking Machines Lab | $0.37 |   164 | 256k |    0.329 |     0.239 |      0.120 |      0.086 |
|  5 | 0.756 | 0.765 | MiniMax M3.1 Flash         | MiniMax               | $0.20 |   150 | 1.0M |    0.319 |     0.240 |      0.121 |      0.085 |
|  6 | 0.730 | 0.812 | Muse Spark 1.1             | Meta                  | $2.00 |   238 | 1.0M |    0.373 |     0.241 |      0.110 |      0.089 |
|  7 | 0.710 | 0.715 | ★ GLM-5.3-Flash            | Zhipu AI              | $0.13 |   108 | 1.0M |    0.280 |     0.241 |      0.107 |      0.086 |
|  8 | 0.698 | 0.734 | GLM-5.3                    | Zhipu AI              | $0.88 |   103 | 1.0M |    0.274 |     0.247 |      0.124 |      0.089 |
|  9 | 0.689 | 0.715 | Inkling-Small              | Thinking Machines Lab | $0.64 |   181 | 524k |    0.341 |     0.205 |      0.102 |      0.068 |
| 10 | 0.688 | 0.693 | ★ DeepSeek-V4-Flash-0731   | DeepSeek              | $0.12 |   121 | 1.0M |    0.293 |     0.218 |      0.106 |      0.076 |

## @slow — Most capable model for hard problems; cost and speed as tiebreakers
eligible: 143 — λ 0.00263 $/quality-point (thinking :high, clamped per model)

|  # | value |     q | model                      | org                       |   $/M | tok/s |  ctx | gen 63.2% | code 18.9% | ag 13.7% | tput 4.2% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ----: | ----: | ---: | --------: | ---------: | -------: | --------: |
|  1 | 0.862 | 0.907 | ★ Gemini 4 Neon            | Google                    |   $17 |    73 | 1.0M |     0.620 |      0.151 |    0.112 |     0.025 |
|  2 | 0.851 | 0.881 | ★ Gemini 4 Carbon          | Google                    | $11.3 |    41 | 1.0M |     0.603 |      0.153 |    0.108 |     0.017 |
|  3 | 0.839 | 0.857 | ★ Kimi K3.1 Pro            | Moonshot AI               | $6.99 |    92 | 1.0M |     0.584 |      0.143 |    0.102 |     0.027 |
|  4 | 0.825 | 0.855 | GPT-6.2 Sol                | OpenAI                    | $11.4 |    76 | 1.1M |     0.581 |      0.147 |    0.103 |     0.025 |
|  5 | 0.820 | 0.821 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | $0.43 |   142 | 1.0M |     0.551 |      0.139 |    0.098 |     0.033 |
|  6 | 0.807 | 0.837 | Gemini 4 Argon             | Google                    | $11.2 |    41 | 1.0M |     0.574 |      0.144 |    0.101 |     0.017 |
|  7 | 0.807 | 0.808 | DeepSeek-V4.1-Flash        | DeepSeek                  | $0.60 |   159 | 1.0M |     0.539 |      0.138 |    0.096 |     0.034 |
|  8 | 0.806 | 0.820 | Muse Spark 1.3             | Meta                      | $5.43 |   110 | 1.0M |     0.559 |      0.136 |    0.096 |     0.030 |
|  9 | 0.801 | 0.807 | GLM-5.3                    | Zhipu AI                  | $2.39 |   103 | 1.0M |     0.547 |      0.137 |    0.094 |     0.029 |
| 10 | 0.793 | 0.809 | Qwen4-Max                  | Alibaba Cloud / Qwen Team | $5.95 |    75 | 984k |     0.551 |      0.134 |    0.098 |     0.025 |

## @vision — Image understanding: vision index dominates
eligible: 81 — λ 0.00682 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       |   $/M | tok/s |  ctx | vis 54.2% | gen 20.8% | rea 15.6% | code 6.3% | tput 3.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ----: | ----: | ---: | --------: | --------: | --------: | --------: | --------: |
|  1 | 0.777 | 0.802 | ★ Kimi K3.1 Pro            | Moonshot AI               | $3.68 |    92 | 1.0M |     0.399 |     0.193 |     0.142 |     0.047 |     0.020 |
|  2 | 0.733 | 0.734 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | $0.23 |   142 | 1.0M |     0.351 |     0.182 |     0.131 |     0.046 |     0.024 |
|  3 | 0.727 | 0.807 | ★ Gemini 4 Neon            | Google                    | $11.6 |    73 | 1.0M |     0.384 |     0.204 |     0.150 |     0.050 |     0.018 |
|  4 | 0.724 | 0.727 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | $0.43 |    75 | 1.0M |     0.362 |     0.174 |     0.132 |     0.041 |     0.019 |
|  5 | 0.723 | 0.748 | Muse Spark 1.1             | Meta                      | $3.71 |   238 | 1.0M |     0.370 |     0.176 |     0.134 |     0.040 |     0.029 |
|  6 | 0.720 | 0.755 | Kimi K3                    | Moonshot AI               | $5.07 |    88 | 1.0M |     0.371 |     0.182 |     0.136 |     0.046 |     0.020 |
|  7 | 0.718 | 0.721 | DeepSeek-V4.1-Flash        | DeepSeek                  | $0.31 |   159 | 1.0M |     0.342 |     0.178 |     0.130 |     0.046 |     0.025 |
|  8 | 0.715 | 0.716 | ★ GLM-5.3-Flash            | Zhipu AI                  | $0.18 |   108 | 1.0M |     0.348 |     0.176 |     0.131 |     0.039 |     0.022 |
|  9 | 0.708 | 0.760 | Gemini 4 Argon             | Google                    | $7.65 |    41 | 1.0M |     0.373 |     0.189 |     0.137 |     0.048 |     0.013 |
| 10 | 0.707 | 0.760 | Gemini 4 Carbon            | Google                    | $7.76 |    41 | 1.0M |     0.354 |     0.199 |     0.143 |     0.050 |     0.013 |

## @plan — Planning: reasoning and long-context coherence, priced so the cheapest capable planner wins
eligible: 143 — λ 0.01667 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       |   $/M | tok/s |  ctx | gen 80% | lc 15.6% | tput 4.4% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ----: | ----: | ---: | ------: | -------: | --------: |
|  1 | 0.777 | 0.839 | ★ Muse Spark 1.3           | Meta                      | $3.71 |   110 | 1.0M |   0.707 |    0.100 |     0.031 |
|  2 | 0.765 | 0.772 | ★ Qwen3.8 Flash            | Alibaba Cloud / Qwen Team | $0.43 |    75 | 1.0M |   0.670 |    0.076 |     0.026 |
|  3 | 0.759 | 0.763 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | $0.23 |   142 | 1.0M |   0.698 |    0.030 |     0.035 |
|  4 | 0.756 | 0.772 | ★ Beam 1.0                 | Reflection AI             | $0.95 |   344 | 1.0M |   0.631 |    0.096 |     0.044 |
|  5 | 0.745 | 0.874 | ★ Gemini 4 Carbon          | Google                    | $7.76 |    41 | 1.0M |   0.764 |    0.092 |     0.018 |
|  6 | 0.744 | 0.750 | DeepSeek-V4.1-Flash        | DeepSeek                  | $0.31 |   159 | 1.0M |   0.683 |    0.030 |     0.036 |
|  7 | 0.741 | 0.788 | ★ Gemini 3.8 Flash         | Google                    | $2.87 |    77 | 1.0M |   0.676 |    0.086 |     0.027 |
|  8 | 0.740 | 0.771 | Hy4 preview                | Tencent                   | $1.81 |    51 |    — |   0.678 |    0.072 |     0.021 |
|  9 | 0.738 | 0.799 | ★ Kimi K3.1 Pro            | Moonshot AI               | $3.68 |    92 | 1.0M |   0.740 |    0.030 |     0.029 |
| 10 | 0.735 | 0.783 | Gemini 3.7 Flash           | Google                    | $2.87 |    84 | 1.0M |   0.659 |    0.096 |     0.028 |

## @commit — Commit messages: cheap and fast with decent general quality
eligible: 143 — λ 0.04091 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                      | org                   |   $/M | tok/s |  ctx | tput 41.5% | gen 43.1% | code 15.4% |
| -: | ----: | ----: | -------------------------- | --------------------- | ----: | ----: | ---: | ---------: | --------: | ---------: |
|  1 | 0.835 | 0.856 | ★ Beam 1.0                 | Reflection AI         | $0.51 |   344 | 1.0M |      0.415 |     0.340 |      0.101 |
|  2 | 0.809 | 0.818 | ★ DeepSeek-V4.1-Flash      | DeepSeek              | $0.22 |   159 | 1.0M |      0.338 |     0.368 |      0.112 |
|  3 | 0.806 | 0.812 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | $0.16 |   142 | 1.0M |      0.324 |     0.376 |      0.113 |
|  4 | 0.795 | 0.810 | Inkling 2 Small            | Thinking Machines Lab | $0.37 |   164 | 256k |      0.341 |     0.360 |      0.108 |
|  5 | 0.794 | 0.802 | MiniMax M3.1 Flash         | MiniMax               | $0.20 |   150 | 1.0M |      0.331 |     0.362 |      0.108 |
|  6 | 0.767 | 0.849 | Muse Spark 1.1             | Meta                  | $2.00 |   238 | 1.0M |      0.387 |     0.363 |      0.099 |
|  7 | 0.746 | 0.751 | ★ GLM-5.3-Flash            | Zhipu AI              | $0.13 |   108 | 1.0M |      0.291 |     0.364 |      0.096 |
|  8 | 0.733 | 0.769 | GLM-5.3                    | Zhipu AI              | $0.88 |   103 | 1.0M |      0.285 |     0.373 |      0.111 |
|  9 | 0.728 | 0.754 | Inkling-Small              | Thinking Machines Lab | $0.64 |   181 | 524k |      0.354 |     0.308 |      0.092 |
| 10 | 0.723 | 0.728 | ★ DeepSeek-V4-Flash-0731   | DeepSeek              | $0.12 |   121 | 1.0M |      0.304 |     0.329 |      0.095 |

## @tiny — Background tasks (titles, memory): cheapest and fastest wins
eligible: 143 — λ 0.03333 $/quality-point (thinking :off, clamped per model)

|  # | value |     q | model                       | org                   |   $/M | tok/s |  ctx | tput 58.3% | gen 41.7% |
| -: | ----: | ----: | --------------------------- | --------------------- | ----: | ----: | ---: | ---------: | --------: |
|  1 | 0.895 | 0.912 | ★ Beam 1.0                  | Reflection AI         | $0.51 |   344 | 1.0M |      0.583 |     0.329 |
|  2 | 0.828 | 0.895 | Muse Spark 1.1              | Meta                  | $2.00 |   238 | 1.0M |      0.544 |     0.351 |
|  3 | 0.823 | 0.831 | ★ DeepSeek-V4.1-Flash       | DeepSeek              | $0.22 |   159 | 1.0M |      0.475 |     0.356 |
|  4 | 0.816 | 0.828 | Inkling 2 Small             | Thinking Machines Lab | $0.37 |   164 | 256k |      0.479 |     0.348 |
|  5 | 0.813 | 0.818 | ★ DeepSeek-V4.1-Flash-1017  | DeepSeek              | $0.16 |   142 | 1.0M |      0.455 |     0.363 |
|  6 | 0.808 | 0.815 | MiniMax M3.1 Flash          | MiniMax               | $0.20 |   150 | 1.0M |      0.465 |     0.351 |
|  7 | 0.788 | 0.794 | Particle-1                  | Particle AI           | $0.18 |   214 | 1.0M |      0.525 |     0.269 |
|  8 | 0.776 | 0.806 | MiniMax M2.7                | MiniMax               | $0.90 |   206 | 205k |      0.519 |     0.287 |
|  9 | 0.776 | 0.779 | ★ Nemotron 3 Nano (30B A3B) | NVIDIA                | $0.10 |   278 | 262k |      0.570 |     0.209 |
| 10 | 0.774 | 0.795 | Inkling-Small               | Thinking Machines Lab | $0.64 |   181 | 524k |      0.497 |     0.298 |

## @task — Subagents: agentic + tool calling, moderate cost sensitivity
eligible: 143 — λ 0.00747 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                   |   $/M | tok/s |  ctx | ag 29.9% | tool 20.7% | code 18.4% | gen 25.3% | tput 5.7% |
| -: | ----: | ----: | -------------------------- | --------------------- | ----: | ----: | ---: | -------: | ---------: | ---------: | --------: | --------: |
|  1 | 0.743 | 0.745 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek              | $0.23 |   142 | 1.0M |    0.215 |      0.131 |      0.135 |     0.221 |     0.045 |
|  2 | 0.738 | 0.740 | DeepSeek-V4.1-Flash        | DeepSeek              | $0.31 |   159 | 1.0M |    0.210 |      0.133 |      0.134 |     0.216 |     0.047 |
|  3 | 0.737 | 0.764 | ★ Kimi K3.1 Pro            | Moonshot AI           | $3.68 |    92 | 1.0M |    0.224 |      0.130 |      0.139 |     0.234 |     0.038 |
|  4 | 0.734 | 0.821 | ★ Gemini 4 Neon            | Google                | $11.6 |    73 | 1.0M |    0.244 |      0.149 |      0.146 |     0.248 |     0.034 |
|  5 | 0.728 | 0.786 | ★ Gemini 4 Carbon          | Google                | $7.76 |    41 | 1.0M |    0.236 |      0.137 |      0.148 |     0.241 |     0.024 |
|  6 | 0.717 | 0.726 | GLM-5.3                    | Zhipu AI              | $1.26 |   103 | 1.0M |    0.206 |      0.129 |      0.133 |     0.219 |     0.039 |
|  7 | 0.711 | 0.714 | MiniMax M3.1 Flash         | MiniMax               | $0.38 |   150 | 1.0M |    0.203 |      0.123 |      0.130 |     0.213 |     0.046 |
|  8 | 0.711 | 0.769 | GPT-6.2 Sol                | OpenAI                | $7.83 |    76 | 1.1M |    0.224 |      0.136 |      0.143 |     0.232 |     0.034 |
|  9 | 0.706 | 0.734 | Muse Spark 1.3             | Meta                  | $3.71 |   110 | 1.0M |    0.210 |      0.128 |      0.132 |     0.224 |     0.040 |
| 10 | 0.705 | 0.710 | Inkling 2 Small            | Thinking Machines Lab | $0.68 |   164 | 256k |    0.197 |      0.125 |      0.129 |     0.211 |     0.047 |

## @advisor — Advisor/watchdog: deep reasoning over long context
eligible: 143 — λ 0.01250 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org                       |   $/M | tok/s |  ctx | gen 74.3% | lc 12.6% | tput 13.1% |
| -: | ----: | ----: | -------------------------- | ------------------------- | ----: | ----: | ---: | --------: | -------: | ---------: |
|  1 | 0.784 | 0.831 | ★ Muse Spark 1.3           | Meta                      | $3.71 |   110 | 1.0M |     0.657 |    0.081 |      0.092 |
|  2 | 0.784 | 0.796 | ★ Beam 1.0                 | Reflection AI             | $0.95 |   344 | 1.0M |     0.587 |    0.078 |      0.131 |
|  3 | 0.772 | 0.775 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek                  | $0.23 |   142 | 1.0M |     0.648 |    0.024 |      0.102 |
|  4 | 0.762 | 0.766 | DeepSeek-V4.1-Flash        | DeepSeek                  | $0.31 |   159 | 1.0M |     0.635 |    0.024 |      0.107 |
|  5 | 0.756 | 0.761 | Qwen3.8 Flash              | Alibaba Cloud / Qwen Team | $0.43 |    75 | 1.0M |     0.622 |    0.061 |      0.078 |
|  6 | 0.752 | 0.798 | ★ Kimi K3.1 Pro            | Moonshot AI               | $3.68 |    92 | 1.0M |     0.687 |    0.024 |      0.086 |
|  7 | 0.750 | 0.754 | MiniMax M3.1 Flash         | MiniMax                   | $0.38 |   150 | 1.0M |     0.625 |    0.024 |      0.104 |
|  8 | 0.745 | 0.754 | Inkling 2 Small            | Thinking Machines Lab     | $0.68 |   164 | 256k |     0.622 |    0.024 |      0.108 |
|  9 | 0.742 | 0.758 | GLM-5.3                    | Zhipu AI                  | $1.26 |   103 | 1.0M |     0.644 |    0.024 |      0.090 |
| 10 | 0.742 | 0.744 | ★ GLM-5.3-Flash            | Zhipu AI                  | $0.18 |   108 | 1.0M |     0.628 |    0.024 |      0.092 |

## @designer — Design work: visual/UX judgement on image-capable models
eligible: 98 — λ 0.01024 $/quality-point (thinking :medium, clamped per model)

|  # | value |     q | model                      | org         |   $/M | tok/s |  ctx | gen 31.3% | code 7.2% | vis 21.7% | tput 18.1% | web 21.7% | agon |
| -: | ----: | ----: | -------------------------- | ----------- | ----: | ----: | ---: | --------: | --------: | --------: | ---------: | --------: | ---: |
|  1 | 0.786 | 0.788 | ★ DeepSeek-V4.1-Flash-1017 | DeepSeek    | $0.23 |   142 | 1.0M |     0.273 |     0.053 |     0.141 |      0.141 |     0.181 |    — |
|  2 | 0.782 | 0.820 | ★ Kimi K3.1 Pro            | Moonshot AI | $3.68 |    92 | 1.0M |     0.290 |     0.055 |     0.160 |      0.118 |     0.198 | 1294 |
|  3 | 0.758 | 0.796 | Muse Spark 1.3             | Meta        | $3.71 |   110 | 1.0M |     0.277 |     0.052 |     0.127 |      0.127 |     0.213 | 1265 |
|  4 | 0.747 | 0.799 | Kimi K3                    | Moonshot AI | $5.07 |    88 | 1.0M |     0.274 |     0.053 |     0.149 |      0.115 |     0.208 | 1267 |
|  5 | 0.744 | 0.782 | Muse Spark 1.1             | Meta        | $3.71 |   238 | 1.0M |     0.264 |     0.046 |     0.148 |      0.168 |     0.155 |    — |
|  6 | 0.735 | 0.773 | Muse Spark Open            | Meta        | $3.71 |   169 | 1.0M |     0.253 |     0.048 |     0.138 |      0.150 |     0.184 |    — |
|  7 | 0.716 | 0.718 | ★ GLM-5.3-Flash            | Zhipu AI    | $0.18 |   108 | 1.0M |     0.265 |     0.045 |     0.140 |      0.126 |     0.142 |    — |
|  8 | 0.713 | 0.742 | Gemini 3.8 Flash           | Google      | $2.87 |    77 | 1.0M |     0.265 |     0.048 |     0.144 |      0.108 |     0.178 | 1206 |
|  9 | 0.711 | 0.740 | Gemini 3.6 Flash           | Google      | $2.87 |   129 | 1.0M |     0.242 |     0.041 |     0.142 |      0.136 |     0.179 | 1166 |
| 10 | 0.710 | 0.770 | Gemini 4 Hydrogen          | Google      | $5.92 |   142 | 1.0M |     0.264 |     0.041 |     0.125 |      0.141 |     0.199 |    — |
focus: website — coverage 141/456 (30.9%) ok; dispersion 0.993 ok; composition ok; freshness 0.0mo ok; trust unknown; modality unknown; maintenance unknown; provenance unknown; cross-source unknown

# Suggested settings.modelRoles (best-fit #1 per role, resolved via the omp catalog).
# Selectors are <provider>/<id> (openrouter unless a provider priority is set); the omp-llm-role plugin writes this block daily.
modelRoles:
  default: "openrouter/moonshotai/kimi-k3.1-pro:low"
  smol: "openrouter/reflection/beam-1.0-501b-a23b:off"
  slow: "openrouter/moonshotai/kimi-k3.1-pro:high"
  vision: "openrouter/moonshotai/kimi-k3.1-pro:low"
  plan: "openrouter/deepseek/deepseek-v4.1-flash-1017:low"
  commit: "openrouter/reflection/beam-1.0-501b-a23b:off"
  tiny: "openrouter/reflection/beam-1.0-501b-a23b:off"
  task: "openrouter/deepseek/deepseek-v4.1-flash-1017:low"
  advisor: "openrouter/reflection/beam-1.0-501b-a23b:medium"
  designer: "openrouter/deepseek/deepseek-v4.1-flash-1017:low"
