import { afterAll, describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { authenticateUser, registerUser } from "@/lib/auth";
import { parseResumeText } from "@/lib/parser";
import {
  createApplicationForUserRepo,
  createResumeForUserRepo,
  deleteApplicationForUserRepo,
  deleteResumeForUserRepo,
  getResumeForUserRepo,
  listApplicationsForUserRepo,
  listResumesForUserRepo,
  updateApplicationForUserRepo,
} from "@/lib/repositories";
import { loadLocalDb, saveLocalDb } from "@/lib/store";

const testEmails: string[] = [];

afterAll(() => {
  // Clean up test records from local store if running against local store
  const dbPath = path.join(process.cwd(), ".local-store", "db.json");
  if (fs.existsSync(dbPath)) {
    const db = loadLocalDb();
    const removeIds = new Set(db.users.filter((u) => testEmails.includes(u.email)).map((u) => u.id));
    db.users = db.users.filter((u) => !removeIds.has(u.id));
    db.profiles = db.profiles.filter((p) => !removeIds.has(p.userId));
    db.resumes = db.resumes.filter((r) => !removeIds.has(r.userId));
    db.applications = db.applications.filter((a) => !removeIds.has(a.userId));
    db.auditLogs = db.auditLogs.filter((l) => !l.userId || !removeIds.has(l.userId));
    saveLocalDb(db);
  }
});

describe("Authentication, Authorization, Multi-Resume & Application Tracker Integration", () => {
  it("registers users, enforces password auth, isolates resumes across users, and tracks applications with duplicate detection", async () => {
    const emailA = `vitest-a-${Date.now()}@example.ca`;
    const emailB = `vitest-b-${Date.now()}@example.ca`;
    testEmails.push(emailA, emailB);

    const regA = await registerUser({ email: emailA, password: "StrongPassword123!", name: "Alice Test" });
    expect(regA.user).toBeDefined();

    const regB = await registerUser({ email: emailB, password: "StrongPassword123!", name: "Bob Test" });
    expect(regB.user).toBeDefined();

    const badLogin = await authenticateUser({ email: emailA, password: "WrongPassword" });
    expect(badLogin.error).toBeDefined();

    const goodLogin = await authenticateUser({ email: emailA, password: "StrongPassword123!" });
    expect(goodLogin.user?.email).toBe(emailA);

    const userA = regA.user!;
    const userB = regB.user!;

    // Upload multiple resumes for User A
    const parsed1 = parseResumeText("Alice Test\nToronto, ON\nCybersecurity Analyst\nSplunk SIEM Linux");
    const r1 = await createResumeForUserRepo({
      userId: userA.id,
      title: "Cybersecurity Resume",
      categorySlug: "cybersecurity",
      isDefault: true,
      parsed: parsed1,
    });
    const parsed2 = parseResumeText("Alice Test\nToronto, ON\nAI Engineer\nPython PyTorch LLM");
    const r2 = await createResumeForUserRepo({
      userId: userA.id,
      title: "AI/ML Resume",
      categorySlug: "ai-ml",
      isDefault: false,
      parsed: parsed2,
    });

    const listA = await listResumesForUserRepo(userA.id);
    expect(listA).toHaveLength(2);

    // Authorization check: User B cannot access User A's resume
    const unauthorizedFetch = await getResumeForUserRepo(userB.id, r1.id);
    expect(unauthorizedFetch).toBeNull();

    // Application Tracker & Duplicate Detection
    const app1 = await createApplicationForUserRepo(userA.id, {
      jobId: "job-test-1",
      resumeId: r1.id,
      company: "1Password",
      jobTitle: "Security Engineer",
      location: "Toronto, ON, Canada",
      provinceCode: "ON",
      jobUrl: "https://1password.com/careers",
      originalSource: "Ashby ATS",
      status: "APPLIED",
      note: "Submitted tailored cybersecurity resume",
    });
    expect(app1.duplicateWarning).toBe(false);

    const dup = await createApplicationForUserRepo(userA.id, {
      jobId: "job-test-1",
      resumeId: r1.id,
      company: "1Password",
      jobTitle: "Security Engineer",
      location: "Toronto, ON, Canada",
      provinceCode: "ON",
      jobUrl: "https://1password.com/careers",
      originalSource: "Ashby ATS",
    });
    expect(dup.duplicateWarning).toBe(true);

    const updatedApp = await updateApplicationForUserRepo(userA.id, app1.application.id, {
      status: "INTERVIEW",
      note: "Technical interview scheduled",
    });
    expect(updatedApp?.status).toBe("INTERVIEW");
    expect(updatedApp?.notes.length).toBeGreaterThanOrEqual(2);

    const appsB = await listApplicationsForUserRepo(userB.id);
    expect(appsB).toHaveLength(0);

    await deleteApplicationForUserRepo(userA.id, app1.application.id);
    await deleteResumeForUserRepo(userA.id, r1.id);
    await deleteResumeForUserRepo(userA.id, r2.id);
  });
});
