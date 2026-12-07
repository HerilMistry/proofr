import { NextResponse } from "next/server";
import { errorResponse, limited } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function parseList(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export async function GET(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "data-read", 60);
  if (rateResponse) return rateResponse;
  try {
    const [profile, user, startups] = await Promise.all([
      prisma.profile.findUnique({ where: { userId: "local-user" } }),
      prisma.user.findUnique({ where: { id: "local-user" } }),
      prisma.startup.findMany({
        orderBy: { name: "asc" },
        include: {
          facts: { orderBy: { predicate: "asc" } },
          founders: {
            orderBy: { name: "asc" },
            include: {
              facts: { orderBy: { predicate: "asc" } },
              emailCandidates: { orderBy: { pattern: "asc" } }
            }
          }
        }
      })
    ]);
    const outreaches = await prisma.outreach.findMany({
      where: { userId: "local-user" },
      include: { founder: { include: { startup: true } } },
      orderBy: { updatedAt: "desc" }
    });
    const education = profile ? parseList(profile.education) : [];
    return NextResponse.json({
      profile: {
        name: user?.name ?? "",
        email: user?.email ?? "",
        college: education[0] ?? "",
        city: profile?.city ?? "",
        companies: profile ? parseList(profile.companies) : [],
        skills: profile ? parseList(profile.skills) : [],
        interests: profile ? parseList(profile.interests) : []
      },
      authRequired: process.env.NODE_ENV === "production" && Boolean(process.env.APP_PASSWORD),
      founders: startups.flatMap((startup) => startup.founders.map((founder) => ({
        ...founder,
        facts: founder.facts,
        candidates: founder.emailCandidates,
        startup: { ...startup, founders: undefined, facts: startup.facts }
      }))),
      outreaches: outreaches.map((item) => ({
        ...item,
        founderName: item.founder.name,
        startupName: item.founder.startup.name
      }))
    });
  } catch (error) {
    return errorResponse(error);
  }
}
