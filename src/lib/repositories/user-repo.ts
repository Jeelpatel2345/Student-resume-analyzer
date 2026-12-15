import crypto from "crypto";
import { prisma, isPostgresAvailable } from "../prisma";
import { loadLocalDb, saveLocalDb, LocalSavedSearch, LocalUserProfile, LocalNotification } from "../store";
import { savePrivateResumeFile, deletePrivateResumeFile, readPrivateResumeFile } from "../storage";
import { ParsedResume } from "../parser";
import { ApplicationRecord, ApplicationStatusValue, JobRecord, ResumeRecord } from "../types";
import { safeParseArray, getJobByIdRepo, ensureJobsBootstrapped } from "./jobs-repo";
import { CANADIAN_PROVINCES } from "../canada";

// ===================== RESUMES =====================

function mapPrismaResume(r: any): ResumeRecord {
  const pd = r.parsedData;
  return {
    id: r.id,
    userId: r.userId || "",
    title: r.title,
    categorySlug: r.categorySlug,
    fileName: r.fileName,
    mimeType: r.mimeType,
    fileSizeBytes: r.fileSizeBytes,
    storageKey: r.storageKey,
    isDefault: r.isDefault,
    version: r.version,
    candidateName: r.candidateName,
    email: r.email,
    phone: r.phone,
    location: r.location,
    targetRole: r.targetRole,
    rawText: r.rawText,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
    parsedData: {
      fullName: pd?.fullName ?? r.candidateName,
      email: pd?.email ?? r.email,
      phone: pd?.phone ?? r.phone,
      location: pd?.location ?? r.location,
      summary: pd?.summary ?? null,
      totalYearsExp: pd?.totalYearsExp ?? null,
      skills: safeParseArray(pd?.skills),
      technicalSkills: safeParseArray(pd?.technicalSkills),
      workExperience: safeParseJson(pd?.workExperience, []),
      education: safeParseJson(pd?.education, []),
      certifications: safeParseArray(pd?.certifications),
      projects: safeParseJson(pd?.projects, []),
    },
  };
}

function safeParseJson<T>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

export async function listResumesForUserRepo(userId: string): Promise<ResumeRecord[]> {
  if (await isPostgresAvailable()) {
    const rows = await prisma.resume.findMany({
      where: { userId },
      include: { parsedData: true },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return rows.map(mapPrismaResume);
  }
  const db = loadLocalDb();
  return db.resumes
    .filter((r) => r.userId === userId)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function getResumeForUserRepo(userId: string, resumeId: string): Promise<ResumeRecord | null> {
  if (await isPostgresAvailable()) {
    const row = await prisma.resume.findFirst({
      where: { id: resumeId, userId },
      include: { parsedData: true },
    });
    return row ? mapPrismaResume(row) : null;
  }
  const db = loadLocalDb();
  return db.resumes.find((r) => r.id === resumeId && r.userId === userId) || null;
}

export async function createResumeForUserRepo(input: {
  userId: string;
  title: string;
  categorySlug?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileBuffer?: Buffer | null;
  isDefault?: boolean;
  parsed: ParsedResume;
}): Promise<ResumeRecord> {
  const storageKey = input.fileBuffer && input.fileName
    ? await savePrivateResumeFile(input.userId, input.fileName, input.fileBuffer)
    : null;

  const techSkills = Array.from(
    new Set([
      ...input.parsed.categorizedSkills.aiMl,
      ...input.parsed.categorizedSkills.cybersecurity,
      ...input.parsed.categorizedSkills.cloudDevops,
      ...input.parsed.categorizedSkills.frontend,
      ...input.parsed.categorizedSkills.backend,
      ...input.parsed.categorizedSkills.database,
      ...input.parsed.categorizedSkills.networkingIt,
    ])
  );

  if (await isPostgresAvailable()) {
    const existingCount = await prisma.resume.count({ where: { userId: input.userId } });
    const makeDefault = input.isDefault || existingCount === 0;
    if (makeDefault) {
      await prisma.resume.updateMany({ where: { userId: input.userId }, data: { isDefault: false } });
    }

    const created = await prisma.resume.create({
      data: {
        userId: input.userId,
        title: input.title,
        categorySlug: input.categorySlug || null,
        fileName: input.fileName || null,
        mimeType: input.mimeType || null,
        fileSizeBytes: input.fileBuffer?.length || null,
        storageKey,
        fileBytes: input.fileBuffer || null,
        isDefault: makeDefault,
        version: existingCount + 1,
        candidateName: input.parsed.name,
        email: input.parsed.email,
        phone: input.parsed.phone,
        location: input.parsed.location,
        targetRole: input.parsed.targetRole,
        rawText: input.parsed.rawText,
        parsedData: {
          create: {
            fullName: input.parsed.name,
            email: input.parsed.email,
            phone: input.parsed.phone,
            location: input.parsed.location,
            summary: input.parsed.summary,
            totalYearsExp: input.parsed.totalYearsExp,
            skills: JSON.stringify(input.parsed.skills),
            technicalSkills: JSON.stringify(techSkills),
            workExperience: JSON.stringify(input.parsed.experience),
            education: JSON.stringify(input.parsed.education),
            certifications: JSON.stringify(input.parsed.certifications),
            projects: JSON.stringify(input.parsed.projects),
          },
        },
      },
      include: { parsedData: true },
    });
    return mapPrismaResume(created);
  }

  const db = loadLocalDb();
  const userResumes = db.resumes.filter((r) => r.userId === input.userId);
  const makeDefault = input.isDefault || userResumes.length === 0;
  if (makeDefault) {
    for (const r of userResumes) r.isDefault = false;
  }

  const now = new Date().toISOString();
  const record: ResumeRecord = {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title,
    categorySlug: input.categorySlug || null,
    fileName: input.fileName || null,
    mimeType: input.mimeType || null,
    fileSizeBytes: input.fileBuffer?.length || null,
    storageKey,
    isDefault: makeDefault,
    version: userResumes.length + 1,
    candidateName: input.parsed.name,
    email: input.parsed.email,
    phone: input.parsed.phone,
    location: input.parsed.location,
    targetRole: input.parsed.targetRole,
    rawText: input.parsed.rawText,
    createdAt: now,
    updatedAt: now,
    parsedData: {
      fullName: input.parsed.name,
      email: input.parsed.email,
      phone: input.parsed.phone,
      location: input.parsed.location,
      summary: input.parsed.summary,
      totalYearsExp: input.parsed.totalYearsExp,
      skills: input.parsed.skills,
      technicalSkills: techSkills,
      workExperience: input.parsed.experience,
      education: input.parsed.education,
      certifications: input.parsed.certifications,
      projects: input.parsed.projects,
    },
  };
  db.resumes.unshift(record);
  saveLocalDb(db);
  return record;
}

export async function updateResumeForUserRepo(
  userId: string,
  resumeId: string,
  patch: {
    title?: string;
    categorySlug?: string | null;
    isDefault?: boolean;
    parsedData?: Partial<ResumeRecord["parsedData"]>;
  }
): Promise<ResumeRecord | null> {
  if (await isPostgresAvailable()) {
    const existing = await prisma.resume.findFirst({
      where: { id: resumeId, userId },
      include: { parsedData: true },
    });
    if (!existing) return null;

    if (patch.isDefault) {
      await prisma.resume.updateMany({ where: { userId }, data: { isDefault: false } });
    }

    const updated = await prisma.resume.update({
      where: { id: resumeId },
      data: {
        title: patch.title ?? existing.title,
        categorySlug: patch.categorySlug !== undefined ? patch.categorySlug : existing.categorySlug,
        isDefault: patch.isDefault ?? existing.isDefault,
        candidateName: patch.parsedData?.fullName ?? existing.candidateName,
        email: patch.parsedData?.email ?? existing.email,
        phone: patch.parsedData?.phone ?? existing.phone,
        location: patch.parsedData?.location ?? existing.location,
        parsedData: patch.parsedData
          ? {
              upsert: {
                create: {
                  fullName: patch.parsedData.fullName ?? existing.candidateName,
                  email: patch.parsedData.email ?? existing.email,
                  phone: patch.parsedData.phone ?? existing.phone,
                  location: patch.parsedData.location ?? existing.location,
                  summary: patch.parsedData.summary ?? null,
                  totalYearsExp: patch.parsedData.totalYearsExp ?? null,
                  skills: JSON.stringify(patch.parsedData.skills ?? []),
                  technicalSkills: JSON.stringify(patch.parsedData.technicalSkills ?? []),
                  workExperience: JSON.stringify(patch.parsedData.workExperience ?? []),
                  education: JSON.stringify(patch.parsedData.education ?? []),
                  certifications: JSON.stringify(patch.parsedData.certifications ?? []),
                  projects: JSON.stringify(patch.parsedData.projects ?? []),
                },
                update: {
                  fullName: patch.parsedData.fullName,
                  email: patch.parsedData.email,
                  phone: patch.parsedData.phone,
                  location: patch.parsedData.location,
                  summary: patch.parsedData.summary,
                  totalYearsExp: patch.parsedData.totalYearsExp,
                  skills: patch.parsedData.skills ? JSON.stringify(patch.parsedData.skills) : undefined,
                  technicalSkills: patch.parsedData.technicalSkills
                    ? JSON.stringify(patch.parsedData.technicalSkills)
                    : undefined,
                  workExperience: patch.parsedData.workExperience
                    ? JSON.stringify(patch.parsedData.workExperience)
                    : undefined,
                  education: patch.parsedData.education
                    ? JSON.stringify(patch.parsedData.education)
                    : undefined,
                  certifications: patch.parsedData.certifications
                    ? JSON.stringify(patch.parsedData.certifications)
                    : undefined,
                  projects: patch.parsedData.projects
                    ? JSON.stringify(patch.parsedData.projects)
                    : undefined,
                },
              },
            }
          : undefined,
      },
      include: { parsedData: true },
    });
    return mapPrismaResume(updated);
  }

  const db = loadLocalDb();
  const target = db.resumes.find((r) => r.id === resumeId && r.userId === userId);
  if (!target) return null;

  if (patch.isDefault) {
    db.resumes.filter((r) => r.userId === userId).forEach((r) => (r.isDefault = false));
  }
  if (patch.title !== undefined) target.title = patch.title;
  if (patch.categorySlug !== undefined) target.categorySlug = patch.categorySlug;
  if (patch.isDefault !== undefined) target.isDefault = patch.isDefault;
  if (patch.parsedData) {
    target.parsedData = { ...target.parsedData, ...patch.parsedData };
    if (patch.parsedData.fullName) target.candidateName = patch.parsedData.fullName;
    if (patch.parsedData.email) target.email = patch.parsedData.email;
    if (patch.parsedData.phone) target.phone = patch.parsedData.phone;
    if (patch.parsedData.location) target.location = patch.parsedData.location;
  }
  target.updatedAt = new Date().toISOString();
  saveLocalDb(db);
  return target;
}

export async function deleteResumeForUserRepo(userId: string, resumeId: string): Promise<boolean> {
  if (await isPostgresAvailable()) {
    const row = await prisma.resume.findFirst({ where: { id: resumeId, userId } });
    if (!row) return false;
    await deletePrivateResumeFile(row.storageKey);
    await prisma.resume.delete({ where: { id: resumeId } });
    return true;
  }

  const db = loadLocalDb();
  const row = db.resumes.find((r) => r.id === resumeId && r.userId === userId);
  if (!row) return false;
  await deletePrivateResumeFile(row.storageKey);
  db.resumes = db.resumes.filter((r) => !(r.id === resumeId && r.userId === userId));
  saveLocalDb(db);
  return true;
}

export async function getResumeBinaryForUserRepo(
  userId: string,
  resumeId: string
): Promise<{ fileName: string; mimeType: string; buffer: Buffer } | null> {
  if (await isPostgresAvailable()) {
    const row = await prisma.resume.findFirst({ where: { id: resumeId, userId } });
    if (!row) return null;
    const buf = await readPrivateResumeFile(row.storageKey, row.fileBytes);
    const content = buf || Buffer.from(row.rawText, "utf-8");
    return {
      fileName: row.fileName || `${row.title}.txt`,
      mimeType: buf ? row.mimeType || "application/octet-stream" : "text/plain",
      buffer: content,
    };
  }

  const db = loadLocalDb();
  const row = db.resumes.find((r) => r.id === resumeId && r.userId === userId);
  if (!row) return null;
  const buf = await readPrivateResumeFile(row.storageKey, null);
  const content = buf || Buffer.from(row.rawText, "utf-8");
  return {
    fileName: row.fileName || `${row.title}.txt`,
    mimeType: buf ? row.mimeType || "application/octet-stream" : "text/plain",
    buffer: content,
  };
}

// ===================== SAVED JOBS =====================

export async function upsertSavedJobRepo(
  userId: string,
  job: JobRecord,
  flags: { isSaved?: boolean; isHidden?: boolean; isInterested?: boolean; resumeId?: string | null }
) {
  if (await isPostgresAvailable()) {
    return prisma.savedJob.upsert({
      where: { userId_jobId: { userId, jobId: job.id } },
      update: {
        isSaved: flags.isSaved,
        isHidden: flags.isHidden,
        isInterested: flags.isInterested,
        resumeId: flags.resumeId,
      },
      create: {
        userId,
        jobId: job.id,
        resumeId: flags.resumeId || null,
        title: job.title,
        company: job.companyName,
        location: job.locationRaw,
        provinceCode: job.provinceCode,
        country: "Canada",
        salary: job.salaryOriginal,
        applyUrl: job.applyUrl,
        source: job.sourceName,
        isSaved: flags.isSaved ?? true,
        isHidden: flags.isHidden ?? false,
        isInterested: flags.isInterested ?? false,
      },
    });
  }

  const db = loadLocalDb();
  let existing = db.savedJobs.find((s) => s.userId === userId && s.jobId === job.id);
  if (!existing) {
    existing = {
      id: crypto.randomUUID(),
      userId,
      jobId: job.id,
      resumeId: flags.resumeId || null,
      isSaved: flags.isSaved ?? true,
      isHidden: flags.isHidden ?? false,
      isInterested: flags.isInterested ?? false,
      createdAt: new Date().toISOString(),
    };
    db.savedJobs.unshift(existing);
  } else {
    if (flags.isSaved !== undefined) existing.isSaved = flags.isSaved;
    if (flags.isHidden !== undefined) existing.isHidden = flags.isHidden;
    if (flags.isInterested !== undefined) existing.isInterested = flags.isInterested;
    if (flags.resumeId !== undefined) existing.resumeId = flags.resumeId;
  }
  saveLocalDb(db);
  return existing;
}

export async function listSavedJobsForUserRepo(userId: string) {
  if (await isPostgresAvailable()) {
    const rows = await prisma.savedJob.findMany({
      where: { userId, isSaved: true, isHidden: false },
      include: { job: { include: { skills: true, companyRef: true } } },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      jobId: r.jobId,
      isSaved: r.isSaved,
      isInterested: r.isInterested,
      createdAt: r.createdAt.toISOString(),
      job: r.job
        ? {
            id: r.job.id,
            title: r.job.title,
            companyName: r.job.companyName,
            locationRaw: r.job.locationRaw,
            provinceCode: r.job.provinceCode,
            salaryOriginal: r.job.salaryOriginal,
            applyUrl: r.job.applyUrl,
            sourceName: r.job.sourceName,
            publishedAt: r.job.publishedAt.toISOString(),
            workplaceType: r.job.workplaceType,
            employmentType: r.job.employmentType,
            categorySlug: r.job.categorySlug,
            isActive: r.job.isActive,
          }
        : {
            id: r.jobId || r.id,
            title: r.title,
            companyName: r.company,
            locationRaw: r.location,
            provinceCode: r.provinceCode,
            salaryOriginal: r.salary,
            applyUrl: r.applyUrl,
            sourceName: r.source,
            publishedAt: r.createdAt.toISOString(),
            workplaceType: "HYBRID",
            employmentType: "FULL_TIME",
            categorySlug: "software-development",
            isActive: true,
          },
    }));
  }

  const db = loadLocalDb();
  const saved = db.savedJobs.filter((s) => s.userId === userId && s.isSaved && !s.isHidden);
  const results = [];
  for (const s of saved) {
    const job = await getJobByIdRepo(s.jobId);
    if (job) {
      results.push({
        id: s.id,
        jobId: s.jobId,
        isSaved: s.isSaved,
        isInterested: s.isInterested,
        createdAt: s.createdAt,
        job,
      });
    }
  }
  return results;
}

export async function getHiddenJobIdsForUserRepo(userId: string): Promise<Set<string>> {
  if (await isPostgresAvailable()) {
    const rows = await prisma.savedJob.findMany({
      where: { userId, isHidden: true },
      select: { jobId: true },
    });
    return new Set(rows.map((r) => r.jobId).filter(Boolean) as string[]);
  }
  const db = loadLocalDb();
  return new Set(db.savedJobs.filter((s) => s.userId === userId && s.isHidden).map((s) => s.jobId));
}

// ===================== APPLICATIONS =====================

export async function listApplicationsForUserRepo(userId: string): Promise<ApplicationRecord[]> {
  if (await isPostgresAvailable()) {
    const rows = await prisma.application.findMany({
      where: { userId },
      include: { notes: { orderBy: { createdAt: "desc" } }, resume: { select: { title: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((a) => ({
      id: a.id,
      userId: a.userId,
      jobId: a.jobId,
      resumeId: a.resumeId,
      resumeTitle: a.resume?.title || null,
      company: a.company,
      jobTitle: a.jobTitle,
      location: a.location,
      provinceCode: a.provinceCode,
      jobUrl: a.jobUrl,
      originalSource: a.originalSource,
      dateDiscovered: a.dateDiscovered.toISOString(),
      applicationDate: a.applicationDate ? a.applicationDate.toISOString() : null,
      status: a.status,
      contactInfo: a.contactInfo,
      followUpDate: a.followUpDate ? a.followUpDate.toISOString() : null,
      interviewDate: a.interviewDate ? a.interviewDate.toISOString() : null,
      salary: a.salary,
      workAuthorization: a.workAuthorization,
      notes: a.notes.map((n) => ({ id: n.id, content: n.content, createdAt: n.createdAt.toISOString() })),
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    }));
  }

  const db = loadLocalDb();
  return db.applications
    .filter((a) => a.userId === userId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export async function createApplicationForUserRepo(
  userId: string,
  input: {
    jobId?: string | null;
    resumeId?: string | null;
    company: string;
    jobTitle: string;
    location: string;
    provinceCode?: string | null;
    jobUrl: string;
    originalSource: string;
    status?: ApplicationStatusValue;
    salary?: string | null;
    workAuthorization?: string | null;
    note?: string | null;
    contactInfo?: string | null;
    followUpDate?: string | null;
    interviewDate?: string | null;
  }
): Promise<{ application: ApplicationRecord; duplicateWarning: boolean }> {
  const existingApps = await listApplicationsForUserRepo(userId);
  const duplicate = existingApps.find(
    (a) =>
      (input.jobId && a.jobId === input.jobId) ||
      (a.company.toLowerCase() === input.company.toLowerCase() &&
        a.jobTitle.toLowerCase() === input.jobTitle.toLowerCase())
  );

  if (duplicate) {
    return { application: duplicate, duplicateWarning: true };
  }

  const status = input.status || "DISCOVERED";
  const appliedStatuses: ApplicationStatusValue[] = ["APPLIED", "ASSESSMENT", "INTERVIEW", "OFFER"];
  const applicationDate = appliedStatuses.includes(status) ? new Date().toISOString() : null;

  if (await isPostgresAvailable()) {
    const created = await prisma.application.create({
      data: {
        userId,
        jobId: input.jobId || null,
        resumeId: input.resumeId || null,
        company: input.company,
        jobTitle: input.jobTitle,
        location: input.location,
        provinceCode: input.provinceCode || null,
        jobUrl: input.jobUrl,
        originalSource: input.originalSource,
        status,
        applicationDate: applicationDate ? new Date(applicationDate) : null,
        salary: input.salary || null,
        workAuthorization: input.workAuthorization || null,
        contactInfo: input.contactInfo || null,
        followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
        interviewDate: input.interviewDate ? new Date(input.interviewDate) : null,
        notes: input.note ? { create: { content: input.note } } : undefined,
      },
      include: { notes: true, resume: { select: { title: true } } },
    });

    return {
      duplicateWarning: false,
      application: {
        id: created.id,
        userId: created.userId,
        jobId: created.jobId,
        resumeId: created.resumeId,
        resumeTitle: created.resume?.title || null,
        company: created.company,
        jobTitle: created.jobTitle,
        location: created.location,
        provinceCode: created.provinceCode,
        jobUrl: created.jobUrl,
        originalSource: created.originalSource,
        dateDiscovered: created.dateDiscovered.toISOString(),
        applicationDate: created.applicationDate ? created.applicationDate.toISOString() : null,
        status: created.status,
        contactInfo: created.contactInfo,
        followUpDate: created.followUpDate ? created.followUpDate.toISOString() : null,
        interviewDate: created.interviewDate ? created.interviewDate.toISOString() : null,
        salary: created.salary,
        workAuthorization: created.workAuthorization,
        notes: created.notes.map((n) => ({ id: n.id, content: n.content, createdAt: n.createdAt.toISOString() })),
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    };
  }

  const db = loadLocalDb();
  const now = new Date().toISOString();
  const resumeObj = input.resumeId ? db.resumes.find((r) => r.id === input.resumeId) : null;
  const app: ApplicationRecord = {
    id: crypto.randomUUID(),
    userId,
    jobId: input.jobId || null,
    resumeId: input.resumeId || null,
    resumeTitle: resumeObj?.title || null,
    company: input.company,
    jobTitle: input.jobTitle,
    location: input.location,
    provinceCode: input.provinceCode || null,
    jobUrl: input.jobUrl,
    originalSource: input.originalSource,
    dateDiscovered: now,
    applicationDate,
    status,
    contactInfo: input.contactInfo || null,
    followUpDate: input.followUpDate || null,
    interviewDate: input.interviewDate || null,
    salary: input.salary || null,
    workAuthorization: input.workAuthorization || null,
    notes: input.note ? [{ id: crypto.randomUUID(), content: input.note, createdAt: now }] : [],
    createdAt: now,
    updatedAt: now,
  };
  db.applications.unshift(app);
  saveLocalDb(db);
  return { application: app, duplicateWarning: false };
}

export async function updateApplicationForUserRepo(
  userId: string,
  appId: string,
  patch: {
    status?: ApplicationStatusValue;
    resumeId?: string | null;
    contactInfo?: string | null;
    followUpDate?: string | null;
    interviewDate?: string | null;
    applicationDate?: string | null;
    note?: string;
  }
): Promise<ApplicationRecord | null> {
  if (await isPostgresAvailable()) {
    const existing = await prisma.application.findFirst({ where: { id: appId, userId } });
    if (!existing) return null;

    const autoAppDate =
      patch.status === "APPLIED" && !existing.applicationDate && !patch.applicationDate
        ? new Date()
        : patch.applicationDate
        ? new Date(patch.applicationDate)
        : existing.applicationDate;

    const updated = await prisma.application.update({
      where: { id: appId },
      data: {
        status: patch.status ?? existing.status,
        resumeId: patch.resumeId !== undefined ? patch.resumeId : existing.resumeId,
        contactInfo: patch.contactInfo !== undefined ? patch.contactInfo : existing.contactInfo,
        followUpDate:
          patch.followUpDate !== undefined
            ? patch.followUpDate
              ? new Date(patch.followUpDate)
              : null
            : existing.followUpDate,
        interviewDate:
          patch.interviewDate !== undefined
            ? patch.interviewDate
              ? new Date(patch.interviewDate)
              : null
            : existing.interviewDate,
        applicationDate: autoAppDate,
        notes: patch.note ? { create: { content: patch.note } } : undefined,
      },
      include: { notes: { orderBy: { createdAt: "desc" } }, resume: { select: { title: true } } },
    });

    return {
      id: updated.id,
      userId: updated.userId,
      jobId: updated.jobId,
      resumeId: updated.resumeId,
      resumeTitle: updated.resume?.title || null,
      company: updated.company,
      jobTitle: updated.jobTitle,
      location: updated.location,
      provinceCode: updated.provinceCode,
      jobUrl: updated.jobUrl,
      originalSource: updated.originalSource,
      dateDiscovered: updated.dateDiscovered.toISOString(),
      applicationDate: updated.applicationDate ? updated.applicationDate.toISOString() : null,
      status: updated.status,
      contactInfo: updated.contactInfo,
      followUpDate: updated.followUpDate ? updated.followUpDate.toISOString() : null,
      interviewDate: updated.interviewDate ? updated.interviewDate.toISOString() : null,
      salary: updated.salary,
      workAuthorization: updated.workAuthorization,
      notes: updated.notes.map((n) => ({ id: n.id, content: n.content, createdAt: n.createdAt.toISOString() })),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  const db = loadLocalDb();
  const app = db.applications.find((a) => a.id === appId && a.userId === userId);
  if (!app) return null;

  if (patch.status) {
    app.status = patch.status;
    if (patch.status === "APPLIED" && !app.applicationDate) {
      app.applicationDate = new Date().toISOString();
    }
  }
  if (patch.resumeId !== undefined) {
    app.resumeId = patch.resumeId;
    app.resumeTitle = patch.resumeId ? db.resumes.find((r) => r.id === patch.resumeId)?.title || null : null;
  }
  if (patch.contactInfo !== undefined) app.contactInfo = patch.contactInfo;
  if (patch.followUpDate !== undefined) app.followUpDate = patch.followUpDate;
  if (patch.interviewDate !== undefined) app.interviewDate = patch.interviewDate;
  if (patch.applicationDate !== undefined) app.applicationDate = patch.applicationDate;
  if (patch.note && patch.note.trim()) {
    app.notes.unshift({
      id: crypto.randomUUID(),
      content: patch.note.trim(),
      createdAt: new Date().toISOString(),
    });
  }
  app.updatedAt = new Date().toISOString();
  saveLocalDb(db);
  return app;
}

export async function deleteApplicationForUserRepo(userId: string, appId: string): Promise<boolean> {
  if (await isPostgresAvailable()) {
    const res = await prisma.application.deleteMany({ where: { id: appId, userId } });
    return res.count > 0;
  }
  const db = loadLocalDb();
  const prev = db.applications.length;
  db.applications = db.applications.filter((a) => !(a.id === appId && a.userId === userId));
  saveLocalDb(db);
  return db.applications.length < prev;
}

export function buildApplicationsCsv(apps: ApplicationRecord[]): string {
  const headers = [
    "Company",
    "Job Title",
    "Location",
    "Province",
    "Status",
    "Source",
    "Resume Used",
    "Salary",
    "Date Discovered",
    "Application Date",
    "Follow-Up Date",
    "Interview Date",
    "Contact Info",
    "Work Authorization",
    "Job URL",
    "Latest Note",
  ];

  const escapeCsv = (val: string | null | undefined) => {
    const s = String(val ?? "").replace(/"/g, '""');
    return `"${s}"`;
  };

  const rows = apps.map((a) =>
    [
      a.company,
      a.jobTitle,
      a.location,
      a.provinceCode || "",
      a.status,
      a.originalSource,
      a.resumeTitle || "",
      a.salary || "",
      a.dateDiscovered,
      a.applicationDate || "",
      a.followUpDate || "",
      a.interviewDate || "",
      a.contactInfo || "",
      a.workAuthorization || "",
      a.jobUrl,
      a.notes[0]?.content || "",
    ]
      .map(escapeCsv)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

// ===================== SAVED SEARCHES & NOTIFICATIONS =====================

export async function listSavedSearchesForUserRepo(userId: string): Promise<LocalSavedSearch[]> {
  if (await isPostgresAvailable()) {
    const rows = await prisma.savedSearch.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((s) => ({
      id: s.id,
      userId: s.userId,
      name: s.name,
      query: s.query || "",
      filters: safeParseJson(s.filtersJson, {}),
      alertsEnabled: s.alertsEnabled,
      lastMatchedAt: s.lastMatchedAt ? s.lastMatchedAt.toISOString() : null,
      newMatchesCount: s.newMatchesCount,
      createdAt: s.createdAt.toISOString(),
    }));
  }
  return loadLocalDb().savedSearches.filter((s) => s.userId === userId);
}

export async function createSavedSearchRepo(
  userId: string,
  input: { name: string; query?: string; filters: Record<string, any>; alertsEnabled?: boolean }
): Promise<LocalSavedSearch> {
  if (await isPostgresAvailable()) {
    const created = await prisma.savedSearch.create({
      data: {
        userId,
        name: input.name,
        query: input.query || "",
        filtersJson: JSON.stringify(input.filters || {}),
        alertsEnabled: input.alertsEnabled ?? true,
      },
    });
    return {
      id: created.id,
      userId: created.userId,
      name: created.name,
      query: created.query || "",
      filters: input.filters || {},
      alertsEnabled: created.alertsEnabled,
      lastMatchedAt: null,
      newMatchesCount: 0,
      createdAt: created.createdAt.toISOString(),
    };
  }

  const db = loadLocalDb();
  const rec: LocalSavedSearch = {
    id: crypto.randomUUID(),
    userId,
    name: input.name,
    query: input.query || "",
    filters: input.filters || {},
    alertsEnabled: input.alertsEnabled ?? true,
    lastMatchedAt: null,
    newMatchesCount: 0,
    createdAt: new Date().toISOString(),
  };
  db.savedSearches.unshift(rec);
  saveLocalDb(db);
  return rec;
}

export async function deleteSavedSearchRepo(userId: string, id: string): Promise<boolean> {
  if (await isPostgresAvailable()) {
    const res = await prisma.savedSearch.deleteMany({ where: { id, userId } });
    return res.count > 0;
  }
  const db = loadLocalDb();
  const prev = db.savedSearches.length;
  db.savedSearches = db.savedSearches.filter((s) => !(s.id === id && s.userId === userId));
  saveLocalDb(db);
  return db.savedSearches.length < prev;
}

export async function listNotificationsForUserRepo(userId: string): Promise<LocalNotification[]> {
  if (await isPostgresAvailable()) {
    const rows = await prisma.notification.findMany({
      where: { userId },
      take: 30,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((n) => ({
      id: n.id,
      userId: n.userId,
      title: n.title,
      message: n.message,
      linkUrl: n.linkUrl,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    }));
  }
  return loadLocalDb().notifications.filter((n) => n.userId === userId).slice(0, 30);
}

export async function markNotificationsReadRepo(userId: string): Promise<void> {
  if (await isPostgresAvailable()) {
    await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
    return;
  }
  const db = loadLocalDb();
  db.notifications.filter((n) => n.userId === userId).forEach((n) => (n.isRead = true));
  saveLocalDb(db);
}

// ===================== USER PROFILE & PREFERENCES =====================

export async function getUserProfileRepo(userId: string): Promise<LocalUserProfile> {
  if (await isPostgresAvailable()) {
    const [prof, pref] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      prisma.userPreference.findUnique({ where: { userId } }),
    ]);
    return {
      userId,
      headline: prof?.headline ?? null,
      phone: prof?.phone ?? null,
      city: prof?.city ?? null,
      provinceCode: prof?.provinceCode ?? null,
      workAuthorization: prof?.workAuthorization ?? null,
      yearsExperience: prof?.yearsExperience ?? null,
      linkedinUrl: prof?.linkedinUrl ?? null,
      githubUrl: prof?.githubUrl ?? null,
      portfolioUrl: prof?.portfolioUrl ?? null,
      preferredProvinces: safeParseArray(pref?.preferredProvinces),
      preferredCategories: safeParseArray(pref?.preferredCategories),
      preferredWorkTypes: safeParseArray(pref?.preferredWorkTypes),
      minSalaryCad: pref?.minSalaryCad ?? null,
      emailAlerts: pref?.emailAlerts ?? false,
      scanDigestFrequency: pref?.scanDigestFrequency ?? "daily",
    };
  }
  const db = loadLocalDb();
  return (
    db.profiles.find((p) => p.userId === userId) || {
      userId,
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
    }
  );
}

export async function updateUserProfileRepo(userId: string, patch: Partial<LocalUserProfile>) {
  if (await isPostgresAvailable()) {
    await prisma.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        headline: patch.headline ?? null,
        phone: patch.phone ?? null,
        city: patch.city ?? null,
        provinceCode: patch.provinceCode ?? null,
        workAuthorization: patch.workAuthorization ?? null,
        yearsExperience: patch.yearsExperience ?? null,
        linkedinUrl: patch.linkedinUrl ?? null,
        githubUrl: patch.githubUrl ?? null,
        portfolioUrl: patch.portfolioUrl ?? null,
      },
      update: {
        headline: patch.headline,
        phone: patch.phone,
        city: patch.city,
        provinceCode: patch.provinceCode,
        workAuthorization: patch.workAuthorization,
        yearsExperience: patch.yearsExperience,
        linkedinUrl: patch.linkedinUrl,
        githubUrl: patch.githubUrl,
        portfolioUrl: patch.portfolioUrl,
      },
    });
    await prisma.userPreference.upsert({
      where: { userId },
      create: {
        userId,
        preferredProvinces: JSON.stringify(patch.preferredProvinces ?? []),
        preferredCategories: JSON.stringify(patch.preferredCategories ?? []),
        preferredWorkTypes: JSON.stringify(patch.preferredWorkTypes ?? []),
        minSalaryCad: patch.minSalaryCad ?? null,
        emailAlerts: patch.emailAlerts ?? false,
        scanDigestFrequency: patch.scanDigestFrequency ?? "daily",
      },
      update: {
        preferredProvinces: patch.preferredProvinces ? JSON.stringify(patch.preferredProvinces) : undefined,
        preferredCategories: patch.preferredCategories ? JSON.stringify(patch.preferredCategories) : undefined,
        preferredWorkTypes: patch.preferredWorkTypes ? JSON.stringify(patch.preferredWorkTypes) : undefined,
        minSalaryCad: patch.minSalaryCad,
        emailAlerts: patch.emailAlerts,
        scanDigestFrequency: patch.scanDigestFrequency,
      },
    });
    return getUserProfileRepo(userId);
  }

  const db = loadLocalDb();
  let idx = db.profiles.findIndex((p) => p.userId === userId);
  const current = await getUserProfileRepo(userId);
  const updated = { ...current, ...patch, userId };
  if (idx >= 0) db.profiles[idx] = updated;
  else db.profiles.push(updated);
  saveLocalDb(db);
  return updated;
}

// ===================== REAL-DATA ANALYTICS & DASHBOARD =====================

export async function getDashboardAnalyticsRepo(userId: string | null, daysRange: number = 30) {
  await ensureJobsBootstrapped();

  const now = Date.now();
  const rangeCutoff = new Date(now - daysRange * 86_400_000);
  const h24Cutoff = new Date(now - 24 * 3_600_000);
  const d7Cutoff = new Date(now - 7 * 86_400_000);

  let jobs: Array<{
    id: string;
    categorySlug: string;
    provinceCode: string | null;
    companyName: string;
    experienceLevel: string;
    employmentType: string;
    workplaceType: string;
    publishedAt: Date;
    isActive: boolean;
  }> = [];

  if (await isPostgresAvailable()) {
    jobs = await prisma.job.findMany({
      where: { isActive: true },
      select: {
        id: true,
        categorySlug: true,
        provinceCode: true,
        companyName: true,
        experienceLevel: true,
        employmentType: true,
        workplaceType: true,
        publishedAt: true,
        isActive: true,
      },
    });
  } else {
    jobs = loadLocalDb()
      .jobs.filter((j) => j.isActive)
      .map((j) => ({
        id: j.id,
        categorySlug: j.categorySlug,
        provinceCode: j.provinceCode,
        companyName: j.companyName,
        experienceLevel: j.experienceLevel,
        employmentType: j.employmentType,
        workplaceType: j.workplaceType,
        publishedAt: new Date(j.publishedAt),
        isActive: j.isActive,
      }));
  }

  const jobsInRange = jobs.filter((j) => j.publishedAt >= rangeCutoff);
  const jobs24h = jobs.filter((j) => j.publishedAt >= h24Cutoff).length;
  const jobs7d = jobs.filter((j) => j.publishedAt >= d7Cutoff).length;

  // User-specific application & saved metrics
  let savedCount = 0;
  let apps: ApplicationRecord[] = [];
  if (userId) {
    const saved = await listSavedJobsForUserRepo(userId);
    savedCount = saved.length;
    apps = await listApplicationsForUserRepo(userId);
  }

  const submittedStatuses: ApplicationStatusValue[] = ["APPLIED", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED"];
  const submitted = apps.filter((a) => submittedStatuses.includes(a.status)).length;
  const interviews = apps.filter((a) => a.status === "INTERVIEW").length;
  const offers = apps.filter((a) => a.status === "OFFER").length;
  const responses = apps.filter((a) => ["ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED"].includes(a.status)).length;

  const responseRate = submitted > 0 ? Math.round((responses / submitted) * 100) : 0;
  const interviewConversionRate = submitted > 0 ? Math.round(((interviews + offers) / submitted) * 100) : 0;

  const groupCount = (arr: string[]) => {
    const map = new Map<string, number>();
    for (const key of arr) map.set(key, (map.get(key) || 0) + 1);
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  };

  const provinceNameMap = new Map(CANADIAN_PROVINCES.map((p) => [p.code, p.name]));

  return {
    overview: {
      totalJobsDiscovered: jobs.length,
      jobsInRange: jobsInRange.length,
      jobsLast24Hours: jobs24h,
      jobsLast7Days: jobs7d,
      savedJobs: savedCount,
      applicationsSubmitted: submitted,
      totalApplicationsTracked: apps.length,
      interviews,
      responses,
      offers,
      responseRate,
      interviewConversionRate,
    },
    breakdowns: {
      byCategory: groupCount(jobsInRange.map((j) => j.categorySlug)),
      byProvince: groupCount(
        jobsInRange.map((j) => (j.provinceCode ? `${j.provinceCode} (${provinceNameMap.get(j.provinceCode) || j.provinceCode})` : "Canada Remote"))
      ),
      byCompany: groupCount(jobsInRange.map((j) => j.companyName)).slice(0, 12),
      byExperience: groupCount(jobsInRange.map((j) => j.experienceLevel)),
      byEmploymentType: groupCount(jobsInRange.map((j) => j.employmentType)),
      byWorkplaceType: groupCount(jobsInRange.map((j) => j.workplaceType)),
      applicationsByDate: groupCount(
        apps.map((a) => (a.applicationDate || a.createdAt).slice(0, 10))
      ).sort((a, b) => a.label.localeCompare(b.label)),
    },
  };
}
