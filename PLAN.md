# Reachout implementation plan

## Goal

Turn the existing single-file prototype into a deployable, local-first Next.js
application while preserving its five-step founder outreach workflow and being
explicit about unverified seed data and email safety.

## Build sequence

1. **Scaffold and vertical slice**
   - Add the Next.js App Router, TypeScript, Tailwind, Zod, Prisma/SQLite, and
     Vitest configuration.
   - Port the original eight-company sample as explicitly unverified seed data.
   - Implement all five steps: editable background, explainable ranked people,
     sourced/qualified profile facts, grounded editable email drafts, and
     persistent outreach tracking.
   - Ensure email actions can only address the user's configured own address;
     provide a mailto fallback and no automatic founder sends.
2. **Data and safe integrations**
   - Add profile document extraction for TXT/PDF/DOCX with a taxonomy-first
     fallback, a curated startup ingest pipeline, and a rate-limited optional
     local Ollama polish/extraction interface.
   - Add safe email-pattern generation and DNS MX lookup; keep SMTP probing
     opt-in and verifier integrations as stubs.
3. **Quality and deployment**
   - Add focused unit tests for ranking, grounding, and candidate patterns.
   - Add CI, environment example, Prisma schema/seed, Vercel-compatible setup,
     and honest setup/methodology/email-finding documentation.
   - Run install, lint, typecheck, unit tests, Prisma setup/seed, production
     build, and browser validation where available; fix failures and report
     remaining limits without claiming unrun checks.

## Constraints and acceptance checks

- No paid API keys, LinkedIn scraping, invented sourced facts, or email to a
  founder. The sample dataset stays marked unverified unless each record has a
  real source URL.
- Keep recommendations and email copy tied to explicit facts with visible
  reasons and sentence-level grounding.
- Provide sensible local defaults and a deployable Postgres-compatible schema,
  while disclosing when production database/email credentials are not supplied.
- The final check covers a clean dependency install, code quality/tests/build,
  app startup, and the five-step sample flow to the extent the environment
  supports browser automation.
