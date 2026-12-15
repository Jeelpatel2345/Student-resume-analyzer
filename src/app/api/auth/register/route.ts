import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registerUser, createSessionForUser, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const RegisterSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address").max(160),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`register:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many registration attempts. Please try again shortly." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const res = await registerUser({
      email: parsed.data.email,
      password: parsed.data.password,
      name: parsed.data.name,
      ipAddress: ip,
    });

    if (res.error || !res.user) {
      return NextResponse.json({ error: res.error || "Registration failed" }, { status: 409 });
    }

    const token = await createSessionForUser(res.user.id, {
      userAgent: req.headers.get("user-agent") || undefined,
      ipAddress: ip,
    });
    setSessionCookie(token);

    return NextResponse.json({ success: true, user: res.user }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to register" }, { status: 500 });
  }
}
