# Architecture Research

**Domain:** Browser extension WebLLM runtime integration
**Researched:** 2026-03-28
**Confidence:** HIGH

## Standard Architecture

### System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│ Extension UI / Runtime Surfaces                            │
├─────────────────────────────────────────────────────────────┤
│ popup │ options │ sidepanel │ content script │ background  │
└──────────────┬──────────────────────────────────────────────┘
               │ typed RPC / provider actions
┌──────────────▼──────────────────────────────────────────────┐
│ WebLLM Application Facade                                  │
├─────────────────────────────────────────────────────────────┤
│ task presets │ readiness policy │ state machine │ telemetry │
└──────────────┬──────────────────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────────────────┐
│ Engine Adapter                                             │
├─────────────────────────────────────────────────────────────┤
│ CreateMLCEngine │ reload/unload │ generation config        │
│ structured output │ GPU info │ cache config                │
└──────────────┬──────────────────────────────────────────────┘
               │ offloaded execution
┌──────────────▼──────────────────────────────────────────────┐
│ Offscreen / Worker Host                                    │
├─────────────────────────────────────────────────────────────┤
│ init │ warmup │ generate │ batch translate │ recovery      │
└──────────────┬──────────────────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────────────────┐
│ Browser Storage / IndexedDB / Metrics                      │
│ settings │ runtime snapshot │ progress │ cache hints       │
└─────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component           | Responsibility                                       | Typical Implementation                                           |
| ------------------- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| WebLLM facade       | 将业务场景映射成 task 级调用约束                     | `detection / translation / warmup` 三类任务接口                  |
| Engine adapter      | 屏蔽官方 WebLLM 与项目自定义 provider 之间的接口差异 | 包装 `MLCEngine`、`reload`、`unload`、GPU API、generation config |
| Offscreen host      | 承接重初始化与推理任务                               | 复用现有 `offscreen-handlers` 和消息协议                         |
| Runtime state store | 记录 ready/error/download-required/progress 等状态   | 扩展现有 `storage/state.ts`                                      |
| Diagnostics bridge  | 将 WebLLM 内部状态暴露给 dashboard/provider summary  | 扩展 `runtime-summary.ts` / `provider-summary.ts`                |

## Recommended Project Structure

```text
apps/extension/src/lib/ai/
├── runtime/
│   ├── webllm-engine.ts        # 官方 MLCEngine adapter
│   ├── webllm-runtime.ts       # provider-facing lifecycle/state facade
│   ├── webllm-tasks.ts         # detection/translation/warmup task presets
│   └── healthcheck.ts          # readiness and recovery checks
├── providers/
│   └── webllm.ts               # provider registry 接入点
├── use-cases/
│   ├── llm-detection.ts        # structured output path
│   └── translation.ts          # guarded translation use case
apps/extension/src/lib/messaging/
├── offscreen-handlers.ts       # init/warmup/generate/batch task host
└── protocol.ts                 # 扩展 message contract
apps/extension/src/lib/shared/
├── runtime-summary.ts          # dashboard read model
└── provider-summary.ts         # provider diagnostics summary
```

### Structure Rationale

- **`runtime/webllm-engine.ts`:** 把官方 API 细节限制在一层，避免 `use-cases` 直接感知 `MLCEngine` 细节。
- **`runtime/webllm-tasks.ts`:** 用任务预设表达“非 chat 产品，但保留生成核心能力”的边界。
- **`messaging/offscreen-handlers.ts`:** 继续承担重计算执行点，减少对 UI surface 的侵入。
- **`shared/*summary.ts`:** 复用已有观察面，不额外发明一套 debug 页面。

## Architectural Patterns

### Pattern 1: Task-Oriented Facade

**What:** 按业务任务而不是按“聊天产品”暴露 WebLLM。
**When to use:** 当项目只需要结构化推断、短生成或翻译增强时。
**Trade-offs:** 会牺牲一部分通用性，但更符合当前产品边界。

### Pattern 2: Engine Adapter Boundary

**What:** 用单独 adapter 包装官方 `MLCEngine`。
**When to use:** 当 provider 层、UI 层、offscreen 层都要共享同一 runtime 能力时。
**Trade-offs:** 多一层抽象，但能显著降低未来切换 transport 或补 GPU/caching 能力时的耦合。

### Pattern 3: Offloaded Runtime Host

**What:** 将模型加载、预热和批量任务放在 offscreen/worker。
**When to use:** 浏览器扩展、长任务、模型初始化明显重于 UI 交互时。
**Trade-offs:** 需要额外消息协议和恢复处理，但能保护 UI 响应性。

## Data Flow

### Request Flow

```text
User action / background trigger
    ↓
provider/use-case
    ↓
WebLLM facade
    ↓
offscreen task request
    ↓
engine adapter + MLCEngine
    ↓
result normalization + state persistence
    ↓
runtime summary / router / caller
```

### State Management

```text
Settings + runtime snapshot
    ↓
Provider status evaluation
    ↓
Router / dashboard read model
    ↓
User action or automatic retry
    ↓
Updated runtime snapshot
```

### Key Data Flows

1. **Detection flow:** `llm-detection` 请求 structured generation，结果经 schema 校验后再补充到 heuristic summary。
2. **Translation flow:** router 只在 WebLLM ready 且策略允许时，把 translation task 交给 offscreen host。
3. **Diagnostics flow:** init progress、GPU 信息、错误与 cache 状态进入 persisted snapshot，再聚合到 dashboard。

## Scaling Considerations

| Scale            | Architecture Adjustments                                                       |
| ---------------- | ------------------------------------------------------------------------------ |
| 单用户浏览器扩展 | 单 runtime + 单模型即可，重点是稳定初始化与恢复                                |
| 高频翻译页面     | 增加批量任务节流、warmup policy 与 task-specific presets                       |
| 多模型/多任务    | 再考虑 multi-model reload、task-to-model mapping 与 service worker persistence |

### Scaling Priorities

1. **First bottleneck:** 模型加载与预热时延 — 先用 cache、offscreen 承载和更小默认模型解决。
2. **Second bottleneck:** MV3 生命周期中断 — 通过显式状态恢复、重试和后续 service worker 路径解决。

## Anti-Patterns

### Anti-Pattern 1: Chat-Centric Integration

**What people do:** 只把 WebLLM 当 chat demo 接进来。
**Why it's wrong:** 当前产品不是聊天产品，结果会让 runtime 设计和 UI 目标偏航。
**Do this instead:** 用 task-oriented facade 暴露结构化推断与翻译增强。

### Anti-Pattern 2: UI-Held Engine

**What people do:** 在 popup/options/content 里直接持有重引擎实例。
**Why it's wrong:** 模型初始化重、上下文不稳定，UI surface 很容易被拖慢或销毁。
**Do this instead:** 让 offscreen/worker 承载真实引擎，UI 只发消息和看状态。

## Integration Points

### External Services

| Service         | Integration Pattern                       | Notes                                         |
| --------------- | ----------------------------------------- | --------------------------------------------- |
| WebLLM docs/API | Official package + official API semantics | 以官方 `MLCEngine` 为准，不继续依赖隐式全局。 |
| Browser WebGPU  | Capability check before initialization    | WebGPU 不可用时必须快速降级。                 |

### Internal Boundaries

| Boundary                          | Communication          | Notes                                           |
| --------------------------------- | ---------------------- | ----------------------------------------------- |
| `provider ↔ runtime facade`       | direct module API      | provider 不应直接碰 UI concerns。               |
| `runtime facade ↔ offscreen host` | typed RPC              | 要能表达 init、warmup、generate、retry 等任务。 |
| `runtime snapshot ↔ dashboard`    | read model aggregation | diagnostics 必须与业务调用解耦。                |

## Sources

- [WebLLM API Reference](https://webllm.mlc.ai/docs/user/api_reference.html)
- [Advanced Use Cases](https://webllm.mlc.ai/docs/user/advanced_usage.html)
- Local architecture docs and current extension runtime structure

---

_Architecture research for: Browser extension WebLLM runtime integration_
_Researched: 2026-03-28_
