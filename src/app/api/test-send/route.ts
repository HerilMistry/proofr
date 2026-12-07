import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { errorResponse, limited } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const sendSchema = z.object({
  founderId: z.string().min(1),
  to: z.string().trim().email().max(254),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10_000)
});

export async function POST(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "test-send", 3);
  if (rateResponse) return rateResponse;
  try {
    const parsed = sendSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Test email details are invalid." }, { status: 400 });
    const profile = await prisma.user.findUnique({ where: { id: "local-user" } });
    if (!profile?.email || parsed.data.to.toLowerCase() !== profile.email.toLowerCase()) {
      return NextResponse.json({ error: "For safety, test mail can only go to the email address saved in your own profile." }, { status: 403 });
    }
    const founder = await prisma.founder.findUnique({ where: { id: parsed.data.founderId } });
    if (!founder) return NextResponse.json({ error: "Founder record not found." }, { status: 404 });
    if (!process.env.SMTP_HOST) {
      return NextResponse.json({ error: "SMTP is not configured. Use the mailto or download fallback instead." }, { status: 503 });
    }
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? "1025"),
      secure: process.env.SMTP_SECURE === "true",
      ...(process.env.SMTP_USER ? {
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" }
      } : {}),
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM ?? "Reachout test <reachout@localhost>",
      to: profile.email,
      subject: parsed.data.subject,
      text: parsed.data.body
    });
    const sentAt = new Date();
    try {
      await prisma.outreach.create({
        data: {
          userId: "local-user",
          founderId: founder.id,
          subject: parsed.data.subject,
          body: parsed.data.body,
          status: "sent (test)",
          sentAt,
          followUpAt: new Date(sentAt.getTime() + 5 * 24 * 60 * 60 * 1000)
        }
      });
    } catch (error) {
      console.error("Test email was sent but tracker logging failed", error);
      return NextResponse.json({
        ok: true,
        to: profile.email,
        trackingWarning: "The test email was sent, but it could not be logged. Avoid sending it again."
      });
    }
    return NextResponse.json({ ok: true, to: profile.email });
  } catch (error) {
    return errorResponse(error);
  }
}
