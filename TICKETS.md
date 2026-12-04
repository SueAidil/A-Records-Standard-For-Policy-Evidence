# TICKETS: Policy Evidence Finder (AI-ready records MVP)

> v2.0, 4 December 2026. Derived from `ARCHITECTURE.md` v0.3 (section numbers below refer to it). Read with `AGENTS.md`.
> MVP plan: **8 tickets + 2 prep tasks** (cut from 18 by merging; see ARCHITECTURE.md §15 for what is deferred).
> Rule: every ticket leaves the app working on its preview deploy and meets the Definition of Done (ARCHITECTURE.md §14). If a ticket changes the design, ARCHITECTURE.md is updated in the same commit.
> How we build: code is written here and pushed to a ticket branch; packages, lint, type check, tests and the production build run in a **Vercel Sandbox** (Singapore); Vercel builds a preview per branch.

---

## Overview

| # | Ticket | Depends on | Risk | Checkpoint |
|---|---|---|---|---|
| P1 | Accounts and spending limits | — | Low | |
| P2 | Sample collection and golden questions | — | Medium (research validity) | |
| T1 | Foundation | P1 | Low | |
| T2 | Access | T1 | **High** (access) | ✔ review |
| T3 | Records standard | T2 | Medium (research core) | |
| T4 | Ingestion | T3 | **High** (append-only, files) | ✔ review |
| T5 | Grounded answers | T4, P2 | **Highest** (access leak, unsupported answers) | |
| T6 | Search and verification pages | T5 | Medium | ✔ demo-ready |
| T7 | Dashboard and evaluation | T6, P2 | Medium (research claim) | ✔ report results |
| T8 | Go-live | all | Medium | |

**Deferred after the MVP:** admin users page (users added by seed script) · evaluator scoring screen (scores kept in the CSV) · search filters · retry button for failed processing (re-upload instead) · evaluation tables in the database (JSON file + CSV) · backup restore drill.

---

## Prep (not code)

### P1. Accounts and spending limits
- [x] GitHub repo ready
- [x] Vercel project `policy-evidence-mvp` linked to the repo; functions and sandboxes in **Singapore (sin1)**
- [x] **Neon** project `policy-evidence-db` (Singapore): `main` for production (T8), `dev` for previews; `DATABASE_URL` set for previews only
- [ ] Vercel Blob **private** store (needed by T4; fallback Cloudflare R2, D3)
- [ ] Anthropic and Voyage (or AI Gateway) keys with hard spending limits and alerts (needed by T4/T5)

### P2. Sample collection and golden questions
- [ ] 15–25 public English records (≤ 20 MB each, source URL noted) + 2–3 synthetic `RESTRICTED_SYNTHETIC` records
- [ ] Metadata sheet with every standard field filled
- [ ] ~30 answerable questions tagged with expected Record IDs, ~10 unanswerable; frozen (dated) before T5

---

## T1. Foundation
- **Goal:** a real, deployed app with a database schema and the quality checks every later ticket relies on.
- **Builds:** §6 (`users`, `records`, `record_versions`, `audit_log`), §9 (secrets, safe errors), §11, §12, §14
- **Scope:**
  - Next.js 15 (App Router) + TypeScript strict + Tailwind 4 + Zod; ESLint, type check and Vitest
  - `lib/errors.ts` (generic message + reference code), `lib/log.ts`, `lib/env.ts` (server env validated, never echoed)
  - Drizzle schema with constraints: unique Record ID and email; fixed lists for role, clearance, status, classification, processing status, file format; unique (record, version label), unique (record, checksum), one current version per record
  - First migration **generated** (`db/migrations/0000_core_tables.sql`); applied to the Neon `dev` branch only, with your OK (4 Dec 2026)
  - `/api/health` reports whether the database is reachable (returns no data)
  - Docs at the repo root; existing `mockups/` untouched
- **Acceptance:** preview link loads; `/api/health` shows `database: ok` once Neon is added and the migration applied; lint, type check, tests and build pass.
- **Tests:** safe errors never leak internal detail; env validation; fixed lists and clearance rule (all 9 role × classification pairs); table constraints present.
- **Not in this ticket:** sign-in, seed users (T2).

## T2. Access
- **Goal:** only invited users get in, and every request knows who they are and what they may see.
- **Builds:** §3, §4 (`/sign-in`), §6 (`rate_limit_buckets`), §9, §10
- **Scope:** Neon Auth sign-in linked to `users` (sign-up off; `/sign-in`, `/forgot-password`, `/reset-password`, `/me`); `lib/auth/access.ts` (pure decisions) + `guard.ts` (`requireAccess`, 404 rule); `proxy.ts` with Origin check; DB-counted rate limiter (sign-in, password reset); audit writer with a database trigger that refuses UPDATE/DELETE; test users linked via `db/seed/` (replaces the deferred admin page)
- **Status (4 Dec 2026):** built; migration 0001 applied to `dev`; 4 test users linked. Preview cookie secret is derived on the server from `DATABASE_URL`; production must set `NEON_AUTH_COOKIE_SECRET` (T8).
- **Acceptance:** each seeded user signs in and sees their role and clearance; signed-out users go to `/sign-in`; going past a limit shows a friendly 429.
- **Tests:** every role × classification pair; signed out → 401; wrong role → 403; record above clearance → 404; limit counted across requests; audit rows cannot be updated.
- **Checkpoint:** review with you.

## T3. Records standard
- **Goal:** the records standard exists as code and records officers can register and fix records with it.
- **Builds:** §0, §4 (`/records`, `/records/new`), §5 (`GET/POST /api/records`, `PATCH /api/records/:id`), §6
- **Scope:** `lib/records/metadata-standard.ts` (fields by category, required vs optional, allowed values, Record ID format); `completeness()` and `isSearchable()`; register form, edit metadata (audited), records list flagging incomplete records; records above clearance never listed
- **Acceptance:** a full sample record shows 100%; one with gaps is flagged with the missing fields; a policy officer cannot open `/records/new`.
- **Status (4 Dec 2026):** built. Standard in `src/lib/records/metadata-standard.ts` (16 elements in 7 categories; 6 needed to save, 13 needed to be complete). Records officers **and admins** may register/edit (§3 gives admin "all"). A menu bar shows pages as they land. Three `[Synthetic test]` demo records seeded on `dev` (one per case: complete, incomplete, restricted).
- **Tests:** completeness maths; invalid Record ID; duplicate → 409; invalid field → 400; policy officer POST → 403; above clearance → 404 and absent from list.

## T4. Ingestion
- **Goal:** uploaded documents become searchable chunks that carry the records standard (D6).
- **Builds:** §4 (`/records/[recordId]`), §5 (versions upload, file route), §6 (`chunks`), §7
- **Scope:** upload PDF/DOCX/TXT ≤ 20 MB; SHA-256 (same file twice → 409); private Blob; append-only versions (new version becomes current, old kept); file route streams after `canSee`; extract (PDF by page, DOCX by heading, TXT); chunk without crossing pages; metadata header (`full`; `minimal` for T7 only); Voyage embeddings; pgvector + HNSW migration; status pending → processing → ready | failed; metadata edit re-embeds
- **Acceptance:** all P2 sample records reach `ready`; v2 upload keeps v1; the original opens through the app.
- **Tests:** wrong type / too large → 400; duplicate checksum → 409; file route above clearance → 404; no code path overwrites or deletes a version; page numbers kept; header contains required fields; corrupt file → `failed` with reason.
- **Checkpoint:** review with you.

## T5. Grounded answers
- **Goal:** cited answers or a plain "insufficient evidence", with nothing above the user's clearance ever retrieved, and every question logged.
- **Builds:** §3 (clearance in SQL), §5 (`/api/search`, `/api/ask`), §6 (`queries`, `query_results`, `citations`), §8.1–8.7, §10
- **Scope:** one SQL query with all filters (searchable, clearance, ready, `full` profile), top k = 8; evidence gate τ; Claude JSON `{ sufficient, answer, citations }`; server-side citation check; one-transaction log (results, citations, models, tokens, cost, latency); 429 and 503 handling
- **Acceptance:** an answerable P2 question returns an answer with valid citations; an out-of-collection question returns insufficient evidence; both are logged.
- **Tests:** restricted passages never returned to lower clearance (even as best match); **three unanswerable questions** → insufficient; below τ → LLM not called; citation of a passage not sent → dropped; malformed JSON → insufficient; restricted passage never in the prompt.

## T6. Search and verification pages
- **Goal:** the officer-facing experience from question to verified source.
- **Builds:** §4 (`/search`, `/verify/[queryId]`), §5 (`GET /api/queries/:id`), §8.8
- **Scope:** search box, answer card, citation chips (title · Record ID · version · page), excerpts, superseded label, clear insufficient/429/503 states; verification page with metadata, passage, version, related passages and the original opened at the cited page
- **Acceptance:** you, as a policy officer, ask three P2 questions and click through to the right page of each source.
- **Tests:** component states; only the query owner or an evaluator opens a verification page (others → 404); a cited old version still opens after a new version is uploaded.
- **Checkpoint:** demo-ready.

## T7. Dashboard and evaluation
- **Goal:** collection health on one screen, and the evidence for the research claim.
- **Builds:** §4 (`/dashboard`, `/evaluation`), §5 (`GET /api/evaluation/queries`), §10, §13
- **Scope:** dashboard tiles (records by area and type, processing status, completeness %, questions answered vs insufficient, estimated cost; respects clearance); evaluation page with query log and CSV export (relevance/faithfulness scored in the spreadsheet); comparison script: golden questions (JSON file) under `full` then `minimal`, everything else constant, results to CSV with retrieval accuracy, correct refusals, traceability, latency and cost; final τ recorded
- **Acceptance:** dashboard numbers match the P2 collection; two comparison runs produce a table you can paste into the report.
- **Tests:** counts exclude records above clearance; non-evaluator → 404 on evaluation; live search still uses `full` only; metrics correct on a small fixed example; CSV escapes text safely.
- **Checkpoint:** report results.

## T8. Go-live
- **Goal:** the MVP on Vercel, meeting the brief's success criteria.
- **Builds:** §9, §10, §11
- **Scope:** production Neon branch; owner sets `NEON_AUTH_COOKIE_SECRET` (Production, Sensitive) and production `NEON_AUTH_BASE_URL` + trusted domain; migrations rehearsed on a branch, then applied by you; prod keys in Vercel only; spending limits confirmed; smoke test of the four BRIEF.md "Done means" checks; security checklist re-checked
- **Acceptance:** all four "Done means" checks pass on the production URL.

---

## Coverage check (architecture section → tickets)

| Section | Covered by |
|---|---|
| §0 Design stance | T3, T4, T5 |
| §1 Decisions | P1 |
| §3 Roles and access | T2, T5 |
| §4 Pages | T2, T3, T4, T6, T7 (admin page deferred) |
| §5 Routes | T3, T4, T5, T6, T7 (retry, judgements deferred) |
| §6 Data model | T1, T2, T4, T5 (judgements, golden_questions, eval_runs deferred) |
| §7 Ingestion | T4 |
| §8 Retrieval and answer | T5, T6 |
| §9 Security | T1, T2, T5, T8 |
| §10 Cost | P1, T2, T5, T7 |
| §11 Environments | P1, T1, T8 |
| §12 Structure | T1 |
| §13 Evaluation | P2, T7 |
| §14 Definition of done | every ticket |
