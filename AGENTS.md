# House rules for the Policy Evidence MVP

- Read BRIEF.md first; anything listed as Out stays out. Discuss the approach and wait for my OK before writing code, and explain each change in plain English before committing.
- ARCHITECTURE.md is the source of truth and TICKETS.md is derived from it. Work one ticket at a time. If a ticket changes the design, update ARCHITECTURE.md (and the ticket card) in the same commit and say so.
- Answers come only from retrieved records. Every answer cites Record ID, version and page/section; if the evidence is insufficient, say so. Never fill gaps from general knowledge.
- Access is checked on the server on every query: a user only gets records, passages and citations at or below their access classification. Anything else returns 404.
- Use only public or synthetic sample records. Never upload or send classified, restricted or personal records to any external AI provider.
- All database access and every AI or embedding call happen on the server. Secrets live only in server environment variables: never in code, the repo, a browser-exposed variable (NEXT_PUBLIC_ / VITE_) or a chat.
- Record versions are append-only: never overwrite or delete a version an answer has cited.
- Never run migrations, deletes or a schema push on production or a branch of it. Generate migration files and propose them; I approve and run them.
- Rate-limit questions and uploads per user, counted in the database. Every caught error is logged: no silent failures.
