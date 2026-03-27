# Extension Architecture

## 整体架构图

```mermaid
flowchart TD
  UI["Popup / Options / Sidepanel"] --> RS["runtime-summary"]
  UI --> BG["background handlers"]

  CS["Content Script"] --> RES["language resolver"]
  RES --> ORCH["language orchestrator"]
  ORCH --> SW["native switcher"]
  ORCH --> TP["translation pipeline"]

  RES --> RC["recipe cache"]
  RES --> CC["capability cache"]
  RES --> LLM["LLM-assisted detector"]

  TP --> ROUTER["translation router"]
  ROUTER --> REG["provider registry"]
  TP --> TC["translation cache"]

  BG --> OFF["offscreen bridge"]
  OFF --> PRT["provider runtimes"]
  PRT --> OLL["Ollama"]
  PRT --> WLLM["WebLLM"]
  PRT --> WNMT["WASM NMT"]

  RS --> LOG["logger"]
  RS --> MET["metrics"]
  RS --> SESS["tab session state"]
  RS --> ST["storage state"]
```

## 主流程说明

### 1. Capability Resolve

`language/resolver` 负责解析当前站点是否具备原生多语言能力，顺序为：

1. `tab session state`
2. `recipe cache`
3. `capability cache`
4. `heuristic detector pipeline`
5. `LLM assist`（仅低置信或冲突时）

这条链路保持 `Resolver First` 和 `Deterministic First`。只有在规则证据不足时，LLM 才会作为增强器参与排序和补全。

### 2. Native Switch

当 `resolver` 得到可切换能力后，`language/orchestrator` 会优先尝试原生切换：

1. 找到 trigger
2. 展开菜单
3. 找到目标语言项
4. 点击切换
5. 进行结果验证

成功后会更新 tab session，并在合适条件下提升 recipe 的可信度。

### 3. Verification

验证步骤不会让 LLM 覆盖明确规则证据。它主要确认：

- 语言菜单是否真的切到了目标语言
- 页面语言、URL、DOM 状态是否发生了符合预期的变化
- 当前 recipe 是否应提升为 `verified`

### 4. Fallback Translation

只有当原生切换不可用或失败时，才进入 `translation/pipeline`：

1. 查询 translation cache
2. 调用 translation router 选择 provider
3. 对文本块做去重与批处理
4. 执行 provider 翻译
5. 写回 translation cache
6. 把 provider 选择原因、耗时和命中信息写入 metrics / logs

### 5. Recipe Promotion

若复杂站点在启发式或 LLM assist 帮助下完成稳定切换，recipe 会被缓存并逐步提升：

- `heuristic`
- `llm`
- `verified`

这样后续进入同站点时可以优先命中 recipe，减少再次推断。

## Provider 路由说明

translation fallback 现在由 [router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/translation/router.ts) 直接编排。

- `ollama`、`webllm`、`mock` 通过 [registry.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/registry.ts) 统一管理
- `wasm-nmt` 作为非 AI 的 deterministic offline fallback 单独保留
- 旧的 `translation/providers/registry.ts` 兼容层已经移除

### Provider 列表

- `mock`
  - 永远可用的最终兜底 provider。
- `ollama`
  - 本地服务型 provider，可用时优先级较高。
- `wasm-nmt`
  - 轻量离线 fallback 基线。
- `webllm`
  - 浏览器内增强 provider。

### 选择顺序

默认建议顺序：

1. `ollama`
2. `wasm-nmt`
3. `webllm`
4. `mock`

实际路由还会结合这些因素：

- provider 当前状态
- 是否支持当前语言对
- 用户设置中的 preferred provider
- 当前运行模式 `lite / enhanced`
- 是否偏好 offline fallback

因此 translation router 会输出“为什么选这个 provider”的解释信息，而不是只给出最终结果。

## 缓存分层说明

### Session State

`runtime/session-state.ts` 保存 tab 级短生命周期状态，例如：

- 最近一次 capability
- 最近一次 switch 结果
- 当前 active provider
- 当前 UI 状态

它优先服务“同一 tab 内避免重复扫描和重复切换”。

### Capability Cache

`language/capability-cache.ts` 用于缓存站点语言能力摘要：

- host
- path pattern
- supportedLanguages
- currentLanguage
- switchMode
- confidence
- source

### Recipe Cache

`language/recipe-cache.ts` 用于缓存站点适配 recipe：

- trigger / item selector hint
- localeMap
- confidence
- source
- TTL
- version
- promotion / verification 状态

### Translation Cache

`translation/cache.ts` 用于缓存 fallback 翻译结果：

- scope
- source text hash
- target language
- provider id
- translated text
- createdAt / expiresAt

这层主要减少重复文本块翻译与重复 provider 调用。

## 调试与恢复机制

### Diagnostics

`shared/runtime-summary.ts` 是 UI 统一消费的状态聚合层，负责汇总：

- 当前页摘要
- provider 状态
- cache 命中
- 最近 provider 选择
- 权限状态
- 浏览器能力
- release checklist

### Metrics

`shared/metrics.ts` 记录最小可用性能指标，例如：

- capability resolve duration
- detector hit count
- native switch duration
- fallback translation duration
- cache hit / miss
- LLM assist invoked count

### Logs

`shared/logger.ts` 统一收集最近关键事件，而不是把诊断信息散落到 UI 或控制台里。

### Lite / Safe Mode

`runtime/mode-manager.ts` 提供四种运行模式：

- `lite`
- `standard`
- `enhanced`
- `safe`

当 provider、switcher、offscreen 或 runtime 连续失败时，系统可自动或手动切到更保守的模式，优先保证扩展还能用。

### Reset Manager

`runtime/reset-manager.ts` 提供发布前和故障恢复常用的重置能力：

- Reset capability / recipe / translation caches
- Reset provider states
- Reset all settings

## 设计边界

- `Native First` 仍然是主路径，不会被 translation fallback 取代。
- `Translation Fallback` 仍然只是 fallback，不是主流程。
- `LLM-assisted detection` 仍然只是 enhancer，不是 primary detector。
- UI 主要负责展示与触发，不承载复杂业务逻辑。
- 浏览器差异统一走 `modules/browser/*`，避免在 UI 或业务模块里散落环境判断。
