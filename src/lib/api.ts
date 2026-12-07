import { NextResponse } from "next/server";
import { rateLimit, requestKey } from "@/lib/rate-limit";

export function limited(request: Request, namespace: string, limit = 30): NextResponse | null {
  if (rateLimit(requestKey(request, namespace), limit)) return null;
  return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
}

export function errorResponse(error: unknown): NextResponse {
  console.error("API request failed", error);
  return NextResponse.json({ error: "The request could not be completed. Check the server logs for details." }, { status: 500 });
}
