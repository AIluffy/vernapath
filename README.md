# VernaPath

VernaPath helps you read websites in your language without forcing translation first.
It looks for a site's own language switcher, uses that when available, and falls back to local translation only when needed.

Tagline: Read every site in your language, the native way.

这不是一个传统“把整页文字强行替换掉”的翻译插件。它的核心产品定位是：

- Native site language first: 先找站点自己的语言能力，再尝试原生切换。
- Local/private translation fallback: 只有站点语言路径不可用、切换失败，或用户明确需要时，才进入本地或已配置的翻译路径。
- Deterministic first: 优先规则、缓存、recipe 和可解释证据，再考虑模型增强。
- LLM as enhancer, not primary detector: LLM 只用于复杂菜单识别增强与 recipe 推断，不是主检测器。

## 核心能力

- 网页多语言能力识别
  - 基于 URL、`hreflang`、DOM 菜单、站点 recipe 和缓存综合判断页面是否支持原生语言切换。
- 原生语言切换
  - 通过规则探针、DOM 菜单识别和 recipe hint 找到 trigger / item，再进行两阶段点击切换与验证。
- 本地/private 翻译 fallback
  - 当原生切换不可用或失败时，按 provider 路由选择 `ollama / wasm-nmt / webllm / mock` 进行文本翻译。
- AI access layer
  - `ollama / webllm / mock` 通过统一 AI facade 和 provider registry 管理，`wasm-nmt` 保持独立的离线 fallback 角色。
- Recipe cache
  - 复杂站点在成功识别或切换后会沉淀为可复用的 site recipe，后续优先命中，减少再次推断。
- Diagnostics / Sidepanel
  - 统一展示 provider 状态、缓存命中、最近日志、性能指标、当前页摘要、权限和浏览器能力。

## 项目结构

- [apps/extension/src/entrypoints](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints)
  - 扩展入口层，包含 `dashboard / options / background / offscreen / page-language.content`。
- [apps/extension/src/entrypoints/dashboard](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/dashboard)
  - 扩展主页面入口，拥有 `routes`、dashboard 私有 `components`、feature-local `lib`，以及 dashboard/settings 组合逻辑。
- [apps/extension/src/lib/language](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/language)
  - 原生多语言识别、resolver、orchestrator、detector、switcher、recipe 类型与缓存。
- [apps/extension/src/lib/translation](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation)
  - translation pipeline、router、cache，以及 provider 适配层。
- [apps/extension/src/lib/translation-runtime](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation-runtime)
  - translation provider 的共享类型、meta、status 与 registry 抽象。
- [apps/extension/src/lib/ai](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai)
  - AI provider registry、dispatcher、runtime host 与 LLM use cases。
- [apps/extension/src/lib/messaging](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging)
  - content、background、offscreen 之间的消息协议与调用封装。
- [apps/extension/src/lib/browser](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/browser)
  - 浏览器能力抽象、权限检查、tabs、offscreen 兼容封装。
- [apps/extension/src/lib/storage](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/storage)
  - 设置、持久状态、缓存快照的存储层。
- [apps/extension/src/lib/runtime](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/runtime)
  - tab session state、mode manager、reset manager 等运行态编排模块。
- [apps/extension/src/lib/diagnostics](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/diagnostics)
  - 调试快照、诊断契约、日志过滤等面向 debug/inspection surface 的模块。
- [apps/extension/src/lib/observability](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/observability)
  - provider 摘要、runtime summary、release checklist 等运行时观测与展示摘要模块。
- [apps/extension/src/lib/shared](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared)
  - logger、metrics、runtime summary、release checklist 等跨功能共享基础设施，不再承载 dashboard 私有 view-model 或诊断域模块。
- [apps/extension/src/components/ui](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/components/ui)
  - 底层 UI 组件库，业务组件尽量按 feature 就近放置，而不是继续堆在全局 `components/`。

更细的流程说明见 [docs/architecture.md](/Users/zhangxueai/Projects/idea/translate/docs/architecture.md)。

## 运行方式

安装依赖：

```bash
vp install
```

本地开发：

```bash
vp run extension#dev
```

类型检查与代码检查：

```bash
vp run extension#check
```

构建：

```bash
vp run extension#build
```

打包 zip：

```bash
vp exec wxt zip
```

简单 smoke 检查：

```bash
vp run extension#smoke
```

加载扩展：

1. 打开 `chrome://extensions`
2. 开启“开发者模式”
3. 选择“加载已解压的扩展程序”
4. 指向 [apps/extension/.output/chrome-mv3](/Users/zhangxueai/Projects/idea/translate/apps/extension/.output/chrome-mv3)

## 主要运行模式

- `lite`
  - 最保守的可用模式。优先原生站点切换，fallback 走轻量路径，不主动拉起更重 runtime。
- `standard`
  - 默认工作模式。保持 site language first，同时允许常规本地 provider 参与 fallback。
- `enhanced`
  - 更积极地使用本地或浏览器内增强能力，如 `Ollama / WASM NMT / WebLLM`。
- `safe`
  - 恢复模式。遇到 provider、switcher 或 offscreen 连续失败时，可切回 safe 保证扩展仍然可用、可诊断。

## 主要 Provider

- `native-site-switch`
  - 原生站点语言切换，不属于 translation provider，但属于整条能力链路的首选路径。
- `mock`
  - 最终兜底 provider，永远可用，用于保证 fallback 链路闭环与可观察性。
- `ollama`
  - 本地服务型 provider。若本机 `Ollama` 可访问，则在默认路由中优先级较高。
- `webllm`
  - 浏览器内增强 provider，当前重点在生命周期、状态机与预热流程，不是主路径。
- `wasm-nmt`
  - 轻量离线 fallback 基线，当前是可替换的最小 runtime 结构，后续可接更真实的离线模型。

## 调试方式

- `options`
  - 主设置页，包含 provider、mode、cache、diagnostics、reset、release checklist。
- `dashboard`
  - 主 tab 页面，承担 dashboard、settings、diagnostics 汇总和日常控制。
- `page-language.content`
  - 页面内悬浮入口与轻量诊断控件，服务当前标签页的即时切换与调试。
- `logs / metrics / cache`
  - 所有关键链路通过统一模块聚合，而不是只打到控制台：
  - `logger`：最近事件日志
  - `metrics`：性能指标与命中统计
  - `runtime summary`：UI 统一消费摘要

## 已知限制

- 某些复杂站点仍然依赖 recipe 或 LLM assist 才能稳定识别语言菜单。
- `WebLLM` 和 `WASM NMT` 受浏览器环境、WebGPU、WebAssembly 和本地资源条件影响，当前更偏“增强能力”而非稳定主力。
- `Ollama` 依赖本机服务是否可访问，且模型能力映射目前仍是最小实现。
- `WASM NMT` 当前是轻量离线基线，尚未接入真正高质量的完整离线模型栈。
- `WebLLM` 当前重点是 runtime lifecycle、预热与状态闭环，真实高质量推理仍属于增强中能力。
- Firefox / Edge 目前已有统一浏览器抽象入口，但仍未完成全量兼容验收。

## 核心原则回顾

- Native site language first: 原生语言切换永远优先于翻译替换。
- Local/private translation fallback: 翻译 pipeline 永远是 fallback。
- LLM as enhancer, not primary detector: LLM 永远只是增强器，而不是 primary detector。
- UI 主要负责展示与触发，重逻辑尽量放在 `language / translation / runtime / background / offscreen` 层。
