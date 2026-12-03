# ARCHITECTURE: Policy Evidence Finder (AI-ready records MVP)

> Draft v0.1, 3 December 2026. Turns `BRIEF.md` into a build plan. Read with `AGENTS.md`.
> Status: **for review**. Nothing here is built yet. Open decisions are in section 1.

---

## 0. Design stance

1. **Records first, AI second.** The records standard is the product; retrieval only proves it works. The AI never sees a record that hasn't passed the standard.
2. **Our server in front of everything.** The browser never touches the database, the file store or an AI provider. Every rule is server code we can read and test.
3. **AI proposes, code checks, a human decides.** The model drafts answers. Server code checks every citation. The officer verifies against the source.
4. **Boring, standard parts.** Plain PostgreSQL, code in our own Git repo, popular libraries the AI writes well.
5. **Nothing that matters lives only in server memory.** Rate limits, processing status and logs are all kept in the database.

---

## 1. Open decisions (to settle before ticket 1)

| # | Decision | Default in this draft | Alternative | Why it matters |
|---|---|---|---|---|
| D1 | Web framework | **Next.js (App Router) + TypeScript**, as in the project brief | The book's Q&A starter repo (TanStack Start) | The starter already has sign-in, pgvector and grounded answers; Next.js matches the brief and is "also fine" in the book |
| D2 | AI providers | **Claude** for answers, **Voyage AI** for embeddings (the book's Q&A setup) | OpenAI for both, as in the original brief | One provider per job; keys and spending limits differ |
| D3 | File storage | Private object storage (e.g. Vercel Blob, Cloudflare R2 or S3), files served **only** through a server route | Store files in PostgreSQL | Databases are bad at large files (book 3.4); files must stay private |
| D4 | Hosting region | Nearest to Malaysia (likely Singapore) for **both** Vercel functions and Neon | Other region | Server and database must sit in the same region (book 2.7) |
| D5 | Sign-in | **Neon Auth** (managed, as in the book) | Auth.js / other managed provider | We never write password or hashing code ourselves (book 3.7) |

---

## 2. System at a glance

```
                ┌──────────────────────────── BROWSER (untrusted) ───────────────────────────┐
                │  Next.js pages: Dashboard · Records · Register · Search · Verify · Eval    │
                └──────────────┬─────────────────────────────────────────────────────────────┘
                               │ HTTPS: forms, questions, file uploads (no secrets, no SQL)
┌──────────────────────────────▼──────────────── OUR SERVER (Vercel functions) ──────────────┐
│ Checkpoints on every request: rate limit → sign-in → Zod validation → role + clearance     │
│ check → select only needed fields → safe error (detail to logs)                            │
│                                                                                             │
│  Records module    Ingestion pipeline           Retrieval + answer          Evaluation      │
│  (metadata std)    extract → chunk → embed      embed Q → filtered vector   log + judge     │
│                                                 search → LLM → cite-check                   │
└───┬──────────────────┬───────────────────┬─────────────────────┬───────────────────────────┘
    │ SQL (Drizzle)    │ file bytes        │ passages / question │ numbered passages + question
    ▼                  ▼                   ▼                     ▼
 Neon PostgreSQL   Private object      Voyage AI            Claude (LLM)
 + pgvector        storage             (embeddings)         (answer drafting)
 records, versions,  original PDFs/     returns vectors      returns JSON answer
 chunks+vectors,     DOCX/TXT                                 + cited passage ids
 users, query log
```

**Browser vs server:**

| Runs in the browser | Runs only on the server |
|---|---|
| Forms, layout, showing results, opening the PDF viewer at a page | Metadata validation, completeness check, access and clearance checks |
| | Text extraction, chunking, embedding, vector search |
| | Calling Claude and Voyage (keys never leave the server) |
| | Checking citations, choosing "insufficient evidence", rate limits, logging |

---

## 3. Roles and access

| Role | Can do |
|---|---|
| **Admin** | Invite users, assign role and clearance, see everything. Cannot bypass versioning rules |
| **Records officer** | Register records, edit metadata, upload versions, see completeness, search |
| **Policy officer** | Search, read answers, open cited records **at or below their clearance** |
| **Evaluator** | Everything a policy officer can do, plus read the query log and record judgements |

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

| Page | Route | Role | Purpose (brief story) |
|---|---|---|---|
| Sign in | `/sign-in` | all | Managed sign-in (invited users only) |
| Dashboard | `/dashboard` | all | Counts by policy area, type and processing status; metadata completeness %; search box |
| Records list | `/records` | officer+ | Filter by area, type, status; flag incomplete metadata |
| Register record | `/records/new` | records officer | Metadata form (standard) + first upload |
| Record detail | `/records/[recordId]` | ≤ clearance | Metadata, version history, processing status; upload a new version (records officer) |
| Evidence search | `/search` | all | Ask a question → answer, citations, excerpts, or "insufficient evidence" |
| Verification | `/verify/[queryId]` | owner of query, evaluator | Each citation: title, Record ID, version, page/section, passage, link to original at that page |
| Evaluation | `/evaluation` | evaluator | Query log, retrieved passages, scores; export CSV for the report |
| Users | `/admin/users` | admin | Invite, role, clearance |

---

## 5. Server routes

All routes check sign-in, role and clearance on the server and validate input with Zod. A GET never changes data.

| Method & route | Who | Does | Codes |
|---|---|---|---|
| `GET /api/records` | all | List visible records (fields the screen needs only) | 200, 401 |
| `POST /api/records` | records officer | Create a record with metadata | 201, 400, 401, 403, 409 (duplicate Record ID) |
| `PATCH /api/records/:id` | records officer | Edit metadata (not file content) | 200, 400, 404 |
| `POST /api/records/:id/versions` | records officer | Upload a new version: checksum, store, start processing | 201, 400 (type/size), 404, 409 (same checksum), 429 |
| `POST /api/versions/:id/process` | records officer | Retry failed processing | 202, 404, 409 |
| `GET /api/files/:versionId` | ≤ clearance | Stream the original file after an access check | 200, 404 |
| `POST /api/ask` | all | Question → retrieval → answer + citations, logged | 200, 400, 429, 503 (AI provider down) |
| `GET /api/queries/:id` | owner, evaluator | One logged query with citations | 200, 404 |
| `GET /api/evaluation/queries` | evaluator | Query log (paged), CSV export | 200, 403 |
| `POST /api/evaluation/judgements` | evaluator | Score relevance and faithfulness | 201, 400 |
| `POST /api/admin/users` / `PATCH` | admin | Invite, set role and clearance | 201/200, 400, 403 |

---

## 6. Data model (draft schema)

Written in Drizzle `schema.ts`. Changes ship as **generated migration files**, never `drizzle-kit push`.

| Table | Key columns | Rules (constraints) |
|---|---|---|
| `users` | id, auth_user_id, name, email, role, clearance, created_at | unique email; role and clearance from fixed lists |
| `records` | id, **record_id** (e.g. `KPM-POL-2026-0001`), title, document_type, policy_area, keywords[], authoring_agency, author, summary, evidence_context, findings, related_decision, date_created, date_approved, status, access_classification, retention_category, metadata_complete, created_by, timestamps | unique record_id; required fields not null; status ∈ {draft, active, superseded, withdrawn}; **searchable only if metadata_complete and status ∈ {active, superseded}** |
| `record_versions` | id, record_fk, version_label, file_key, file_name, file_format, size_bytes, **sha256**, source_reference, processing_status, processing_error, is_current, uploaded_by, uploaded_at | unique (record, version_label); unique (record, sha256); **append-only: no update of the file or delete once cited**; one is_current per record |
| `chunks` | id, version_fk, chunk_index, text, page_start, page_end, section_heading, token_count, **embedding vector(N)** | unique (version, chunk_index); HNSW index on embedding; N fixed by the embedding model in one place |
| `queries` | id, user_fk, question, status (answered / insufficient / error), answer_text, llm_model, embedding_model, top_similarity, latency_ms, tokens_in, tokens_out, created_at | the **snapshot of each answer**: never edited after it's written |
| `query_results` | query_fk, chunk_fk, rank, similarity, sent_to_llm | everything retrieved, cited or not (for retrieval evaluation) |
| `citations` | query_fk, chunk_fk, **record_version_fk**, page, order | chunk must be in `query_results` for the same query (checked in code) |
| `judgements` | query_fk, evaluator_fk, relevance (1–5), faithfulness (1–5), traceable (bool), notes | one per evaluator per query |
| `rate_limit_buckets` | key, window_start, count | counted in the database, never in memory (book 4.4) |
| `audit_log` | actor_fk, action, entity, entity_id, at | registrations, uploads, role changes, processing failures |

**Snapshots** (book 3.3): each answer records the exact `record_version` and page it cited. A new version later never changes an old answer's evidence.

**Metadata completeness** is computed by one shared function against the standard's required fields. It feeds the dashboard % and the searchable rule.

---

## 7. Ingestion pipeline (upload → searchable)

1. **Validate** (Zod): allowed type (PDF, DOCX, TXT), size cap (e.g. 20 MB), record exists, user is a records officer.
2. **Checksum** (SHA-256): the same file twice for one record returns 409.
3. **Store** the original in private object storage. The database keeps only the key.
4. **Extract** text: PDF page by page (keeps page numbers); DOCX by heading (section instead of page); TXT as-is.
5. **Chunk**: about 500–800 tokens with a small overlap; never across a page boundary, so every chunk has a page or section.
6. **Embed** the chunks with Voyage in batches; store them in `chunks.embedding`.
7. **Status**: `pending → processing → ready | failed`. Failures are logged with a reason and can be retried. A version becomes searchable only when `ready` and the record's metadata is complete.

> Vercel functions have time limits. The MVP processes small documents in the upload request. Larger ones need a background step (ticket flagged; see section 12).

---

## 8. Retrieval and answer pipeline (question → cited answer)

1. **Rate limit** (per user, in the database) → **validate** the question (length 5–500 characters).
2. **Embed** the question (Voyage).
3. **Filtered vector search** in one SQL query: `metadata_complete AND status IN (active, superseded) AND classification ≤ user.clearance AND processing_status = ready`, top **k = 8** by cosine similarity. Optional filters: policy area, document type, date range.
4. **Evidence gate**: if the best similarity is below **threshold τ**, return *"Insufficient evidence in the records"* **without calling the LLM**. This saves cost and avoids guesses. τ is set during evaluation.
5. **Prompt** Claude with numbered passages (each with Record ID, title, version, page) and strict rules: answer only from these passages; cite passage numbers for every claim; if they don't support an answer, set `sufficient: false`. Output is **JSON**: `{ sufficient, answer, citations: [passageNo…] }`.
6. **Citation check (server code, not AI)**: parse the JSON. Every cited passage must be one of the k sent. Drop any that aren't. If no valid citations remain, or `sufficient` is false, the answer becomes **insufficient evidence**.
7. **Log** the query, all retrieved results, citations, models, tokens and latency in one transaction.
8. **Show** the answer with citation chips (title · Record ID · v· page) linking to `/verify/[queryId]`. Superseded versions are labelled as such.

If the AI provider is down, return 503 with a plain message. Never invent an answer.

---

## 9. Security (book 4.4 checklist mapped)

| Checklist item | Where it lives |
|---|---|
| Explicit access rule on every route; ownership and clearance checks | `lib/auth/guard.ts`; clearance filter inside the retrieval SQL |
| All input validated with Zod | `lib/validation/*.ts`, one schema per route |
| No `sql.raw` with user input | Drizzle query builder + reviewer check |
| Rate limits on sign-in, uploads, `/api/ask`, counted in the database | `rate_limit_buckets` + `lib/rate-limit.ts` |
| Cookies HttpOnly, Secure, SameSite; Origin check on changes; no GET changes data | Managed sign-in + middleware |
| No secret in code, repo or `NEXT_PUBLIC_` variables | Server-only env vars; `.gitignore` covers `.env*` |
| Responses return only the fields the screen needs | Explicit `select` in every query |
| Generic user errors with a reference code; detail goes to logs | `lib/errors.ts` |
| Sign-in messages don't reveal whether an account exists | Managed sign-in config |
| Production browser source maps off | Next.js default; checked in review |
| Only server code touches the database | Connection string is server-only |

**Project-specific:** no classified, restricted or personal records are uploaded or sent to AI providers. Files are never public; the AI never edits records or metadata.

---

## 10. Cost controls

- A hard spending limit plus email alerts at both Anthropic and Voyage. Separate dev and prod keys.
- A per-user question limit (e.g. 30 per hour) and upload limit, counted in the database.
- The evidence gate (8.4) skips the LLM when retrieval is weak.
- Token use is logged per query, so the dashboard and evaluation report can show cost.

---

## 11. Environments, secrets and deploys

| Environment | App | Database | Keys |
|---|---|---|---|
| Development | local `npm run dev` | Neon **dev branch** (synthetic data) | dev keys; **the only ones the AI agent may see** |
| Preview | Vercel preview per branch | Neon branch, **never production** | preview keys in Vercel |
| Production | Vercel, `main` only | Neon production | prod keys in Vercel only |

- Deploy path: feature branch → preview → smoke test + review by a different model → merge to `main` = production.
- Migrations: `npm run db:generate` → review the file → rehearse on a Neon branch → I apply to production. Changes are additive first.
- Backups: note the Neon restore window; one export restored into an empty database to prove it works.
- Required env vars: `DATABASE_URL`, `ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`, storage key(s), auth config.

---

## 12. Proposed project structure (Next.js)

```
src/
  app/
    (auth)/sign-in/        dashboard/        records/[recordId]/   records/new/
    search/                verify/[queryId]/ evaluation/           admin/users/
    api/  records/ versions/ files/ ask/ queries/ evaluation/ admin/
  lib/
    db/schema.ts  db/client.ts        auth/guard.ts       validation/
    records/metadata-standard.ts      (required fields, completeness)
    ingest/extract.ts chunk.ts embed.ts
    retrieval/search.ts answer.ts cite-check.ts
    rate-limit.ts  errors.ts  storage.ts  log.ts
  components/  RecordForm  SearchBox  AnswerCard  CitationChip  EvidencePanel  StatsTiles
db/migrations/   (generated, committed)
tests/           (unit + route tests; golden question set for evaluation)
```

---

## 13. Evaluation design (feeds the capstone report)

- **Golden set**: about 30 questions written before testing. Each is tagged with the record(s) that should answer it, plus about 10 questions the collection *cannot* answer.
- **Measures** (from the brief): metadata completeness %, retrieval accuracy (expected record in top-k), relevance (1–5), faithfulness (1–5), traceability (% answers with valid citations), correct refusals (% unanswerable questions marked insufficient), latency and cost per query.
- **Comparison run** (the research claim): the same questions over the same documents **with** the full metadata standard vs **minimal** metadata (title only). This shows whether records readiness changes AI retrieval.

---

## 14. Definition of done (every ticket)

1. Does what the ticket says, and you saw it work in the browser.
2. Automated tests cover the main path and at least one failure path (including access denied → 404).
3. Inputs validated on the server; clearance and ownership checked.
4. Errors show a helpful message and log the detail privately; no silent `catch {}`.
5. No secrets in code or the browser.
6. Reviewed by a **different model** from the builder; every finding fixed or answered.
7. Small commit(s) with a clear "why" message.

---

## 15. First tickets (draft order; each leaves the app working)

1. Project skeleton: Next.js + TypeScript + Tailwind + Zod, lint and type check in the build.
2. Neon + Drizzle: `users`, `records`, `record_versions` schema; first generated migration.
3. Sign-in + roles + clearance guard; seed one user per role.
4. Metadata standard module + completeness function (with tests).
5. Register record page + `POST /api/records`.
6. Upload version: checksum, private storage, `record_versions` row.
7. Extraction + chunking with page numbers (PDF, DOCX, TXT).
8. pgvector + embeddings; processing status on the record page.
9. Filtered vector search (clearance in SQL) + rate limit.
10. Answer + citation check + evidence gate + query log.
11. Verification page with the original file at the cited page.
12. Dashboard tiles.
13. Evaluation page + judgements + CSV export.
14. Smoke test checklist + first Vercel deploy.

Tickets 9 and 10 carry the main risks (access leak, unsupported answers). Each needs its own tests, including **three questions the records cannot answer**.

---

## 16. Brief items not yet placed / questions

- **Bahasa Malaysia documents**: if sample records are in BM, the embedding model must handle them well. Check before choosing D2.
- **Larger documents**: a background processing job is needed if samples exceed function time limits.
- **"Related evidence"** on the verification screen: v1 shows other chunks from the same answer; links between related records are out of scope for now.
- **The real first user** (BRIEF.md placeholder) is needed for UAT.
