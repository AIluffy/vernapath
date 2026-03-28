# Feature Research

**Domain:** WebLLM enhancement layer for a browser extension
**Researched:** 2026-03-28
**Confidence:** HIGH

## Feature Landscape

### Table Stakes (Users Expect These)

| Feature               | Why Expected                                                            | Complexity | Notes                                             |
| --------------------- | ----------------------------------------------------------------------- | ---------- | ------------------------------------------------- |
| 真实模型生命周期管理  | 没有 `initialize / reload / unload / error recovery` 就无法称为正式接入 | MEDIUM     | 官方 `MLCEngine` 已提供接口，项目目前缺这层封装。 |
| 初始化进度与状态可见  | 模型下载/加载会耗时，用户必须知道是否在下载、预热、就绪或失败           | MEDIUM     | 适合挂到现有 dashboard/provider summary。         |
| 持久化缓存策略        | 没有缓存会导致每次启动都重新加载模型                                    | MEDIUM     | 官方支持 IndexedDB cache。                        |
| 结构化输出能力        | 现有 `llm-detection` 依赖结构化结果，不能只返回自由文本                 | MEDIUM     | 需要 schema validation + fallback normalization。 |
| 安全降级              | 浏览器不支持 WebGPU 或加载失败时，扩展仍需正常工作                      | HIGH       | 必须保持 Native First 与其它 provider 可用。      |
| Offscreen/worker 执行 | 推理不能阻塞 popup/content UI                                           | MEDIUM     | 当前 offscreen 架构是天然承载点。                 |

### Differentiators (Competitive Advantage)

| Feature                    | Value Proposition                                                | Complexity | Notes                                           |
| -------------------------- | ---------------------------------------------------------------- | ---------- | ----------------------------------------------- |
| 按任务建模的 WebLLM facade | 让 detection、translation、warmup 使用不同参数/策略              | MEDIUM     | 比单一 `generate()` 更贴合现有产品场景。        |
| GPU / buffer 能力诊断      | 提前判断模型是否适合当前设备                                     | LOW        | 官方提供 `getGPUVendor()` 与 buffer size 能力。 |
| 精细 generation config     | 为 JSON 输出、短文本翻译、短 reasoning 设置不同温度和 token 上限 | MEDIUM     | 可显著提升稳定性与可解释性。                    |
| Service worker 持久化路径  | 避免频繁刷新导致模型重建                                         | HIGH       | 官方支持，但要处理 heartbeat 和线程回收。       |
| Token 行为控制             | 对某些 structured 场景限制坏 token 或提高格式稳定性              | HIGH       | 适合后续高级阶段，不是首批必须项。              |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature                | Why Requested                         | Why Problematic                                  | Alternative                               |
| ---------------------- | ------------------------------------- | ------------------------------------------------ | ----------------------------------------- |
| Chat UI / Copilot 面板 | 容易被理解为“用了 LLM 就该有聊天入口” | 会让产品重心从语言切换转向助手产品，偏离当前目标 | 只暴露任务型 WebLLM 能力给现有 use case。 |
| 默认大模型自动下载     | 看起来“效果更强”                      | 首次体验差、下载体积大、显存容易失败             | 默认小模型闭环，后续允许高级用户切换。    |
| 把 WebLLM 当主检测器   | 似乎更“智能”                          | 会削弱 heuristics 的可解释性和稳定性             | 让 WebLLM 只处理 heuristics 薄弱区。      |
| 隐式后台持续预热       | 试图换取更快响应                      | 会带来性能、功耗和生命周期问题                   | 仅按设置或明确场景触发 warmup。           |

## Feature Dependencies

```text
真实模型生命周期
└──requires──> 官方 WebLLM 依赖与 engine adapter
└──requires──> offscreen / worker 承载点

结构化输出
└──requires──> generation config facade
└──requires──> schema validation + fallback normalization

可观测诊断
└──requires──> 状态机持久化
└──requires──> runtime summary/provider summary 扩展

Service worker 持久化
└──requires──> 生命周期恢复策略
└──requires──> 已稳定的基础 runtime facade
```

### Dependency Notes

- **真实模型生命周期 requires engine adapter:** 没有统一 adapter，就无法干净接 `reload/unload/cache/progress`。
- **结构化输出 requires schema validation:** 仅依赖模型“自觉输出 JSON”不够稳定，必须保留解析失败后的 deterministic fallback。
- **可观测诊断 requires 状态机持久化:** 否则 popup/options/sidepanel 无法解释当前 provider 到底卡在哪一步。
- **Service worker 持久化 requires 稳定基础 runtime:** 否则会把问题从“初始化薄弱”升级成“后台生命周期更难调试”。 |

## MVP Definition

### Launch With (v1)

- [ ] 官方 `MLCEngine` runtime facade — 替换 placeholder 接入，建立真实生命周期
- [ ] IndexedDB cache + 状态机 — 让下载、预热、错误、重试有明确状态
- [ ] Offscreen 执行路径 — 避免 UI 直接持有重推理任务
- [ ] Structured detection integration — 让 `llm-detection` 真正使用 WebLLM 核心能力
- [ ] Translation integration with guarded routing — 只在允许场景下接入 WebLLM 翻译增强
- [ ] Diagnostics expansion — 在 dashboard 中可看到模型、状态、错误和硬件信息

### Add After Validation (v1.x)

- [ ] 针对 detection / translation 的 task presets — 当基础 runtime 稳定后再拆任务档位
- [ ] 更细的 warmup/retry policy — 当真实错误特征收集足够后再精调

### Future Consideration (v2+)

- [ ] Embeddings / reranker task support — 当前产品未必马上需要
- [ ] `CreateServiceWorkerMLCEngine` persistence — 价值高，但生命周期复杂
- [ ] Token behavior customization / logit bias registry — 高级优化项

## Feature Prioritization Matrix

| Feature                         | User Value | Implementation Cost | Priority |
| ------------------------------- | ---------- | ------------------- | -------- |
| 官方 engine lifecycle           | HIGH       | MEDIUM              | P1       |
| 状态与缓存可视化                | HIGH       | MEDIUM              | P1       |
| Structured detection            | HIGH       | MEDIUM              | P1       |
| Guarded translation integration | HIGH       | MEDIUM              | P1       |
| GPU diagnostics                 | MEDIUM     | LOW                 | P2       |
| Service worker persistence      | MEDIUM     | HIGH                | P3       |

**Priority key:**

- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

## Competitor Feature Analysis

| Feature                    | Competitor A               | Competitor B                   | Our Approach                                       |
| -------------------------- | -------------------------- | ------------------------------ | -------------------------------------------------- |
| Browser-side LLM           | 常见做法是直接做 chat demo | 也常见把模型能力藏在单页工具里 | 我们把能力埋入扩展 runtime，服务现有语言切换产品。 |
| Worker/offloaded inference | 多数项目用 web worker      | 部分项目尝试 service worker    | 先复用现有 offscreen，再评估 service worker。      |
| 模型缓存                   | 常见依赖 IndexedDB         | 也有项目选择每次重新下载       | 走 IndexedDB cache，保证扩展级复用体验。           |

## Sources

- [WebLLM API Reference](https://webllm.mlc.ai/docs/user/api_reference.html)
- [Advanced Use Cases](https://webllm.mlc.ai/docs/user/advanced_usage.html)
- Local codebase and existing architecture docs

---

_Feature research for: WebLLM enhancement layer for a browser extension_
_Researched: 2026-03-28_
