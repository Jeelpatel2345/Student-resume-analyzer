import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  createApplicationForUserRepo,
  listApplicationsForUserRepo,
} from "@/lib/repositories";
import { APPLICATION_STATUSES } from "@/lib/types";
import { recordAuditLog } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "ALL";
  const province = searchParams.get("province") || "ALL";
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  let apps = await listApplicationsForUserRepo(user.id);
  if (status !== "ALL") apps = apps.filter((a) => a.status === status);
  if (province !== "ALL") apps = apps.filter((a) => a.provinceCode === province);
  if (q) {
    apps = apps.filter(
      (a) =>
        a.company.toLowerCase().includes(q) ||
        a.jobTitle.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ success: true, applications: apps });
}

const CreateAppSchema = z.object({
  jobId: z.string().optional().nullable(),
  resumeId: z.string().optional().nullable(),
  company: z.string().min(1).max(160),
  jobTitle: z.string().min(1).max(200),
  location: z.string().min(1).max(160),
  provinceCode: z.string().max(10).optional().nullable(),
  jobUrl: z.string().url(),
  originalSource: z.string().default("Direct ATS"),
  status: z.enum(APPLICATION_STATUSES as unknown as [string, ...string[]]).optional(),
  salary: z.string().optional().nullable(),
  workAuthorization: z.string().optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
  contactInfo: z.string().max(300).optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  interviewDate: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  const parsed = CreateAppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid application input" }, { status: 400 });
  }

  const res = await createApplicationForUserRepo(user.id, parsed.data as any);

  if (!res.duplicateWarning) {
    await recordAuditLog({
      userId: user.id,
      action: "APPLICATION_CREATED",
      entityType: "Application",
      entityId: res.application.id,
      metadata: { company: res.application.company, status: res.application.status },
    });
  }

  return NextResponse.json(
    {
      success: true,
      duplicateWarning: res.duplicateWarning,
      application: res.application,
    },
    { status: res.duplicateWarning ? 200 : 201 }
  );
}
