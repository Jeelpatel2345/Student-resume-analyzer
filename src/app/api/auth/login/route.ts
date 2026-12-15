import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateUser, createSessionForUser, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { recordAuditLog } from "@/lib/store";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`login:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many login attempts. Please wait a minute." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email and password are required." }, { status: 400 });
    }

    const res = await authenticateUser(parsed.data);
    if (res.error || !res.user) {
      return NextResponse.json({ error: res.error || "Invalid credentials" }, { status: 401 });
    }

    const token = await createSessionForUser(res.user.id, {
      userAgent: req.headers.get("user-agent") || undefined,
      ipAddress: ip,
    });
    setSessionCookie(token);

    await recordAuditLog({
      userId: res.user.id,
      action: "USER_LOGIN",
      entityType: "User",
      entityId: res.user.id,
      ipAddress: ip,
    });

    return NextResponse.json({ success: true, user: res.user });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Login failed" }, { status: 500 });
  }
}
