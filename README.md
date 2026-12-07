# Reachout

A local-first, single-user workspace for deliberate outreach to Indian startup
founders. It turns the original five-step prototype into a Next.js app with a
SQLite-backed sample dataset, transparent rules-based matching, sourced-fact
labels, grounded template drafts, and an outreach tracker.

## Five-minute local setup

Requirements: Node.js 20.19+ and npm.

```powershell
npm ci
npm run dev
```

The first `npm run dev` creates `.env` from `.env.example` if needed, creates the
local SQLite database, and seeds the eight sample companies. Open
<http://localhost:3000>. All eight company/founder records remain marked
unverified; the original prototype did not include source URLs.

1. Load the sample profile or enter your own background.
2. Review the explainable match scores.
3. Open a founder profile and inspect the missing-source warnings and email
   pattern guesses.
4. Draft, edit, and save an intro. Test delivery is only to the email address
   in your own profile; no founder recipient can be selected.
5. Update statuses and notes in the tracker. Test sends are due for follow-up
   after five days.

Useful commands:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run email:sample
```

## Environment

Copy `.env.example` to `.env` to customize local settings. It contains no real
secrets.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLite URL locally; PostgreSQL connection string for deployment |
| `APP_PASSWORD` | Required for production; single-user password gate |
| `OLLAMA_URL` / `OLLAMA_MODEL` | Optional local Ollama endpoint and model |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Optional test-to-self SMTP configuration |

### Ollama (optional)

Install Ollama locally, then run `ollama pull qwen2.5:3b` and `ollama serve`.
Set `OLLAMA_URL=http://localhost:11434` and `OLLAMA_MODEL=qwen2.5:3b`. Local
extraction assistance and draft polishing are optional; taxonomy extraction
and the standard template work when Ollama is unavailable.
Output over 90 words or containing terms outside the supplied fact vocabulary
is rejected. This lexical check is conservative, not a proof of semantic
truthfulness.

### Mailpit (optional)

Run Mailpit locally (for example with the official Mailpit Docker image) and
configure `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_SECURE=false`, and
`SMTP_FROM=Reachout test <reachout@localhost>`. Mailpit's web UI commonly runs
on port 8025. Use your own address in the profile. Test sends are refused
unless the recipient exactly matches that saved address. Without SMTP, use
the self-addressed `mailto:` or `.eml` download fallback; neither sends mail
automatically.

## Database and deployment

Local development uses Prisma + SQLite in `prisma/dev.db`. The production
PostgreSQL-compatible schema is `prisma/schema.postgres.prisma`. For Vercel,
provision a private PostgreSQL database (Neon/Supabase free tier), configure
`DATABASE_URL` and a long random `APP_PASSWORD`, and deploy with the included
`vercel.json`. Before first use, apply the schema using:

```sh
npx prisma db push --schema prisma/schema.postgres.prisma
npx prisma db seed --schema prisma/schema.postgres.prisma
```

For CI/local SQLite builds use `npm run build`; Vercel uses
`npm run build:postgres`. Set SMTP variables only if test-to-self delivery is
desired. Do not expose this single-user deployment publicly without reviewing
the password, database access, SMTP sender policy, and platform access logs.

### Chrome extension

After deploying the workspace to Vercel, load the unpacked extension from
[`chrome-extension/`](./chrome-extension/README.md) using
`chrome://extensions` with Developer mode enabled. Enter your deployed app URL
in the popup. The extension passes only the active tab's title and URL into a
signed-in Reachout review page; you manually confirm company/founder details
before saving. Captured records remain explicitly unverified. No extension
secret, API credential, or founder outreach is sent.

## Data ingestion

`data/startups-curated.json` is intentionally empty until facts can be
individually sourced. Add 60–100 hand-curated rows using the fields accepted by
`scripts/ingest-startups.ts` and run:

```sh
npm run db:push
npm run db:ingest -- data/startups-curated.json
```

CSV is also supported (`name,city,sector,domain,description,sourceUrl,founders`);
`founders` is a JSON array in its CSV cell. Unknown fields should be omitted.
Rows without a source URL remain unverified. Only ingest information you have
permission to collect; no LinkedIn scraping is included. This repository does
not yet contain the requested curated 60–100-company corpus.

## Known limitations

- The eight original sample companies and founder facts are from the prototype,
  have no attached source URLs, and are not independently validated. They are
  visibly unverified; do not treat them as ready-to-contact leads.
- There is no 60–100-company curated corpus, automatic web/Wikidata/VC
  enrichment, or source verification workflow. The ingestion pipeline accepts
  curator-supplied records only.
- Matching is deterministic and rules-only. The optional local embedding
  similarity model and MiniLM dependency were cut; scores do not imply fit.
- PDF/DOCX extraction uses a small keyword taxonomy. Education/city extraction
  is heuristic and all extracted data must be checked by the user.
- Email candidates are generated guesses unless manually sourced as public.
  DNS MX presence does not verify a mailbox. SMTP RCPT probing was intentionally
  omitted to avoid mailbox enumeration and unreliable/abusive probing; the
  paid-verifier interface is not connected.
- The email-finding sample is synthetic and uses reserved `.invalid` domains;
  it measures pipeline mechanics only, not real-founder email hit rates.
- The Ollama grounding check is a conservative token allowlist. It can reject
  true paraphrases and is not equivalent to human fact-checking.
- The UI uses bespoke Tailwind components rather than the shadcn/ui preset
  library; this was a deliberate visual/dependency trade-off.
- Authentication is one shared password for one private workspace, not
  multi-user identity/access control. Rate limiting is in-memory and per
  process, not distributed.
- The complete local browser flow was exercised against SQLite and the sample
  dataset. Production SMTP delivery, Vercel deployment, external Postgres, and
  Ollama have not been verified without those configured services.

## Safety and privacy

No paid model/API key is required. No founder email is sent from this app.
An SMTP test message may go only to the user's own saved address. Never put
real credentials in source control; `.env*` is ignored except `.env.example`.
