# Stack Research

**Domain:** MV3 browser extension with in-browser WebLLM enhancement
**Researched:** 2026-03-28
**Confidence:** HIGH

## Recommended Stack

### Core Technologies

| Technology                        | Version                           | Purpose                        | Why Recommended                                                                                    |
| --------------------------------- | --------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------- |
| `@mlc-ai/web-llm`                 | 0.2.x docs baseline (`0.2.82`)    | Official WebLLM engine/runtime | 官方 `MLCEngine` 覆盖了当前项目缺失的加载、重载、卸载、worker、GPU 信息和 generation config 能力。 |
| WXT + MV3 offscreen document      | current repo stack                | 承载扩展 runtime 和后台任务    | 现有项目已围绕 background/content/offscreen 拆分，最适合承接 WebLLM 重计算与生命周期控制。         |
| TypeScript + Svelte               | current repo stack                | 类型化 runtime 与控制面 UI     | 当前代码已全面采用，适合把 WebLLM capability、状态机和 diagnostics 接到现有 summary/UI。           |
| Browser storage + IndexedDB cache | browser native + WebLLM appConfig | 持久化设置、状态与模型缓存     | WebLLM 官方支持 IndexedDB cache，可降低二次加载成本，且与扩展本地存储策略相容。                    |

### Supporting Libraries

| Library                                          | Version    | Purpose                                                     | When to Use                                         |
| ------------------------------------------------ | ---------- | ----------------------------------------------------------- | --------------------------------------------------- |
| `@mlc-ai/web-llm` worker helpers                 | 0.2.x      | `CreateWebWorkerMLCEngine` / `CreateServiceWorkerMLCEngine` | 当 offscreen 之外需要更强隔离或更长生命周期时使用。 |
| Existing `provider registry` + `runtime-summary` | repo local | 接入 provider 路由和诊断展示                                | 用于把 WebLLM 新状态暴露给现有 UI 和 metrics。      |
| Existing `offscreen` RPC layer                   | repo local | 把初始化、预热、批量任务移出可见 UI                         | 用于吸收 WebLLM 的重初始化与批量推理调用。          |

### Development Tools

| Tool                     | Purpose        | Notes                                                      |
| ------------------------ | -------------- | ---------------------------------------------------------- |
| `vp install`             | 安装依赖       | 遵循仓库 Vite+ 约束，不直接用 `pnpm install`。             |
| `vp run extension#check` | Svelte/TS 验证 | WebLLM 类型接入后优先跑这个。                              |
| `vp run extension#build` | 扩展构建验证   | 检查 offscreen、background 与 entrypoint wiring 是否正常。 |

## Installation

```bash
# Core
vp add -F extension @mlc-ai/web-llm

# Validation
vp run extension#check
vp run extension#build
```

## Alternatives Considered

| Recommended                      | Alternative                               | When to Use Alternative                                                      |
| -------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------- |
| Official `MLCEngine` integration | Continue probing global `CreateMLCEngine` | 仅适合 demo 或外部页面注入场景；当前扩展需要正式 runtime，不适合继续依赖。   |
| Offscreen-first integration      | Service-worker-first WebLLM integration   | 当需要更强的后台持久化，并确认 MV3/service worker 生命周期风险可控时再切换。 |
| IndexedDB-backed cache           | 每次启动重新下载/重载模型                 | 仅适合极轻量实验；正式扩展会导致初始化时间和带宽成本过高。                   |

## What NOT to Use

| Avoid                                                  | Why                                                                | Use Instead                                           |
| ------------------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------- |
| 把 `placeholder` transport 当生产能力                  | 无法验证真实模型生命周期、错误恢复或性能特征                       | 直接接入官方 `MLCEngine`。                            |
| 只接 `chat.completions.create()` 而不建 runtime facade | 会把 WebLLM 能力压扁成聊天接口，难以支持 cache/GPU/progress/reload | 建正式 `engine adapter + task facade`。               |
| 默认上大模型并自动预热                                 | 扩展首次体验、显存占用和下载成本不可控                             | 先用小模型建立闭环，再按能力分层扩展模型档位。        |
| 把 WebLLM 变成主链路唯一 provider                      | 一旦 WebGPU / model load 失败，产品就不可用                        | 保留 `ollama / wasm-nmt / mock / heuristics` 降级链。 |

## Stack Patterns by Variant

**If focus is structured detection first:**

- Use a small instruct model with stable JSON behavior.
- Because detector输出短、对延迟敏感，比翻译更适合先验证结构化推断闭环。

**If focus is translation enhancement first:**

- Keep router gating strict and use WebLLM only in `enhanced` or explicitly ready contexts.
- Because translation volume更高，更容易暴露性能和缓存问题。

**If background persistence becomes critical later:**

- Evaluate `CreateServiceWorkerMLCEngine`.
- Because官方文档明确支持 service worker，但也提示线程可能被浏览器回收，需要额外心跳与错误恢复设计。

## Version Compatibility

| Package A                        | Compatible With                      | Notes                                                          |
| -------------------------------- | ------------------------------------ | -------------------------------------------------------------- |
| `@mlc-ai/web-llm@0.2.x`          | current WXT/Vite browser bundle      | 以官方 `0.2.82` 文档为接口基线，真正安装时再确认当前可用版本。 |
| Existing offscreen/message layer | WebLLM worker/service worker helpers | 需要明确 worker host 和消息边界，避免让 UI 直接持有重引擎。    |

## Sources

- Official docs: [WebLLM API Reference](https://webllm.mlc.ai/docs/user/api_reference.html) — verified `MLCEngine`, `reload`, `unload`, generation config, GPU info
- Official docs: [Advanced Use Cases](https://webllm.mlc.ai/docs/user/advanced_usage.html) — verified worker, service worker, Chrome extension, IndexedDB cache patterns
- Local codebase: `apps/extension/src/lib/ai/runtime/webllm-runtime.ts`, `apps/extension/src/lib/messaging/offscreen-handlers.ts`, `.planning/codebase/ARCHITECTURE.md`

---

_Stack research for: MV3 browser extension with WebLLM enhancement_
_Researched: 2026-03-28_
