# Page Language Switcher

## What This Is

`Page Language Switcher` 是一个浏览器扩展，优先识别网页已经提供的多语言能力，并尽量通过站点原生菜单完成语言切换；只有在原生能力不可用、失败或不足时，才进入翻译 fallback。

当前项目正在把 fallback 从少数硬编码 provider 升级成可插拔 translation runtime，并接入更成熟的 DOM 翻译引擎。目标不是把产品变成通用翻译器或聊天工具，而是在保持 `Native First` 的前提下，让更多翻译服务、更多 LLM translator 和后续 Web API transport 可以被一致地编排、诊断和验证。

## Core Value

在不破坏 `Native First` 的前提下，把翻译 fallback 做成可插拔、可解释、可扩展的能力层，让页面语言切换在不同站点和不同 provider 条件下都能稳定工作。

## Current State

- **Shipped version:** `v1.2 AI SDK LLM Unification` on 2026-04-14
- **User-facing result:** 扩展继续保持 `Native First`，fallback 已统一到项目自有 translation contract 下，并通过 AI SDK-backed `ollama`、Browser AI WebLLM、AI Gateway、LM Studio 与 `anylang` bridge 协同工作。
- **Runtime result:** 路由、cache identity、route trace、dashboard diagnostics、page debug、release checklist、restore/original flow、offscreen execution explainability 全部已经在当前 milestone 内收口并完成验证。
- **Verification result:** v1.2 现已具备 direct phase verification、milestone audit、real-page DOM UAT、以及四个 live provider UAT 证据链，可作为已归档 shipped baseline。
- **Current architecture limits:** 远程 provider 的长期 transport / secret / privacy posture 仍需要后续 milestone 继续演进；provider metrics、glossary / translation memory、以及更细粒度 site/content 策略仍未进入产品主线。
- **Known non-blocking risks:** `@mlc-ai/web-llm` browser externalization 告警、offscreen chunk 体积偏大，以及未来远程 provider 的成本 / quota / privacy posture 仍需要持续治理。

## Next Milestone Goals

- 为 premium / remote provider 增加 usage、latency、quota 或 cost 观测能力。
- 探索 glossary / translation memory 与更细粒度站点翻译策略。
- 评估是否需要独立的 Web API / gateway hardening 与 server-side boundary work，而不是继续在扩展端承担凭证风险。
- 清理或归档剩余 Nyquist validation debt，并决定是否把它纳入下一 milestone 正式范围。

## Requirements

### Validated

- ✓ 页面语言能力识别、聚合和缓存已经存在，且原生切换仍是主路径。
- ✓ 原生语言切换 orchestrator 已经可以通过 DOM / URL / query / `hreflang` 等路径尝试切换。
- ✓ 翻译 fallback 已有统一路由，可在 `ollama / wasm-nmt / webllm / mock` 间做选择。
- ✓ 扩展已有 dashboard / summary / provider 状态面板，可展示运行态、缓存、日志和诊断信息。
- ✓ WebLLM 已切换到官方 `MLCEngine` + adapter + truthful lifecycle，而不是 placeholder-style runtime。
- ✓ WebLLM 重任务已经收拢到 offscreen host，并具备 cache-aware snapshot 与 host reconciliation。
- ✓ `llm-detection` 已使用结构化 WebLLM 输出并保持保守 fallback，不引入 chat UI。
- ✓ Translation router 已把 WebLLM 接回受控 fallback，并保留 policy / downgrade trace。
- ✓ Diagnostics / release checklist 已能解释 unsupported、degraded、host rebuild、routing 和 fallback 场景。
- ✓ `anylang` adapters 已接入统一 runtime，支持 curated classic / LLM translators、transport-aware gating、scheduler-backed batching 和 provider-variant cache identity — verified in Phase 11.
- ✓ `AISDK-01`: `ollama` 已迁移到 AI SDK `ollama-ai-provider-v2`，并保留根 URL 与模型选择语义 — validated in Phase 14.
- ✓ `AISDK-02`: browser-side WebLLM 已迁移到 Browser AI adapter，并继续由 offscreen host 持有 lifecycle、progress 和 diagnostics — validated in Phase 14.
- ✓ `AISDK-03`: AI Gateway 已作为 managed provider 集成到现有 settings、routing、summary 与 live provider UAT 闭环中 — validated in Phase 15 and Phase 19.
- ✓ `AISDK-04`: LM Studio 已作为本地 OpenAI-compatible provider 集成到现有 settings、routing、summary 与 live provider UAT 闭环中 — validated in Phase 15 and Phase 19.
- ✓ `TRANS-01`: 项目自有 unified translation contract 已覆盖 Ollama、Browser AI WebLLM、AI Gateway、LM Studio，并成为运行时唯一 translation seam — validated in Phase 13 and Phase 18.
- ✓ `TRANS-02`: unified contract 已同时覆盖 single-text 与 batch translation，同时不破坏 fallback / restore 行为 — validated in Phase 13 and Phase 18.
- ✓ `TRANS-03`: provider routing、settings、cache identity、selection trace 在 AI SDK migration 后保持准确 — validated in Phase 16.
- ✓ `ANYL-01`: `anylang`-backed translators 已调用统一 translation contract，而不再维护 provider-specific LLM request paths — validated in Phase 16.
- ✓ `ANYL-02`: `anylang` bridge 已保留 model、endpoint、transport 与 provider context — validated in Phase 16.
- ✓ `CONF-01`: AI Gateway 与 LM Studio 已通过现有 provider settings model 暴露 endpoint/model 配置 — validated in Phase 15.
- ✓ `CONF-02`: 现有 dashboard 与 diagnostics surfaces 已解释 readiness、selected provider 与 failure reasons — validated in Phase 17.
- ✓ `CONF-03`: `Native First`、remote opt-in、transport-policy guardrails 在 migration 后仍保持成立 — validated in Phase 13 and Phase 18.
- ✓ `COMP-01`: 引入 AI SDK-backed `ollama` / `webllm` 后，`Native First` 与 `wasm-nmt` fallback continuity 仍保持成立 — validated in Phase 14.
- ✓ `COMP-02`: fallback、restore、offscreen execution flows 在 AI SDK-backed providers 下持续通过验证 — validated in Phase 17.

### Active

- [ ] Provider metrics and operational observability (`OBS-01`, `OBS-02`) for premium or remote providers.
- [ ] Glossary / translation memory support where providers and product policy allow it.
- [ ] Finer-grained site/content translation strategy beyond the current fallback scope.
- [ ] Formal disposition of remaining Nyquist validation debt.

### Out of Scope

- 用远程 translator 或 LLM provider 取代原生语言切换主路径 — 这会破坏当前产品定位。
- 把 ChatGPT / Gemini 扩展成通用 chat UI 或 copilot 模式 — 当前目标是翻译 fallback 能力层，不是聊天产品。
- 把第三方 API key 直接存在扩展本地存储里并作为默认推荐方案 — 安全边界不足，后续应优先支持 Web API / gateway 路径。
- 在一个 milestone 内同时接入 every available `anylang` provider — 这会放大 CORS、质量、维护和验证成本。
- 直接交付生产级 hosted Web API service — 本轮先把 transport abstraction 设计清楚，为后续服务端实现留接口。

## Context

- 当前仓库是一个 Vite+ monorepo，主要产品在 `apps/extension/`，运行于 `WXT + MV3 + Svelte + TypeScript`。
- 当前翻译运行时的关键代码位于 `apps/extension/src/lib/translation/pipeline.ts`、`apps/extension/src/lib/translation/router.ts`、`apps/extension/src/lib/translation/provider-status.ts`、`apps/extension/src/lib/messaging/offscreen-handlers.ts`。
- 当前 provider type、settings 和 dashboard 仍围绕 `ollama / wasm-nmt / webllm / mock` 的有限集合展开，扩展新 provider 会碰到类型、协议、设置和 UI 的多处硬编码。
- `anylang@3.3.3` 提供 translator primitives、`Scheduler`、`SchedulerWithCache`、自定义 `fetcher`、以及 `ChatGPTLLMTranslator` / `GeminiLLMTranslator` 等 translator 适配能力，适合作为 provider adapter layer，而不是直接替换应用路由。
- `domtranslator@1.3.1` 提供 `NodesTranslator`、`DOMTranslator`、`PersistentDOMTranslator`、`IntersectionScheduler` 和节点过滤工具，适合作为内容脚本的 DOM translation engine，而不是直接决定 provider policy。
- 这次 milestone 已明确以官方文档作为实现参考：AI SDK `ollama-ai-provider-v2`、Browser AI WebLLM provider、AI Gateway、LM Studio provider，以及通过统一接口把 `anylang` 接到对应 AI SDK provider。
- 远程 provider 接入会引入新的浏览器约束：CORS、host permissions、secret handling、rate limit、cost、以及是否需要 Web API / gateway 作为安全边界。

## Constraints

- **Product**: 必须保持 `Native First` — 所有新 provider 和 DOM 翻译只能是 fallback 或 enhancer。
- **Security**: 高价值第三方 API key 不能把“存进扩展本地 storage”当成默认安全方案。
- **Runtime**: 目标环境是 Chrome MV3 / background / offscreen / content script — 重任务不能回到可见 UI。
- **Compatibility**: 新 runtime 落地期间，现有 `ollama / wasm-nmt / webllm` 路径必须继续工作。
- **Privacy**: 页面文本默认仍应优先留在本机；远程 provider 只能在用户显式启用后参与路由。
- **Performance**: DOM 翻译必须批量化、可恢复、可过滤，不能退化成 per-node remote request 风暴。
- **Observability**: 新 provider、transport、skip reason、fallback reason、restore state 必须进入现有 diagnostics surfaces。

## Key Decisions

| Decision                                                                                            | Rationale                                                                                               | Outcome |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------- |
| 保留现有扩展产品定位，不新增 chat 模式                                                              | 用户需求是增强翻译 fallback 和 provider 能力，而不是转向聊天产品                                        | ✓ Good  |
| 保持 `Native First`，所有 provider 扩展都只走 fallback                                              | 这是产品身份和质量边界，不能被更多 provider 稀释                                                        | ✓ Good  |
| 使用 `anylang` 作为 translator adapter layer，而不是直接替换 app routing                            | 可以复用 translator / scheduler / fetcher primitives，同时保留现有 policy、diagnostics 和 runtime state | ✓ Good  |
| 使用 `domtranslator` 作为内容脚本 DOM translation engine，而不是直接接管产品状态机                  | 可以获得持久翻译、restore、mutation tracking 能力，同时保留现有 session / provider / routing control    | ✓ Good  |
| 先设计 `local / browser-direct / http-api` transport abstraction，再扩展更多 provider               | 这样后续接 Web API 不需要再次推翻 page pipeline 和 provider contract                                    | ✓ Good  |
| 高风险 remote provider 以 curated rollout 方式引入                                                  | 先接少量 representative providers，比一次性铺满全部 provider 更可控                                     | ✓ Good  |
| 统一用 AI SDK 作为 LLM-facing provider integration layer                                            | 把本地、浏览器端、gateway 和 OpenAI-compatible provider 收敛到一致能力面，减少项目自写协议分叉          | ✓ Good  |
| `ollama` 改为 AI SDK `ollama-ai-provider-v2`，`webllm` 改为 Browser AI WebLLM provider              | 复用官方 provider 维护的协议和 runtime 细节，减少本地 LLM provider 自实现负担                           | ✓ Good  |
| 新增 AI Gateway 和 LM Studio，并通过统一 contract 暴露给 runtime 与 `anylang`                       | 同时覆盖云端聚合 provider 与本地 OpenAI-compatible provider，保留后续扩展空间                           | ✓ Good  |
| 缺失的 Phase 13 / Phase 15 verification 证据应该补成 phase-local proof，而不是继续依赖 summary 推断 | 这样 milestone audit 才能直接消费前序 phase 的完成状态，而不必从后续 phase 倒推出 closure               | ✓ Good  |
| live provider endpoint UAT 必须以独立 artifact 记录并回写 milestone traceability                    | 这样 archive readiness 可以基于明确证据，而不是把 provider readiness 与实际成功混为一谈                 | ✓ Good  |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `$gsd-transition`):

1. Requirements invalidated? -> Move to Out of Scope with reason
2. Requirements validated? -> Move to Validated with phase reference
3. New requirements emerged? -> Add to Active
4. Decisions to log? -> Add to Key Decisions
5. "What This Is" still accurate? -> Update if drifted

**After each milestone** (via `$gsd-complete-milestone`):

1. Full review of all sections
2. Core Value check -> still the right priority?
3. Audit Out of Scope -> reasons still valid?
4. Update Context with current state

---

_Last updated: 2026-04-14 after archiving the v1.2 milestone_
