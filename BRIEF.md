# BRIEF: Policy Evidence Finder (AI-ready records MVP)

> One page. Full background, records standard and architecture: `docs/PROJECT_BRIEF.md`.

## Purpose
For: <name of the KPM policy officer you will show it to first>, a policy officer who writes policy papers and briefings at the Ministry of Education Malaysia (KPM).
Problem today: evidence sits in scattered folders with inconsistent metadata. Finding the right circular, report or evaluation takes hours, and it is hard to be sure which version is being cited.
Success looks like: the officer asks a question in plain words and, within a minute, gets an answer that cites a Record ID, version and page they can open and check. When the records hold no evidence, the system says so plainly.

## Scope
In (version 1):
- Register a record using the AI-ready metadata standard and upload it (PDF, DOCX, TXT)
- Extract text, split it into chunks and index them for search by meaning
- Ask a question in natural language and get a grounded answer with citations (Record ID, title, version, page or section)
- An "insufficient evidence" reply when the records don't support an answer
- A verification view: original document, metadata, cited passages
- A dashboard: records by policy area and type, processing status, metadata completeness
- Sign-in with roles, and access by classification
- An evaluation log: each question, the passages retrieved, the answer and its citations

Out (not in version 1), with the reason:
- Integration with DDMS/ERMS, because the MVP must prove the standard on its own first; revisit after the capstone evaluation
- Classified, restricted or personal records, because there is no formal authorisation and they must not reach external AI; revisit with KPM data-governance approval
- AI auto-filling metadata, because the standard must first be tested on human-entered metadata; revisit once a completeness baseline is measured
- Bahasa Malaysia / bilingual retrieval, because English first keeps the evaluation clean; revisit in phase 2
- Retention and disposal workflows, because v1 records the retention category only; revisit with the National Archives
- Multi-turn chat, because each answer must trace to one question; revisit after UAT
- Open sign-up or public access, because users are invited officers only
- Policy approval or decisions by AI: never, by design

## Functionality (user stories)
- As a records officer, I can register a document with the standard metadata, so that every record is identifiable and AI-ready.
- As a records officer, I can see which records are missing required metadata, so that I can fix them before they become searchable.
- As a records officer, I can upload a new version of a record, so that answers cite the current version and older ones stay traceable.
- As a policy officer, I can ask a question in plain language, so that I find evidence without knowing keywords or file locations.
- As a policy officer, I can see each answer's Record ID, version and page, so that I can cite it in a policy paper.
- As a policy officer, I can open the original document at the cited passage, so that I can verify the answer myself.
- As a policy officer, I am told when there isn't enough evidence, so that I never cite something unsupported.
- As an evaluator, I can review logged questions, passages and answers, so that I can measure relevance, faithfulness and traceability.
- As an admin, I can invite users and assign roles, so that people only see records their classification allows.

> **MVP note (4 Dec 2026):** two stories are narrowed for the MVP (ARCHITECTURE.md §15). Admins add users and roles through a seed script; the admin page comes after the MVP. Evaluators review logged questions in the app and score relevance and faithfulness in the exported CSV; the scoring screen comes after the MVP.

## Data, money and people
We store: records (metadata), record versions (file, checksum), text chunks and their embeddings, users and roles, questions, answers and citations.
Money: no payments. Every question and every embedding is a paid AI call, kept within a hard spending limit and a per-user rate limit.
Personal data: user accounts only (name, email, role); admins see all accounts. Records are public or synthetic, with no personal data.

## Rules that must never break
- No answer is shown without at least one citation to a registered record (Record ID, version, page/section); otherwise the reply is "insufficient evidence".
- The AI answers only from retrieved records, never from general knowledge.
- A user never sees a record, passage or citation above their access classification.
- A record is not searchable until its required metadata is complete.
- A cited record version is never overwritten or deleted; new versions are added.
- No classified, restricted or personal record is uploaded or sent to an external AI provider.

## Done means
- As a records officer: register a sample circular with full metadata, upload the PDF, and see "processed".
- As a policy officer: ask a question the circular answers, get an answer with Record ID, version and page, and click through to the passage.
- Ask a question outside the collection and get "insufficient evidence", not an invented answer.
- Signed in with a lower role, a restricted record does not appear in search and its address gives "not found".
