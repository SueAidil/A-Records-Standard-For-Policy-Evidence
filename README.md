# A Records Standard for Policy Evidence: AI-Ready Retrieval

Capstone MVP showing how a structured, AI-ready records standard makes policy evidence
more available, reliable, accessible and traceable through AI-assisted retrieval (RAG).

> **AI readiness begins with records readiness.**

- `BRIEF.md`: one-page brief (purpose, scope, user stories, rules that must never break)
- `ARCHITECTURE.md`: build plan and source of truth (decisions, data model, pipelines, security)
- `TICKETS.md`: the 8 MVP tickets and 2 prep tasks, each mapped to ARCHITECTURE.md sections
- `AGENTS.md`: house rules for the AI coding agent (`CLAUDE.md` points to it)
- `docs/PROJECT_BRIEF.md`: full project brief, including the records standard

Research demonstration only. Not an approved KPM or Government of Malaysia system.
Uses public or synthetic sample records only.

## The app

- `src/`: Next.js app (TypeScript), deployed by the Vercel project `policy-evidence-mvp`
- `db/migrations/`: generated SQL migrations (reviewed and applied by the project owner)
- `tests/`: Vitest tests. Run `npm test`; `npm run build` runs lint, type check and the production build

## Screen mockups

- `mockups/`: 9 clickable static HTML screens (deployable to Vercel; set the project's Root Directory to `mockups`)
- `design/`: the source of those screens from the Claude Design canvas
- `scripts/export_mockups.py`: rebuilds `mockups/` from `design/`
