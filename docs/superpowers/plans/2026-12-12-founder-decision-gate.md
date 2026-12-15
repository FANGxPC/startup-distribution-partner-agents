# Founder Decision Gate Implementation Plan

**Goal:** Make the founder checkpoint an explicit, recoverable, server-enforced decision process that satisfies HETIC's requirement for human review before decisions or external action.

**Architecture:** Keep the existing LangGraph interrupt/resume and SQLite persistence. Store per-thread draft decisions and review acknowledgements in SQLite, require structured human review for evidence and approved offer/pitch, and use one shared validator in both the API and graph before resuming.

**Tech Stack:** Python, FastAPI, Pydantic, SQLite, LangGraph, React, TypeScript.

**Spec:** `AI_Agents_for_Founders_Challenge_HETIC_2026.md` sections 3, 5, and 6; `PRODUCT.md` founder-authority constraints.

## Global Constraints

- The founder reviews/challenges/validates agent output before a decision or external action.
- Approval records a plan only; ReachBridge does not send outreach or make external commitments.
- Preserve the durable SQLite-backed LangGraph checkpoint and zero-paid-runtime/public-data constraints.
- Keep unknown reach and unprovided assumptions unknown.

## Review Focus

- Missing, duplicate, or unrelated partner decisions must block resume.
- A critic-flagged partner cannot be approved through the ordinary approve action.
- Evidence, economics, pitch, and critic acknowledgements must be required only for the relevant decision path.
- In-progress choices must survive a page reload and must be deleted after a successful commit.
- Parallel/replayed resume requests must not create duplicate decisions or outcome receipts, including across API workers.
- Migration, validation, draft persistence, and approval/resume behavior need focused regression coverage.

### Task 1: Durable, explicit founder review

**Files:** `src/tools/human_gate.py` (create), `src/schemas.py`, `src/db.py`, `server.py`, `src/graph.py`, `frontend/src/types.ts`, `frontend/src/App.tsx`, `frontend/src/workspaces/CheckpointWorkspace.tsx`, `frontend/src/workspaces/AuditWorkspace.tsx`, `tests/test_human_gate.py` (create), `tests/test_graph_hitl.py`, `tests/test_server_api.py`, `README.md`, `PRODUCT.md`.

- [x] Add a shared validator for complete, unique decisions, required review acknowledgements, critic overrides, and the weekly time cap.
- [x] Persist and restore editable decision drafts per thread; delete them only after successful graph resume.
- [x] Make evidence review explicit for every verdict, and require offer, pitch, and (when flagged) critic acknowledgements before approval.
- [x] Remove the bulk pre-fill and browser-only “Mark as Reviewed” gate; derive readiness from the saved review fields.
- [x] Lock resume to a currently pending interrupt and serialize concurrent submissions.
- [x] Add migration, fail-closed validation, draft reload, and single-commit regression checks.
- [x] Update product documentation to describe the founder's explicit review and the server-enforced gate.
- [x] Verify with frontend build, Python compilation, focused pytest suite, API/UI code inspection, and `git diff --check`.
