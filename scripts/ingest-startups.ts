import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { prisma } from "../src/lib/prisma";

const founderSchema = z.object({
  name: z.string().trim().min(1),
  title: z.string().trim().optional(),
  education: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  sourceUrl: z.string().url().refine((value) => new URL(value).protocol === "https:", "Source URL must use HTTPS.").optional()
});
const startupSchema = z.object({
  name: z.string().trim().min(1),
  city: z.string().trim().optional(),
  sector: z.string().trim().optional(),
  domain: z.string().trim().optional(),
  description: z.string().trim().optional(),
  sourceUrl: z.string().url().refine((value) => new URL(value).protocol === "https:", "Source URL must use HTTPS.").optional(),
  founders: z.array(founderSchema).default([])
});

type CuratedStartup = z.infer<typeof startupSchema>;

function parseCsv(input: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted && character === '"' && input[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') quoted = !quoted;
    else if (!quoted && character === ",") {
      row.push(value.trim());
      value = "";
    } else if (!quoted && (character === "\n" || character === "\r")) {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(value.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = "";
    } else value += character;
  }
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift()?.map((header) => header.trim()) ?? [];
  return rows.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""])));
}

function fromCsv(rows: Array<Record<string, string>>): unknown[] {
  return rows.map((row) => ({
    ...row,
    founders: row.founders ? JSON.parse(row.founders) : []
  }));
}

async function ingest(rows: CuratedStartup[]): Promise<number> {
  for (const record of rows) {
    const sourceUrl = record.sourceUrl ?? null;
    const startup = await prisma.startup.upsert({
      where: { name: record.name },
      update: {
        city: record.city ?? null, sector: record.sector ?? null, domain: record.domain ?? null,
        description: record.description ?? null, sourceUrl, verified: Boolean(sourceUrl)
      },
      create: {
        name: record.name, city: record.city ?? null, sector: record.sector ?? null,
        domain: record.domain ?? null, description: record.description ?? null,
        sourceUrl, verified: Boolean(sourceUrl)
      }
    });
    await prisma.fact.deleteMany({ where: { startupId: startup.id } });
    const startupFacts = [
      ...(record.city ? [{ predicate: "city", value: record.city }] : []),
      ...(record.sector ? [{ predicate: "sector", value: record.sector }] : []),
      ...(record.description ? [{ predicate: "description", value: record.description }] : [])
    ];
    if (startupFacts.length) await prisma.fact.createMany({
      data: startupFacts.map((fact) => ({
        subject: record.name, ...fact, startupId: startup.id,
        sourceUrl, retrievedAt: sourceUrl ? new Date() : null, verified: Boolean(sourceUrl)
      }))
    });
    for (const person of record.founders) {
      const founder = await prisma.founder.upsert({
        where: { name_startupId: { name: person.name, startupId: startup.id } },
        update: {
          title: person.title ?? null, education: person.education ?? null,
          bio: person.bio ?? null, verified: Boolean(person.sourceUrl)
        },
        create: {
          name: person.name, title: person.title ?? null, education: person.education ?? null,
          bio: person.bio ?? null, verified: Boolean(person.sourceUrl), startupId: startup.id
        }
      });
      await prisma.fact.deleteMany({ where: { founderId: founder.id } });
      const personFacts = [
        ...(person.title ? [{ predicate: "title", value: person.title }] : []),
        ...(person.education ? [{ predicate: "education", value: person.education }] : []),
        ...(person.bio ? [{ predicate: "bio", value: person.bio }] : [])
      ];
      if (personFacts.length) await prisma.fact.createMany({
        data: personFacts.map((fact) => ({
          subject: person.name, ...fact, founderId: founder.id,
          sourceUrl: person.sourceUrl ?? null,
          retrievedAt: person.sourceUrl ? new Date() : null,
          verified: Boolean(person.sourceUrl)
        }))
      });
    }
    console.log(`${record.name}: ${sourceUrl ? "source attached" : "unverified; source missing"}`);
  }
  return rows.length;
}

async function main(): Promise<void> {
  const inputPath = process.argv[2] ?? "data/startups-curated.json";
  const content = await readFile(resolve(inputPath), "utf8");
  const raw: unknown = inputPath.toLowerCase().endsWith(".csv")
    ? fromCsv(parseCsv(content))
    : JSON.parse(content);
  const parsed = z.array(startupSchema).safeParse(raw);
  if (!parsed.success) {
    console.error("Input does not match the curated startup schema:", parsed.error.flatten());
    process.exitCode = 1;
    return;
  }
  if (parsed.data.length < 60 || parsed.data.length > 100) {
    throw new Error(`Curated ingestion expects 60–100 startup records; received ${parsed.data.length}.`);
  }
  console.log(`Ingesting ${await ingest(parsed.data)} curated startup records.`);
}

main()
  .catch((error: unknown) => {
    console.error("Startup ingestion failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
