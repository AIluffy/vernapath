# Phase 8: DOM Translation Engine Integration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions captured in CONTEXT.md — this log preserves the discussion.

**Date:** 2026-04-05
**Phase:** 08-dom-translation-engine-integration
**Mode:** discuss
**Areas discussed:** DOM engine ownership and cutover, restore semantics, dynamic DOM strategy, ignore and filter policy

## Gray Areas Presented

### 1. DOM Engine Ownership and Cutover

Default proposal:

- Move to a single DOM engine owner for live page-node mutation
- Keep orchestration, provider selection, and session lifecycle in project code
- Replace the manual mutation boundary internally with a `domtranslator`-backed wrapper instead of running two node-mutating systems together

### 2. Restore and State-Transition Semantics

Default proposal:

- Treat restore as a required fallback-session capability
- Run restore on all exits from fallback DOM translation, including switch-to-original, native-takeover, fallback disable, and session reset
- Keep restore owned by session lifecycle rather than scattered cleanup hooks

### 3. Dynamic DOM and Lazy Translation Strategy

Default proposal:

- Support persistent observation with incremental translation for relevant new content
- Use lazy scheduling for long pages and late-loaded content instead of repeated full-page rescans
- Optimize for correctness first: no recursive loops, duplicate translation passes, or stale ownership

### 4. Ignore and Filter Policy

Default proposal:

- Keep ignore and filter rules project-owned and explicit
- Always exclude extension UI, shadow-hosted extension surfaces, editable controls, contenteditable regions, and code/script-like nodes
- Pass this policy into `domtranslator` rather than relying on implicit package defaults

## User Confirmation

User response: `1`

Interpreted as acceptance of the default proposal set presented in the numbered options.

## Resulting Locked Decisions

- Phase 8 will use a single DOM engine owner and retire the manual live-mutation path from page fallback translation.
- Restore is a required session semantic and runs on every exit from fallback DOM translation.
- Dynamic DOM handling will use persistent observation plus incremental and lazy translation instead of repeated full-page rescans.
- Ignore and filter policy stays project-owned and is passed explicitly into the DOM engine.
