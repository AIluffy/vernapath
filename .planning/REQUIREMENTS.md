# Requirements: Page Language Switcher WebLLM Upgrade

**Defined:** 2026-03-28
**Core Value:** 在不破坏 `Native First` 的前提下，把 WebLLM 升级成真正可用的增强能力层，而不是只停留在占位 runtime。

## v1 Requirements

### Runtime Lifecycle

- [x] **RUNTIME-01**: 用户可以基于设置里的首选模型初始化官方 WebLLM 引擎，并看到明确的初始化进度与最终状态。
- [x] **RUNTIME-02**: 扩展可以对 WebLLM 模型执行 `reload` 或 `unload`，且不会留下脏状态或错误的 ready 标记。
- [x] **RUNTIME-03**: 当 WebGPU 不可用、模型下载失败或后台上下文丢失时，扩展仍然保持可用，并给出可解释的 WebLLM 状态。

### Cache and Hosting

- [x] **CACHE-01**: WebLLM 模型资源可以复用 IndexedDB 或等效本地缓存，避免每次都重新下载或完整重载。
- [x] **CACHE-02**: WebLLM 的初始化、预热、重试和批量任务运行在 offscreen/worker 承载点，而不是阻塞可见 UI。
- [x] **CACHE-03**: 扩展可以持久化最近一次 WebLLM runtime 快照，包括状态、模型、错误、初始化时间和预热时间。

### Structured Inference

- [x] **INFER-01**: `llm-detection` 可以通过 WebLLM 请求结构化输出，并在解析失败时安全回退到 heuristic-compatible 结果。
- [x] **INFER-02**: WebLLM 调用方可以按任务传入 generation config，例如 `temperature`、`top_p`、`max_tokens`、`stop` 或 `response_format`。
- [x] **INFER-03**: 扩展不会因为引入 WebLLM 而新增 chat UI、多轮会话状态或与当前产品无关的聊天流程。

### Routing and Product Boundaries

- [x] **ROUTE-01**: Translation router 只有在启动模式、provider readiness 和任务策略都允许时才会选择 WebLLM。
- [x] **ROUTE-02**: WebLLM 仍然是增强 provider，不会替代原生语言切换、规则推断或最终 deterministic fallback。

### Observability

- [ ] **OBS-01**: Dashboard 或 provider summary 可以显示 WebLLM 的模型、transport/host、状态、最近错误和最近成功初始化信息。
- [ ] **OBS-02**: 在浏览器支持时，Dashboard 可以展示 WebLLM 读取到的 GPU vendor 或关键硬件能力信息，帮助解释模型可用性。

## v2 Requirements

### Extended Capabilities

- **EXT-01**: 扩展可以根据任务类型选择不同 WebLLM 模型或 profile，而不是只共享一个默认模型。
- **EXT-02**: 扩展支持 WebLLM embeddings / reranker 等非 chat 核心能力，用于更强的页面理解和排序任务。
- **EXT-03**: 扩展评估并在合适时支持 `CreateServiceWorkerMLCEngine`，以减少页面刷新后的 runtime 重建成本。

## Out of Scope

| Feature                          | Reason                                          |
| -------------------------------- | ----------------------------------------------- |
| Chat / copilot UI                | 用户明确不需要 chat，这轮只做 WebLLM 核心能力层 |
| 用 WebLLM 替代 Native First 流程 | 会破坏现有产品核心原则                          |
| 默认下载重型大模型族             | 首次体验和设备兼容性风险过高                    |
| 云端 AI 编排平台                 | 当前范围聚焦浏览器内增强能力                    |

## Traceability

| Requirement | Phase   | Status   |
| ----------- | ------- | -------- |
| RUNTIME-01  | Phase 1 | Complete |
| RUNTIME-02  | Phase 1 | Complete |
| RUNTIME-03  | Phase 1 | Complete |
| CACHE-01    | Phase 2 | Complete |
| CACHE-02    | Phase 2 | Complete |
| CACHE-03    | Phase 2 | Complete |
| INFER-01    | Phase 3 | Complete |
| INFER-02    | Phase 3 | Complete |
| INFER-03    | Phase 3 | Complete |
| ROUTE-01    | Phase 4 | Complete |
| ROUTE-02    | Phase 4 | Complete |
| OBS-01      | Phase 5 | Pending  |
| OBS-02      | Phase 5 | Pending  |

**Coverage:**

- v1 requirements: 13 total
- Mapped to phases: 13
- Unmapped: 0 ✓

---

_Requirements defined: 2026-03-28_
_Last updated: 2026-03-29 after Phase 04 execution_
