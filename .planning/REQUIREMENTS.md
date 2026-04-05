# Requirements: Page Language Switcher Provider Expansion

**Defined:** 2026-04-05
**Core Value:** 在不破坏 `Native First` 的前提下，把翻译 fallback 做成可插拔、可解释、可扩展的能力层，让页面语言切换在不同站点和不同 provider 条件下都能稳定工作。

## v1.1 Requirements

### Provider Runtime

- [ ] **PRV-01**: 扩展可以通过统一 translation provider contract 注册和调用 provider，而不是继续把 provider 集合硬编码在类型、设置和 UI 选项中。
- [ ] **PRV-02**: 每个 provider 都能暴露统一的 capability/status 元数据，包括 provider label、execution transport、可用性、pair support 和 setup requirements。
- [ ] **PRV-03**: 当前 `ollama / wasm-nmt / webllm` 路径迁移到新 runtime 后仍然保持现有 fallback 能力和 diagnostics 可见性。

### Transport and AnyLang Integration

- [x] **TRN-01**: 扩展可以把 `anylang` translator 作为 provider adapter 挂到统一 runtime 下，而不需要重写页面 translation pipeline。
- [x] **TRN-02**: runtime 可以区分并编排 `local-runtime`、`browser-direct` 和 `http-api` 三类 transport，并在 transport 不可用或不安全时给出明确 skip reason。
- [x] **TRN-03**: 大批量 DOM translation 请求会经过 batching/scheduling/cache，而不是为每个文本节点发起独立 provider 请求。

### DOM Translation Engine

- [ ] **DOM-01**: fallback translation 可以在页面上持续翻译并在需要时完整恢复原文，而不是只做一次性文本替换。
- [ ] **DOM-02**: DOM translation engine 支持过滤节点和属性、忽略扩展 UI、并可按 viewport 或其他调度策略延迟翻译。
- [ ] **DOM-03**: 页面在“原文 / 原生切换 / fallback 翻译”之间切换时，不会出现递归翻译、脏状态或不可恢复节点。

### Provider UX and Security

- [ ] **CFG-01**: Dashboard/settings 可以管理动态 provider 的 enable/disable、priority order、transport、base URL、model 和其他 provider-specific config。
- [ ] **CFG-02**: 需要远程凭证或网关的 provider 会明确展示 setup requirements、privacy impact 和推荐 transport，不把扩展本地存储当成默认安全方案。

### Observability and Verification

- [ ] **OBS-01**: runtime/debug surfaces 可以解释每次 fallback 使用了哪个 provider、哪个 transport、为什么被选择、为什么被跳过、以及是否发生 fallback/downgrade。
- [ ] **OBS-02**: 验证覆盖 native-first success、provider failure、dynamic DOM updates、restore original、transport downgrade 和 blocked remote-provider 场景。

## v2 Requirements

### Web API and Advanced Provider Operations

- **API-01**: 项目提供实际的 `http-api` gateway 服务，实现远程 provider 的安全密钥托管与统一请求入口。
- **API-02**: 项目为 premium provider 增加 usage、latency、cost 或 quota 观测能力。
- **LANG-01**: 项目支持 site-specific glossary / translation memory，减少重要术语漂移。

## Out of Scope

| Feature                                      | Reason                                                        |
| -------------------------------------------- | ------------------------------------------------------------- |
| 用远程 translator 取代 `Native First` 主路径 | 会破坏产品核心价值                                            |
| Chat / copilot / multi-turn assistant UI     | 本轮只做翻译 fallback runtime，不做聊天产品                   |
| 把所有 `anylang` provider 一次性全部接入     | 验证和维护范围过大，风险过高                                  |
| 直接交付 hosted Web API production service   | 本轮先建立 API-ready transport 边界，服务端实现放到后续里程碑 |

## Traceability

| Requirement | Phase    | Status   |
| ----------- | -------- | -------- |
| PRV-01      | Phase 6  | Pending  |
| PRV-02      | Phase 6  | Pending  |
| PRV-03      | Phase 6  | Pending  |
| TRN-01      | Phase 7  | Complete |
| TRN-02      | Phase 7  | Complete |
| TRN-03      | Phase 7  | Complete |
| DOM-01      | Phase 8  | Pending  |
| DOM-02      | Phase 8  | Pending  |
| DOM-03      | Phase 8  | Pending  |
| CFG-01      | Phase 9  | Pending  |
| CFG-02      | Phase 9  | Pending  |
| OBS-01      | Phase 10 | Pending  |
| OBS-02      | Phase 10 | Pending  |

**Coverage:**

- v1.1 requirements: 13 total
- Mapped to phases: 13
- Unmapped: 0 ✓

---

_Requirements defined: 2026-04-05_
_Last updated: 2026-04-05 after initial milestone definition_
