import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getScanStatusAndConnectorsRepo } from "@/lib/repositories";
import { runCanadaJobScan } from "@/lib/scanner";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const data = await getScanStatusAndConnectorsRepo();
  return NextResponse.json({ success: true, ...data });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to trigger a manual job discovery scan." }, { status: 401 });
  }

  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`manual-scan:${user.id}`, 4, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Please wait a minute before triggering another full scan." }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const includeJobBank = body.includeJobBank !== false;
  const run = await runCanadaJobScan("manual", { includeJobBank });

  return NextResponse.json({ success: true, scanRun: run });
}
