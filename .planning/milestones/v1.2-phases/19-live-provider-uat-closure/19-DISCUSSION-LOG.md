# Phase 19: Live Provider UAT Closure - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in `19-CONTEXT.md` — this log preserves the alternatives considered.

**Date:** 2026-04-13
**Phase:** 19-Live Provider UAT Closure
**Areas discussed:** Pass vs expected-blocked policy, Provider-specific test matrix, Human UAT artifact shape, Milestone closure standard

---

## Pass vs expected-blocked policy

| Option                                      | Description                                                        | Selected |
| ------------------------------------------- | ------------------------------------------------------------------ | -------- |
| Local providers require real success        | Local providers should ideally produce a real successful live run. | Yes      |
| Setup-blocked is enough for local providers | Local providers can close without a successful run.                | No       |
| Diagnostics only                            | Good diagnostics alone are enough.                                 | No       |

**User choice:** Local providers should ideally close with real successful live translation runs.

| Option                         | Description                                                                                  | Selected |
| ------------------------------ | -------------------------------------------------------------------------------------------- | -------- |
| WebLLM may be expected-blocked | WebLLM can close as `Expected blocked` when browser/runtime limits are explained truthfully. | Yes      |
| WebLLM must fully pass         | Browser/runtime limits are not acceptable.                                                   | No       |
| Ignore live proof              | Diagnostics-only is enough.                                                                  | No       |

**User choice:** WebLLM may close as `Expected blocked` when the environment truthfully prevents success.

| Option                          | Description                                                                                      | Selected |
| ------------------------------- | ------------------------------------------------------------------------------------------------ | -------- |
| Gateway may be expected-blocked | Gateway can close as `Expected blocked` when remote access or policy/setup truthfully blocks it. | Yes      |
| Gateway must fully pass         | A successful cloud translation is mandatory.                                                     | No       |
| Drop Gateway from closure       | Do not include Gateway in the milestone-close standard.                                          | No       |

**User choice:** Gateway may close as `Expected blocked` if the reason is explicit and truthful.

| Option                                  | Description                                                                          | Selected |
| --------------------------------------- | ------------------------------------------------------------------------------------ | -------- |
| Regression when runnable or misreported | Treat it as regression whenever the provider should have run or the diagnostics lie. | Yes      |
| Crash-only regression                   | Only crashes count.                                                                  | No       |
| Multi-provider failure only             | Only simultaneous failures count.                                                    | No       |

**User choice:** A regression is any should-have-run failure or misreported outcome.

## Provider-specific test matrix

| Option                                | Description                                                                                           | Selected |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------- |
| Ollama requires real live translation | Require a real successful fallback translation against a reachable local endpoint and selected model. | Yes      |
| Setup-blocked is enough               | No successful translation required.                                                                   | No       |
| Readiness-only                        | Only verify readiness, not translation.                                                               | No       |

**User choice:** Ollama requires a real successful live run when available.

| Option                                   | Description                                                                                 | Selected |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- | -------- |
| LM Studio requires real live translation | Require a real successful translation against a reachable local OpenAI-compatible endpoint. | Yes      |
| Setup-blocked is enough                  | Do not require a successful translation.                                                    | No       |
| Settings-only                            | Verify configuration only.                                                                  | No       |

**User choice:** LM Studio should be treated like Ollama.

| Option                                            | Description                                                             | Selected |
| ------------------------------------------------- | ----------------------------------------------------------------------- | -------- |
| WebLLM attempts live run, may be expected-blocked | Try the live run first, but accept environment-truthful blocked status. | Yes      |
| WebLLM must fully pass                            | Require a successful live translation regardless of environment.        | No       |
| Diagnostics only                                  | Don’t attempt a live run.                                               | No       |

**User choice:** Attempt a live WebLLM run first, but allow `Expected blocked` when justified.

| Option                                             | Description                                                                         | Selected |
| -------------------------------------------------- | ----------------------------------------------------------------------------------- | -------- |
| Gateway attempts live run, may be expected-blocked | Attempt live translation when configured; otherwise allow truthful blocked closure. | Yes      |
| Gateway must fully pass                            | Require successful cloud translation regardless of environment.                     | No       |
| Skip Gateway live testing                          | Do not attempt live Gateway proof in this phase.                                    | No       |

**User choice:** Attempt Gateway live proof when possible, otherwise allow truthful blocked closure.

## Human UAT artifact shape

| Option                        | Description                                        | Selected |
| ----------------------------- | -------------------------------------------------- | -------- |
| One UAT artifact per plan     | Split evidence into `19-01` and `19-02` artifacts. | Yes      |
| One combined provider-UAT doc | Use one milestone-wide document for all providers. | No       |
| Four provider-specific docs   | Use one document per provider.                     | No       |

**User choice:** One human-UAT artifact per plan.

| Option                         | Description                                                            | Selected |
| ------------------------------ | ---------------------------------------------------------------------- | -------- |
| Per-provider explicit sections | Each provider gets setup, action, observed result, and classification. | Yes      |
| Pass/fail table only           | Keep evidence compact.                                                 | No       |
| Narrative notes only           | Use prose instead of structured sections.                              | No       |

**User choice:** Each provider gets an explicit evidence section.

| Option                            | Description                                                          | Selected |
| --------------------------------- | -------------------------------------------------------------------- | -------- |
| Record attempted setup conditions | Document what was configured or missing even for `Expected blocked`. | Yes      |
| Classification only               | Final status is enough.                                              | No       |
| Remote providers only             | Only record setup state for remote providers.                        | No       |

**User choice:** Setup state must always be recorded.

| Option                         | Description                                                 | Selected |
| ------------------------------ | ----------------------------------------------------------- | -------- |
| Include audit-friendly linkage | Make the UAT docs directly citable from milestone evidence. | Yes      |
| Keep standalone                | No extra evidence links.                                    | No       |
| Audit-only linkage             | Link only from the audit side.                              | No       |

**User choice:** The UAT docs should be directly citable by the audit.

## Milestone closure standard

| Option                                                | Description                         | Selected |
| ----------------------------------------------------- | ----------------------------------- | -------- |
| Archive when all are Pass or allowed Expected blocked | No unexplained partials may remain. | Yes      |
| Archive only on all-pass                              | Every provider must succeed live.   | No       |
| Archive when docs exist                               | Evidence existence alone is enough. | No       |

**User choice:** Archive may proceed when all remaining provider rows are either `Pass` or allowed `Expected blocked`.

| Option                                         | Description                                                         | Selected |
| ---------------------------------------------- | ------------------------------------------------------------------- | -------- |
| Expected blocked must be explicit and credible | Setup/environment reason and diagnostics evidence must be concrete. | Yes      |
| Label alone is enough                          | No additional support needed.                                       | No       |
| Expected blocked should still block archival   | Keep milestone open anyway.                                         | No       |

**User choice:** `Expected blocked` requires explicit and credible support.

| Option                        | Description                                     | Selected |
| ----------------------------- | ----------------------------------------------- | -------- |
| Regression blocks archival    | Any provider regression forces follow-up work.  | Yes      |
| Archive anyway if others pass | Let one provider fail without stopping archive. | No       |
| Auto-downgrade to tech debt   | Never create a new follow-up gap.               | No       |

**User choice:** Any regression keeps the milestone non-archive-ready.

| Option                                     | Description                                                 | Selected |
| ------------------------------------------ | ----------------------------------------------------------- | -------- |
| Audit says all provider evidence is closed | Only clearly documented accepted blocked states may remain. | Yes      |
| Audit says all providers passed            | No blocked states allowed.                                  | No       |
| Audit stays partial anyway                 | Keep conservative partial evidence language.                | No       |

**User choice:** After Phase 19, the audit should say provider evidence is closed, allowing only clearly documented accepted blocked states.

---

Summary:

- Local providers should ideally prove real live success.
- WebLLM and Gateway must still be attempted, but may close as `Expected blocked` with credible evidence.
- Phase 19 should generate one UAT artifact per plan, with explicit provider sections and setup state.
- Milestone archive readiness after Phase 19 requires eliminating unexplained partial provider evidence.
