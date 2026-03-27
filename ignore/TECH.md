## 技术架构

┌─────────────────────────────────────────────┐
│ Chrome Extension (MV3) │
│ │
│ ┌───────────────────────────────────────┐ │
│ │ Content Script │ │
│ │ - DOM 扫描 │ │
│ │ - 文本节点提取 │ │
│ │ - 语言 Tab UI │ │
│ │ - 翻译结果回填 │ │
│ │ - MutationObserver 增量监听 │ │
│ └───────────────────────────────────────┘ │
│ │ │
│ │ runtime messaging │
│ ▼ │
│ ┌───────────────────────────────────────┐ │
│ │ Service Worker │ │
│ │ - 任务编排 │ │
│ │ - 站点策略决策 │ │
│ │ - 缓存读取/写入 │ │
│ │ - 调本地模型服务 │ │
│ │ - tab/page 状态管理 │ │
│ └───────────────────────────────────────┘ │
│ │ │
│ │ HTTP / WS / Native │
└────────────────────┼────────────────────────┘
▼
┌─────────────────────────────────────────────┐
│ Local AI Service │
│ - 语言识别 │
│ - 候选 URL 打分 │
│ - 本地翻译 │
│ - 术语保护 │
│ - 任务队列 │
│ - 模型管理 │
└─────────────────────────────────────────────┘
│
▼
┌─────────────────────────────────────────────┐
│ Local Model Runtime │
│ - Ollama / LM Studio / llama.cpp │
│ - embedding / reranker / translation model │
└─────────────────────────────────────────────┘

## 消息流

### 页面初始化消息流

```md
Page Load
↓
Content Script 注入
↓
page-context-collector 收集页面上下文
↓
发送 PAGE_CONTEXT_READY 给 Service Worker
↓
Service Worker 调用 site-strategy-engine
↓
判断：

- 是否已有缓存策略
- 是否需要扫描原生语言版本
- 是否需要预渲染语言 Tab
  ↓
  返回 TAB_RENDER_MODEL
  ↓
  Content Script 渲染语言切换 UI
```

### 用户点击目标语言：统一主流程

```md
用户点击语言 Tab
↓
Content Script -> Service Worker
SWITCH_LANGUAGE_REQUEST(targetLang)
↓
site-strategy-engine 决策
↓
(1) 先看缓存中是否有目标语言原生 URL
↓
(2) 若无，调用 language-version-detector / local-ai-client 打分
↓
决策结果：
├─ A. 找到高置信度原生语言 URL -> REDIRECT
├─ B. 找不到 -> TRANSLATE_IN_PLACE
└─ C. 低置信度 -> FALLBACK_TRANSLATE / ASK_CONFIRM
```

### 原生跳转流

```md
SWITCH_LANGUAGE_REQUEST
↓
决策 = REDIRECT
↓
Service Worker 返回 REDIRECT_TO_URL
↓
Content Script / tabs API 发起跳转
↓
新页面加载
↓
重新分析页面
↓
更新当前语言状态
```

### 本地翻译流

```md
SWITCH_LANGUAGE_REQUEST
↓
决策 = TRANSLATE_IN_PLACE
↓
Content Script 调用 translation-node-extractor
↓
生成 TranslationBatch[]
↓
逐批发送 TRANSLATION_BATCH_REQUEST
↓
Service Worker -> local-ai-client -> local AI service
↓
返回 TranslationResultBatch
↓
translation-overlay-engine 回填 DOM
↓
UI 更新为 translated(targetLang)
↓
开启 MutationObserver 增量翻译
```

### 动态 DOM 增量翻译流

```md
页面新增 DOM 节点
↓
mutation-translation-watcher 捕获变化
↓
过滤：是否可翻译、是否已翻译、是否目标语言模式开启
↓
构造增量 TranslationBatch
↓
发送增量翻译请求
↓
回填新节点翻译结果
```

### 恢复原文流

```md
用户点击“查看原文”
↓
Content Script 从 originalTextSnapshot 恢复
↓
清理 translated 标记
↓
关闭增量翻译 watcher
↓
UI 状态回到 original
```

## 策略

建议按优先级打分：

1. 一级信号

- link[rel=alternate][hreflang]
- 显式语言切换链接，且带 lang/hreflang/data-locale
- 当前 URL 与目标 URL 存在稳定语言位替换关系

2. 二级信号

- 导航栏 / 页脚中的语言名链接
- 子域名语言模式
- query 参数语言模式
- 站点缓存中的已验证映射

3. 三级信号

- 本地模型根据标题 / 路径 / 导航相似度推断
- 候选 URL slug 语义相似
- 页面标题多语对齐

```md
score >= redirect_threshold -> 直接跳转
score in gray_zone -> 可先校验或让用户选择
score < fallback_threshold -> 直接翻译
```

7.2 翻译节点提取策略

保留

- 文本节点
- placeholder
- aria-label
- title
- 按钮文案
- 菜单项
- 弹窗文案
- 跳过
- 代码块
- 隐藏文本
- 样式脚本
- URL / 邮箱 / 纯数字
- 过短噪声字符串
- 已翻译节点

  7.3 节点稳定定位策略

节点要能在动态页面中被重新找到。

建议组合使用：

- DOM path
- 邻接文本 hash
- 父节点 signature
- 节点顺序索引
- 即不要只靠 XPath，也不要只靠 selector。

  7.4 翻译结果回填策略
  优先级：

- 直接更新 textContent
- 对 input/textarea 更新 placeholder
- 对 tooltip 更新 title
- 对 aria 更新 aria-label
  不做：
- 替换 outerHTML
- 重建组件树
- 修改事件绑定

  7.5 增量翻译防抖策略

- 对 MutationObserver 建议：
- 100~300ms debounce
- 聚合同一批变化
- 限制单次新增节点数
- 只处理可见区域附近节点
- 标记 data-xxx-translated="1"

9. 缓存与存储设计
   建议分三层缓存。

   9.1 页面级临时缓存

   生命周期：当前 tab / 当前页面

   缓存内容：
   - 当前页面分析结果
   - 节点翻译结果
   - 原文快照
   - 当前状态

   存储位置：
   - content script memory
   - service worker session memory

     9.2 站点级缓存
     生命周期：多次访问复用

   缓存内容：
   - 站点语言 URL 模式
   - 已验证的语言映射
   - 常见切换器 selector
   - 站点术语表
     存储位置：
   - chrome.storage.local
   - 本地 AI 服务本地数据库（可选 sqlite）

     9.3 文本级缓存
     缓存键建议：
     (siteKey, sourceLang, targetLang, textHash, contextRole, modelVersion)
     用于复用相同 UI 文案或重复文本。

10. 权限、安全、性能建议
    10.1 Chrome 权限建议
    MVP 建议最小权限：
    activeTab
    scripting
    storage
    如果需要自动监听页面导航变化，再加：
    tabs
    webNavigation
    如果要直接访问 localhost：
    对本地服务地址加 host permissions

    10.2 安全策略

    站点黑名单
    默认不自动翻译：
    银行
    支付
    邮箱
    企业内网
    医疗 / 政务
    数据最小化
    发给本地模型的内容应是：
    文本节点
    少量上下文
    不发整页 HTML
    不发 cookie / 用户输入内容
    本地服务防护
    仅监听 127.0.0.1
    增加 token 或 origin 校验
    限制接口调用来源
    限流与超时

    10.3 性能策略

    首屏优先
    先翻视口内内容
    长页面延迟加载
    批量策略
    每批控制字符数
    UI 短文本可优先
    长段落次级执行
    缓存优先
    命中缓存直接回填
    仅对新节点调用模型
    并发控制
    每页 1~2 个翻译队列
    避免几十个并发请求打爆本地模型

## 技术选型

- typescript

- Chrome Extension: WXT
- Zod
- https://www.npmjs.com/package/domtranslator
- anylang
- 流式翻译

Local AI Provider

- webllm

- transformer.js https://huggingface.co/docs/transformers.js/index

- https://huggingface.co/facebook/nllb-200-3.3B

- @aisdk

- Ollama

- lmstudio https://lmstudio.ai/

- Chrome AI (Gemini Nano)

- OpenAI API Compatible endpoints (like LM Studio, llamafile etc.)

## 入口

实现方式：在 Content Script 中使用 Web Components (Custom Elements + Shadow DOM)。
工程细节：
创建一个 <mira-lang-switcher> 的自定义元素，挂载到 document.documentElement 下。
开启 attachShadow({ mode: 'closed' })，确保宿主网站的 CSS 完全无法影响该菜单（例如字体、z-index、flex 布局）。
内部 UI 可以使用 React/Preact/Vue 渲染，打包时将相关组件的样式直接内联到 Shadow DOM 中。

二、 核心业务流：双轨决策机制 (Dual-Track Workflow)
当用户在下拉菜单中点击目标语言（如 Italiano）时，扩展需要执行一套严格的状态机：

1. 快速嗅探 (Fast Path - 纯规则)
   动作：检查页面 <head> 中是否存在 <link rel="alternate" hreflang="it">，或通过常见的 URL 模式（如当前是 /en/，直接替换为 /it/ 发起 HEAD 请求测试）。
   结果：命中则直接修改 window.location.href。
2. LLM 智能路由 (Smart Path - 本地大模型)
   触发条件：快速嗅探未命中。
   动作：
   提取页面所有可见链接文本（过滤掉超长链接、图片链接）。
   请求本地大模型，Prompt 示例：“目标语言是意大利语，请在以下链接集中寻找最可能是意大利语入口的 URL。如果没有，严格返回 null。”
   结果：返回有效的 URL 则执行页面跳转。
3. 降级翻译 (Fallback Path - 本地翻译引擎)
   触发条件：大模型明确返回 null（原生站点不支持该语言）。
   动作：
   启动本地翻译引擎。
   在注入的 UI 菜单上显示状态（如 “正在通过本地 AI 生成翻译…”）。
   执行细粒度 DOM 遍历，提取 TextNode 并进行批量翻译替换。

三、 底层调度：双引擎架构 (Dual-Engine Architecture)
既然明确了既要分析链接又要直接翻译，如果在本地只用一个大模型（如 Qwen2.5-8B），翻译整页的速度会极其崩溃。针对你的技术偏好（如关注 WebGPU 和前端性能），推荐采用 **“决策引擎 + 翻译引擎” 分离 ** 的设计：
引擎类型 引擎选型建议 运行环境 职责分工 性能消耗
路由决策引擎 (LLM) Qwen2.5-0.5B / Llama-3.2-1B 基于 WebLLM (WebGPU) 运行于 Service Worker 逻辑分析、提取多语言链接、意图识别 高（需要短时间高算力爆发，输入 Context 长，输出短）
翻译降级引擎 (NMT) Bergamot Translator (WASM) / MarianMT 运行于 Content Script 的 Web Worker 纯文本翻译、DOM 并发替换 低（内存占用极小，翻译速度极快）
为什么这样设计？
WebLLM 负责脏活累活：网页结构千奇百怪，提取 URL 需要大模型的语义理解能力，但它只输出几十个 Token（一个 URL），因此可以秒级返回。
WASM 负责体力活：翻译不需要逻辑推理，WASM 编译的端侧神经机器翻译（NMT）能以毫秒级速度并发翻译几十个 DOM 文本块，保证用户视觉上没有卡顿。

静默预分析：当用户打开网页时，Background Worker 闲置时自动收集页面链接，并让 LLM 进行一次批量分析。
菜单图标提示：当用户点开图中的下拉菜单时，扩展已经知道了该网站原生支持哪些语言。
在菜单项右侧打上不同标识：
✓ 简体中文 （已检测到原生页面，点击秒切）
✨ Français （原生不支持，点击将触发本地 AI 翻译）
无缝体验：这种预先感知的 UI 设计，可以让用户对 “接下来是跳转页面，还是当前页面发生变化” 有明确的心理预期。

在浏览器扩展中引入本地大模型（尤其是基于 WebGPU 的 WebLLM 或基于 WASM 的 NMT），面临的最大工程挑战就是**“网络下载（几百MB到几GB）”**与**“显存/内存加载（耗时数秒至十几秒）”**。

如果处理不当，用户会遇到浏览器卡死、频繁等待甚至静默失败。针对这个场景，业界最佳的加载处理方式与交互设计可以归纳为**「前置独立 Onboarding 流程」+「渐进式状态感知」+「生命周期预热」**。

以下是结构化的解决方案：

### 一、 最佳交互设计 (UX/UI)

大模型的加载分为两个阶段：**阶段一（首次网络下载缓存）**和**阶段二（每次唤醒加载进 VRAM/内存）**。两者的交互必须隔离设计。

#### 1. 首次初始化：独立 OOBE (Out-Of-Box Experience) 页面

千万不要在用户正常的网页浏览过程中（Content Script 注入的 UI 里）去触发几百 MB 的初次下载，用户随时可能关闭当前网页导致下载中断。

- **交互方案**：
  - 用户安装扩展后，自动打开一个**全屏的扩展配置页（Options Page 或 Welcome Page）**。
  - **环境探测**：页面首先进行 WebGPU 兼容性检测，若不支持，直接引导用户切换到纯 WASM 翻译降级模式。
  - **授权与下载**：明确告知用户“为了保障您的隐私，我们将下载本地语言引擎（约 500MB），此过程仅需一次”。
  - **视觉反馈**：提供明确的进度条（分块下载进度、编译 Shader 进度）、网速展示，并允许在后台下载。

#### 2. 日常浏览：非阻塞的「预感交互」与状态映射

模型下载完成后，日常使用时的加载（从 IndexedDB 读入显存）需要几秒钟。为了掩盖这几秒的延迟，UI 必须做到“状态透明”。

- **交互方案**：
  - 在网页上注入的语言切换 Tab 中，引入**状态指示灯（Status Indicator）**：
    - 🔴 **休眠 (Asleep)**：模型未加载。
    - 🟡 **预热中 (Warming up)**：正在将模型参数灌入显存（伴随呼吸灯动画）。
    - 🟢 **就绪 (Ready)**：推理引擎可瞬间响应。
  - **平滑降级（Graceful Degradation）**：如果用户在模型预热期间点击了某个语言（比如法语），**绝对不能阻塞 UI**。
    - 立刻展示骨架屏或 Loading Toast：“模型唤醒中，正在解析目标路由...”。
    - 如果预热超过 10 秒（如系统资源紧张），自动触发超时策略，弹出提示：“AI 解析较慢，是否直接尝试通用规则跳转？”

---

### 二、 大模型加载的技术处理方式

在 Chrome Extension V3 的架构下，Service Worker 随时会被浏览器杀掉（通常闲置 30 秒或执行满 5 分钟），这意味着你不能把大模型实例放在 Background 脚本中。

#### 1. 运行时宿主：Offscreen Document 托管

- **处理方式**：通过 `chrome.offscreen.createDocument` 创建一个不可见的离屏 HTML。
- **优势**：Offscreen Document 拥有完整的 DOM API 和更宽松的生命周期，最重要的是**它完美支持 WebGPU 和 Web Worker**。
- **架构流**：
  1. Content Script (UI) -> 发送消息 -> Service Worker。
  2. Service Worker 检查是否存在 Offscreen Document。如果不存在，创建它。
  3. Offscreen Document 内部实例化 WebLLM 引擎，从 IndexedDB/Cache API 读取模型并推入显存。

#### 2. 预热策略 (Pre-warming) 掩盖加载延迟

这是提升体验的核心技术。不要等用户“点击”语言切换时才去加载模型，要利用前端事件提前偷跑时间。

- **Hover-to-Warm（悬停预热）**：
  当用户的鼠标移入（`mouseenter`）全局语言切换 Tab 的触控区域时，大概率会有切换意图。
  _此时立刻向 Offscreen Document 发送 `PRELOAD_MODEL` 指令。_ 即使最终用户没有点击，提前把模型加载到显存的成本也是可控的（可以通过设置几分钟后的闲置清理定时器来释放）。
- **Navigation Pre-warm（导航预热）**：
  在使用单页面应用（SPA）或用户打开新 Tab 时，Service Worker 可以探测到 URL 变化，静默触发 Offscreen Document 进入预热状态。

#### 3. 分块缓存与持久化 (Chunked IndexedDB Caching)

由于模型动辄上 GB，直接存取不仅吃内存，还容易触发浏览器的存储配额限制（Quota Exceeded）。

- **处理方式**：
  - 基于 HuggingFace / MLC 格式，将模型权重（safetensors 或 bin 文件）按照 50MB - 100MB 作为一个 Chunk。
  - 使用 IndexedDB 进行分块存储。
  - 在加载时，利用 Web Worker 并发读取 IndexedDB 的 Chunks，通过 `SharedArrayBuffer` 拼装后直接零拷贝（Zero-copy）喂给 WASM/WebGPU 引擎，极大缩短冷启动时间。

#### 4. 显存泄漏与生命周期收割 (Garbage Collection)

长时间占用几个 G 的显存会导致用户的浏览器及其他标签页严重卡顿。

- **处理方式**：
  - 在 Offscreen Document 中实现一个**闲置看门狗（Idle Watchdog）**。
  - 每次完成路由决策或翻译任务后，重置 Timer（例如 60 秒）。
  - 若 60 秒内没有新的请求，主动调用引擎的 `engine.unload()` 或 `engine.destroy()` 方法，释放 WebGPU context 和显存，甚至直接调用 `chrome.offscreen.closeDocument()` 销毁离屏文档。

---

### 三、 总结：理想的代码执行流抽象

一个优秀的初始化与交互流程应该如下：

```text
[用户行为] 鼠标移向网页角落的 "A/文" 语言切换 Tab
   ↓
[UI 层] 触发 onMouseEnter 事件，图标变为 🟡 呼吸态
   ↓
[Background] 收到 'PRE_WARM' 消息，检查并唤醒 Offscreen Document
   ↓
[Offscreen] WebLLM 从 IndexedDB 并发读取权重进入显存 (耗时约 2-4秒)
   ↓
[用户行为] 经过犹豫，点击下拉菜单中的 "Español"
   ↓
[UI 层] 图标变为 Loading 态
   ↓
[Background] 将页面 DOM 超链接发给 Offscreen Document
   ↓
[Offscreen] 模型已就绪！毫秒级完成推理，返回目标 URL
   ↓
[UI 层] 直接跳转 (window.location.href)
   ↓
[Background] (60秒后) 没有新动作，静默销毁 Offscreen 释放显存
```

通过 **独立安装页（解决超大文件下载）** + **事件预热（隐藏内存加载耗时）** + **严格的内存收割机制（保障浏览器性能）**，可以极大弥补本地大模型在浏览器端运行的先天劣势，提供接近原生应用的用户体验。
