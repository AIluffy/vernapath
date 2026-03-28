# Page Language Switcher

## What This Is

`Page Language Switcher` 是一个浏览器扩展，优先识别网页已经提供的多语言能力，并尽量通过站点原生菜单完成语言切换；只有在原生能力不可用、失败或不足时，才进入翻译 fallback。

当前这轮工作的重点不是新增 chat 产品，而是在现有扩展里接入并增强 WebLLM 官方核心能力，让它成为可复用、可观测、可恢复的浏览器内增强引擎，用于结构化推断和翻译增强。

## Core Value

在不破坏 `Native First` 的前提下，把 WebLLM 升级成真正可用的增强能力层，而不是只停留在占位 runtime。

## Requirements

### Validated

- ✓ 页面语言能力识别、聚合和缓存已经存在，且原生切换仍是主路径。
- ✓ 原生语言切换 orchestrator 已经可以通过 DOM / URL / query / `hreflang` 等路径尝试切换。
- ✓ 翻译 fallback 已有统一路由，可在 `ollama / wasm-nmt / webllm / mock` 间做选择。
- ✓ 扩展已有 dashboard / summary / provider 状态面板，可展示运行态、缓存、日志和诊断信息。

### Active

- [ ] 用 WebLLM 官方 `MLCEngine` 能力替换当前 `CreateMLCEngine + placeholder` 的最小接入，补齐 `load / reload / unload / init progress / warmup` 生命周期。
- [ ] 让 WebLLM 支持当前扩展真正需要的能力面：结构化输出、可调 generation config、可选 streaming、GPU 能力读取、缓存配置和任务级调用策略。
- [ ] 将 WebLLM 的运行位置、缓存策略、状态机和恢复机制正式接入现有 `offscreen / provider registry / diagnostics` 链路。
- [ ] 强化 WebLLM 在 `llm-detection` 与 translation fallback 里的作用，但保持它是增强器而不是主检测器或聊天入口。

### Out of Scope

- Chat / copilot / multi-turn 会话 UI 或产品模式 — 用户明确不需要 chat，这轮只做核心能力层。
- 用 WebLLM 替代原生语言切换、规则推断或 deterministic fallback — 这会破坏现有产品原则。
- 把 WebLLM 变成必须成功的主路径 — 浏览器、WebGPU、模型下载和显存条件都不稳定，必须允许降级。
- 云端托管推理或远程模型编排 — 当前目标是增强浏览器内能力，不扩展到服务端 AI 平台。

## Context

- 当前仓库是一个 Vite+ monorepo，主要产品在 `apps/extension/`，运行于 `WXT + MV3 + Svelte + TypeScript`。
- 现有 WebLLM 接入位于 `apps/extension/src/lib/ai/runtime/webllm-runtime.ts`，已具备设置项、provider registry、offscreen task、dashboard 控件与运行状态持久化。
- 现有 WebLLM runtime 仍是最小实现：通过全局 `CreateMLCEngine` 探测外部工厂，缺少正式依赖、生命周期建模、缓存策略、结构化能力暴露以及更细粒度的错误恢复。
- 官方文档把 WebLLM 的核心接口定位为 `MLCEngine`，并明确支持 model loading、chat completions、embeddings、GPU 信息、worker/service worker、IndexedDB cache、token 行为控制等能力。
- 当前扩展已有 offscreen document 架构，这与 WebLLM 官方建议的 worker/offloaded execution 思路天然契合，可作为第一阶段承载点。

## Constraints

- **Product**: 必须保持 `Native First` — WebLLM 只能增强，不得抢占主链路。
- **Scope**: 本轮不做 chat 模式 — 只保留底层生成与结构化推断能力。
- **Runtime**: 目标环境是 Chrome MV3 / offscreen / WebGPU — 必须兼容浏览器可能回收后台上下文的现实。
- **Resilience**: WebLLM 不可用时扩展仍需工作 — 必须保留 `wasm-nmt / mock / heuristic` 降级链路。
- **Observability**: 新能力必须可诊断 — 初始化、下载、预热、错误、GPU 信息都要进入现有 summary / dashboard。
- **Performance**: 不能让模型初始化拖垮 UI 体验 — 重计算应驻留在 offscreen 或 worker 栈中，前台仅做展示和触发。

## Key Decisions

| Decision                                                | Rationale                                                                   | Outcome   |
| ------------------------------------------------------- | --------------------------------------------------------------------------- | --------- |
| 保留现有扩展产品定位，不新增 chat 模式                  | 用户需求是增强 WebLLM 核心能力，而不是转向聊天产品                          | — Pending |
| 以 WebLLM 官方 `MLCEngine` 作为核心抽象                 | 当前 runtime 过薄，官方接口已覆盖生命周期、配置、GPU 与 worker 能力         | — Pending |
| 先对接现有 offscreen 架构，再评估 service worker 持久化 | 仓库已经有 offscreen task 基础，迁移成本更低；service worker 可作为后续增强 | — Pending |
| 结构化输出优先服务于 `llm-detection` 和 recipe 推断     | 这比聊天 UI 更贴合现有产品价值，也能直接增强当前 heuristics                 | — Pending |
| WebLLM 必须具备显式状态机和恢复路径                     | MV3 + WebGPU 环境容易遇到下载、预热、上下文销毁和显存限制问题               | — Pending |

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

_Last updated: 2026-03-28 after initialization_
