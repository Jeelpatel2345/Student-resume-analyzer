import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  deleteResumeForUserRepo,
  getResumeForUserRepo,
  updateResumeForUserRepo,
} from "@/lib/repositories";
import { recordAuditLog } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const resume = await getResumeForUserRepo(user.id, context.params.id);
  if (!resume) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

  return NextResponse.json({ success: true, resume });
}

export async function PATCH(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  const updated = await updateResumeForUserRepo(user.id, context.params.id, {
    title: typeof body.title === "string" ? body.title.slice(0, 120) : undefined,
    categorySlug: body.categorySlug !== undefined ? body.categorySlug : undefined,
    isDefault: typeof body.isDefault === "boolean" ? body.isDefault : undefined,
    parsedData: body.parsedData && typeof body.parsedData === "object" ? body.parsedData : undefined,
  });

  if (!updated) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

  await recordAuditLog({
    userId: user.id,
    action: "RESUME_UPDATED",
    entityType: "Resume",
    entityId: updated.id,
  });

  return NextResponse.json({ success: true, resume: updated });
}

export async function DELETE(_req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const deleted = await deleteResumeForUserRepo(user.id, context.params.id);
  if (!deleted) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

  await recordAuditLog({
    userId: user.id,
    action: "RESUME_DELETED",
    entityType: "Resume",
    entityId: context.params.id,
  });

  return NextResponse.json({ success: true });
}
