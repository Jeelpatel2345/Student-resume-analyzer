import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma, isPostgresAvailable } from "./prisma";
import { loadLocalDb, saveLocalDb, recordAuditLog } from "./store";
import { SafeUser } from "./types";

const SESSION_COOKIE_NAME = "np_ca_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || "dev-only-insecure-secret-set-AUTH_SECRET-in-prod";
}

function hashToken(rawToken: string): string {
  return crypto.createHmac("sha256", getAuthSecret()).update(rawToken).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string;
  ipAddress?: string;
}): Promise<{ user?: SafeUser; error?: string }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();

  if (!email || !name || input.password.length < 8) {
    return { error: "Name, valid email, and password (min 8 chars) are required." };
  }

  const passwordHash = await hashPassword(input.password);

  if (await isPostgresAvailable()) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return { error: "An account with this email already exists." };

    const totalUsers = await prisma.user.count();
    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: totalUsers === 0 ? "ADMIN" : "USER",
        profile: { create: {} },
        preferences: { create: {} },
      },
    });

    await recordAuditLog({
      userId: user.id,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user.id,
      ipAddress: input.ipAddress,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
    };
  }

  const db = loadLocalDb();
  if (db.users.some((u) => u.email === email)) {
    return { error: "An account with this email already exists." };
  }

  const newUser = {
    id: crypto.randomUUID(),
    email,
    name,
    passwordHash,
    role: (db.users.length === 0 ? "ADMIN" : "USER") as "USER" | "ADMIN",
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  db.profiles.push({
    userId: newUser.id,
    headline: null,
    phone: null,
    city: null,
    provinceCode: null,
    workAuthorization: null,
    yearsExperience: null,
    linkedinUrl: null,
    githubUrl: null,
    portfolioUrl: null,
    preferredProvinces: [],
    preferredCategories: [],
    preferredWorkTypes: [],
    minSalaryCad: null,
    emailAlerts: false,
    scanDigestFrequency: "daily",
  });
  saveLocalDb(db);

  await recordAuditLog({
    userId: newUser.id,
    action: "USER_REGISTERED",
    entityType: "User",
    entityId: newUser.id,
    ipAddress: input.ipAddress,
  });

  const { passwordHash: _, ...safe } = newUser;
  return { user: safe };
}

export async function authenticateUser(input: {
  email: string;
  password: string;
}): Promise<{ user?: SafeUser; error?: string }> {
  const email = input.email.trim().toLowerCase();

  if (await isPostgresAvailable()) {
    const found = await prisma.user.findUnique({ where: { email } });
    if (!found || !(await verifyPassword(input.password, found.passwordHash))) {
      return { error: "Invalid email or password." };
    }
    return {
      user: {
        id: found.id,
        email: found.email,
        name: found.name,
        role: found.role,
        createdAt: found.createdAt.toISOString(),
      },
    };
  }

  const db = loadLocalDb();
  const found = db.users.find((u) => u.email === email);
  if (!found || !(await verifyPassword(input.password, found.passwordHash))) {
    return { error: "Invalid email or password." };
  }
  const { passwordHash: _, ...safe } = found;
  return { user: safe };
}

export async function createSessionForUser(
  userId: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  if (await isPostgresAvailable()) {
    await prisma.session.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
        userAgent: meta?.userAgent || null,
        ipAddress: meta?.ipAddress || null,
      },
    });
  } else {
    const db = loadLocalDb();
    db.sessions.push({
      id: crypto.randomUUID(),
      userId,
      tokenHash,
      expiresAt: expiresAt.toISOString(),
      userAgent: meta?.userAgent || null,
      ipAddress: meta?.ipAddress || null,
      createdAt: new Date().toISOString(),
    });
    saveLocalDb(db);
  }

  return rawToken;
}

export function setSessionCookie(rawToken: string) {
  const store = cookies();
  store.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie() {
  const store = cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(explicitToken?: string): Promise<SafeUser | null> {
  let rawToken = explicitToken;
  if (!rawToken) {
    try {
      rawToken = cookies().get(SESSION_COOKIE_NAME)?.value;
    } catch {
      return null;
    }
  }
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const now = Date.now();

  if (await isPostgresAvailable()) {
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!session || session.expiresAt.getTime() <= now) {
      return null;
    }
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      createdAt: session.user.createdAt.toISOString(),
    };
  }

  const db = loadLocalDb();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session || Date.parse(session.expiresAt) <= now) {
    return null;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  const { passwordHash: _, ...safe } = user;
  return safe;
}

export async function destroyCurrentSession(): Promise<void> {
  let rawToken: string | undefined;
  try {
    rawToken = cookies().get(SESSION_COOKIE_NAME)?.value;
  } catch {
    return;
  }
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);

  if (await isPostgresAvailable()) {
    await prisma.session.deleteMany({ where: { tokenHash } });
  } else {
    const db = loadLocalDb();
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    saveLocalDb(db);
  }
  clearSessionCookie();
}
