---
# 1. 核心参与者定义

为了让后面的时序图更清晰，先统一参与者。

| 参与者           | 说明                                              |
| ---------------- | ------------------------------------------------- |
| User             | 用户，点击语言 Tab、恢复原文、切换目标语言        |
| Page             | 当前网页                                          |
| Content Script   | 注入页面的脚本，负责 DOM 读取、UI、翻译回填       |
| UI Layer         | 语言切换 Tab / 面板                               |
| Service Worker   | MV3 后台编排中心                                  |
| Strategy Engine  | 语言切换策略决策模块                              |
| Cache Manager    | 页面级/站点级缓存                                 |
| Local AI Client  | 扩展内本地模型通信客户端                          |
| Local AI Service | 本地服务进程                                      |
| Model Runtime    | 本地模型运行时，如 Ollama / llama.cpp / LM Studio |
| Browser Tabs API | 用于跳转 URL、监听 tab 导航                       |
---

# 2. 核心时序图

---

## 2.1 页面初始化分析时序图

目标：页面加载后，扩展完成站点语言能力探测并渲染语言 Tab。

```text
User/Page         Content Script        Service Worker      Strategy Engine      Cache Manager      Local AI Client
   |                    |                     |                    |                  |                  |
   |  页面加载完成       |                     |                    |                  |                  |
   |------------------->|                     |                    |                  |                  |
   |                    | 收集页面上下文       |                    |                  |                  |
   |                    | (lang/meta/url/nav) |                    |                  |                  |
   |                    |-------------------->| PAGE_CONTEXT_READY |                  |                  |
   |                    |                     |------------------->| 站点策略判断     |                  |
   |                    |                     |                    |----------------->| 查缓存            |
   |                    |                     |                    |<-----------------| 返回缓存结果      |
   |                    |                     |                    | 是否需补充分析？ |                  |
   |                    |                     |----可选----------->|                  |                  |
   |                    |                     |------------------------------可选--------------------->|
   |                    |                     |                                               探测能力/预分析
   |                    |                     |<-------------------------------------------------------|
   |                    |                     |<------------------- 返回 Tab 模型 ----------------------|
   |                    | 渲染语言 Tab         |                    |                  |                  |
   |                    |<--------------------| TAB_RENDER_MODEL   |                  |                  |
```

## 说明

### Content Script 初始化采集内容

- 当前 URL、title
- `html[lang]`
- `link[rel=alternate][hreflang]`
- `canonical`
- `og:locale`
- 可疑语言切换 DOM
- 页面文本样本

### Strategy Engine 初始判断

- 当前页面是否有明确多语言版本
- 是否已有站点缓存
- 当前站点是否在黑名单
- 是否展示哪些语言 Tab
- 是否允许自动预分析

### 输出

一个 `TAB_RENDER_MODEL`，用于前端 UI 展示：

- 当前语言
- 可切换目标语言列表
- 每个目标语言的预估模式
  - `native`
  - `translate`
  - `unknown`

---

## 2.2 用户点击语言 Tab：统一决策时序图

目标：点击目标语言后，统一决策“跳原生页面”还是“翻译当前页”。

```text
User            UI Layer         Content Script       Service Worker      Strategy Engine      Cache Manager      Local AI Client
 |                 |                   |                    |                    |                  |                  |
 | 点击“中文”       |                   |                    |                    |                  |                  |
 |--------------->|                   |                    |                    |                  |                  |
 |                 | SWITCH_LANGUAGE   |                    |                    |                  |                  |
 |                 |------------------>|                    |                    |                  |                  |
 |                 |                   |------------------->| SWITCH_LANGUAGE_REQUEST              |                  |
 |                 |                   |                    |------------------->| 决策入口         |                  |
 |                 |                   |                    |                    |----------------->| 查语言映射缓存   |
 |                 |                   |                    |                    |<-----------------| 返回缓存         |
 |                 |                   |                    |                    | 若缓存不足        |                  |
 |                 |                   |                    |-------------------------------------->| 候选 URL 打分    |
 |                 |                   |                    |<--------------------------------------| ranked candidates|
 |                 |                   |                    |<------------------- action resolved ---|                  |
 |                 |                   |<------------------- ACTION_DECISION      |                  |                  |
```

### `ACTION_DECISION` 可能值

```ts
type ActionDecision =
  | { action: "redirect"; targetUrl: string; confidence: number }
  | { action: "translate"; targetLang: string; confidence: number }
  | { action: "ask_confirm"; candidates: Candidate[] }
  | { action: "error"; reason: string };
```

---

## 2.3 原生语言页跳转时序图

```text
User/UI          Content Script       Service Worker       Browser Tabs API       Page
   |                   |                    |                     |                |
   | 点击目标语言       |                    |                     |                |
   |------------------>|                    |                     |                |
   |                   |------------------->| SWITCH_LANGUAGE_REQUEST              |
   |                   |<-------------------| ACTION=REDIRECT(targetUrl)           |
   |                   | 显示 loading        |                     |                |
   |                   |----------------------------------------->| tabs.update    |
   |                   |                    |                     |--------------->|
   |                   |                    |                     | 目标页加载      |
   |                   |<----------------------------------------------------------|
   |                   | 新页面重新初始化分析                                         |
```

## 说明

这里要注意两点：

1. 跳转后旧页面状态要销毁
2. 新页面到达后要重新识别语言，避免 UI 状态还停留在旧页面

---

## 2.4 本地翻译当前页时序图

```text
User/UI          Content Script        Service Worker      Local AI Client      Local AI Service      Model Runtime
   |                   |                     |                  |                    |                    |
   | 点击目标语言       |                     |                  |                    |                    |
   |------------------>|                     |                  |                    |                    |
   |                   |-------------------->| SWITCH_LANGUAGE_REQUEST               |                    |
   |                   |<--------------------| ACTION=TRANSLATE                     |                    |
   |                   | 提取翻译节点         |                  |                    |                    |
   |                   | 构造批次 batch_1     |                  |                    |                    |
   |                   |-------------------->| TRANSLATION_BATCH_REQUEST            |                    |
   |                   |                     |----------------->|                    |                    |
   |                   |                     |                  |------------------->| /translate-batch   |
   |                   |                     |                  |                    |------------------->|
   |                   |                     |                  |                    |<-------------------|
   |                   |                     |                  |<-------------------| translation result |
   |                   |<--------------------| TRANSLATION_BATCH_RESULT             |                    |
   |                   | 回填 DOM             |                  |                    |                    |
   |                   | 更新进度             |                  |                    |                    |
   |                   | ...重复 batch_n      |                  |                    |                    |
   |                   | 完成                 |                  |                    |                    |
   |                   |<--------------------| TRANSLATION_DONE                     |                    |
```

---

## 2.5 增量翻译时序图（SPA / 动态页面）

```text
Page DOM         Mutation Watcher      Content Script      Service Worker      Local AI Service
   |                   |                    |                    |                  |
   | 新节点插入         |                    |                    |                  |
   |------------------>|                    |                    |                  |
   |                   | 筛选新增节点        |                    |                  |
   |                   |------------------->| 生成增量 batch      |                  |
   |                   |                    |------------------->| INCREMENTAL_TRANSLATE
   |                   |                    |                    |----------------->|
   |                   |                    |                    |<-----------------|
   |                   |                    |<-------------------| result           |
   |                   |                    | 回填新增节点        |                  |
```

---

## 2.6 恢复原文时序图

```text
User            UI Layer          Content Script        Page
 |                 |                    |                |
 | 点击“原文”       |                    |                |
 |--------------->|                    |                |
 |                 | RESTORE_ORIGINAL   |                |
 |                 |------------------->|                |
 |                 |                    | 读取 original snapshot
 |                 |                    | 恢复节点文本
 |                 |                    | 关闭 watcher
 |                 |                    | 更新 UI 状态
```

---

# 3. 关键状态流图

---

## 3.1 页面主状态流图

```text
                 ┌────────────┐
                 │    idle    │
                 └─────┬──────┘
                       │ page loaded
                       ▼
                ┌──────────────┐
                │  analyzing   │
                └──────┬───────┘
         native found  │   no native found
                       │
          ┌────────────┴────────────┐
          ▼                         ▼
 ┌────────────────┐         ┌────────────────────┐
 │  native_ready  │         │ translation_ready  │
 └──────┬─────────┘         └─────────┬──────────┘
        │ click lang                  │ click lang
        ▼                             ▼
   ┌───────────────┐          ┌────────────────────┐
   │resolving_action│<--------│resolving_action    │
   └──────┬────────┘          └─────────┬──────────┘
          │                              │
   redirect│                              │translate
          ▼                              ▼
   ┌────────────┐                 ┌────────────────┐
   │ redirecting│                 │ preparing_trans│
   └─────┬──────┘                 └───────┬────────┘
         │ new page load                  │
         ▼                                ▼
   ┌──────────────┐               ┌────────────────┐
   │  analyzing   │               │  translating   │
   └──────────────┘               └───────┬────────┘
                                          ▼
                                  ┌────────────────┐
                                  │   translated   │
                                  └───────┬────────┘
                                          │ dom mutation
                                          ▼
                                  ┌──────────────────────┐
                                  │ incremental_translate│
                                  └──────────┬───────────┘
                                             ▼
                                      ┌──────────────┐
                                      │ translated   │
                                      └──────────────┘
```

---

## 3.2 用户切换语言决策状态流

```text
[click target lang]
        ↓
[resolve by cache]
   ├─ hit native url -> [redirect]
   ├─ hit translate policy -> [translate]
   └─ miss
        ↓
[discover candidate versions]
        ↓
[score candidates]
   ├─ score >= T1 -> [redirect]
   ├─ T2 <= score < T1 -> [ask_confirm or verify]
   └─ score < T2 -> [translate]
```

---

## 3.3 翻译流程内部状态流

```text
[preparing_translation]
   ↓
[extract_nodes]
   ├─ no nodes -> [done_noop]
   └─ has nodes
        ↓
[build_batches]
        ↓
[translating_batch_1]
        ↓
[patching_batch_1]
        ↓
[translating_batch_2]
        ↓
[patching_batch_2]
        ↓
...
        ↓
[translation_completed]
```

---

## 3.4 错误/降级状态流

```text
[local_ai_unavailable]
   ├─ if native url exists -> [redirect only mode]
   ├─ if browser built-in translate allowed -> [optional degrade]
   └─ else -> [disabled_with_notice]

[translation_partial_failure]
   ├─ retry small batch
   ├─ skip failed node
   └─ mark page as partial_translated

[native_candidate_low_confidence]
   ├─ verify by lightweight fetch
   ├─ ask user choose
   └─ fallback translate
```

---

# 4. 每条链路的关键实现说明

---

## 4.1 初始化链路的设计重点

### 建议

初始化不要立即做重操作，只做轻量分析：

- DOM 中 `head` 相关标签
- 页面主语言快速识别
- 可疑语言切换入口粗扫描
- 站点缓存命中判断

### 不建议

首屏初始化就做：

- 全文翻译节点抽取
- 全站 sitemap 抓取
- 深度模型推理

原因是会影响用户首屏性能。

---

## 4.2 统一切换决策链路的设计重点

切换语言时不要直接“要么跳转要么翻译”的硬编码，而应统一走 `resolveAction()`：

```ts
resolveAction(pageContext, targetLang, sitePolicy) => ActionDecision
```

这样整个产品逻辑才稳定，后续也便于插入：

- 站点特殊规则
- 低置信度校验
- 用户确认弹层
- AB 策略实验

---

## 4.3 翻译链路的设计重点

### 推荐批次顺序

1. 首屏标题、段落、按钮
2. 可见区域正文
3. 下方非可见区域
4. 动态新增节点

### 回填原则

- 先渲染、后细修
- 允许页面逐步变成目标语言
- 不等整页翻译完成才展示结果

这样用户主观体验更快。

---

## 4.4 增量翻译链路的设计重点

SPA 下最容易出问题的是死循环：

- 你修改了文本
- 框架侦测 DOM 变化
- 框架重新 render
- watcher 再触发翻译
- 无限循环

### 解决方法

建议打三层保护：

1. `data-localized="1"` 标记
2. 节点内容 hash 去重
3. watcher 对自身 patch 行为静默

---

# 5. 推荐的异常与降级分支

---

## 5.1 本地 AI 服务不可用

### 情况

- 用户未启动本地服务
- 本地端口不可达
- 模型未加载

### UI 降级

语言 Tab 仍展示，但切换时：

- 如果有原生语言 URL：仍允许跳转
- 如果没有原生语言 URL：提示“本地翻译服务不可用”

### 状态

```text
ready -> degraded(no_local_ai)
```

---

## 5.2 原生候选不确定

### 情况

发现一些疑似候选：

- `/global`
- `/intl`
- `/fr-ca`
- `language selector modal`

但不确定是不是同页面的目标语言版本。

### 建议

进入灰区状态：

```text
resolving_action -> low_confidence_native
```

处理方式：

1. 轻量校验候选页面标题/路径
2. 仍不确定则优先翻译当前页
3. 可在 UI 中提供“尝试跳转站点版本”

---

## 5.3 翻译结果部分失败

### 处理建议

- 节点级失败不影响整页
- 对失败 batch 做一次降级重试：
  - 减小 batch
  - 简化上下文
- 最终页面状态为：
  - `translated`
  - 或 `partial_translated`

---

## 5.4 动态内容过快变化

### 场景

聊天页、股票页、监控页、编辑器页面

### 策略

直接禁用自动增量翻译，仅保留手动翻译：

- 减少性能风险
- 避免频繁 patch 导致页面错乱

---

# 6. 推荐的事件枚举

为了让状态机更落地，建议统一事件名。

```ts
type ExtensionEvent =
  | "PAGE_LOADED"
  | "PAGE_CONTEXT_READY"
  | "TAB_RENDERED"
  | "CLICK_SWITCH_LANGUAGE"
  | "ACTION_RESOLVED"
  | "REDIRECT_STARTED"
  | "REDIRECT_FINISHED"
  | "TRANSLATION_PREPARED"
  | "TRANSLATION_BATCH_STARTED"
  | "TRANSLATION_BATCH_DONE"
  | "TRANSLATION_COMPLETED"
  | "INCREMENTAL_TRANSLATION_STARTED"
  | "INCREMENTAL_TRANSLATION_DONE"
  | "RESTORE_ORIGINAL"
  | "LOCAL_AI_UNAVAILABLE"
  | "NATIVE_VERSION_NOT_FOUND"
  | "PARTIAL_FAILURE"
  | "FATAL_ERROR";
```

---

# 7. 推荐的状态机实现方式

如果你后续真的做前端工程实现，我建议：

## 方案 A：轻量 reducer + event bus

适合 MVP。

```ts
dispatch({ type: "CLICK_SWITCH_LANGUAGE", payload: { targetLang: "zh-CN" } });
```

优点：

- 实现快
- 易调试
- 与 MV3 message passing 兼容

---

## 方案 B：XState / 显式 FSM

适合复杂产品化版本。

优点：

- 状态清晰
- 异步流程可视化更强
- 降级、重试、并发关系更容易管理

如果你后续会支持：

- redirect
- translate
- incremental translate
- partial failure
- fallback
- ask confirm

那显式状态机价值会很高。

---

性能与体验延迟（Latency）：
挑战：LLM 推理通常需要 1-3 秒。若用户打开页面后需等待 LLM 决策再重定向，会产生严重的视觉闪烁（FOUC）和体验割裂。
应对：采用后台预取 + 静默分析机制。用户首次访问外文页面时正常浏览，扩展在后台利用 LLM 计算目标语言 URL 并缓存。计算完成后在页面顶部弹出非阻塞提示（"检测到中文版本，是否切换并记住选择？"）。
幻觉处理（Hallucination）：
挑战：大模型可能会自行编造（捏造）一个不存在的 URL（例如直接把 /en 改成 /zh，但该站点根本没有 /zh 路径）。
应对：在 Background 脚本中，获取到 LLM 提供的 URL 后，必须发起一次隐式的 HEAD 请求。仅当返回状态码为 200 时，才执行页面跳转。

# 8. 推荐的设计文档表达方式

如果你要把这个方案继续写成正式文档，建议后续章节顺序如下：

1. 背景与目标
2. 用户场景
3. 核心交互
4. 系统架构
5. 关键时序图
6. 状态机
7. 数据结构
8. 缓存与策略
9. 安全与性能
10. MVP 范围
11. 风险与待验证项

---

# 9. 这一版的核心结论

这套扩展的本质不是“翻译插件”或“多语言跳转插件”，而是一个**统一语言切换编排器**。  
所以时序与状态设计的关键不是“怎么翻”或“怎么跳”，而是：

> **如何在一次语言切换动作里，稳定决策出 redirect / translate / fallback，并把页面维持在可持续更新的状态。**
