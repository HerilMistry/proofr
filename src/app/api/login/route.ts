import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { limited } from "@/lib/api";

const schema = z.object({ password: z.string().min(1).max(256) });

export async function POST(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "login", 5);
  if (rateResponse) return rateResponse;
  if (process.env.NODE_ENV !== "production") return NextResponse.json({ ok: true });
  const configured = process.env.APP_PASSWORD;
  if (!configured) return NextResponse.json({ error: "Set APP_PASSWORD in the deployment environment first." }, { status: 503 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter the workspace password." }, { status: 400 });
  const expected = Buffer.from(configured);
  const provided = Buffer.from(parsed.data.password);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return NextResponse.json({ error: "That password did not match." }, { status: 401 });
  }
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", configured).update(timestamp).digest("base64url");
  const response = NextResponse.json({ ok: true });
  response.cookies.set("reachout_session", `${timestamp}.${signature}`, {
    httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 7 * 24 * 60 * 60
  });
  return response;
}
