import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listSavedJobsForUserRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const savedJobs = await listSavedJobsForUserRepo(user.id);
  return NextResponse.json({ success: true, savedJobs });
}
