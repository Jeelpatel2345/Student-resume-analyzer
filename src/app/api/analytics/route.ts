import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardAnalyticsRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const days = Math.min(365, Math.max(1, Number(searchParams.get("days") || "30")));
    const user = await getCurrentUser();
    const analytics = await getDashboardAnalyticsRepo(user?.id || null, days);
    return NextResponse.json({ success: true, days, ...analytics });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load analytics" }, { status: 500 });
  }
}
