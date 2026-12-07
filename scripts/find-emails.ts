import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Resolver } from "node:dns/promises";
import { z } from "zod";
import { generateEmailPatterns } from "../src/lib/domain";

const publicEmailSchema = z.object({
  address: z.string().email(),
  sourceUrl: z.string().url().refine((value) => new URL(value).protocol === "https:", "Source URL must use HTTPS.")
});
const founderSchema = z.object({
  name: z.string().min(1),
  domain: z.string().min(1),
  publicEmails: z.array(publicEmailSchema).default([])
});

async function hasMx(domain: string): Promise<boolean> {
  const resolver = new Resolver();
  const timeout = setTimeout(() => resolver.cancel(), 3_000);
  try {
    return (await resolver.resolveMx(domain)).length > 0;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function run(): Promise<void> {
  const inputPath = process.argv[2] ?? "data/email-finding-sample.json";
  const raw: unknown = JSON.parse(await readFile(resolve(inputPath), "utf8"));
  const parsed = z.array(founderSchema).safeParse(raw);
  if (!parsed.success) throw new Error(`Invalid founder input: ${JSON.stringify(parsed.error.flatten())}`);
  const results = [];
  for (const founder of parsed.data) {
    const publicCandidates = founder.publicEmails.map(({ address, sourceUrl }) => ({
      address, confidence: "public", method: "manually sourced public address", sourceUrl
    }));
    const mx = await hasMx(founder.domain);
    const generated = publicCandidates.length || !mx
      ? []
      : generateEmailPatterns(founder.name, founder.domain).map(({ address, pattern }) => ({
        address, confidence: "pattern-guess", method: `${pattern}; domain MX exists but address is not verified`, sourceUrl: null
      }));
    results.push({
      founder: founder.name,
      mx,
      candidates: publicCandidates.length ? publicCandidates : generated
    });
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  const totals = results.reduce((summary, item) => {
    summary.founders += 1;
    summary.withPublic += item.candidates.some((candidate) => candidate.confidence === "public") ? 1 : 0;
    summary.patternGuesses += item.candidates.filter((candidate) => candidate.confidence === "pattern-guess").length;
    summary.mxDomains += item.mx ? 1 : 0;
    return summary;
  }, { founders: 0, withPublic: 0, patternGuesses: 0, mxDomains: 0 });
  console.log(JSON.stringify({ totals, results }, null, 2));
  console.log("SMTP RCPT probing is intentionally not implemented; MX presence does not verify a mailbox.");
}

run().catch((error: unknown) => {
  console.error("Email candidate pipeline failed", error);
  process.exitCode = 1;
});
