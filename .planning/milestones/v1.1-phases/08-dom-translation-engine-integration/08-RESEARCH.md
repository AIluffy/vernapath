# Phase 8: DOM Translation Engine Integration - Research

**Researched:** 2026-04-05
**Domain:** replacing the manual page-text mutation path with a `domtranslator`-backed persistent DOM engine inside the existing Native First extension runtime
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- Phase 8 adopts a single DOM engine owner for page-node mutation. The project must not keep the legacy manual mutation path and `domtranslator` mutating the same nodes in parallel.
- The project continues to own fallback eligibility, provider selection, route tracing, and translation-session lifecycle.
- `domtranslator` becomes the owner of node-level translation application, restore mechanics, and dynamic DOM observation once fallback DOM translation starts.
- The migration path for this phase is a wrapper-style cutover: keep the existing project translation boundary, but replace its internal manual node-mutation implementation with a `domtranslator`-backed engine.
- Restore is a required session semantic, not best-effort cleanup. Exiting fallback DOM translation must always attempt a complete restore of project-owned translated state.
- Restore must run when the user switches back to original content, when native page-language switching takes over successfully, when fallback translation is disabled, and when the active fallback session is reset or replaced.
- Restore logic must stay session-owned so one page state transition cannot leave stale translated ownership behind for a later session.
- Phase 8 supports persistent observation of dynamic DOM and incremental translation of newly relevant nodes instead of repeated full-page rescans.
- Long pages and late-loading content should use lazy scheduling where appropriate rather than aggressively translating every potential node immediately.
- The primary correctness goal is to avoid recursive observer loops, duplicate translation passes, and stale restore ownership; deeper performance tuning can be deferred.
- Ignore and filter policy remains project-owned and is passed into the DOM engine, rather than being treated as a hidden third-party default.
- Phase 8 must explicitly preserve extension-owned UI and non-translatable surfaces, including the extension mount root, extension shadow UI, editable form controls, contenteditable regions, and code-like or script/style surfaces.
- The project may extend the filter set based on existing skip rules, but the baseline policy must be explicit and reviewable in project code.

### the agent's Discretion

- Exact wrapper/module split for the new DOM engine boundary, as long as the project remains the owner of orchestration and `domtranslator` remains the owner of node-level mechanics.
- Exact incremental scheduling strategy for new nodes, as long as it does not regress into full rescans or node-level race conditions.
- Exact shape of session-state exposure needed for truthful internal state handling before richer diagnostics arrive in Phase 10.

### Deferred Ideas (OUT OF SCOPE)

- Full provider setup UI, privacy guidance, and remote-provider controls belong to Phase 9.
- Rich diagnostics for DOM ownership, incremental scheduling, and restore traces belong to Phase 10.
- Broad heuristics for site-specific exclusion policy or per-site translation tuning belong to later work unless Phase 8 correctness requires a minimal rule.
- Any attempt to let both the manual path and `domtranslator` mutate live page nodes together is explicitly out of scope.

</user_constraints>

<research_summary>

## Summary

Phase 8 should not rewrite routing or provider execution again. Phase 7 already proved the shared provider runtime, transport policy, and batch execution boundary. The weak point now is narrower: `apps/extension/src/lib/translation/pipeline.ts` still owns text-node discovery, direct `textContent` mutation, and the entire restore-less fallback experience. That is exactly the boundary `domtranslator` should replace.

The cleanest shape is a two-plan cut:

- **Plan 08-01:** install `domtranslator`, create a project-owned DOM engine wrapper and explicit filter policy, then make `runTranslationPipeline(...)` delegate DOM-node translation to that engine instead of calling `collectTextNodes(...)` and mutating nodes directly.
- **Plan 08-02:** add persistent translation session management and explicit restore flows across content/background/runtime boundaries so native success, fallback replacement, and switch-back-to-original all restore the page before leaving stale translated ownership behind.

The existing architecture already provides the right anchors for this:

- `apps/extension/src/lib/language/orchestrator.ts` owns native-first transitions and should remain the authority for whether fallback is active.
- `apps/extension/src/lib/messaging/tab-language-runtime.ts` and `apps/extension/src/lib/messaging/background-handlers.ts` already own tab-level status and session updates, making them the right place to coordinate restore-before-replace behavior.
- `apps/extension/src/entrypoints/page-language.content/index.ts` mounts extension UI in a shadow-root container named `page-language-switcher-root`, giving the DOM engine a concrete exclusion target.

**Primary recommendation:** keep the engine wrapper project-owned under `apps/extension/src/lib/translation/dom/`, and split the work into:

- **Plan 08-01:** engine boundary, package dependency, explicit filter policy, and pipeline cutover off manual mutation.
- **Plan 08-02:** persistent session, restore message contract, background/content coordination, and dynamic DOM/lazy translation behavior.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                                                 | Version / State | Purpose                                      | Why Standard                                                                                   |
| ---------------------------------------------------------------- | --------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `domtranslator`                                                  | new in Phase 8  | Persistent DOM translation and restore layer | Directly matches the phase goal of replacing manual node mutation with a persistent DOM engine |
| `apps/extension/src/lib/translation/dom/engine.ts`               | new in Phase 8  | Project-owned DOM engine contract            | Keeps product policy and session ownership in project code                                     |
| `apps/extension/src/lib/translation/dom/domtranslator-engine.ts` | new in Phase 8  | Package-specific adapter wrapper             | Isolates third-party engine details behind project types                                       |
| `apps/extension/src/lib/translation/dom/filter.ts`               | new in Phase 8  | Explicit ignore/filter policy                | Keeps extension UI and blocked surfaces project-owned and reviewable                           |
| `apps/extension/src/lib/translation/pipeline.ts`                 | repo current    | Current fallback translation entry           | Best place to keep provider selection while replacing only the DOM mutation implementation     |

### Supporting

| Module                                                     | Purpose                                              | When to Use                                                                |
| ---------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------- |
| `apps/extension/src/lib/messaging/content-handlers.ts`     | Own the content-side active DOM translation session  | Add restore and session-aware fallback handling in Phase 8 plan 2          |
| `apps/extension/src/lib/messaging/protocol.ts`             | Message contract for content/background coordination | Add explicit restore message types if session-safe restore needs them      |
| `apps/extension/src/lib/messaging/tab-language-runtime.ts` | Tab-level native/fallback coordination               | Restore DOM fallback state before native success or fallback replacement   |
| `apps/extension/src/lib/messaging/background-handlers.ts`  | Session-state updates for real tab operations        | Keep content-side DOM restore aligned with background-side runtime session |
| `apps/extension/src/lib/runtime/session-state.ts`          | Persist minimal truthful session state               | Add lightweight DOM fallback session state, not full diagnostics           |

</standard_stack>

<codebase_findings>

## Current Code Findings

### Current mutation boundary is still manual

`apps/extension/src/lib/translation/pipeline.ts` currently:

- builds `BLOCKED_PARENT_TAGS`
- walks text nodes with `collectTextNodes(...)`
- caches and translates unique strings
- applies results with `node.textContent = translatedText`
- returns a `TranslationResult` derived from direct node mutations

This is the exact boundary Phase 8 should replace internally.

### Restore is not yet a first-class flow

`translation.fallback.local` executes `runTranslationPipeline(...)`, but there is no matching content-side restore entrypoint in:

- `apps/extension/src/lib/messaging/protocol.ts`
- `apps/extension/src/lib/messaging/content-handlers.ts`
- `apps/extension/src/lib/messaging/tab-language-runtime.ts`

That means a previous fallback translation can leave the page mutated with no explicit “restore before switching mode” contract.

### Session ownership already exists in the right layer

`apps/extension/src/lib/messaging/background-handlers.ts` and `apps/extension/src/lib/messaging/tab-language-runtime.ts` already:

- send status updates to the tab
- coordinate native switch vs fallback
- update `TabRuntimeSessionState`

This is the right layer to trigger restore before native success or fallback replacement.

### Extension UI exclusion target is concrete

`apps/extension/src/entrypoints/page-language.content/index.ts` mounts the extension UI using:

- `createShadowRootUi(...)`
- `name: "page-language-switcher-root"`

The current pipeline already skips `parent.closest("page-language-switcher-root")`; Phase 8 should preserve that exclusion as part of an explicit project-owned filter policy.

</codebase_findings>

<architecture_patterns>

## Recommended Patterns

### Pattern 1: Keep `domtranslator` behind a project wrapper

Do not thread package calls directly through `pipeline.ts` or message handlers. Create a project-owned DOM engine boundary such as:

- `createPageTranslationDomEngine(...)`
- `createDomTranslatorEngine(...)`
- `createTranslationFilterPolicy(...)`

Why this fits: the project keeps ownership of session lifecycle and ignore rules while the third-party engine only owns node-level mechanics.

### Pattern 2: Replace the mutation boundary, not the routing boundary

Provider routing, transport policy, cache identity, and fast fallback already live in the current runtime. Phase 8 should keep that logic and only replace the part that:

- finds DOM nodes
- applies translated text
- restores original content
- observes new nodes

Why this fits: it satisfies `DOM-01` through `DOM-03` without reopening Phase 6 or Phase 7 decisions.

### Pattern 3: Restore should be an explicit message-path capability

Once DOM translation becomes persistent, restore cannot remain implicit. Add a content/background contract that can:

- restore the current fallback DOM session
- restore before native success is finalized
- restore before starting a replacement fallback session
- restore when the user returns to original content

Why this fits: `DOM-03` is about state transitions, not just translation correctness.

### Pattern 4: Filter policy should stay explicit and local

Keep project-owned filters for:

- `page-language-switcher-root`
- extension shadow-root surfaces
- `input`, `textarea`, `select`, `option`
- `[contenteditable]`
- `pre`, `code`, `kbd`, `samp`
- `script`, `style`, `noscript`

Why this fits: these rules are product decisions, not generic engine defaults.

### Pattern 5: Persistent observation should be correctness-first

Use incremental observation and lazy scheduling for new content, but optimize first for:

- no recursive observer loops
- no duplicate translation passes
- no stale translated-node ownership after restore

Why this fits: the phase goal is stability of page-mode transitions, not maximum translation eagerness.

### Anti-Patterns to Avoid

- Keeping `collectTextNodes(...)` live alongside a new `domtranslator` session.
- Adding DOM observation directly in content handlers without a project-owned engine/session wrapper.
- Treating restore as a UI concern instead of a session lifecycle concern.
- Hiding ignore/filter behavior in package defaults where product code cannot review or override it.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                                  | Don't Build                                           | Use Instead                                                                | Why                                                       |
| ---------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------- |
| Persistent node tracking                 | Ad hoc `MutationObserver` plus local Maps in pipeline | `domtranslator` behind a project-owned engine wrapper                      | Avoids rebuilding restore and ownership tracking manually |
| Ignore rules sprinkled across modules    | Repeating tag/selector checks in pipeline and UI      | One explicit `filter.ts` policy consumed by the engine                     | Keeps product exclusions consistent and reviewable        |
| Restore by “best effort” retranslation   | Running another translation pass or wiping text       | Explicit engine-owned restore entry coordinated by session lifecycle       | Prevents drift and unrecoverable page state               |
| Fallback replacement without teardown    | Starting a second translation session over the first  | Background/content restore-before-replace contract                         | Prevents stale ownership and nested translated state      |
| Reopening provider logic for DOM changes | New provider-name branching inside DOM engine         | Reuse existing provider runtime and pass translation callbacks into engine | Keeps Phase 8 focused on DOM mechanics only               |

**Key insight:** Phase 8 is not “add another translator.” It is “move DOM ownership out of the pipeline and make mode transitions reversible.”
</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Dual ownership of live page mutations

If `pipeline.ts` keeps mutating `textContent` while `domtranslator` also tracks translated nodes, restore becomes inherently unreliable.

### Pitfall 2: Native success without fallback restore

`switchLanguageForTab(...)` can currently finish with native success after earlier fallback activity. Without restore-before-success, page state can mix native content and stale fallback mutations.

### Pitfall 3: Content-side engine with no background/session awareness

If the active DOM translation session only exists inside content handlers but background/session state does not know how to stop or replace it, mode transitions become lossy.

### Pitfall 4: Ignoring extension UI too narrowly

Skipping only `page-language-switcher-root` is insufficient once observation becomes persistent; editable controls, code-like regions, and extension-owned surfaces also need explicit protection.

### Pitfall 5: Overloading `TranslationResult` with full engine internals

Phase 8 still only needs a truthful action result plus minimal session-state exposure. Rich DOM-engine diagnostics belong to Phase 10, not this plan.

</common_pitfalls>

## Validation Architecture

Phase 8 can keep using the existing extension verification commands:

- Quick verification: `vp run extension#check`
- Wave verification: `vp run extension#build`

Manual verification is required for:

- confirming fallback translation uses the new DOM engine boundary instead of direct `textContent` mutation
- confirming extension-owned UI and blocked surfaces stay untouched
- confirming dynamic DOM updates are translated incrementally without repeated full rescans
- confirming switch-to-original, native success, and repeated fallback requests all restore the previous DOM translation session cleanly

Sampling strategy:

- Run `vp run extension#check` after every task commit.
- Run `vp run extension#build` after every wave.
- Require Phase 8 execution to verify at least one restore transition and one dynamic-DOM update case before closing the phase.

<sources>

## Sources

### Primary (HIGH confidence)

- Local code:
  - `apps/extension/src/lib/translation/pipeline.ts`
  - `apps/extension/src/lib/translation/types.ts`
  - `apps/extension/src/lib/messaging/content-handlers.ts`
  - `apps/extension/src/lib/messaging/protocol.ts`
  - `apps/extension/src/lib/messaging/tab-language-runtime.ts`
  - `apps/extension/src/lib/messaging/background-handlers.ts`
  - `apps/extension/src/lib/runtime/session-state.ts`
  - `apps/extension/src/lib/language/orchestrator.ts`
  - `apps/extension/src/entrypoints/page-language.content/index.ts`
- Planning artifacts:
  - `.planning/PROJECT.md`
  - `.planning/REQUIREMENTS.md`
  - `.planning/ROADMAP.md`
  - `.planning/STATE.md`
  - `.planning/phases/08-dom-translation-engine-integration/08-CONTEXT.md`
  - `.planning/phases/07-anylang-adapter-integration/07-CONTEXT.md`

### Secondary (HIGH confidence)

- Prior milestone research:
  - `.planning/research/ARCHITECTURE.md`
  - `.planning/research/PITFALLS.md`

</sources>

---

_Research completed: 2026-04-05_
_Ready for planning: yes_
