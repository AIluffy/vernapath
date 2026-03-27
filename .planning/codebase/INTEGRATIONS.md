# External Integrations

**Analysis Date:** 2026-03-27

## APIs & External Services

**Local LLM / Translation Service:**

- Ollama - Local translation/provider backend used as a preferred fallback provider
  - SDK/Client: custom fetch-based provider in `apps/extension/src/modules/translation/providers/ollama.ts`
  - Auth: none by default; endpoint configured via `ollamaBaseUrl`
  - Base URL: defaults to `http://127.0.0.1:11434` from `apps/extension/src/modules/storage/settings.ts`

**External Websites:**

- Arbitrary web pages - The extension attaches a content script to `"<all_urls>"` as declared in `apps/extension/wxt.config.ts`
  - Integration method: DOM inspection, heuristic probing, query/url switching, and click automation
  - Risk profile: depends on page structure stability and browser permissions rather than a formal API contract

## Data Storage

**Databases:**

- None found in this repository
- No SQL/ORM/migration directories were present in this pass

**File Storage:**

- No external blob or object storage integrations were found

**Caching:**

- Browser local storage - Primary persistence layer for settings, runtime state, recent logs, and caches
  - Client: `browser.storage.local`
  - Implemented in `apps/extension/src/modules/storage/settings.ts` and `apps/extension/src/modules/storage/state.ts`
- In-memory maps - Short-lived process/session caches such as `inFlightSwitches` in `apps/extension/src/modules/language/orchestrator.ts`

## Authentication & Identity

**Auth Provider:**

- None found
- This extension does not currently integrate with a user account, SaaS auth provider, or OAuth identity flow

## Monitoring & Observability

**Error Tracking:**

- No third-party error tracking service such as Sentry was found
- Runtime events are retained internally through `apps/extension/src/modules/shared/logger.ts`

**Analytics:**

- No external analytics provider was found
- Internal operational metrics are stored through `apps/extension/src/modules/shared/metrics.ts`

**Logs:**

- Console logging in runtime contexts via `createLogger(...)`
- Recent logs are mirrored into browser storage for UI diagnostics

## CI/CD & Deployment

**Hosting:**

- No external hosting or deployment platform was found for the extension runtime itself
- `apps/website` can be built with Vite, but no deployment adapter/config was found

**CI Pipeline:**

- No `.github/workflows/*` files were found during this mapping pass
- Validation appears intended to be local-first through `vp check`, `vp run extension#check`, and `vp run extension#build`

## Environment Configuration

**Development:**

- Key runtime knobs live in extension settings rather than environment variables
- Browser capability detection, offscreen availability, and provider enablement are all dynamic at runtime
- Mock translation is available as a built-in final fallback via `apps/extension/src/modules/translation/providers/mock-translation.ts`

**Production:**

- No dedicated secret-management system is present in-repo
- Any deployment/runtime secrets for local providers would need to be configured outside the repo

## Webhooks & Callbacks

**Incoming:**

- None found

**Outgoing:**

- None found beyond direct HTTP/provider access from the browser extension runtime

## Browser-Platform Integrations

**Extension APIs:**

- `browser.runtime` messaging used across `apps/extension/src/modules/messaging/*`
- `browser.storage.local` used for persistent state and settings
- `tabs`, `activeTab`, `sidePanel`, and `offscreen` permissions declared in `apps/extension/wxt.config.ts`

**Offscreen Runtime:**

- Chrome offscreen document API used in `apps/extension/src/modules/browser/offscreen.ts`
  - Justification: run heavier translation/runtime work away from popup/content surfaces
  - Fallback behavior: silently no-op when unsupported

---

_Integration audit: 2026-03-27_
_Update when adding/removing external services_
