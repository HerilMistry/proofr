import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, limited } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  founderId: z.string().min(1),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10_000)
}).strict();
const updateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["drafted", "replied", "follow-up", "closed"]).optional(),
  notes: z.string().max(3_000).optional(),
  subject: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(10_000).optional()
}).strict();

export async function POST(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "outreach-write", 20);
  if (rateResponse) return rateResponse;
  try {
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Outreach details are invalid." }, { status: 400 });
    const input = parsed.data;
    const founder = await prisma.founder.findUnique({ where: { id: input.founderId } });
    if (!founder) return NextResponse.json({ error: "Founder record not found." }, { status: 404 });
    const outreach = await prisma.outreach.create({
      data: {
        userId: "local-user",
        founderId: founder.id,
        subject: input.subject,
        body: input.body,
        status: "drafted"
      }
    });
    return NextResponse.json({ outreach }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "outreach-write", 20);
  if (rateResponse) return rateResponse;
  try {
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Outreach update is invalid." }, { status: 400 });
    const { id, ...data } = parsed.data;
    const existing = await prisma.outreach.findFirst({ where: { id, userId: "local-user" } });
    if (!existing) return NextResponse.json({ error: "Outreach record not found." }, { status: 404 });
    const updated = await prisma.outreach.update({
      where: { id },
      data
    });
    return NextResponse.json({ outreach: updated });
  } catch (error) {
    return errorResponse(error);
  }
}
