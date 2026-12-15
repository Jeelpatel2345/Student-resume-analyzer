import { NextRequest, NextResponse } from "next/server";
import { runCanadaJobScan } from "@/lib/scanner";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
    }
  }

  const run = await runCanadaJobScan("cron", { includeJobBank: true });
  return NextResponse.json({ success: true, scanRun: run });
}
