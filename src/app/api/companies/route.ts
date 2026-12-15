import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createCompanyRepo, listCompaniesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const province = searchParams.get("province") || "ALL";
    const sector = searchParams.get("sector") || "ALL";
    const q = searchParams.get("q") || "";

    const companies = await listCompaniesRepo({ province, sector, q });
    return NextResponse.json({ success: true, total: companies.length, companies });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list companies" }, { status: 500 });
  }
}

const CreateCompanySchema = z.object({
  name: z.string().min(2).max(120),
  website: z.string().url().optional().or(z.literal("")),
  careersUrl: z.string().url(),
  industry: z.string().max(100).optional(),
  sector: z.string().max(100).optional(),
  headquarters: z.string().max(100).optional(),
  provinceCode: z.string().max(4).optional(),
  atsProvider: z.string().max(40).optional(),
  atsSlug: z.string().max(80).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = CreateCompanySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid company data" }, { status: 400 });
  }

  const created = await createCompanyRepo(parsed.data);
  return NextResponse.json({ success: true, company: created }, { status: 201 });
}
