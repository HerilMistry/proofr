# Methodology

## Approach

Reachout keeps the prototype's five-step workflow and moves the state into a
typed Next.js application backed by Prisma. The first implementation priority
was a functioning local vertical slice: edit a background, rank the sample,
review its profile, compose a traceable template, and track outreach. The eight
prototype records remain explicitly unverified because no source URLs were
present. The requested larger corpus and external research were not fabricated
to make the interface look complete.

## Data sourcing

The eight company/founder rows originate in `index.html`. The seed script
preserves those values, leaves absent education/bio fields null, and records
facts with `verified=false` and `sourceUrl=null`. A curator-only JSON/CSV
ingestion script accepts source URLs and does not crawl websites. The proposed
60–100 startup corpus, Wikidata SPARQL lookup, and VC portfolio enrichment are
not included. No LinkedIn data is collected. Public links are rendered per fact
when a curator adds them; unknown sources are called out in the profile.

## Email-finding method

The CLI accepts manually curated public address/source-URL pairs, then checks
DNS MX presence before emitting conventional first.last, first, flast, and
first.l guesses. MX presence is not mailbox verification. The included
20-row fixture uses synthetic names and reserved `.invalid` domains; it is a
pipeline smoke sample, not a founder hit-rate study. SMTP RCPT/random-address
probing was cut rather than contacting third-party mail servers. No paid
verifier is connected. Public, verified, catch-all, and pattern-guess are
distinct confidence ideas; this build only emits manually sourced public
addresses or unverified pattern guesses.

## Matching and personalisation

Ranking is a pure, deterministic weighted rules function: exact shared college
(35), IIT alumni network (15), shared city (15), interest overlap (20 each up
to two), and skill overlap (10 each up to three), capped at 100. Every applied
weight produces an explanation. Matching uses the unverified sample fields and
is presented as a clue, not an endorsement. Embedding similarity using
all-MiniLM-L6-v2 was cut to keep local setup small and avoid model downloads.

Template drafts use the user's self-reported profile and only use a founder or
company fact for personalization if that fact is marked verified and has a
source URL. Since the sample has no verified facts, it produces a restrained
intro and explicitly says no sourced shared fact is available. The optional
Ollama polish route constrains length and rejects tokens outside supplied
facts/template text; this lexical check is imperfect and human review remains
necessary. Sentence-to-source mapping is shown for the generated copy.

## Tools and AI used

The application uses Next.js, TypeScript, React, Tailwind CSS, Prisma, SQLite
locally, PostgreSQL schema for deployment, Zod, Vitest, PDF-Parse, Mammoth,
Nodemailer, and optional local Ollama. Core extraction, scoring, and draft
generation are deterministic. No paid model or external AI service is called.
Ollama is opt-in and was not configured for this build. The interface uses
app-specific Tailwind components rather than shadcn/ui's component presets to
keep the visual language distinctive and the dependency set small.

## Tech stack and architecture

The App Router UI calls typed route handlers for profile persistence,
document extraction, outreach, test-to-self mail, and local Ollama. Prisma
models cover Startup, Founder, Fact, EmailCandidate, User, Profile, and
Outreach. Prisma 7 SQLite through its better-sqlite3 adapter supports local
development; a PostgreSQL driver adapter and parallel PostgreSQL Prisma
schema support a configured hosted database. A
production password gate protects the single-user workspace. API rate
limiting is a simple in-memory per-process guard. GitHub Actions runs lint,
typecheck, unit tests, and a production build.

## Costs

The local application and open-source components have no per-email or model
API charge. SQLite and the synthetic pipeline sample are free. Hosting and a
managed Postgres free tier depend on provider quotas and can change. SMTP,
domain, DNS, and compute costs depend on the user's own setup. No paid verifier
is invoked or priced as a committed integration; vendor quotes must be
re-checked before adoption.

## Limitations and trade-offs

The curated corpus and citations are not present, so the app is not a validated
lead source. The extraction taxonomy is small; it does not infer a complete CV.
No live website enrichment, MX/SMTP mailbox verification, catcher detection,
embedding model, or multi-user account system is implemented. Test-to-self
SMTP and hosted PostgreSQL need environment-specific validation. The sample
email report is synthetic. The optional lexical grounding check cannot prove
semantic entailment, and edited email copy needs human fact-checking.

## Beyond the product

Next steps are to curate 60–100 startup/company records with per-fact primary
source URLs; add a source-review queue and refresh timestamps; implement
consented public-address import with source attribution; evaluate matching
against a human-labeled dataset; add durable distributed rate limiting and
proper multi-user authentication before broader deployment; and run browser,
Postgres, Ollama, and Mailpit validations in configured environments. Any
future email verification should prioritize public role addresses and opt-in
or compliant vendor checks, with explicit rate limits and no founder outreach
without human approval.
