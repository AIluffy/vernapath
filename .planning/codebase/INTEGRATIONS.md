# External Integrations

**Analysis Date:** 2026-04-05

## APIs & External Services

**Local LLM Service:**

- Ollama - Optional local AI backend for translation and LLM-assisted detection
  - Integration method: direct HTTP requests from `apps/extension/src/lib/ai/providers/ollama.ts`
  - Endpoints probed/used: `/api/tags`, `/v1/models`, `/models`, `/api/generate`, `/v1/chat/completions`
  - Configuration: `ollamaBaseUrl`, `preferredOllamaModel`, `ollamaAutoDetect`, and health-check cadence from `apps/extension/src/lib/storage/settings.ts`
  - Auth: none in code; assumes a locally reachable endpoint, defaulting to `http://127.0.0.1:11434`

**Arbitrary Visited Websites:**

- Active browser pages - The extension inspects page structure, language hints, and native language controls on arbitrary sites
  - Integration method: injected content script plus DOM heuristics under `apps/extension/src/entrypoints/page-language.content` and `apps/extension/src/lib/language/**/*`
  - Access model: `host_permissions: ["<all_urls>"]` in `apps/extension/wxt.config.ts`
  - Auth: none; success depends on site structure, injectability, and extension permissions

**Browser-side AI Runtime:**

- WebLLM via `@mlc-ai/web-llm` - In-browser enhancement runtime for local inference
  - Integration method: `MLCEngine` wrapper in `apps/extension/src/lib/ai/runtime/webllm-engine.ts`
  - Execution host: offscreen document lifecycle managed through `apps/extension/src/lib/browser/offscreen.ts` and `apps/extension/src/lib/messaging/offscreen-handlers.ts`
  - Requirements: WebGPU/browser capability checks in `apps/extension/src/lib/browser/target.ts`
  - Auth: none

**Offline Translation Runtime:**

- WASM NMT baseline - Local deterministic fallback runtime
  - Integration method: in-extension runtime scaffold in `apps/extension/src/lib/translation/providers/wasm-nmt-runtime.ts`
  - Current behavior: no remote service; uses local runtime checks plus a lightweight placeholder translation implementation and persisted runtime state

## Data Storage

**Databases:**

- None found
  - No server-side database, ORM, migrations, or remote persistence layer exists in the current repository

**File / Object Storage:**

- None found
  - No S3, GCS, Blob Storage, or similar external storage integration is wired into the repo

**Local Persistence / Cache Layers:**

- `browser.storage.local` - Main persistence substrate for settings, provider/runtime state, caches, metrics, logs, and dashboard snapshots
  - Direct access: `apps/extension/src/lib/storage/local.ts`, `apps/extension/src/lib/storage/settings.ts`, and `apps/extension/src/lib/storage/state.ts`
  - Proxying: contexts without direct storage access fall back to background-mediated `storage.local.proxy` messages handled in `apps/extension/src/lib/messaging/background-handlers.ts`
  - Stored data includes capability cache, recipe cache, translation cache, runtime mode state, WebLLM/WASM runtime snapshots, provider summaries, and recent logs/metrics

## Authentication & Identity

**Auth Provider:**

- None found
  - No user accounts, OAuth flow, token exchange, or identity provider SDK is present

**OAuth / API Keys:**

- None found in repo
  - The current runtime model is local-first and unauthenticated

## Monitoring & Observability

**External Monitoring:**

- None found
  - No Sentry, Datadog, Bugsnag, PostHog, or similar remote monitoring/analytics integration is committed

**Local Diagnostics:**

- Runtime logs - `apps/extension/src/lib/shared/logger.ts`
- Metrics snapshots - `apps/extension/src/lib/shared/metrics.ts`
- Runtime summary aggregation - `apps/extension/src/lib/shared/runtime-summary.ts`
- Provider summary and release checklist surfaces - `apps/extension/src/lib/shared/provider-summary.ts` and `apps/extension/src/lib/shared/release-checklist.ts`

These diagnostics are stored locally and surfaced in the extension dashboard/debug UI rather than exported to a remote service.

## CI/CD & Deployment

**Packaging / Delivery:**

- WXT build and zip flow - Primary delivery path for the extension via `vp run extension#build` and `vp run extension#zip`
- Firefox build variants exist in `apps/extension/package.json`, but runtime capability still depends on browser API support
- `apps/website` can be locally built and previewed with Vite, but no deployment target or hosting adapter is configured in the repository

**CI Pipeline:**

- None committed
  - No `.github/workflows/*` or other CI/CD pipeline definitions were found in the current repository tree

## Environment Configuration

**Development:**

- Required env vars: none found
- Checked-in `.env*` files: none found
- Configuration is stored in extension settings rather than process-level environment variables

**Local Stub / Fallback Services:**

- `mock` AI provider exists for test-mode/runtime fallback in `apps/extension/src/lib/ai/providers/mock.ts`
- WASM NMT placeholder runtime provides local offline fallback behavior
- WebLLM offscreen runtime persists state locally even when the model is not yet initialized

**Staging / Production:**

- No separate staging/production environment contract was found
- No secrets manager, hosted backend, or remote config service is configured

## Webhooks & Callbacks

**Incoming Webhooks:**

- None found

**Outgoing Webhooks / Callbacks:**

- None found
  - Network traffic is limited to direct provider HTTP requests such as the Ollama integration

## Browser Platform Integrations

**Extension APIs in Active Use:**

- `browser.runtime.sendMessage` / `browser.runtime.onMessage` - Cross-context messaging in `apps/extension/src/lib/messaging/*.ts`
- `browser.tabs` - Active tab lookup, tab messaging, target capture, and dashboard routing in `apps/extension/src/lib/browser/tabs.ts` and related runtime helpers
- `browser.permissions` - Permission introspection in `apps/extension/src/lib/browser/permissions.ts`
- `browser.storage.local` and `browser.storage.onChanged` - Persistence and reactive UI refresh across dashboard/content surfaces
- `chrome.offscreen` plus `chrome.runtime.getContexts` - Offscreen document management in `apps/extension/src/lib/browser/offscreen.ts`

**Manifest Permissions:**

- Required permissions: `storage`, `activeTab`, `tabs`, `offscreen`
- Optional permission: `scripting`
- Broad origin access: `host_permissions: ["<all_urls>"]`
- Declared in `apps/extension/wxt.config.ts`

**Browser Capability Probing:**

- WebGPU support, offscreen availability, and `sidePanel` capability are inferred in `apps/extension/src/lib/browser/target.ts`
- The dashboard/onboarding flows consume those capability summaries to explain which enhancement features are available on the current browser

## Integration Boundaries

**No Hosted Backend:**

- The repository does not currently contain a server application, API service, or remote persistence layer

**Local-first Product Shape:**

- Current integration boundaries are browser APIs, arbitrary visited websites, optional local Ollama, and in-browser inference runtimes
- This keeps the product aligned with the repo’s stated privacy/local-processing goals and explains why most “integrations” are browser/runtime integrations rather than SaaS dependencies

---

_Integration audit: 2026-04-05_
_Update when adding or removing external services, browser APIs, or persistence layers_
