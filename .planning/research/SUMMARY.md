# Project Research Summary

**Project:** Page Language Switcher
**Domain:** Provider expansion with `anylang` and `domtranslator`
**Researched:** 2026-04-05
**Confidence:** HIGH

## Executive Summary

这一轮最合理的方向不是继续给现有 provider 列表打补丁，而是先把 fallback translation runtime 抽象成可插拔 provider 架构。`anylang` 适合作为 translator adapter layer，用来扩展更多翻译服务和更多 LLM-backed translators；`domtranslator` 适合作为 content-script 侧的 DOM translation engine，用来补足 restore、动态 DOM、lazy translation 和过滤能力。

真正需要守住的是产品边界：`Native First` 不能被更多 provider 稀释，远程 provider 也不能在没有 transport / security policy 的前提下直接闯进扩展。最安全的路线是先做 provider runtime 和 transport abstraction，再接 `anylang` adapter，再把 `domtranslator` 接入内容翻译引擎，最后扩展设置、诊断和验证。

## Key Findings

### Recommended Stack

- `anylang@3.3.3` 适合作为 translator / scheduler / cache / fetcher primitives 层
- `domtranslator@1.3.1` 适合作为 persistent DOM translation engine
- 现有 `WXT + MV3 + offscreen + diagnostics` 架构无需推倒重来，只需要重构 provider runtime 和 DOM engine 边界

### Feature Table Stakes

- pluggable provider runtime
- transport-aware execution (`local-runtime / browser-direct / http-api`)
- persistent DOM translation and restore
- dynamic provider config and diagnostics
- explicit native-first guardrails

### Watch Out For

- 当前 provider IDs 在多处硬编码，必须先解耦
- 远程 provider 的 CORS / CSP / secret handling 不能交给每个 adapter 自行处理
- `domtranslator` 不能直接叠加到现有手工 mutation pipeline 之上
- cache identity 需要扩展到 provider variant / transport / model 维度

## Implications for Roadmap

Recommended phase structure:

1. **Phase 6: Provider Runtime Foundation**
2. **Phase 7: AnyLang Adapter Integration**
3. **Phase 8: DOM Translation Engine Integration**
4. **Phase 9: Provider UX, Security, and Policy**
5. **Phase 10: Diagnostics and Verification**

This order keeps the riskiest cross-cutting refactor first and delays broad provider rollout until transport and policy are explicit.

## Confidence Assessment

| Area         | Confidence | Notes                                                                                                        |
| ------------ | ---------- | ------------------------------------------------------------------------------------------------------------ |
| Stack        | HIGH       | Package metadata and repository docs are sufficient to shape the runtime design.                             |
| Features     | HIGH       | User goal is concrete: more providers, more LLM translators, seamless fallback switching.                    |
| Architecture | HIGH       | Existing extension boundaries are strong enough to host the new runtime.                                     |
| Pitfalls     | HIGH       | Browser transport, secret handling, and DOM-state ownership are the main risks and are already identifiable. |

## Sources

- `vp info anylang`
- `vp info domtranslator`
- [AnyLang npm package](https://www.npmjs.com/package/anylang)
- [translate-tools/domtranslator](https://github.com/translate-tools/domtranslator)
- Local codebase and `.planning/codebase/` documents

---

_Research completed: 2026-04-05_
_Ready for roadmap: yes_
