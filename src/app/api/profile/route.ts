import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, limited } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const profileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.union([z.literal(""), z.string().trim().email().max(254)]),
  college: z.string().trim().max(160),
  city: z.string().trim().max(100),
  companies: z.array(z.string().trim().min(1).max(100)).max(30),
  skills: z.array(z.string().trim().min(1).max(80)).max(50),
  interests: z.array(z.string().trim().min(1).max(80)).max(30)
});

export async function PUT(request: Request): Promise<NextResponse> {
  const rateResponse = limited(request, "profile-write", 15);
  if (rateResponse) return rateResponse;
  try {
    const parsed = profileSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Profile details are invalid.", details: parsed.error.flatten() }, { status: 400 });
    const input = parsed.data;
    await prisma.$transaction([
      prisma.user.update({
        where: { id: "local-user" },
        data: { name: input.name, email: input.email || null }
      }),
      prisma.profile.upsert({
        where: { userId: "local-user" },
        update: {
          education: JSON.stringify(input.college ? [input.college] : []),
          city: input.city || null,
          companies: JSON.stringify(input.companies),
          skills: JSON.stringify(input.skills),
          interests: JSON.stringify(input.interests)
        },
        create: {
          userId: "local-user",
          education: JSON.stringify(input.college ? [input.college] : []),
          city: input.city || null,
          companies: JSON.stringify(input.companies),
          skills: JSON.stringify(input.skills),
          interests: JSON.stringify(input.interests)
        }
      })
    ]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
