import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildApplicationsCsv, listApplicationsForUserRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const apps = await listApplicationsForUserRepo(user.id);
  const csv = buildApplicationsCsv(apps);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="canada-job-applications-${new Date().toISOString().slice(0, 10)}.csv"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
