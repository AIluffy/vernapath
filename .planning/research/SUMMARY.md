# Project Research Summary

**Project:** Page Language Switcher
**Domain:** Brownfield browser extension upgrading its WebLLM enhancement layer
**Researched:** 2026-03-28
**Confidence:** HIGH

## Executive Summary

这是一个已经具备原生语言识别、原生切换、翻译 fallback 和 diagnostics 的浏览器扩展。当前最值得做的不是新增 chat 产品，而是把已有 WebLLM 占位接入升级成正式、稳定、可观测的 runtime 能力层，使其更好地服务 `llm-detection` 与受控 translation fallback。

官方 WebLLM 文档显示，`MLCEngine` 已覆盖当前项目最需要的核心能力：模型加载与重载、generation config、GPU 信息、worker/service worker、Chrome extension 场景与 IndexedDB cache。对当前仓库来说，最合适的路径是先复用现有 offscreen 架构落地正式 runtime，再逐步扩展 task presets、诊断信息和更高级的持久化策略。

最大的风险不是“接不上”，而是“看起来接上了但实际上仍然只是 demo”。因此路线应先解决 engine lifecycle、状态机、缓存与错误恢复，再把 structured detection、translation routing 与 dashboard 可观测性依次接入。

## Key Findings

### Recommended Stack

现有 `WXT + MV3 + Svelte + TypeScript + offscreen` 架构无需推倒重来，只需要在 `apps/extension/src/lib/ai/runtime` 内增加正式的 WebLLM engine adapter 与 task facade。官方文档里的 `MLCEngine` 与 worker/cache 能力正好补齐当前实现缺口。

**Core technologies:**

- `@mlc-ai/web-llm`: 正式浏览器内推理引擎 — 提供 lifecycle、GPU、generation config 与 worker 能力
- Existing offscreen/message layer: 重任务承载点 — 保护 UI surface，复用现有 RPC 协议
- Existing runtime/provider summaries: 可观测层 — 把 WebLLM 新状态接回已有 dashboard

### Expected Features

本轮必须先做“能力层闭环”，而不是扩张产品表面。

**Must have (table stakes):**

- 正式 engine lifecycle 与错误恢复 — 否则 WebLLM 仍然只是占位实现
- 缓存与初始化状态可见 — 否则模型下载/预热不可解释
- Structured detection integration — 直接增强现有 `llm-detection`
- Guarded translation integration — 在不破坏主路径的前提下增强 fallback

**Should have (competitive):**

- GPU 信息与设备能力诊断 — 方便解释为什么模型不可用
- Task-specific presets — 让 detection 与 translation 各自稳定

**Defer (v2+):**

- Service worker 持久化
- Embeddings / reranker
- Token 行为高级定制

### Architecture Approach

推荐架构是 `UI / background / content -> WebLLM facade -> engine adapter -> offscreen host -> storage/diagnostics`。核心是把 WebLLM 从“provider 里的一个 generate 调用”提升为“有状态、有缓存、有恢复能力的运行时子系统”。

**Major components:**

1. `webllm-engine` — 封装官方 `MLCEngine`
2. `webllm-runtime` / `webllm-tasks` — 面向业务任务暴露 detection / translation / warmup
3. `offscreen-handlers` — 承接初始化、预热、生成和批量任务
4. `runtime-summary` / `provider-summary` — 聚合状态、错误和硬件信息

### Critical Pitfalls

1. **Placeholder runtime leakage** — 第一阶段就切到正式 engine，避免伪闭环
2. **WebLLM 抢占主链路** — 路由守卫必须保持 Native First
3. **后台上下文回收导致状态漂移** — 持久化 snapshot 并在调用前复核 readiness
4. **默认模型过重** — 先用小模型建立闭环
5. **Structured output 没有守卫** — schema 校验失败必须安全回退

## Implications for Roadmap

Based on research, suggested phase structure:

### Phase 1: Official Engine Foundation

**Rationale:** 当前最大缺口是 runtime 过薄，必须先补 engine lifecycle。
**Delivers:** 正式 WebLLM 依赖、engine adapter、lifecycle state machine
**Addresses:** runtime table stakes
**Avoids:** placeholder runtime 假完成

### Phase 2: Offscreen Runtime and Cache

**Rationale:** engine 接通后，下一步就是把重任务放到合适宿主并建立缓存与恢复。
**Delivers:** offscreen task 扩展、IndexedDB cache 策略、恢复机制
**Uses:** current offscreen/message architecture
**Implements:** runtime host boundary

### Phase 3: Structured Inference Integration

**Rationale:** 当前产品最直接受益的是 detection 结构化输出与 task presets。
**Delivers:** detection-oriented generation config、schema validation、safe fallback

### Phase 4: Translation Routing Upgrade

**Rationale:** 在 runtime 稳定后，才能安全放进 translation fallback 路由。
**Delivers:** WebLLM guarded translation path、route traces、task-aware policy

### Phase 5: Diagnostics and Hardening

**Rationale:** 最后收敛到 dashboard、验证和 UX 解释层，避免“能跑但不可维护”。
**Delivers:** GPU diagnostics、state visibility、verification checklist

### Phase Ordering Rationale

- 先 foundation，再 cache/host，再 use-case integration，能最大限度降低定位问题的难度。
- structured detection 先于 translation，有助于先用短输出任务验证 runtime 稳定性。
- diagnostics 放在最后一阶段统一收口，但前面每一阶段都要为其埋状态点。

### Research Flags

Phases likely needing deeper research during planning:

- **Phase 2:** MV3 offscreen 与 service worker 边界如何取舍
- **Phase 3:** structured output 对当前检测 schema 的最稳 generation config
- **Phase 4:** WebLLM 翻译质量与吞吐在真实页面中的可接受边界

Phases with standard patterns (skip research-phase):

- **Phase 1:** 官方 engine lifecycle 接入路径比较清晰
- **Phase 5:** 可观测性扩展主要是现有 summary/dashboard 的增量工作

## Confidence Assessment

| Area         | Confidence | Notes                                           |
| ------------ | ---------- | ----------------------------------------------- |
| Stack        | HIGH       | 官方文档与现有仓库结构高度吻合                  |
| Features     | HIGH       | 用户目标清晰，且现有产品边界明确                |
| Architecture | HIGH       | 现有 offscreen/provider summary 架构可直接复用  |
| Pitfalls     | HIGH       | MV3 + WebGPU + LLM integration 风险点已相当明确 |

**Overall confidence:** HIGH

### Gaps to Address

- Service worker 持久化是否值得纳入近期范围 — 在基础 runtime 稳定后再判断
- 默认模型选择与 task presets — 需要在实现阶段结合真实设备验证
- WebLLM 翻译质量是否足以进入默认增强路径 — 需要验收数据支撑

## Sources

### Primary (HIGH confidence)

- [WebLLM API Reference](https://webllm.mlc.ai/docs/user/api_reference.html) — checked lifecycle, generation config, GPU information
- [Advanced Use Cases](https://webllm.mlc.ai/docs/user/advanced_usage.html) — checked worker/service worker, Chrome extension, IndexedDB cache
- Local codebase docs and current runtime implementation

---

_Research completed: 2026-03-28_
_Ready for roadmap: yes_
