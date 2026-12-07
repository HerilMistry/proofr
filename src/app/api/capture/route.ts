import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, limited } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const captureSchema = z.object({
  companyName: z.string().trim().min(1).max(160),
  founderName: z.string().trim().min(1).max(120),
  founderTitle: z.string().trim().max(120),
  pageTitle: z.string().trim().min(1).max(300),
  sourceUrl: z.string().trim().url().max(2048).refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === "https:" || protocol === "http:";
    } catch {
      return false;
    }
  })
}).strict();

export async function POST(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "capture-write", 20);
  if (rateResponse) return rateResponse;

  try {
    const parsed = captureSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Capture details are invalid." }, { status: 400 });
    const input = parsed.data;

    const result = await prisma.$transaction(async (transaction) => {
      const startup = await transaction.startup.upsert({
        where: { name: input.companyName },
        update: {},
        create: {
          name: input.companyName,
          verified: false
        }
      });
      const existingFounder = await transaction.founder.findFirst({
        where: { name: input.founderName, startupId: startup.id }
      });
      if (existingFounder) return null;

      const founder = await transaction.founder.create({
        data: {
          name: input.founderName,
          title: input.founderTitle || null,
          startupId: startup.id,
          verified: false
        }
      });
      await transaction.fact.create({
        data: {
          subject: input.founderName,
          predicate: "captured page (unverified)",
          value: input.pageTitle,
          sourceUrl: input.sourceUrl,
          verified: false,
          founderId: founder.id
        }
      });
      return { startupId: startup.id, founderId: founder.id };
    });

    if (!result) {
      return NextResponse.json({ error: "This founder is already listed for that company." }, { status: 409 });
    }
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
