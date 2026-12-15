import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { evaluateResumeJobMatch } from "@/lib/matcher";
import {
  getResumeForUserRepo,
  listResumesForUserRepo,
  searchJobsRepo,
} from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to compute personalized AI job matches." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const resumeId = searchParams.get("resumeId");
  const category = searchParams.get("category") || "ALL";
  const province = searchParams.get("province") || "ALL";

  const resumes = await listResumesForUserRepo(user.id);
  if (resumes.length === 0) {
    return NextResponse.json({
      success: true,
      resume: null,
      resumes: [],
      matches: [],
    });
  }

  const selectedResume = resumeId
    ? (await getResumeForUserRepo(user.id, resumeId)) || resumes[0]
    : resumes.find((r) => r.isDefault) || resumes[0];

  const jobsPage = await searchJobsRepo({
    categories: category !== "ALL" ? [category] : undefined,
    provinces: province !== "ALL" ? [province] : undefined,
    activeOnly: true,
    page: 1,
    pageSize: 100,
    sort: "latest",
  });

  const ranked = jobsPage.items
    .map((job) => ({
      job,
      evaluation: evaluateResumeJobMatch(selectedResume, job),
    }))
    .sort((a, b) => b.evaluation.overallScore - a.evaluation.overallScore)
    .slice(0, 50);

  return NextResponse.json({
    success: true,
    resume: selectedResume,
    resumes,
    matches: ranked,
  });
}
