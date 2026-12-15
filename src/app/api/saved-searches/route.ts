import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  createSavedSearchRepo,
  deleteSavedSearchRepo,
  listSavedSearchesForUserRepo,
} from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const savedSearches = await listSavedSearchesForUserRepo(user.id);
  return NextResponse.json({ success: true, savedSearches });
}

const SaveSearchSchema = z.object({
  name: z.string().min(2).max(100),
  query: z.string().max(200).optional(),
  filters: z.record(z.string(), z.any()).default({}),
  alertsEnabled: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const body = await req.json();
  const parsed = SaveSearchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid saved search payload" }, { status: 400 });
  }

  const created = await createSavedSearchRepo(user.id, parsed.data);
  return NextResponse.json({ success: true, savedSearch: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Search id required" }, { status: 400 });

  const ok = await deleteSavedSearchRepo(user.id, id);
  return NextResponse.json({ success: ok });
}
