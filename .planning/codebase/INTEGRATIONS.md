# External Integrations

**Analysis Date:** 2026-03-27

## APIs & External Services

**Local LLM Service:**

- Ollama - Optional local AI/translation backend used for generation and translation fallback
  - SDK/Client: fetch-based provider in `apps/extension/src/lib/ai/providers/ollama.ts`
  - Auth: none in code; assumes a reachable local service
  - Endpoints used: `/api/tags`, `/v1/models`, `/models`, `/api/generate`, `/v1/chat/completions`
  - Configuration: `ollamaBaseUrl` in `apps/extension/src/lib/storage/settings.ts`, defaulting to `http://127.0.0.1:11434`

**External Pages:**

- Arbitrary websites - The extension inspects and interacts with active pages to detect native language capability and perform native switching or fallback translation
  - Integration method: content script + DOM heuristics in `apps/extension/src/entrypoints/page-language.content/index.ts` and `apps/extension/src/lib/language/**/*`
  - Access model: `host_permissions: ["<all_urls>"]` in `apps/extension/wxt.config.ts`
  - Auth: none; integration depends on page structure, permissions, and injectability

**Browser-side AI Runtime:**

- WebLLM hook point - Optional in-browser runtime detected through a global `CreateMLCEngine` / `webllm.CreateMLCEngine`
  - Integration method: runtime probe in `apps/extension/src/lib/ai/runtime/webllm-runtime.ts`
  - Auth: none
  - Current state: no direct package dependency is installed for WebLLM; the code falls back to an internal placeholder runtime when no external engine is present

## Data Storage

**Databases:**

- None found
  - No SQL/NoSQL database client, ORM, migrations, or server-side persistence layer is present in the current repository

**File Storage:**

- None found
  - No S3, GCS, Blob Storage, or similar integration is wired into the repo

**Caching / Local Persistence:**

- `browser.storage.local` - Main persistence layer for settings, runtime state, caches, logs, metrics, and tab session snapshots
  - Connection: WebExtension storage API used in `apps/extension/src/lib/storage/settings.ts` and `apps/extension/src/lib/storage/state.ts`
  - Cached data: capability cache, recipe cache, translation cache, runtime logs, metrics, provider state, and session state

## Authentication & Identity

**Auth Provider:**

- None found
  - No user accounts, OAuth flow, token exchange, or third-party identity SDKs are present

**OAuth Integrations:**

- None found

## Monitoring & Observability

**Error Tracking:**

- None found
  - No Sentry, Bugsnag, Datadog, or similar external error service is integrated

**Analytics:**

- None found
  - Diagnostics are local-only and exposed through the extension dashboard rather than a remote analytics backend

**Logs:**

- Local runtime logs - Stored in browser storage and surfaced in diagnostics
  - Integration: `apps/extension/src/lib/shared/logger.ts` plus the persisted state helpers in `apps/extension/src/lib/storage/state.ts`

## CI/CD & Deployment

**Hosting:**

- Browser extension packaging via WXT - Main delivery path for `apps/extension`
  - Deployment: local build/zip commands in `apps/extension/package.json`
  - Environment vars: none required in code today

- Vite website scaffold - Buildable app in `apps/website`, but no hosting adapter/config is committed
  - Deployment: local `vp build` / `vp preview` only

**CI Pipeline:**

- None committed
  - No `.github/workflows/*` or other CI config was found in the current repo tree

## Environment Configuration

**Development:**

- Required env vars: none found
- Secrets location: none in repo
- Mock/stub services:
  - `mock` AI provider in `apps/extension/src/lib/ai/providers/mock.ts`
  - Placeholder WebLLM runtime in `apps/extension/src/lib/ai/runtime/webllm-runtime.ts`
  - Lightweight in-browser WASM NMT baseline in `apps/extension/src/lib/translation/providers/wasm-nmt-runtime.ts`

**Staging:**

- No separate staging environment contract was found

**Production:**

- No external secrets-management or hosted backend configuration was found
- Current runtime is local-first: browser APIs, local storage, optional local Ollama, and in-browser fallback runtimes

## Webhooks & Callbacks

**Incoming:**

- None found

**Outgoing:**

- No webhook integrations found
- Direct HTTP requests are limited to the optional Ollama provider in `apps/extension/src/lib/ai/providers/ollama.ts`

## Browser Platform Integrations

**Extension APIs:**

- WebExtension messaging - `browser.runtime.sendMessage` / listeners in `apps/extension/src/lib/messaging/*.ts`
- Tabs and page targeting - `browser.tabs` in `apps/extension/src/lib/browser/tabs.ts`
- Permission inspection - `browser.permissions` in `apps/extension/src/lib/browser/permissions.ts`
- Persistent extension storage - `browser.storage.local` in `apps/extension/src/lib/storage/*.ts`
- Offscreen document support - `chrome.offscreen` wrapper in `apps/extension/src/lib/browser/offscreen.ts`

**Manifest Permissions:**

- Required permissions: `storage`, `activeTab`, `tabs`, `offscreen`, `sidePanel`
- Optional permission: `scripting`
- Declared in `apps/extension/wxt.config.ts`

---

_Integration audit: 2026-03-27_
_Update when adding or removing external services, browser APIs, or persistence layers_
