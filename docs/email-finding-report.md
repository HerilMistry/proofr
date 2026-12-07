# Email-finding pipeline report

## Scope and sample

The CLI (`npm run email:sample`) is exercised on 20 **synthetic** fixture
records in `data/email-finding-sample.json`. The fixture uses reserved
`example.invalid` domains and contains no real founder identities. It tests
input handling and confidence labeling only; it is not evidence of real-world
email discovery performance. No SMTP probes, mailbox delivery attempts, or
paid verification calls were made.

## Sample result

| Measure | Result |
| --- | ---: |
| Synthetic records processed | 20 |
| Public sourced addresses | 0 |
| Address-pattern guesses emitted | 0 |
| Addresses labeled verified | 0 |
| Addresses labeled catch-all | 0 |
| Real-founder hit rate | Not measured |

The reserved domains do not provide routable company MX records, so the
pipeline does not emit patterns for this sample. The 0% result is a fixture
outcome, not a production estimate. MX lookup only establishes that a domain
publishes mail exchangers; it cannot verify an individual mailbox.

## Waterfall and confidence

1. **Public source input:** a manually curated email is accepted only with its
   source URL and labeled `public`. This tool does not crawl websites or
   scrape GitHub/LinkedIn.
2. **Pattern generation:** four conventional patterns may be generated only
   when a domain has MX records. These remain `pattern-guess`; the script does
   not verify a mailbox.
3. **SMTP probes / vendor:** SMTP RCPT and randomized catch-all probes were
   intentionally left out. A paid verifier is only a future interface, not a
   working integration. No address is called `verified` or `catch-all`.

## Cost per 1,000 founders

These are order-of-magnitude planning estimates, **not quotes**. Re-check
provider prices, terms, and applicable law before use.

| Approach | Approx. cost / 1,000 founders | What is included |
| --- | ---: | --- |
| DIY curated public contacts + pattern generation + DNS MX | $0 incremental API spend | Existing compute/network costs excluded; low-confidence guesses only |
| Commercial verifier waterfall | $10–$100+ | Broad planning range only; vendor, volume, catch-all handling, and minimum commitments vary |

The app does not connect to a paid verifier. A service price does not guarantee
accuracy, permission to contact, or deliverability. Validate prices directly
with vendors before budgeting.

## Limits

This sample cannot establish public-address hit rates or cost per confirmed
founder mailbox. A real evaluation requires a lawfully collected, sourced,
representative founder sample, manual result review, and a documented
permission/retention policy. SMTP enumeration is not implemented due privacy,
abuse, and reliability concerns.
