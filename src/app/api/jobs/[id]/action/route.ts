import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  getJobByIdRepo,
  markJobExpiredRepo,
  upsertSavedJobRepo,
} from "@/lib/repositories";

const ActionSchema = z.object({
  action: z.enum(["save", "unsave", "interested", "hide", "report_expired"]),
  resumeId: z.string().optional().nullable(),
});

export async function POST(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to save or manage jobs." }, { status: 401 });
  }

  const job = await getJobByIdRepo(context.params.id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const { action, resumeId } = parsed.data;
  if (action === "report_expired") {
    await markJobExpiredRepo(job.id);
    return NextResponse.json({ success: true, isActive: false });
  }

  const flags =
    action === "save"
      ? { isSaved: true, isHidden: false, resumeId }
      : action === "unsave"
      ? { isSaved: false }
      : action === "interested"
      ? { isSaved: true, isInterested: true, isHidden: false, resumeId }
      : { isHidden: true, isSaved: false };

  const saved = await upsertSavedJobRepo(user.id, job, flags);
  return NextResponse.json({ success: true, saved });
}
