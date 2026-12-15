import { NextRequest, NextResponse } from "next/server";
import { parseResumeBuffer, parseResumeText } from "@/lib/parser";
import { analyzeResume } from "@/lib/analyzer";
import { getCurrentUser } from "@/lib/auth";
import { createResumeForUserRepo, searchJobsRepo } from "@/lib/repositories";
import { evaluateResumeJobMatch } from "@/lib/matcher";
import { validateResumeFile } from "@/lib/storage";
import { ResumeRecord } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    let rawText = "";
    let filename = "";
    let fileBuffer: Buffer | null = null;
    let mimeType = "";

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const textInput = formData.get("text") as string | null;

      if (file && file.size > 0) {
        filename = file.name;
        mimeType = file.type;
        fileBuffer = Buffer.from(await file.arrayBuffer());
        const check = validateResumeFile(fileBuffer, filename, mimeType);
        if (!check.valid) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
        const parsedDoc = await parseResumeBuffer(fileBuffer, mimeType, filename);
        rawText = parsedDoc.rawText;
      } else if (textInput) {
        rawText = textInput;
      }
    } else if (contentType.includes("application/json")) {
      const body = await req.json();
      rawText = body.text || "";
    }

    if (!rawText || rawText.trim().length < 20) {
      return NextResponse.json(
        { error: "Please provide a valid resume file (PDF, DOC, DOCX) or paste resume text." },
        { status: 400 }
      );
    }

    const parsed = parseResumeText(rawText);
    const analysis = analyzeResume(parsed);
    const user = await getCurrentUser();

    let savedResume: ResumeRecord | null = null;
    if (user) {
      savedResume = await createResumeForUserRepo({
        userId: user.id,
        title: filename ? filename.replace(/\.[^.]+$/, "") : `${parsed.targetRole} Resume`,
        fileName: filename || null,
        mimeType: mimeType || null,
        fileBuffer,
        parsed,
      });
    }

    const jobsPage = await searchJobsRepo({ page: 1, pageSize: 40, sort: "latest", activeOnly: true });

    const tempResume: ResumeRecord = savedResume || {
      id: "temp-session",
      userId: "guest",
      title: parsed.targetRole,
      categorySlug: null,
      fileName: filename || null,
      mimeType: mimeType || null,
      fileSizeBytes: null,
      storageKey: null,
      isDefault: true,
      version: 1,
      candidateName: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      location: parsed.location,
      targetRole: parsed.targetRole,
      rawText: parsed.rawText,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      parsedData: {
        fullName: parsed.name,
        email: parsed.email,
        phone: parsed.phone,
        location: parsed.location,
        summary: parsed.summary,
        totalYearsExp: parsed.totalYearsExp,
        skills: parsed.skills,
        technicalSkills: parsed.skills,
        workExperience: parsed.experience,
        education: parsed.education,
        certifications: parsed.certifications,
        projects: parsed.projects,
      },
    };

    const matchedJobs = jobsPage.items
      .map((job) => ({
        ...job,
        matchEvaluation: evaluateResumeJobMatch(tempResume, job),
      }))
      .sort((a, b) => b.matchEvaluation.overallScore - a.matchEvaluation.overallScore);

    return NextResponse.json({
      success: true,
      resumeId: savedResume?.id || "temp-session-id",
      parsed,
      analysis,
      jobs: matchedJobs,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "An unexpected error occurred while analyzing the resume." },
      { status: 500 }
    );
  }
}
