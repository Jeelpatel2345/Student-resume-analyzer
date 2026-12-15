import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserProfileRepo, updateUserProfileRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null, profile: null });
  }
  const profile = await getUserProfileRepo(user.id);
  return NextResponse.json({ authenticated: true, user, profile });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const body = await req.json();
  const updated = await updateUserProfileRepo(user.id, {
    headline: body.headline ?? undefined,
    phone: body.phone ?? undefined,
    city: body.city ?? undefined,
    provinceCode: body.provinceCode ?? undefined,
    workAuthorization: body.workAuthorization ?? undefined,
    yearsExperience: typeof body.yearsExperience === "number" ? body.yearsExperience : undefined,
    linkedinUrl: body.linkedinUrl ?? undefined,
    githubUrl: body.githubUrl ?? undefined,
    portfolioUrl: body.portfolioUrl ?? undefined,
    preferredProvinces: Array.isArray(body.preferredProvinces) ? body.preferredProvinces : undefined,
    preferredCategories: Array.isArray(body.preferredCategories) ? body.preferredCategories : undefined,
    preferredWorkTypes: Array.isArray(body.preferredWorkTypes) ? body.preferredWorkTypes : undefined,
    minSalaryCad: typeof body.minSalaryCad === "number" ? body.minSalaryCad : undefined,
    emailAlerts: typeof body.emailAlerts === "boolean" ? body.emailAlerts : undefined,
    scanDigestFrequency: body.scanDigestFrequency ?? undefined,
  });
  return NextResponse.json({ success: true, profile: updated });
}
