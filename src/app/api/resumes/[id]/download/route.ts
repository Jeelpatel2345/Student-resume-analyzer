import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getResumeBinaryForUserRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const file = await getResumeBinaryForUserRepo(user.id, context.params.id);
  if (!file) {
    return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  }

  const safeName = file.fileName.replace(/["\r\n]/g, "_");
  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
