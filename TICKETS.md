# TICKETS: Policy Evidence Finder (AI-ready records MVP)

> v1.0, 3 December 2026. Derived from `ARCHITECTURE.md` v0.2 (section numbers below refer to it). Read with `AGENTS.md`.
> Status: **for review**. No code until approved.
> Rule: every ticket leaves the app working on its preview deploy and meets the Definition of Done (ARCHITECTURE.md §14). If a ticket changes the design, ARCHITECTURE.md is updated in the same commit.
> GitHub issues track status only and link to the card here.

---

## Overview

| # | Ticket | Depends on | Risk |
|---|---|---|---|
| P1 | Decisions, accounts and spending limits | — | Low |
| P2 | Sample collection and golden questions | — | Medium (research validity) |
| T1 | Skeleton + first preview deploy | P1 | Low |
| T2 | Neon + Drizzle schema (core tables) | T1 | Low |
| T3 | Sign-in, roles, clearance guard | T2 | **High** (access) |
| T4 | Guardrails: rate limits, audit log, error codes | T3 | Medium |
| T5 | Metadata standard + completeness | T2 | Medium (research core) |
| T6 | Register, edit, list records | T4, T5 | Low |
| T7 | Record detail + version upload + file route | T6 | **High** (append-only, file access) |
| T8 | Extraction + chunking | T7 | Medium |
| T9 | Metadata header + embeddings + status | T8 | Medium |
| T10 | Filtered vector search (passages only) | T9 | **High** (access leak) |
| T11 | Answer pipeline + query log | T10 | **High** (unsupported answers) |
| T12 | Search page UI | T11 | Low |
| T13 | Verification page | T12 | Medium |
| T14 | Dashboard | T11 | Low |
| T15 | Evaluation page + judgements + CSV | T11 | Low |
| T16 | Comparison run (full vs minimal) | T15, P2 | Medium (research claim) |
| T17 | Admin users page | T3 | Medium |
| T18 | Production go-live | all | Medium |

**Checkpoints with you:** after T4, T9, T13 (demo-ready), T16 (report results).

---

## Prep (not code)

### P1. Decisions, accounts and spending limits
- **Goal:** everything the build needs exists before T1, with spending capped.
- **Builds:** §1, §10, §11
- **Done when:**
  - [ ] GitHub repo `SueAidil/A-Records-Standard-For-Policy-Evidence` ready; `main` protected
  - [ ] Vercel project linked to the repo; function region **Singapore**
  - [ ] Neon project in **Singapore**; a `dev` branch created; pgvector available
  - [ ] Vercel Blob **private** store confirmed (else Cloudflare R2 bucket, per D3)
  - [ ] Anthropic and Voyage accounts: **separate dev and prod keys**, hard spending limit and email alerts on each
  - [ ] Dev keys placed only in local `.env.local` (never committed, never pasted in chat)
- **Who:** you (accounts and keys); I can walk you through each step.

### P2. Sample collection and golden questions
- **Goal:** a fixed, public/synthetic English collection and a question set written **before** any testing.
- **Builds:** §13, BRIEF.md rules on data
- **Done when:**
  - [ ] 15–25 public English records (circulars, reports, guidelines, evaluations), each ≤ 20 MB, with source URL noted
  - [ ] 2–3 **synthetic** records marked `RESTRICTED_SYNTHETIC` for access tests
  - [ ] Metadata sheet: every standard field filled for every record
  - [ ] ~30 answerable questions, each tagged with the expected Record ID(s)
  - [ ] ~10 questions the collection cannot answer
  - [ ] Questions frozen (dated) before T10 begins
- **Who:** you choose the records and questions; I can help draft and check coverage.

---

## A. Foundation

### T1. Skeleton + first preview deploy
- **Goal:** an empty but real app, deployed, with the quality checks that every later ticket relies on.
- **Builds:** §9 (secrets), §11, §12, §14
- **Scope:**
  - Next.js (App Router) + TypeScript (strict) + Tailwind + Zod
  - ESLint and type check run in the build; Vitest set up with one passing test
  - `lib/errors.ts` (generic message + reference code) and `lib/log.ts`
  - `.gitignore` covers `.env*`; `.env.example` lists required variable names only
  - Docs stay at the repo root (ARCHITECTURE.md, TICKETS.md, BRIEF.md, AGENTS.md); `docs/PROJECT_BRIEF.md` unchanged
  - The existing `mockups/` static site keeps working: the app's Vercel project uses the repo root, the mockups keep their own Root Directory
  - Home page placeholder; Vercel preview deploy from a feature branch
- **Acceptance:** the preview URL loads; `npm run build`, `lint`, `typecheck` and `test` all pass.
- **Tests:** errors helper returns a reference code and never leaks the internal message.
- **Not in this ticket:** database, sign-in.

### T2. Neon + Drizzle schema (core tables)
- **Goal:** the database exists with the tables for users, records, versions and audit.
- **Builds:** §6 (`users`, `records`, `record_versions`, `audit_log`), §11 migrations
- **Scope:**
  - Drizzle `schema.ts` + server-only `db/client.ts`
  - Constraints: unique email, unique record_id, unique (record, version_label), unique (record, sha256), fixed lists for role, clearance, status, classification
  - First migration **generated** and committed; applied to the Neon **dev branch** only
  - `/api/health` reports database reachable (no data returned)
- **Acceptance:** migration file reviewed by you; tables visible in the Neon dev branch; health check green on preview.
- **Tests:** constraint tests (duplicate record_id rejected; invalid status rejected).
- **Not in this ticket:** chunks, queries, rate limits (later migrations).

### T3. Sign-in, roles, clearance guard
- **Goal:** only invited users get in, and every route knows who they are and what they may see.
- **Builds:** §3, §4 (`/sign-in`), §9 (cookies, Origin check, sign-in messages)
- **Scope:**
  - Neon Auth sign-in; link `auth_user_id` to `users`
  - `lib/auth/guard.ts`: `requireRole()`, `canSee(record, user)`; unauthorised record access returns **404**
  - Middleware: protected routes, Origin check on changes
  - Seed script: one user per role (admin, records officer, policy officer, evaluator) on dev only
- **Acceptance:** each seeded user signs in and sees a page stating their role and clearance; signed-out users are sent to `/sign-in`.
- **Tests:** guard unit tests for every role × classification pair; signed-out request → 401; wrong role → 403 on admin routes; record above clearance → 404.
- **Not in this ticket:** the admin users page (T17).

### T4. Guardrails: rate limits, audit log, error codes
- **Goal:** shared safety helpers in place before any feature uses them.
- **Builds:** §6 (`rate_limit_buckets`), §9, §10
- **Scope:**
  - Migration for `rate_limit_buckets`
  - `lib/rate-limit.ts`: fixed-window counter in the database; returns 429 with retry time
  - `lib/audit.ts`: append-only writer to `audit_log`
  - Error handling wired into a route wrapper: generic message + reference code to the user, detail to logs
  - Rate limit applied to sign-in-adjacent routes
- **Acceptance:** hitting a test route past its limit shows a friendly 429; an audit row appears for a test action.
- **Tests:** limit counted across two separate requests (not in memory); window resets; audit rows cannot be updated.
- **Checkpoint:** review with you — foundation live on preview.

---

## B. Records standard

### T5. Metadata standard module + completeness
- **Goal:** the records standard exists as code, in one place, with tests. This is the research core.
- **Builds:** §0, §6 (metadata_complete, searchable rule)
- **Scope:**
  - `lib/records/metadata-standard.ts`: field list grouped by the brief's categories (Identification, Description, Context, Temporal, Management, Access, Evidence, Technical), required vs optional, allowed values
  - Zod schema derived from it
  - `completeness(record)` → % and list of missing required fields
  - `isSearchable(record)` → metadata_complete AND status ∈ {active, superseded}
  - Record ID format rule (e.g. `KPM-POL-2026-0001`)
- **Acceptance:** a short page or test output listing the standard's fields matches the brief's metadata table.
- **Tests:** complete record = 100%; each missing required field lowers % and is named; invalid Record ID rejected; draft record not searchable.
- **Not in this ticket:** forms and pages.

### T6. Register, edit and list records
- **Goal:** records officers can register and fix records using the standard.
- **Builds:** §4 (`/records`, `/records/new`), §5 (`GET/POST /api/records`, `PATCH /api/records/:id`), §6
- **Scope:**
  - Register form generated from the standard; server validation with the T5 schema
  - Edit metadata (not files); every change audited
  - Records list: filter by area, type, status; **incomplete records flagged** with missing fields
  - Records above the user's clearance never listed
- **Acceptance:** register a sample record with full metadata and see it at 100%; register one with gaps and see it flagged; a policy officer cannot open `/records/new`.
- **Tests:** duplicate Record ID → 409; invalid field → 400; policy officer POST → 403; record above clearance → 404 on PATCH and absent from list.
- **Not in this ticket:** file upload (T7).

### T7. Record detail + version upload + file route
- **Goal:** files are attached as append-only versions and only reachable through an access check.
- **Builds:** §4 (`/records/[recordId]`), §5 (`POST /api/records/:id/versions`, `GET /api/files/:versionId`), §6 (`record_versions`), §7.1–7.3
- **Scope:**
  - Detail page: metadata, completeness, version history
  - Upload: PDF/DOCX/TXT, **≤ 20 MB**, SHA-256 checksum, store in private Blob, row with `processing_status = pending`, new version becomes `is_current`
  - Same file twice → 409; upload rate limit
  - File route streams the original after `canSee`; never exposes the Blob URL
  - No update or delete of a version file anywhere in code
- **Acceptance:** upload a sample PDF, see version v1 listed; upload a revised file, see v2 current and v1 kept; open the file through the app.
- **Tests:** wrong type / too large → 400; duplicate checksum → 409; file route above clearance → 404; no route can overwrite or delete a version.
- **Not in this ticket:** text extraction (T8).

---

## C. Ingestion

### T8. Extraction + chunking
- **Goal:** every uploaded version becomes page- or section-tagged chunks.
- **Builds:** §7.4–7.5 (chunking part)
- **Scope:**
  - `lib/ingest/extract.ts`: PDF page by page; DOCX by heading; TXT as-is
  - `lib/ingest/chunk.ts`: ~500–800 tokens, small overlap, never across a page boundary
  - Runs inside the upload request (D7); status `processing → ready | failed` with reason
  - Pure functions, tested with the P2 sample files
- **Acceptance:** on the record page, a processed version shows its chunk count and pages covered.
- **Tests:** page numbers preserved; no chunk spans two pages; DOCX chunks carry a section heading; corrupt file → `failed` with a logged reason.
- **Not in this ticket:** embeddings (T9).

### T9. Metadata header + embeddings + processing status
- **Goal:** chunks become searchable vectors that carry the records standard (D6).
- **Builds:** §6 (`chunks`), §7.5–7.8, §10
- **Scope:**
  - Migration: pgvector extension, `chunks` table with `index_profile`, `header_text`, HNSW index
  - `lib/ingest/header.ts`: one function builds the `full` header (and `minimal`, used only by T16)
  - `lib/ingest/embed.ts`: Voyage, batched; `full` profile embedded on upload
  - Retry route for failed versions; metadata edit (T6) re-builds headers and re-embeds
  - Processing status shown on the record page
- **Acceptance:** all P2 sample records reach `ready`; editing a record's summary re-embeds its chunks.
- **Tests:** header contains the required fields; embedding failure → `failed` and retry works; incomplete-metadata record is never marked searchable.
- **Checkpoint:** review with you — sample collection processed.

---

## D. Retrieval and answers

### T10. Filtered vector search (passages only)
- **Goal:** prove retrieval and access control **before** any AI writes answers.
- **Builds:** §3 (clearance in SQL), §5 (`POST /api/search`), §8.1–8.3
- **Scope:**
  - `lib/retrieval/search.ts`: one SQL query with all filters (searchable, clearance, ready, `index_profile = 'full'`), top k = 8, cosine similarity; optional area/type/date filters
  - Question validation (5–500 chars); per-user rate limit
  - Simple results view: passage, Record ID, title, version, page, similarity
- **Acceptance:** a P2 question returns passages from the expected record; a policy officer never sees a `RESTRICTED_SYNTHETIC` passage.
- **Tests:** restricted passages never returned for lower clearance (including when they are the best match); draft/incomplete/failed records excluded; minimal-profile chunks excluded; rate limit → 429.
- **Not in this ticket:** LLM answers.

### T11. Answer pipeline + query log
- **Goal:** grounded answers or a plain "insufficient evidence", and a full record of every question.
- **Builds:** §5 (`POST /api/ask`), §6 (`queries`, `query_results`, `citations`), §8.4–8.7, §10
- **Scope:**
  - Migration for `queries`, `query_results`, `citations`
  - Evidence gate with threshold τ (starting value set from T10 results; tuned in T16)
  - Claude prompt with numbered passages; JSON output `{ sufficient, answer, citations }`
  - `lib/retrieval/cite-check.ts`: drop citations not among the sent passages; none left → insufficient
  - One transaction logs query, all results, citations, models, tokens, cost estimate, latency
  - Provider down → 503 with a plain message
- **Acceptance:** an answerable P2 question returns an answer with valid citations; an out-of-collection question returns "insufficient evidence"; both appear in the log.
- **Tests:** **three unanswerable questions** → insufficient; below τ → LLM not called; LLM citing a passage not sent → dropped; malformed JSON → insufficient, logged; restricted passage never in prompt.
- **Not in this ticket:** the polished search page (T12).

### T12. Search page UI
- **Goal:** the officer-facing search experience.
- **Builds:** §4 (`/search`), §8.8
- **Scope:** search box, filters (area, type, date), answer card, citation chips (title · Record ID · version · page), excerpts, superseded-version label, clear insufficient-evidence state, 429/503 messages.
- **Acceptance:** you, as a policy officer, ask three P2 questions and can read each answer and its sources without help.
- **Tests:** component tests for answered, insufficient and error states.

### T13. Verification page
- **Goal:** every answer can be checked against the original record.
- **Builds:** §4 (`/verify/[queryId]`), §5 (`GET /api/queries/:id`)
- **Scope:** for each citation: title, Record ID, version (superseded label), page/section, passage text, metadata, "related evidence" (other passages retrieved for the same answer), link to the original file opened at the cited page.
- **Acceptance:** from a search answer, click through to the passage and the PDF at the right page.
- **Tests:** only the query owner or an evaluator can open it (others → 404); a cited old version still opens after a new version is uploaded.
- **Checkpoint:** review with you — demo-ready (question → answer → verified citation).

---

## E. Evaluation and launch

### T14. Dashboard
- **Goal:** one screen showing collection health and usage.
- **Builds:** §4 (`/dashboard`), §10
- **Scope:** tiles for total records, records by policy area and type, processing status, metadata completeness %, questions asked, answered vs insufficient, estimated AI cost; search box linking to `/search`. Counts respect the user's clearance.
- **Acceptance:** numbers match the P2 collection.
- **Tests:** counts exclude records above clearance; completeness % uses the T5 function.

### T15. Evaluation page + judgements + CSV
- **Goal:** evaluators can score answers and export the evidence for the report.
- **Builds:** §4 (`/evaluation`), §5 (evaluation routes), §6 (`judgements`), §13
- **Scope:** paged query log with retrieved passages, citations, latency, tokens, cost; score relevance (1–5), faithfulness (1–5), traceable (yes/no), notes; CSV export.
- **Acceptance:** score five logged questions and download a CSV that opens in Excel.
- **Tests:** non-evaluator → 403/404; one judgement per evaluator per query; CSV escapes text safely.

### T16. Comparison run: full vs minimal metadata
- **Goal:** produce the evidence for the research claim.
- **Builds:** §6 (`golden_questions`, `eval_runs`), §7.5, §13
- **Scope:**
  - Migration for `golden_questions`, `eval_runs`; seed P2 questions
  - Embed the `minimal` profile for the collection (evaluation only)
  - Runner: all golden questions under `full`, then under `minimal`; everything else held constant; rate-limited
  - Metrics: retrieval accuracy (expected record in top-k), correct refusals, traceability, latency, cost; faithfulness/relevance via T15 judgements
  - Side-by-side results on `/evaluation`; CSV export; final τ recorded
- **Acceptance:** two completed runs with a comparison table you can paste into the report.
- **Tests:** runs only touch their own profile; the app's live search still uses `full` only; metrics computed correctly on a small fixed example.
- **Checkpoint:** review with you — evaluation results for the report.

### T17. Admin users page
- **Goal:** admins manage who can use the system and what they can see.
- **Builds:** §3, §4 (`/admin/users`), §5 (admin routes)
- **Scope:** invite by email, set role and clearance, list users; every change audited.
- **Acceptance:** invite a test user as policy officer, then raise their clearance and see restricted synthetic records appear.
- **Tests:** non-admin → 403; invalid role/clearance → 400; audit row per change.

### T18. Production go-live
- **Goal:** a working MVP on Vercel that meets the brief's success criteria.
- **Builds:** §9, §10, §11
- **Scope:**
  - Production Neon (Singapore); migrations rehearsed on a branch, then applied by you
  - Prod keys in Vercel only; spending limits and alerts confirmed
  - Smoke-test checklist (the four "Done means" items in BRIEF.md)
  - Backup: restore one export into an empty database
  - Production source maps off; security checklist (§9) re-checked
- **Acceptance:** all four BRIEF.md "Done means" checks pass on the production URL.
- **Tests:** smoke checklist recorded with date and result.

---

## Coverage check (architecture section → tickets)

| Section | Covered by |
|---|---|
| §0 Design stance | T5, T9, T11 |
| §1 Decisions | P1 |
| §2 System | T1–T11 |
| §3 Roles and access | T3, T10, T17 |
| §4 Pages | T3, T6, T7, T12, T13, T14, T15, T17 |
| §5 Routes | T6, T7, T9, T10, T11, T13, T15, T16, T17 |
| §6 Data model | T2, T4, T9, T11, T15, T16 |
| §7 Ingestion | T7, T8, T9 |
| §8 Retrieval and answer | T10, T11, T12 |
| §9 Security | T1, T3, T4, T10, T18 |
| §10 Cost | P1, T4, T11, T14, T16 |
| §11 Environments | P1, T1, T2, T18 |
| §12 Structure | T1 |
| §13 Evaluation | P2, T15, T16 |
| §14 Definition of done | every ticket |
| §16 Open items | P1 (Blob), P2 (English), D7 noted in report |
