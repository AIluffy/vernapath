# Page Language Switcher

## What This Is

`Page Language Switcher` 是一个浏览器扩展，优先识别网页已经提供的多语言能力，并尽量通过站点原生菜单完成语言切换；只有在原生能力不可用、失败或不足时，才进入翻译 fallback。

当前项目正在把 fallback 从少数硬编码 provider 升级成可插拔 translation runtime，并接入更成熟的 DOM 翻译引擎。目标不是把产品变成通用翻译器或聊天工具，而是在保持 `Native First` 的前提下，让更多翻译服务、更多 LLM translator 和后续 Web API transport 可以被一致地编排、诊断和验证。

## Core Value

在不破坏 `Native First` 的前提下，把翻译 fallback 做成可插拔、可解释、可扩展的能力层，让页面语言切换在不同站点和不同 provider 条件下都能稳定工作。

## Current State

- **Shipped version:** `v1.0 WebLLM Upgrade` on 2026-03-29
- **Delivery shape:** 官方 WebLLM engine foundation、offscreen-owned runtime、structured detection integration、guarded translation routing、diagnostics and hardening 全部落地并通过阶段 UAT
- **User-facing result:** 扩展继续保持 `Native First`，但已经具备真实可恢复的 WebLLM 增强能力，可用于结构化推断和受控翻译 fallback
- **Current architecture limits:** translation provider IDs 仍然硬编码在 `apps/extension/src/lib/translation/providers/base.ts`、`apps/extension/src/lib/storage/settings.ts`、`apps/extension/src/lib/messaging/protocol.ts` 和 `apps/extension/src/lib/shared/runtime-summary.ts`；页面 fallback 仍然主要依赖 `apps/extension/src/lib/translation/pipeline.ts` 中的手工文本节点采集与回填
- **Known non-blocking risks:** `@mlc-ai/web-llm` 的 `url` browser externalization 告警、offscreen chunk 体积偏大，以及当前 provider model 不利于平滑接入远程 translator / API gateway

## Current Milestone: v1.1 Provider Expansion

**Goal:** 在保持 `Native First` 的同时，把 fallback translation runtime 升级成可插拔 provider 架构，并为更多翻译服务、更多 LLM translator 与后续 Web API transport 建立统一边界。

**Target features:**

- 统一 translation provider contract、registry、status/capability 模型与 transport 模式
- 接入 `anylang` 作为 translator adapter layer，扩展经典翻译服务与 ChatGPT / Gemini 这类 LLM translator
- 接入 `domtranslator` 作为 persistent DOM translation engine，支持 restore、动态 DOM、lazy translation 与节点过滤
- 扩展 settings / diagnostics / verification，使 provider order、transport、credentials、fallback reason 都保持可解释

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

### Active

- [ ] Replace the hard-coded translation provider model with a pluggable runtime and transport-aware registry.
- [ ] Integrate `anylang` adapters so fallback can reach more classic translation services and LLM-backed translators like ChatGPT / Gemini without rewriting the page pipeline.
- [ ] Integrate `domtranslator` as a persistent DOM translation engine with restore, mutation tracking, lazy translation, and node filtering.
- [ ] Expand settings, diagnostics, and security policy so provider order, transport, credentials, and skip reasons remain explicit.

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

| Decision                                                                              | Rationale                                                                                               | Outcome   |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------- |
| 保留现有扩展产品定位，不新增 chat 模式                                                | 用户需求是增强翻译 fallback 和 provider 能力，而不是转向聊天产品                                        | ✓ Good    |
| 保持 `Native First`，所有 provider 扩展都只走 fallback                                | 这是产品身份和质量边界，不能被更多 provider 稀释                                                        | — Pending |
| 使用 `anylang` 作为 translator adapter layer，而不是直接替换 app routing              | 可以复用 translator / scheduler / fetcher primitives，同时保留现有 policy、diagnostics 和 runtime state | — Pending |
| 使用 `domtranslator` 作为内容脚本 DOM translation engine，而不是直接接管产品状态机    | 可以获得持久翻译、restore、mutation tracking 能力，同时保留现有 session / provider / routing control    | — Pending |
| 先设计 `local / browser-direct / http-api` transport abstraction，再扩展更多 provider | 这样后续接 Web API 不需要再次推翻 page pipeline 和 provider contract                                    | — Pending |
| 高风险 remote provider 以 curated rollout 方式引入                                    | 先接少量 representative providers，比一次性铺满全部 provider 更可控                                     | — Pending |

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

_Last updated: 2026-04-05 after starting v1.1 milestone_
