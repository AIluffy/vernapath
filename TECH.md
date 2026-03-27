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

Local AI Provider

- webllm

- Ollama

- lmstudio https://lmstudio.ai/

- Chrome AI (Gemini Nano)

- OpenAI API Compatible endpoints (like LM Studio, llamafile etc.)
