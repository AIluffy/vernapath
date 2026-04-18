# Page Language Switcher - Code Wiki

## 1. 项目概述 (Project Overview)

`Page Language Switcher` 是一个基于 `WXT + TypeScript + Svelte + TailwindCSS` 的 Chrome MV3 浏览器扩展。其核心目标是提供一个平滑的网页多语言切换体验。

项目采用了独特的**三层递进**设计哲学：

1. **Native First（原生优先）**：优先寻找并利用网页自身的多语言支持（如 URL 切换、DOM 菜单切换），避免破坏页面原生交互。
2. **Translation Fallback（翻译兜底）**：当原生切换不可用或失败时，才退退化为对页面 DOM 的直接翻译替换。
3. **LLM as Enhancer（LLM 增强）**：大语言模型不作为主要的语言检测器，而是作为识别复杂原生菜单的增强手段和高级翻译引擎（如 WebLLM, Ollama）。

---

## 2. 整体架构 (Overall Architecture)

项目采用典型的 Chrome MV3 架构，并在 Service Worker 和 Content Script 之间通过 RPC 通信实现了复杂的编排逻辑。

### 核心运行时组件

- **Content Script (`page-language.content`)**: 负责注入到目标页面，进行 DOM 扫描、文本节点提取、渲染语言切换悬浮 UI、以及回填翻译结果。通过 `MutationObserver` 监听增量 DOM 变化。
- **Service Worker (`background`)**: 扩展的核心大脑，负责任务编排、站点策略决策（Site Strategy Engine）、读取与写入缓存、并调度不同翻译 Provider。
- **Offscreen / Local AI Service**: 承载重量级的模型推理运行时，如 WebLLM 引擎，或与本地的 Ollama、LM Studio 等服务进行通信交互。
- **UI Views (`dashboard`, `options`)**: 基于 Svelte 开发，提供可视化配置、Provider 状态诊断和统计面板。

### 核心消息流 (Messaging Flow)

1. **页面加载**：Content Script 注入 -> 收集页面上下文 -> 发送至 Service Worker。
2. **语言切换决策**：用户触发切换 -> Service Worker 检查缓存 -> 调用检测器探测页面能力。
3. **执行分支**：
   - **原生跳转**：找到原生语言 URL -> 发起 `REDIRECT` 跳转。
   - **就地翻译**：未找到原生支持 -> Content Script 提取文本 -> 分批发送 `TRANSLATION_BATCH_REQUEST` -> 回填 DOM。

---

## 3. 主要模块职责 (Main Module Responsibilities)

代码库主要集中在 `apps/extension/src/lib` 下，按功能域进行严格划分：

- **`language/` (语言探测与原生切换)**:
  - 包含 `orchestrator.ts`, `resolver.ts`。负责识别页面的原生语言能力，并决定是否能够通过 URL 或 DOM 模拟点击来切换语言。
  - 提供 `Site Recipe` 缓存管理，记录站点切换特征以供后续直接命中。
- **`translation/` & `translation-runtime/` (翻译路由与管线)**:
  - 包含 `router.ts`, `pipeline.ts`。负责在需要兜底翻译时，根据 `lite / standard / enhanced` 等不同运行模式，路由到合适的 Translation Provider（如 `wasm-nmt`, `webllm`, `mock`）。
- **`ai/` (AI 与执行提供者)**:
  - 包含 `dispatcher.ts`, `registry.ts`。封装不同 AI 引擎的底层通信（Gateway, LM Studio, Ollama, WebLLM 等），将翻译请求分发到实际的推理终端。
- **`messaging/` (RPC 与通信协议)**:
  - 定义 Content、Background、Offscreen 之间的强类型消息契约和 RPC 处理器。
- **`storage/` (状态与缓存)**:
  - 分三层缓存架构：页面级临时缓存（当前 Tab 状态）、站点级缓存（Recipe、语言映射，基于 `chrome.storage.local`）、文本级缓存（相同文案防重复翻译）。
- **`diagnostics/` & `observability/` (诊断与可观测性)**:
  - 提供日志收集、Metrics 埋点聚合、Provider 运行状态监控，用于 Dashboard 上的面板展示。

---

## 4. 关键类与函数说明 (Key Classes & Functions)

- **`switchPageLanguage`** (`lib/language/orchestrator.ts`)
  - **职责**: 调度原生语言切换的核心函数。
  - **逻辑**: 首先阻止并发的切换请求，接着调用探测器获取页面的 `SiteLanguageCapability`。基于能力，依次尝试 `DomClickSwitcher`、`UrlSwitcher`、`QuerySwitcher` 等原生切换策略，并在完成后执行验证 (`verifyLanguageSwitch`) 确保切换成功。

- **`resolveTranslationProviderRoute`** (`lib/translation/router.ts`)
  - **职责**: 决定使用哪一个翻译 Provider 进行兜底。
  - **逻辑**: 根据用户的设置（如优先级、是否在 Lite 模式）、各 Provider 的就绪状态（`status.available`）、以及策略约束（如 Lite 模式禁用 WebLLM），评估出最适合当前上下文的 Provider（返回 `TranslationRouteDecision`）。

- **`dispatchAiTranslate` / `dispatchAiTranslateBatch`** (`lib/ai/dispatcher.ts`)
  - **职责**: 将翻译文本发送给底层 AI 执行环境。
  - **逻辑**: 接收包含 Provider ID 和源/目标语言的请求，封装执行上下文（包括 transport 方式、Host 是 background 还是 offscreen 等），并调用底层 `execution-providers` 进行真实的推断和返回结果。

- **`DomClickSwitcher` / `UrlSwitcher`** (`lib/language/switching/`)
  - **职责**: 具体执行原生语言切换的类。`UrlSwitcher` 负责直接通过 `window.location.href` 重定向，而 `DomClickSwitcher` 则尝试找到页面的语言菜单 DOM 节点并触发模拟点击。

---

## 5. 依赖关系 (Dependencies)

项目作为 Monorepo 使用 pnpm workspaces 和 `Vite+ (vp)` 进行管理。

### 核心依赖

- **框架与构建**: `wxt` (浏览器扩展框架), `vite-plus`, `typescript`
- **UI 与样式**: `svelte` (v5.x), `tailwindcss` (v4), `bits-ui`, `lucide-svelte`
- **数据流与表单**: `sveltekit-superforms`, `zod`
- **AI 与机器翻译 SDK**:
  - `@mlc-ai/web-llm` (浏览器内 WebGPU 模型推理)
  - `ollama-ai-provider-v2` (本地 Ollama 服务连接)
  - `@browsermt/bergamot-translator` (WASM 离线翻译)
  - `domtranslator` (DOM 节点抽取与回填处理)

---

## 6. 项目运行方式 (How to Run)

项目使用全局统一工具链 `vp` (Vite+) 进行任务编排：

1. **安装依赖**

   ```bash
   vp install
   ```

2. **本地开发 (Dev Server)**

   ```bash
   vp run extension#dev
   # 针对 Firefox 开发
   vp run extension#dev:firefox
   ```

3. **类型与代码检查 (Lint / Type Check)**

   ```bash
   vp run extension#check
   ```

4. **构建生产包 (Build)**

   ```bash
   vp run extension#build
   ```

5. **打包分发 (Zip for Chrome Web Store)**

   ```bash
   vp run extension#zip
   ```

6. **如何加载到 Chrome 测试**
   1. 在 Chrome 地址栏输入 `chrome://extensions`。
   2. 打开右上角的**开发者模式**。
   3. 点击**加载已解压的扩展程序**。
   4. 选择项目目录下的 `apps/extension/.output/chrome-mv3` 文件夹。

---

## 7. 主要运行模式 (Operation Modes)

扩展支持在不同模式下运行以适应不同性能和环境需求：

- **`lite` (轻量模式)**: 最保守的模式。只进行原生站点切换， fallback 时仅使用轻量路径（如 Mock 或基础 API），不主动拉起重型 WebLLM 运行时。
- **`standard` (标准模式)**: 默认模式。保持 Native First，同时允许常规本地服务（如 Ollama）参与翻译。
- **`enhanced` (增强模式)**: 允许更激进地利用浏览器 WebGPU（WebLLM）等能力进行复杂推断和翻译。
- **`safe` (恢复模式)**: 遇到连续崩溃或异常时退回的安全状态，以保障插件配置页和基本诊断仍可用。
