# External Integrations

**Analysis Date:** 2026-03-27

## APIs & External Services

**Local Ollama Service:**

- Ollama is the primary external LLM/translation endpoint supported by the extension
  - Client: fetch-based provider in [apps/extension/src/modules/ai/providers/ollama.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/providers/ollama.ts)
  - Endpoint discovery: probes `http://127.0.0.1:11434` and checks `/api/tags`, `/v1/models`, and request paths used for generation
  - Request surface: `/api/generate` and `/v1/chat/completions`
  - Configuration: `ollamaBaseUrl` in [apps/extension/src/modules/storage/settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/storage/settings.ts)
  - Auth: none by default; it assumes a local, unauthenticated Ollama instance

**Browser-side WebLLM Runtime:**

- WebLLM is treated as an in-browser enhancement provider, not a cloud integration
  - Runtime: [apps/extension/src/modules/ai/runtime/webllm-runtime.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/runtime/webllm-runtime.ts)
  - Provider wrapper: [apps/extension/src/modules/ai/providers/webllm.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/providers/webllm.ts)
  - Integration shape: optional `CreateMLCEngine` / `webllm.CreateMLCEngine` global is detected if present; otherwise the runtime falls back to an internal placeholder engine
  - Configuration: `preferredWebllmModel`, `webllmEnabled`, and `webllmAutoWarmup` in [apps/extension/src/modules/storage/settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/storage/settings.ts)

**Arbitrary Web Pages:**

- The extension integrates with arbitrary pages by injecting a content script on `"<all_urls>"`
  - Declared in [apps/extension/wxt.config.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/wxt.config.ts)
  - Integration method: DOM inspection, heuristic capability detection, native language menu probing, and page-level translation fallback
  - Risk profile: page-structure dependent rather than API-contract driven

## Data Storage

**Persistent Browser Storage:**

- `browser.storage.local` is the main persistence layer for settings, runtime state, caches, logs, and provider snapshots
  - Settings: [apps/extension/src/modules/storage/settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/storage/settings.ts)
  - State snapshots: [apps/extension/src/modules/storage/state.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/storage/state.ts)
  - Cache layers: capability cache, recipe cache, translation cache, runtime logs, tab session state

**In-memory / Runtime State:**

- AI provider state caching is handled in `apps/extension/src/modules/ai/runtime/model-state.ts`
- WASM NMT runtime state is stored in `apps/extension/src/modules/translation/providers/wasm-nmt-runtime.ts`
- Short-lived orchestration caches live in modules such as `apps/extension/src/modules/language/orchestrator.ts`

**Databases / Object Storage:**

- None found in this repository
- No SQL, ORM, migrations, or external blob storage integrations were present

## Authentication & Identity

**Auth Provider:**

- None found
- There is no account system, OAuth flow, or external identity provider integration

## Monitoring & Observability

**Logging:**

- Runtime logs are emitted through `apps/extension/src/modules/shared/logger.ts`
- Recent log events are mirrored into browser storage for UI diagnostics and summary views

**Metrics:**

- Internal operational metrics are stored through `apps/extension/src/modules/shared/metrics.ts`
- Provider selection and cache behavior are tracked internally; no external analytics SDK was found

**Error Tracking:**

- No third-party error tracking service was found

## CI/CD & Deployment

**Hosting:**

- No external hosting platform is wired into the extension runtime
- `apps/website` can be built and previewed as a standalone Vite app, but no deployment adapter is present

**CI Pipeline:**

- No `.github/workflows/*` files were found in this repository
- Validation is intended to be local-first through `vp run extension#check`, `vp run extension#build`, and workspace-level `vp` commands

## Environment Configuration

**Development / Runtime Knobs:**

- Most runtime configuration is stored in extension settings rather than environment variables
- Key knobs include native-first mode, provider ordering, Ollama base URL, WebLLM enablement, and WASM NMT enablement
- The current AI stack is explicitly local-first: `ollama`, browser-side `webllm`, and internal `mock`/`wasm-nmt` fallbacks

**Secrets:**

- No dedicated secret-management system is present in-repo
- Any credentials for future integrations would need to be supplied outside the repository

## Webhooks & Callbacks

**Incoming:**

- None found

**Outgoing:**

- No webhook destinations or callback URLs were found
- Direct HTTP access is only used for local provider probing and inference requests

## Browser-Platform Integrations

**Extension APIs:**

- `browser.runtime` messaging is used across `apps/extension/src/modules/messaging/*`
- `browser.storage.local` backs persistent settings, caches, and runtime summary state
- `tabs`, `activeTab`, `sidePanel`, `offscreen`, and `scripting` permissions are declared in [apps/extension/wxt.config.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/wxt.config.ts)

**Offscreen Runtime:**

- Chrome offscreen documents are used to keep heavier provider work away from popup/content UI surfaces
  - Entry point: [apps/extension/src/entrypoints/offscreen/main.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/offscreen/main.ts)
  - Message handling: [apps/extension/src/modules/messaging/offscreen-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/messaging/offscreen-handlers.ts)

---

_Integration audit: 2026-03-27_
_Refresh after AI runtime and offscreen integration refactor_
