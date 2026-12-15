import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { parseResumeBuffer, parseResumeText } from "@/lib/parser";
import { validateResumeFile } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createResumeForUserRepo, listResumesForUserRepo } from "@/lib/repositories";
import { recordAuditLog } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const resumes = await listResumesForUserRepo(user.id);
  return NextResponse.json({ success: true, resumes });
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to upload resumes." }, { status: 401 });
    }

    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`resume-upload:${user.id}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Upload rate limit exceeded." }, { status: 429 });
    }

    const contentType = req.headers.get("content-type") || "";
    let fileBuffer: Buffer | null = null;
    let fileName: string | null = null;
    let mimeType: string | null = null;
    let title = "My Resume";
    let categorySlug: string | null = null;
    let isDefault = false;
    let parsed;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const textInput = formData.get("text") as string | null;
      title = (formData.get("title") as string) || file?.name?.replace(/\.[^.]+$/, "") || "Uploaded Resume";
      categorySlug = ((formData.get("categorySlug") as string) || "").trim() || null;
      isDefault = formData.get("isDefault") === "true";

      if (file && file.size > 0) {
        fileName = file.name;
        mimeType = file.type;
        fileBuffer = Buffer.from(await file.arrayBuffer());

        const check = validateResumeFile(fileBuffer, fileName, mimeType);
        if (!check.valid) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }

        parsed = await parseResumeBuffer(fileBuffer, mimeType, fileName);
      } else if (textInput && textInput.trim().length >= 30) {
        parsed = parseResumeText(textInput);
      } else {
        return NextResponse.json(
          { error: "Please upload a PDF, DOC, or DOCX resume (or paste resume text)." },
          { status: 400 }
        );
      }
    } else {
      const body = await req.json();
      title = body.title || "Resume";
      categorySlug = body.categorySlug || null;
      isDefault = Boolean(body.isDefault);
      if (!body.text || String(body.text).trim().length < 30) {
        return NextResponse.json({ error: "Resume text must be at least 30 characters." }, { status: 400 });
      }
      parsed = parseResumeText(String(body.text));
    }

    const created = await createResumeForUserRepo({
      userId: user.id,
      title: title.slice(0, 120),
      categorySlug,
      fileName,
      mimeType,
      fileBuffer,
      isDefault,
      parsed,
    });

    await recordAuditLog({
      userId: user.id,
      action: "RESUME_UPLOADED",
      entityType: "Resume",
      entityId: created.id,
      metadata: { title: created.title, categorySlug: created.categorySlug },
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, resume: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to upload resume" }, { status: 500 });
  }
}
