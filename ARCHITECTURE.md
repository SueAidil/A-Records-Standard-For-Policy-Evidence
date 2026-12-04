# ARCHITECTURE: Policy Evidence Finder (AI-ready records MVP)

> v0.5, 4 December 2026. Turns `BRIEF.md` into a build plan. Read with `AGENTS.md` and `TICKETS.md`.
> Status: **decisions settled; MVP cut to 8 tickets (section 15)**. Ticket 1 in progress.
> Source of truth: this file. Tickets are derived from it; a ticket that changes the design updates this file in the same commit.

---

## 0. Design stance

1. **Records first, AI second.** The records standard is the product; retrieval only proves it works. The AI never sees a record that hasn't passed the standard.
2. **Our server in front of everything.** The browser never touches the database, the file store or an AI provider. Every rule is server code we can read and test.
3. **AI proposes, code checks, a human decides.** The model drafts answers. Server code checks every citation. The officer verifies against the source.
4. **Boring, standard parts.** Plain PostgreSQL, code in our own Git repo, popular libraries the AI writes well.
5. **Nothing that matters lives only in server memory.** Rate limits, processing status and logs are all kept in the database.
6. **The standard shapes retrieval, not just filtering.** Each chunk is embedded together with a header built from its record's metadata, so better metadata measurably changes what is found (sections 7 and 13).

---

## 1. Decisions (settled 3 December 2026)

| # | Decision | Decided | Reason |
|---|---|---|---|
| D1 | Web framework | **Next.js 16 (App Router) + TypeScript** (upgraded from 15 in T2: `@neon/auth` needs Next 16; middleware is now `src/proxy.ts`) | Matches the capstone brief the build is assessed against |
| D2 | AI providers | **Claude** for answers, **Voyage AI** for embeddings | One provider per job; v1 is English only; separate keys and spending limits |
| D3 | File storage | **Vercel Blob, private store**; files served **only** through `GET /api/files/:versionId`. Confirm private access in P1; fallback **Cloudflare R2** | Same platform as hosting; files must stay private; databases are bad at large files (book 3.4) |
| D4 | Hosting region | **Singapore** for both Vercel functions and Neon | Nearest to Malaysia; server and database in the same region (book 2.7) |
| D5 | Sign-in | **Neon Auth** (managed) | We never write password or hashing code ourselves (book 3.7) |
| D6 | Metadata in retrieval | **Yes: metadata header prepended to every chunk before embedding** (section 7.5) | Without it metadata only filters, and the full-vs-minimal comparison (section 13) could show no difference |
| D7 | Larger documents | **No background job in v1.** Upload cap 20 MB; sample records chosen to process within the function time limit | Smaller build; stated as a known limitation in the report |
| D8 | Where tickets live | **`TICKETS.md` beside this file**, at the repo root and in the claude.ai Project. GitHub issues only track status and link to it | One written spec, so tickets cannot drift from the architecture |

---

## 2. System at a glance

```
                ┌──────────────────────────── BROWSER (untrusted) ───────────────────────────┐
                │  Next.js pages: Dashboard · Records · Register · Search · Verify · Eval    │
                └──────────────┬─────────────────────────────────────────────────────────────┘
                               │ HTTPS: forms, questions, file uploads (no secrets, no SQL)
┌──────────────────────────────▼──────────────── OUR SERVER (Vercel functions, Singapore) ───┐
│ Checkpoints on every request: rate limit → sign-in → Zod validation → role + clearance     │
│ check → select only needed fields → safe error (detail to logs)                            │
│                                                                                             │
│  Records module    Ingestion pipeline             Retrieval + answer          Evaluation    │
│  (metadata std)    extract → chunk → header →     embed Q → filtered vector   log + judge   │
│                    embed                          search → LLM → cite-check   + comparison  │
└───┬──────────────────┬───────────────────┬─────────────────────┬───────────────────────────┘
    │ SQL (Drizzle)    │ file bytes        │ passages / question │ numbered passages + question
    ▼                  ▼                   ▼                     ▼
 Neon PostgreSQL   Vercel Blob         Voyage AI            Claude (LLM)
 + pgvector        (private store)     (embeddings)         (answer drafting)
 records, versions,  original PDFs/     returns vectors      returns JSON answer
 chunks+vectors,     DOCX/TXT                                 + cited passage ids
 users, query log
```

**Browser vs server:**

| Runs in the browser | Runs only on the server |
|---|---|
| Forms, layout, showing results, opening the PDF viewer at a page | Metadata validation, completeness check, access and clearance checks |
| | Text extraction, chunking, metadata headers, embedding, vector search |
| | Calling Claude and Voyage (keys never leave the server) |
| | Checking citations, choosing "insufficient evidence", rate limits, logging |

---

## 3. Roles and access

| Role | Can do |
|---|---|
| **Admin** | Invite users, assign role and clearance, see everything. Cannot bypass versioning rules |
| **Records officer** | Register records, edit metadata, upload versions, see completeness, search |
| **Policy officer** | Search, read answers, open cited records **at or below their clearance** |
| **Evaluator** | Everything a policy officer can do, plus read the query log, record judgements and run the comparison |

**Access classification** (MVP uses public or synthetic records only):
`PUBLIC < INTERNAL < RESTRICTED_SYNTHETIC`. The last level exists only to *test* that access control works, using fake documents.

Each user has a `clearance`. A record is visible only when `record.access_classification ≤ user.clearance`. The rule is applied **in the SQL query before vector ranking**, so restricted passages are never retrieved, never sent to the LLM and never cited. Anyone without access gets **404**, never 403 (book 4.5).

| Table | Admin | Records officer | Policy officer | Evaluator |
|---|---|---|---|---|
| records / versions | all | create, edit metadata, add versions | read ≤ clearance | read ≤ clearance |
| chunks | (server only) | (server only) | via answers only | via answers only |
| queries / citations | all | own | **own only** | all (read), judgements (write) |
| users | all | own profile | own profile | own profile |

---

## 4. Pages

| Page | Route | Role | Purpose (brief story) | Ticket |
|---|---|---|---|---|
| Sign in | `/sign-in` | all | Managed sign-in (invited users only) | T2 |
| Dashboard | `/dashboard` | all | Counts by policy area, type and processing status; metadata completeness %; cost; search box | T7 |
| Records list | `/records` | officer+ | Filter by area, type, status; flag incomplete metadata | T3 |
| Register record | `/records/new` | records officer | Metadata form (standard) | T3 |
| Record detail | `/records/[recordId]` | ≤ clearance | Metadata, version history, processing status; upload a new version (records officer) | T4 |
| Evidence search | `/search` | all | Ask a question → answer, citations, excerpts, or "insufficient evidence" | T5, T6 |
| Verification | `/verify/[queryId]` | owner of query, evaluator | Each citation: title, Record ID, version, page/section, passage, link to original at that page | T6 |
| Evaluation | `/evaluation` | evaluator | Query log and comparison results; export CSV for the report (scoring done in the CSV) | T7 |
| Users | `/admin/users` | admin | Invite, role, clearance (**deferred**: users added by seed script) | deferred |

---

## 5. Server routes

All routes check sign-in, role and clearance on the server and validate input with Zod. A GET never changes data.

| Method & route | Who | Does | Codes | Ticket |
|---|---|---|---|---|
| `GET /api/records` | all | List visible records (fields the screen needs only) | 200, 401 | T3 |
| `POST /api/records` | records officer, admin | Create a record with metadata | 201, 400, 401, 403, 409 (duplicate Record ID) | T3 |
| `PATCH /api/records/:id` | records officer, admin | Edit metadata (not file content); rebuilds chunk headers | 200, 400, 404 | T3, T4 |
| `POST /api/records/:id/versions` | records officer | Upload a new version: checksum, store, start processing | 201, 400 (type/size), 404, 409 (same checksum), 429 | T4 |
| `POST /api/versions/:id/process` | records officer | Retry failed processing (**deferred**: re-upload instead) | 202, 404, 409 | deferred |
| `GET /api/files/:versionId` | ≤ clearance | Stream the original file after an access check | 200, 404 | T4 |
| `POST /api/search` | all | Question → filtered vector search → passages only (no LLM) | 200, 400, 429 | T5 |
| `POST /api/ask` | all | Question → retrieval → answer + citations, logged | 200, 400, 429, 503 (AI provider down) | T5 |
| `GET /api/queries/:id` | owner, evaluator | One logged query with citations | 200, 404 | T6 |
| `GET /api/evaluation/queries` | evaluator | Query log (paged), CSV export | 200, 403 | T7 |
| `POST /api/evaluation/judgements` | evaluator | Score relevance and faithfulness (**deferred**: scored in the CSV) | 201, 400 | deferred |
| `POST /api/evaluation/runs` | evaluator | Run the golden set under an index profile (**MVP: a script, not a route**) | 202, 400, 429 | T7 (script) |
| `POST /api/admin/users` / `PATCH` | admin | Invite, set role and clearance | 201/200, 400, 403 | deferred |

---

## 6. Data model (draft schema)

Written in Drizzle `schema.ts`. Changes ship as **generated migration files**, never `drizzle-kit push`.

| Table | Key columns | Rules (constraints) | Migration in |
|---|---|---|---|
| `users` | id, auth_user_id, name, email, role, clearance, created_at | unique email; role and clearance from fixed lists | T1 |
| `records` | id, **record_id** (e.g. `KPM-POL-2026-0001`), title, document_type, policy_area, keywords[], authoring_agency, author, summary, evidence_context, findings, related_decision, date_created, date_approved, status, access_classification, retention_category, metadata_complete, created_by, timestamps | unique record_id; required fields not null; status ∈ {draft, active, superseded, withdrawn}; **searchable only if metadata_complete and status ∈ {active, superseded}** | T1 |
| `record_versions` | id, record_fk, version_label, file_key, file_name, file_format, size_bytes, **sha256**, source_reference, processing_status, processing_error, is_current, uploaded_by, uploaded_at | unique (record, version_label); unique (record, sha256); **append-only: no update of the file or delete once cited**; one is_current per record | T1 |
| `audit_log` | actor_fk, action, entity, entity_id, detail, at | append-only; registrations, uploads, metadata edits, role changes, processing failures | T1 |
| `rate_limit_buckets` | key, window_start, count | counted in the database, never in memory (book 4.4) | T2 |
| `chunks` | id, version_fk, chunk_index, **index_profile** (`full` \| `minimal`), text, **header_text**, page_start, page_end, section_heading, token_count, **embedding vector(N)** | unique (version, chunk_index, index_profile); HNSW index on embedding; N fixed by the embedding model in one place; the app searches `full` only | T4 |
| `queries` | id, user_fk, question, index_profile, status (answered / insufficient / error), answer_text, llm_model, embedding_model, top_similarity, latency_ms, tokens_in, tokens_out, cost_estimate, eval_run_fk (nullable), created_at | the **snapshot of each answer**: never edited after it's written | T5 |
| `query_results` | query_fk, chunk_fk, rank, similarity, sent_to_llm | everything retrieved, cited or not (for retrieval evaluation) | T5 |
| `citations` | query_fk, chunk_fk, **record_version_fk**, page, order | chunk must be in `query_results` for the same query (checked in code) | T5 |
| `judgements` | query_fk, evaluator_fk, relevance (1–5), faithfulness (1–5), traceable (bool), notes | one per evaluator per query | deferred (MVP: scores kept in the exported CSV) |
| `golden_questions` | id, question, expected_record_ids[], answerable (bool), notes | written in P2, **before** any testing | deferred (MVP: a JSON file in the repo) |
| `eval_runs` | id, index_profile, started_by, started_at, finished_at, summary (json) | one row per comparison run | deferred (MVP: queries tagged by profile; results to CSV) |

**Snapshots** (book 3.3): each answer records the exact `record_version` and page it cited. A new version later never changes an old answer's evidence.

**Metadata completeness** is computed by one shared function against the standard's required fields. It feeds the dashboard %, the records list flag and the searchable rule.

---

## 7. Ingestion pipeline (upload → searchable)

1. **Validate** (Zod): allowed type (PDF, DOCX, TXT), **size cap 20 MB**, record exists, user is a records officer.
2. **Checksum** (SHA-256): the same file twice for one record returns 409.
3. **Store** the original in the private Vercel Blob store. The database keeps only the key.
4. **Extract** text: PDF page by page (keeps page numbers); DOCX by heading (section instead of page); TXT as-is.
5. **Chunk and add a metadata header**: about 500–800 tokens with a small overlap; never across a page boundary, so every chunk has a page or section. Each chunk gets a header built by one function from its record's metadata:
   - `full` profile: Record ID, title, document type, policy area, keywords, authoring agency, date approved, summary, evidence context.
   - `minimal` profile (evaluation only): title only.
6. **Embed** header + chunk text with Voyage in batches; store in `chunks.embedding`. The app embeds the `full` profile on upload; the `minimal` profile is embedded only by an evaluation run (T7).
7. **Status**: `pending → processing → ready | failed`. Failures are logged with a reason and can be retried. A version becomes searchable only when `ready` and the record's metadata is complete.
8. **Metadata edits** rebuild the `full` headers and re-embed that record's chunks (the file itself is never touched).

> **v1 limit (D7):** processing runs inside the upload request, within the Vercel function time limit. Sample records are chosen to fit. Larger documents need a background job; that is future work and is stated as a limitation in the report.

---

## 8. Retrieval and answer pipeline (question → cited answer)

1. **Rate limit** (per user, in the database) → **validate** the question (length 5–500 characters).
2. **Embed** the question (Voyage).
3. **Filtered vector search** in one SQL query: `metadata_complete AND status IN (active, superseded) AND classification ≤ user.clearance AND processing_status = ready AND index_profile = 'full'`, top **k = 8** by cosine similarity. Optional filters (policy area, document type, date range) are **deferred** after the MVP. (T5 exposes this step alone as `/api/search`.)
4. **Evidence gate**: if the best similarity is below **threshold τ**, return *"Insufficient evidence in the records"* **without calling the LLM**. This saves cost and avoids guesses. τ is set during evaluation.
5. **Prompt** Claude with numbered passages (each with Record ID, title, version, page) and strict rules: answer only from these passages; cite passage numbers for every claim; if they don't support an answer, set `sufficient: false`. Output is **JSON**: `{ sufficient, answer, citations: [passageNo…] }`.
6. **Citation check (server code, not AI)**: parse the JSON. Every cited passage must be one of the k sent. Drop any that aren't. If no valid citations remain, or `sufficient` is false, the answer becomes **insufficient evidence**.
7. **Log** the query, all retrieved results, citations, models, tokens, cost estimate and latency in one transaction.
8. **Show** the answer with citation chips (title · Record ID · v· page) linking to `/verify/[queryId]`. Superseded versions are labelled as such.

If the AI provider is down, return 503 with a plain message. Never invent an answer.

---

## 9. Security (book 4.4 checklist mapped)

| Checklist item | Where it lives | Ticket |
|---|---|---|
| Explicit access rule on every route; ownership and clearance checks | `lib/auth/guard.ts`; clearance filter inside the retrieval SQL | T2, T5 |
| All input validated with Zod | `lib/validation/*.ts`, one schema per route | every ticket |
| No `sql.raw` with user input | Drizzle query builder + reviewer check | every ticket |
| Rate limits on sign-in, uploads, `/api/search`, `/api/ask`, evaluation runs, counted in the database | `rate_limit_buckets` + `lib/rate-limit.ts` | T2 (helper), T4, T5, T7 (applied) |
| Cookies HttpOnly, Secure, SameSite; Origin check on changes; no GET changes data | Managed sign-in + middleware | T2 |
| No secret in code, repo or `NEXT_PUBLIC_` variables | Server-only env vars; `.gitignore` covers `.env*` | T1 |
| Responses return only the fields the screen needs | Explicit `select` in every query | every ticket |
| Generic user errors with a reference code; detail goes to logs | `lib/errors.ts` | T1 (helper), T2 |
| Sign-in messages don't reveal whether an account exists | Managed sign-in config | T2 |
| Production browser source maps off | Next.js default; checked in review | T8 |
| Only server code touches the database | Connection string is server-only | T1 |

**Project-specific:** no classified, restricted or personal records are uploaded or sent to AI providers. Files are never public; the AI never edits records or metadata.

---

## 10. Cost controls

- A hard spending limit plus email alerts at both Anthropic and Voyage. Separate dev and prod keys. (P1)
- A per-user question limit (e.g. 30 per hour) and upload limit, counted in the database. (T2, T4, T5)
- The evidence gate (8.4) skips the LLM when retrieval is weak. (T5)
- Token use and a cost estimate are logged per query (T5) and **shown on the dashboard (T7) and in evaluation exports (T7)**.
- The `minimal` profile is embedded only during evaluation runs, never on every upload. (T7)

---

## 11. Environments, secrets and deploys

| Environment | App | Database | Keys |
|---|---|---|---|
| Development | local `npm run dev` | Neon **dev branch** (synthetic data) | dev keys; **the only ones the AI agent may see** |
| Preview | Vercel preview per branch, **from ticket 1** | Neon branch, **never production** | preview keys in Vercel |
| Production | Vercel, `main` only, **from ticket 18** | Neon production | prod keys in Vercel only |

- Deploy path: feature branch → preview → smoke test + review by a different model → merge. Until T8, `main` deploys to a non-production Vercel environment; T8 switches on production.
- Migrations: `npm run db:generate` → review the file → rehearse on a Neon branch → I apply to production. Changes are additive first.
- Backups: note the Neon restore window. The restore drill is **deferred** until before any real use.
- **Database set-up (4 Dec 2026):** Neon project `policy-evidence-db` (Singapore, Postgres 17) with branches `main` (production, empty until T8) and `dev` (previews; migration 0000 applied). `DATABASE_URL` is a **sensitive, preview-only** Vercel variable pointing at `dev`. Neon is connected directly (Neon connector), not through the Vercel Marketplace, so per-preview database branches are not automatic: all previews share `dev`.
- **Deployment protection (4 Dec 2026, owner's decision):** Vercel Authentication is **off** for the whole project so the team can open previews. The app's own sign-in (invited users only, sign-up off) and the clearance rules are the protection; data is public or synthetic only. Revisit before any real data or a production launch (T8).
- **Sign-in set-up (T2):** Neon Auth (Managed Better Auth, `@neon/auth`) enabled on the `dev` branch: email + password only, **sign-up disabled**, shared Google sign-in removed, password reset by emailed link (Neon's shared sender), sessions revoked on reset. Trusted origin: the `ticket-2-access` preview alias (each new preview alias must be added). Test users: one per role, linked in `users`; people set their own passwords at `/forgot-password`.
- Required env vars: `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (required in production, set by the owner at T8; on previews, if unset, derived on the server from `DATABASE_URL` so no one handles a secret value), `ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`, `BLOB_READ_WRITE_TOKEN` (or R2 keys if D3 falls back).

---

## 12. Proposed project structure (Next.js)

```
src/
  app/
    (auth)/sign-in/        dashboard/        records/[recordId]/   records/new/
    search/                verify/[queryId]/ evaluation/           admin/users/
    api/  records/ versions/ files/ search/ ask/ queries/ evaluation/ admin/
  lib/
    db/schema.ts  db/client.ts        auth/{server,guard,access,origin}.ts   validation/
    records/metadata-standard.ts      (required fields, completeness)
    ingest/extract.ts chunk.ts header.ts embed.ts
    retrieval/search.ts answer.ts cite-check.ts
    evaluation/run.ts metrics.ts
    rate-limit.ts  errors.ts  storage.ts  log.ts  cost.ts
  components/  RecordForm  SearchBox  AnswerCard  CitationChip  EvidencePanel  StatsTiles
db/migrations/   (generated, committed)
docs/            PROJECT_BRIEF.md
mockups/ design/ scripts/   (existing static screen mockups; kept as design reference)
ARCHITECTURE.md  TICKETS.md  BRIEF.md  AGENTS.md  CLAUDE.md  README.md   (repo root)
tests/           (unit + route tests; golden question set for evaluation)
```

---

## 13. Evaluation design (feeds the capstone report)

- **Golden set** (P2): about 30 questions written **before testing**. Each is tagged with the record(s) that should answer it, plus about 10 questions the collection *cannot* answer. Stored in `golden_questions`.
- **Measures** (from the brief): metadata completeness %, retrieval accuracy (expected record in top-k), relevance (1–5), faithfulness (1–5), traceability (% answers with valid citations), correct refusals (% unanswerable questions marked insufficient), latency and cost per query.
- **Comparison run** (the research claim, T7): the same golden questions over the same documents, run twice:
  - **Full**: chunks embedded with the full metadata header (section 7.5).
  - **Minimal**: chunks embedded with the title-only header.
  Everything else is held constant: same chunks, embedding model, k, τ, prompt and LLM. Each run writes an `eval_runs` row and tags its queries, so results are comparable side by side and exportable as CSV. This shows whether records readiness changes AI retrieval.

---

## 14. Definition of done (every ticket)

1. Does what the ticket says, and you saw it work in the browser (on the preview deploy).
2. Automated tests cover the main path and at least one failure path (including access denied → 404).
3. Inputs validated on the server; clearance and ownership checked.
4. Errors show a helpful message and log the detail privately; no silent `catch {}`.
5. No secrets in code or the browser.
6. Reviewed by a **different model** from the builder; every finding fixed or answered.
7. Small commit(s) with a clear "why" message.
8. If the ticket changed the design, this file is updated in the same commit.

---

## 15. Tickets (MVP: 8 tickets; full cards in `TICKETS.md`)

**Prep (not code):** P1 accounts and spending limits · P2 sample collection and golden questions.

| # | Ticket | Merged from v0.2 | Builds sections |
|---|---|---|---|
| T1 | **Foundation**: skeleton, Neon + Drizzle core tables, error helpers, preview deploy | T1, T2 | 6, 9, 11, 12, 14 |
| T2 | **Access**: sign-in, roles, clearance guard (404 rule), DB rate limits, audit log, seed users | T3, T4 | 3, 4, 6, 9, 10 |
| T3 | **Records standard**: metadata module, completeness, register / edit / list records | T5, T6 | 0, 4, 5, 6 |
| T4 | **Ingestion**: upload version, private Blob, extract, chunk, metadata header, embed, status | T7, T8, T9 | 5, 6, 7 |
| T5 | **Grounded answers**: filtered search (clearance in SQL), gate, Claude, citation check, query log | T10, T11 | 3, 5, 6, 8.1–8.7, 10 |
| T6 | **Search and verification pages** | T12, T13 | 4, 5, 8.8 |
| T7 | **Dashboard and evaluation**: tiles, query log CSV, full vs minimal comparison script | T14, T15, T16 | 4, 10, 13 |
| T8 | **Go-live**: production database, smoke test, spending limits checked | T18 | 9, 10, 11 |

**Deferred after the MVP:** admin users page (users added by seed script), evaluator scoring screen and `judgements` table (scores kept in the CSV), search filters, retry button for failed processing (re-upload instead), `golden_questions` / `eval_runs` tables (JSON file + CSV), backup restore drill.

**Highest risk:** T5 (access leak and unsupported answers). It keeps its full test set, including **three questions the records cannot answer**.

**Review checkpoints with you:** after T2, T4, T6 (demo-ready), T7 (report results).

---

## 16. Open items and known limits

- **Bahasa Malaysia documents:** out of scope for v1 (BRIEF.md). P2 uses English records only. Revisit embedding choice in phase 2.
- **Larger documents:** no background job in v1 (D7). Stated as a limitation in the report.
- **"Related evidence"** on the verification screen: v1 shows other chunks cited or retrieved for the same answer; links between related records are out of scope.
- **Vercel Blob private access:** confirm in P1; fall back to Cloudflare R2 if unavailable (D3).
- **The real first user** (BRIEF.md placeholder) is needed for UAT.

---

## 17. Change log

- **v0.5 (4 Dec 2026):** T3: the records standard is code (`lib/records/metadata-standard.ts`): 16 elements in 7 categories, "needed to save" vs "needed to be complete"; admins may also register/edit records; nobody can classify a record above their own clearance.
- **v0.4 (4 Dec 2026):** T2 design notes: Next.js 15 → 16 (required by `@neon/auth`), middleware → `src/proxy.ts`; Neon Auth set-up and env vars (§11); `audit_log` made append-only by a database trigger (migration 0001).
- **v0.3 (4 Dec 2026):** MVP cut from 18 to 8 tickets by merging; deferred the admin users page, scoring screen, search filters, processing retry, evaluation tables and restore drill (section 15). Ticket references across sections renumbered. Hosting and builds on Vercel (project `policy-evidence-mvp`, Singapore); builds and tests run in a Vercel Sandbox.
- **v0.2 (3 Dec 2026):** D1–D5 decided; added D6 (metadata header in embeddings), D7 (no background job; 20 MB cap), D8 (TICKETS.md as the ticket spec). `audit_log` moved into the first migration. Added `index_profile`, `header_text`, cost estimate, `golden_questions`, `eval_runs`. Added `/api/search` and `/api/evaluation/runs`. Preview deploys from T1. Section 15 replaced with 18 tickets mapped to sections; full cards in TICKETS.md. Docs live at the repo root (existing layout).
- **v0.1 (3 Dec 2026):** first draft.
