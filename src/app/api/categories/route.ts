import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { deleteCategoryRepo, listCategoriesRepo, upsertCategoryRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET() {
  const categories = await listCategoriesRepo();
  return NextResponse.json({ success: true, categories });
}

const CategorySchema = z.object({
  slug: z.string().optional(),
  name: z.string().min(2).max(100),
  description: z.string().max(400).default(""),
  titleKeywords: z.array(z.string()).default([]),
  skillKeywords: z.array(z.string()).default([]),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  // Allow ADMIN (first registered user is automatically ADMIN) or authenticated workspace admin
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin role required to manage categories" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid category payload" }, { status: 400 });
  }

  const category = await upsertCategoryRepo(parsed.data);
  return NextResponse.json({ success: true, category });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ error: "Category slug required" }, { status: 400 });
  }
  const deleted = await deleteCategoryRepo(slug);
  return NextResponse.json({ success: deleted });
}
