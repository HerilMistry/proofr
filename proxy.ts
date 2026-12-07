import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "reachout_session";
const SESSION_AGE = 7 * 24 * 60 * 60;

async function signature(secret: string, timestamp: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signatureBytes = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp));
  return btoa(String.fromCharCode(...new Uint8Array(signatureBytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function loginRedirect(request: NextRequest): NextResponse {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();
  const isApiLogin = request.nextUrl.pathname === "/api/login";
  const isLoginPage = request.nextUrl.pathname === "/login";
  if (!process.env.APP_PASSWORD) {
    if (isLoginPage || isApiLogin) return NextResponse.next();
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Set APP_PASSWORD before using the production deployment." }, { status: 503 });
    }
    return NextResponse.redirect(new URL("/login?setup=required", request.url));
  }
  if (isLoginPage || isApiLogin) return NextResponse.next();

  const token = request.cookies.get(COOKIE_NAME)?.value ?? "";
  const [timestamp, supplied] = token.split(".");
  const seconds = Number(timestamp);
  if (!timestamp || !supplied || !Number.isFinite(seconds) || Date.now() / 1000 - seconds > SESSION_AGE) {
    return request.nextUrl.pathname.startsWith("/api/")
      ? NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
      : loginRedirect(request);
  }
  const expected = await signature(process.env.APP_PASSWORD, timestamp);
  if (supplied !== expected) {
    return request.nextUrl.pathname.startsWith("/api/")
      ? NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
      : loginRedirect(request);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|login).*)"]
};
