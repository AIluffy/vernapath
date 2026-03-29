# Page Language Switcher

## What This Is

`Page Language Switcher` 是一个浏览器扩展，优先识别网页已经提供的多语言能力，并尽量通过站点原生菜单完成语言切换；只有在原生能力不可用、失败或不足时，才进入翻译 fallback。

`v1.0` 已经把 WebLLM 从占位增强器升级成正式的浏览器内增强 runtime：它现在有官方 `MLCEngine` adapter、offscreen host、cache-aware 恢复、结构化推断接入、受控的 translation fallback，以及和现有 dashboard 对齐的诊断与验证面。

## Core Value

在不破坏 `Native First` 的前提下，把 WebLLM 升级成真正可用的增强能力层，而不是只停留在占位 runtime。

## Current State

- **Shipped version:** `v1.0 WebLLM Upgrade` on 2026-03-29
- **Delivery shape:** 官方 WebLLM engine foundation、offscreen-owned runtime、structured detection integration、guarded translation routing、diagnostics and hardening 全部落地并通过阶段 UAT
- **User-facing result:** 扩展继续保持 `Native First`，但现在已经具备真实可恢复的 WebLLM 增强能力，可用于结构化推断和受控翻译 fallback，而不是 placeholder-ready
- **Known non-blocking risks:** `@mlc-ai/web-llm` 的 `url` browser externalization 告警，以及 offscreen chunk 体积偏大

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

- [ ] 按任务选择不同 WebLLM 模型或 profile，而不是继续只依赖单一默认模型。
- [ ] 评估并接入 embeddings / reranker 等非 chat 核心能力，增强页面理解与排序质量。
- [ ] 评估 `CreateServiceWorkerMLCEngine` 或等效持久化策略，降低页面刷新后的 runtime 重建成本。

### Out of Scope

- Chat / copilot / multi-turn 会话 UI 或产品模式 — 用户明确不需要 chat，这轮只做核心能力层。
- 用 WebLLM 替代原生语言切换、规则推断或 deterministic fallback — 这会破坏现有产品原则。
- 把 WebLLM 变成必须成功的主路径 — 浏览器、WebGPU、模型下载和显存条件都不稳定，必须允许降级。
- 云端托管推理或远程模型编排 — 当前目标是增强浏览器内能力，不扩展到服务端 AI 平台。

## Context

- 当前仓库是一个 Vite+ monorepo，主要产品在 `apps/extension/`，运行于 `WXT + MV3 + Svelte + TypeScript`。
- 当前 WebLLM 主路径已经由 `apps/extension/src/lib/ai/runtime/webllm-engine.ts`、`webllm-runtime.ts`、`webllm-offscreen-host.ts` 组成，并与 provider summary、runtime summary、release checklist 对齐。
- 当前扩展已有可观察的 WebLLM 运行态：model / host / transport / load source / host check / GPU vendor / routing reason / verification focus。
- `v1.0` 的剩余风险主要不是功能缺失，而是 bundle / runtime 形态优化，例如 offscreen chunk 体积与浏览器兼容细节。

## Constraints

- **Product**: 必须保持 `Native First` — WebLLM 只能增强，不得抢占主链路。
- **Scope**: 本轮不做 chat 模式 — 只保留底层生成与结构化推断能力。
- **Runtime**: 目标环境是 Chrome MV3 / offscreen / WebGPU — 必须兼容浏览器可能回收后台上下文的现实。
- **Resilience**: WebLLM 不可用时扩展仍需工作 — 必须保留 `wasm-nmt / mock / heuristic` 降级链路。
- **Observability**: 新能力必须可诊断 — 初始化、下载、预热、错误、GPU 信息都要进入现有 summary / dashboard。
- **Performance**: 不能让模型初始化拖垮 UI 体验 — 重计算应驻留在 offscreen 或 worker 栈中，前台仅做展示和触发。

## Key Decisions

| Decision                                                | Rationale                                                                   | Outcome |
| ------------------------------------------------------- | --------------------------------------------------------------------------- | ------- |
| 保留现有扩展产品定位，不新增 chat 模式                  | 用户需求是增强 WebLLM 核心能力，而不是转向聊天产品                          | ✓ Good  |
| 以 WebLLM 官方 `MLCEngine` 作为核心抽象                 | 当前 runtime 过薄，官方接口已覆盖生命周期、配置、GPU 与 worker 能力         | ✓ Good  |
| 先对接现有 offscreen 架构，再评估 service worker 持久化 | 仓库已经有 offscreen task 基础，迁移成本更低；service worker 可作为后续增强 | ✓ Good  |
| 结构化输出优先服务于 `llm-detection` 和 recipe 推断     | 这比聊天 UI 更贴合现有产品价值，也能直接增强当前 heuristics                 | ✓ Good  |
| WebLLM 必须具备显式状态机和恢复路径                     | MV3 + WebGPU 环境容易遇到下载、预热、上下文销毁和显存限制问题               | ✓ Good  |

## Next Milestone Goals

- 支持按任务选择 WebLLM 模型或 profile，而不是一刀切复用默认模型。
- 评估 embeddings / reranker 这类非 chat 能力，服务更强的页面理解与排序。
- 评估 service worker 持久化与 bundle/runtime 形态优化，降低 host rebuild 成本。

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

_Last updated: 2026-03-29 after v1.0 milestone_
