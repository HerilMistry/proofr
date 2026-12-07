import { NextResponse } from "next/server";

export async function POST(): Promise<NextResponse> {
  const response = NextResponse.json({ ok: true });
  response.cookies.set("reachout_session", "", {
    httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 0
  });
  return response;
}
