import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { evaluateResumeJobMatch } from "@/lib/matcher";
import {
  getHiddenJobIdsForUserRepo,
  getResumeForUserRepo,
  listResumesForUserRepo,
  searchJobsRepo,
} from "@/lib/repositories";
import { EmploymentTypeValue, JobSearchParams, WorkplaceTypeValue } from "@/lib/types";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function parseCsvParam(val: string | null): string[] {
  if (!val) return [];
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`jobs-search:${ip}`, 120, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Search rate limit exceeded" }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const user = await getCurrentUser();

    const params: JobSearchParams = {
      q: searchParams.get("q") || undefined,
      categories: parseCsvParam(searchParams.get("categories")),
      datePosted: (searchParams.get("datePosted") as JobSearchParams["datePosted"]) || "all",
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
      experienceRanges: parseCsvParam(searchParams.get("experienceRanges")),
      expMinYears: searchParams.get("expMinYears") ? Number(searchParams.get("expMinYears")) : undefined,
      expMaxYears: searchParams.get("expMaxYears") ? Number(searchParams.get("expMaxYears")) : undefined,
      employmentTypes: parseCsvParam(searchParams.get("employmentTypes")) as EmploymentTypeValue[],
      workplaceTypes: parseCsvParam(searchParams.get("workplaceTypes")) as WorkplaceTypeValue[],
      provinces: parseCsvParam(searchParams.get("provinces")),
      city: searchParams.get("city") || undefined,
      remoteCanadaOnly: searchParams.get("remoteCanadaOnly") === "true",
      salaryMin: searchParams.get("salaryMin") ? Number(searchParams.get("salaryMin")) : undefined,
      salaryMax: searchParams.get("salaryMax") ? Number(searchParams.get("salaryMax")) : undefined,
      salaryPeriod: (searchParams.get("salaryPeriod") as JobSearchParams["salaryPeriod"]) || "any",
      includeUndisclosedSalary: searchParams.get("includeUndisclosedSalary") !== "false",
      sponsorshipOnly: searchParams.get("sponsorshipOnly") === "true",
      clearance: searchParams.get("clearance") || undefined,
      education: searchParams.get("education") || undefined,
      companySize: searchParams.get("companySize") || undefined,
      industry: searchParams.get("industry") || undefined,
      easyApplyOnly: searchParams.get("easyApplyOnly") === "true",
      directApplyOnly: searchParams.get("directApplyOnly") === "true",
      activeOnly: searchParams.get("activeOnly") !== "false",
      sourceName: searchParams.get("sourceName") || undefined,
      companyName: searchParams.get("companyName") || undefined,
      sort: (searchParams.get("sort") as JobSearchParams["sort"]) || "latest",
      page: searchParams.get("page") ? Number(searchParams.get("page")) : 1,
      pageSize: searchParams.get("pageSize") ? Number(searchParams.get("pageSize")) : 20,
      resumeId: searchParams.get("resumeId") || undefined,
    };

    const hiddenJobIds = user ? await getHiddenJobIdsForUserRepo(user.id) : undefined;

    // Select active resume for relevance scoring & match badge computation
    let selectedResume = null;
    if (user) {
      if (params.resumeId) {
        selectedResume = await getResumeForUserRepo(user.id, params.resumeId);
      } else {
        const list = await listResumesForUserRepo(user.id);
        selectedResume = list.find((r) => r.isDefault) || list[0] || null;
      }
    }

    const result = await searchJobsRepo(params, { hiddenJobIds });

    // Compute explainable match evaluations on the current page's items (fast, O(pageSize))
    const itemsWithMatch = result.items.map((job) => {
      if (!selectedResume) return { ...job, matchEvaluation: null };
      const evaluation = evaluateResumeJobMatch(selectedResume, job);
      return { ...job, matchEvaluation: evaluation };
    });

    return NextResponse.json({
      success: true,
      country: "Canada",
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
      selectedResumeId: selectedResume?.id || null,
      jobs: itemsWithMatch,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to search jobs" }, { status: 500 });
  }
}
