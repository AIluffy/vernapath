# Pitfalls Research

**Domain:** Browser extension WebLLM integration
**Researched:** 2026-03-28
**Confidence:** HIGH

## Critical Pitfalls

### Pitfall 1: Placeholder Runtime Ships as "Done"

**What goes wrong:**
项目表面上“已经接了 WebLLM”，但真实模型生命周期、缓存、错误恢复和性能特征都没有被验证。

**Why it happens:**
先接通一个 demo 接口后，很容易把 placeholder 误当成稳定能力。

**How to avoid:**
第一阶段就切到官方 `MLCEngine`，并为 `init / reload / unload / error` 建立显式状态机。

**Warning signs:**
代码里仍依赖假引擎返回拼接字符串；dashboard 无法区分下载、预热和真正 ready。

**Phase to address:**
Phase 1

---

### Pitfall 2: WebLLM 侵入主链路

**What goes wrong:**
一旦 WebGPU 不可用或模型加载失败，原生切换与 fallback 也被拖垮，扩展整体失效。

**Why it happens:**
把 WebLLM 当成“更智能”的默认路径，而不是增强路径。

**How to avoid:**
明确路由守卫：Native First 不变，WebLLM 只在 ready 且策略允许时参与。

**Warning signs:**
router 在 `download-required` 或 `warming-up` 阶段也强行选 WebLLM；detector 跳过 heuristics。

**Phase to address:**
Phase 4

---

### Pitfall 3: 背景上下文被浏览器回收后状态失真

**What goes wrong:**
offscreen / service worker 被回收后，UI 仍显示 ready，但真实引擎早已失效。

**Why it happens:**
MV3 生命周期不是常驻进程模型，浏览器可随时回收后台上下文。

**How to avoid:**
把 runtime snapshot、最近错误、最近成功初始化时间持久化；每次调用前做轻量 readiness 校验。

**Warning signs:**
切换页面或闲置后首次调用稳定报错；stored state 与真实 engine 状态经常不一致。

**Phase to address:**
Phase 2

---

### Pitfall 4: 默认模型过重

**What goes wrong:**
首次下载太慢、预热时间长、显存不足，导致用户把功能直接判定为不可用。

**Why it happens:**
过早追求模型效果，忽略浏览器扩展场景的冷启动成本。

**How to avoid:**
先以小模型闭环 detection/translation，再把更重模型作为显式高级选项。

**Warning signs:**
ready 之前长时间卡在 warming-up；失败多集中在低端设备或笔记本集显。

**Phase to address:**
Phase 1

---

### Pitfall 5: 结构化输出没有守卫

**What goes wrong:**
模型返回“像 JSON 但不是 JSON”的内容，直接污染 recipe 推断和语言能力判断。

**Why it happens:**
把 structured generation 当成提示词技巧，而不是契约。

**How to avoid:**
为 detection 设计固定 schema、解析守卫和 heuristic fallback normalization。

**Warning signs:**
`JSON.parse` 异常频繁；detector 结果经常带 markdown fence、解释文字或字段缺失。

**Phase to address:**
Phase 3

## Technical Debt Patterns

| Shortcut                             | Immediate Benefit | Long-term Cost                     | When Acceptable       |
| ------------------------------------ | ----------------- | ---------------------------------- | --------------------- |
| 继续复用全局 `CreateMLCEngine` 探测  | 改动少            | 无法稳定控制依赖和 bundling        | 仅限短期 spike        |
| 把所有任务都走同一 generation config | 接口简单          | detection/translation 稳定性都受损 | 仅限 Phase 1 前的过渡 |
| 用 UI 文案掩盖真实状态               | 看起来更“顺滑”    | 调试成本高，用户不知为何失败       | Never                 |

## Integration Gotchas

| Integration        | Common Mistake                    | Correct Approach                                                   |
| ------------------ | --------------------------------- | ------------------------------------------------------------------ |
| WebLLM cache       | 不显式配置 cache 策略             | 在 engine config 中明确 IndexedDB 行为，并把状态暴露到 diagnostics |
| Offscreen host     | 只做 warmup，不承载 generate/init | 把所有重任务统一放入 offscreen task contract                       |
| Detection pipeline | 直接信任模型文本输出              | schema 校验失败后回退到 heuristics 兼容输出                        |

## Performance Traps

| Trap                 | Symptoms               | Prevention                            | When It Breaks     |
| -------------------- | ---------------------- | ------------------------------------- | ------------------ |
| 冷启动即预热         | 打开扩展就卡顿         | 只在显式初始化或高价值路径触发 warmup | 首次启动、低端设备 |
| 页面上多并发翻译调用 | GPU/线程饱和，结果抖动 | 任务队列和批量翻译节流                | 文本节点很多的页面 |
| 频繁 reload 模型     | ready 状态反复丢失     | 仅在模型变更或恢复时 reload           | 多模型试验期       |

## Security Mistakes

| Mistake                        | Risk                         | Prevention                                      |
| ------------------------------ | ---------------------------- | ----------------------------------------------- |
| 把页面内容无边界送入模型       | 隐私暴露和不必要的上下文膨胀 | 对 detection/translation 输入做最小化采样       |
| 不区分本地与远程 provider 边界 | 诊断和用户预期混乱           | 在 summary 中明确 provider transport 与数据路径 |

## UX Pitfalls

| Pitfall          | User Impact                    | Better Approach                    |
| ---------------- | ------------------------------ | ---------------------------------- |
| 只显示“初始化中” | 用户不知道是下载、预热还是失败 | 展示细粒度状态与最近错误           |
| 默认启用重模型   | 用户第一次就感到“这个扩展很慢” | 默认小模型 + 显式高级选项          |
| 失败后静默降级   | 用户不知道为什么 WebLLM 没生效 | 让 dashboard 说明为何未使用 WebLLM |

## "Looks Done But Isn't" Checklist

- [ ] **Engine integration:** 不只会 `create`，还验证了 `reload/unload/recovery`
- [ ] **Structured detection:** 不只在 happy path 返回 JSON，解析失败也能安全回退
- [ ] **Diagnostics:** 不只显示 ready，还能解释 download-required / warming-up / error
- [ ] **Router gating:** 不只在测试页可用，在 unsupported/failed 情况也不会抢主路径

## Recovery Strategies

| Pitfall                          | Recovery Cost | Recovery Steps                               |
| -------------------------------- | ------------- | -------------------------------------------- |
| Placeholder runtime leakage      | MEDIUM        | 切回官方 engine adapter，补状态机与验证      |
| Worker/offscreen state drift     | MEDIUM        | 清理 runtime snapshot，重建 engine，记录根因 |
| Oversized default model          | LOW           | 下调默认模型，保留用户可选项                 |
| Structured output parse failures | LOW           | 收紧 generation config，增加 schema fallback |

## Pitfall-to-Phase Mapping

| Pitfall                      | Prevention Phase | Verification                                 |
| ---------------------------- | ---------------- | -------------------------------------------- |
| Placeholder runtime leakage  | Phase 1          | 真正使用官方 engine，去除 placeholder 主路径 |
| Worker/offscreen state drift | Phase 2          | 空闲恢复后仍能正确报告和重建 runtime         |
| Structured output failures   | Phase 3          | 检测用例在 malformed output 下仍能回退       |
| WebLLM 侵入主链路            | Phase 4          | route trace 能解释为何选或不选 WebLLM        |
| UX opacity                   | Phase 5          | dashboard 可解释状态、错误和硬件限制         |

## Sources

- [WebLLM API Reference](https://webllm.mlc.ai/docs/user/api_reference.html)
- [Advanced Use Cases](https://webllm.mlc.ai/docs/user/advanced_usage.html)
- Local runtime and offscreen integration code

---

_Pitfalls research for: Browser extension WebLLM integration_
_Researched: 2026-03-28_
