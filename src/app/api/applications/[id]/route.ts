import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  deleteApplicationForUserRepo,
  updateApplicationForUserRepo,
} from "@/lib/repositories";
import { APPLICATION_STATUSES, ApplicationStatusValue } from "@/lib/types";

const PatchAppSchema = z.object({
  status: z.enum(APPLICATION_STATUSES as unknown as [string, ...string[]]).optional(),
  resumeId: z.string().optional().nullable(),
  contactInfo: z.string().max(300).optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  interviewDate: z.string().optional().nullable(),
  applicationDate: z.string().optional().nullable(),
  note: z.string().max(2000).optional(),
});

export async function PATCH(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  const parsed = PatchAppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const updated = await updateApplicationForUserRepo(user.id, context.params.id, {
    ...parsed.data,
    status: parsed.data.status as ApplicationStatusValue | undefined,
  });

  if (!updated) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  return NextResponse.json({ success: true, application: updated });
}

export async function DELETE(_req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const deleted = await deleteApplicationForUserRepo(user.id, context.params.id);
  if (!deleted) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
