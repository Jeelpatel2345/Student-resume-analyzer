import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { evaluateResumeJobMatch, recommendBestResumeForJob } from "@/lib/matcher";
import { getJobByIdRepo, listResumesForUserRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, context: { params: { id: string } }) {
  try {
    const job = await getJobByIdRepo(context.params.id);
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const resumeId = searchParams.get("resumeId");
    const user = await getCurrentUser();

    let matchEvaluation = null;
    let recommendedResumeId = null;
    let recommendedResumeTitle = null;

    if (user) {
      const resumes = await listResumesForUserRepo(user.id);
      if (resumes.length > 0) {
        const targetResume = resumeId
          ? resumes.find((r) => r.id === resumeId) || resumes[0]
          : resumes.find((r) => r.isDefault) || resumes[0];
        matchEvaluation = evaluateResumeJobMatch(targetResume, job);
        const rec = recommendBestResumeForJob(resumes, job);
        recommendedResumeId = rec.resume?.id || null;
        recommendedResumeTitle = rec.resume?.title || null;
      }
    }

    return NextResponse.json({
      success: true,
      job,
      matchEvaluation,
      recommendedResumeId,
      recommendedResumeTitle,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load job details" }, { status: 500 });
  }
}
