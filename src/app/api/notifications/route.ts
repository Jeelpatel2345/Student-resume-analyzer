import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listNotificationsForUserRepo, markNotificationsReadRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const notifications = await listNotificationsForUserRepo(user.id);
  return NextResponse.json({ success: true, notifications });
}

export async function PATCH() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  await markNotificationsReadRepo(user.id);
  return NextResponse.json({ success: true });
}
