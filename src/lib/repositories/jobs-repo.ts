import crypto from "crypto";
import { prisma, isPostgresAvailable } from "../prisma";
import { loadLocalDb, saveLocalDb, ensurePostgresSeeded, LocalScanRun } from "../store";
import { filterAndSortJobs } from "../job-query";
import { runCanadaJobScan } from "../scanner";
import { CategoryDefinition } from "../categories";
import {
  CompanyRecord,
  ConnectorRecord,
  JobRecord,
  JobSearchParams,
} from "../types";

function mapPrismaJobToRecord(j: any): JobRecord {
  return {
    id: j.id,
    externalId: j.externalId,
    dedupeHash: j.dedupeHash,
    sourceName: j.sourceName,
    companyId: j.companyId,
    companyName: j.companyName,
    companyLogo: j.companyLogo,
    categorySlug: j.categorySlug,
    title: j.title,
    normalizedTitle: j.normalizedTitle,
    locationRaw: j.locationRaw,
    city: j.city,
    provinceCode: j.provinceCode,
    provinceName: j.provinceName,
    country: j.country,
    isRemoteCanada: j.isRemoteCanada,
    remoteScope: j.remoteScope,
    workplaceType: j.workplaceType,
    employmentType: j.employmentType,
    experienceLevel: j.experienceLevel,
    experienceMinYears: j.experienceMinYears,
    experienceMaxYears: j.experienceMaxYears,
    experienceBuckets: safeParseArray(j.experienceBuckets),
    salaryOriginal: j.salaryOriginal,
    salaryCurrency: j.salaryCurrency,
    salaryPeriod: (j.salaryPeriod || "not_disclosed") as JobRecord["salaryPeriod"],
    salaryMinCad: j.salaryMinCad,
    salaryMaxCad: j.salaryMaxCad,
    description: j.description,
    responsibilities: safeParseArray(j.responsibilities),
    requiredSkills: Array.isArray(j.skills) ? j.skills.filter((s: any) => s.isRequired).map((s: any) => s.skill) : [],
    preferredSkills: Array.isArray(j.skills) ? j.skills.filter((s: any) => !s.isRequired).map((s: any) => s.skill) : [],
    requirements: Array.isArray(j.requirements) ? j.requirements.map((r: any) => r.requirement) : [],
    workAuthorization: j.workAuthorization,
    sponsorshipAvailable: j.sponsorshipAvailable,
    clearanceRequired: j.clearanceRequired,
    educationRequired: j.educationRequired,
    easyApply: j.easyApply,
    directApply: j.directApply,
    companySize: j.companyRef?.companySize || null,
    industry: j.companyRef?.industry || null,
    applyUrl: j.applyUrl,
    publishedAt: j.publishedAt instanceof Date ? j.publishedAt.toISOString() : j.publishedAt,
    discoveredAt: j.discoveredAt instanceof Date ? j.discoveredAt.toISOString() : j.discoveredAt,
    lastVerifiedAt: j.lastVerifiedAt instanceof Date ? j.lastVerifiedAt.toISOString() : j.lastVerifiedAt,
    applicationDeadline: j.applicationDeadline
      ? j.applicationDeadline instanceof Date
        ? j.applicationDeadline.toISOString()
        : j.applicationDeadline
      : null,
    isActive: j.isActive,
  };
}

export function safeParseArray(str?: string | null): string[] {
  if (!str) return [];
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function ensureJobsBootstrapped(): Promise<void> {
  if (await isPostgresAvailable()) {
    await ensurePostgresSeeded();
    const count = await prisma.job.count();
    if (count === 0) {
      await runCanadaJobScan("bootstrap", { includeJobBank: false, maxBoards: 10 });
    }
    return;
  }

  const db = loadLocalDb();
  if (db.jobs.length === 0) {
    await runCanadaJobScan("bootstrap", { includeJobBank: false, maxBoards: 10 });
  }
}

export async function searchJobsRepo(
  params: JobSearchParams,
  options?: { hiddenJobIds?: Set<string>; matchScoresByJobId?: Map<string, number> }
) {
  await ensureJobsBootstrapped();

  let allJobs: JobRecord[] = [];
  if (await isPostgresAvailable()) {
    // Use SQL pre-filtering for scalability on large datasets while keeping rich criteria support
    const where: any = {};
    if (params.activeOnly !== false) where.isActive = true;
    if (params.categories && params.categories.length > 0) {
      where.categorySlug = { in: params.categories };
    }
    if (params.provinces && params.provinces.length > 0 && !params.provinces.includes("REMOTE_CA")) {
      where.provinceCode = { in: params.provinces };
    }
    if (params.workplaceTypes && params.workplaceTypes.length > 0) {
      where.workplaceType = { in: params.workplaceTypes };
    }
    if (params.employmentTypes && params.employmentTypes.length > 0) {
      where.employmentType = { in: params.employmentTypes };
    }

    const rows = await prisma.job.findMany({
      where,
      include: { skills: true, requirements: true, companyRef: true },
      orderBy: { publishedAt: "desc" },
      take: 2500,
    });
    allJobs = rows.map(mapPrismaJobToRecord);
  } else {
    const db = loadLocalDb();
    allJobs = db.jobs;
  }

  if (options?.hiddenJobIds && options.hiddenJobIds.size > 0) {
    allJobs = allJobs.filter((j) => !options.hiddenJobIds!.has(j.id));
  }

  return filterAndSortJobs(allJobs, params, options?.matchScoresByJobId);
}

export async function getJobByIdRepo(id: string): Promise<JobRecord | null> {
  if (await isPostgresAvailable()) {
    const row = await prisma.job.findUnique({
      where: { id },
      include: { skills: true, requirements: true, companyRef: true },
    });
    return row ? mapPrismaJobToRecord(row) : null;
  }

  const db = loadLocalDb();
  return db.jobs.find((j) => j.id === id) || null;
}

export async function markJobExpiredRepo(jobId: string): Promise<boolean> {
  if (await isPostgresAvailable()) {
    const res = await prisma.job.updateMany({ where: { id: jobId }, data: { isActive: false } });
    return res.count > 0;
  }
  const db = loadLocalDb();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return false;
  job.isActive = false;
  saveLocalDb(db);
  return true;
}

export async function listCompaniesRepo(filters?: {
  province?: string;
  sector?: string;
  q?: string;
}): Promise<CompanyRecord[]> {
  await ensureJobsBootstrapped();

  let list: CompanyRecord[];
  if (await isPostgresAvailable()) {
    const rows = await prisma.company.findMany({
      include: { locations: true },
      orderBy: [{ activeJobsCount: "desc" }, { name: "asc" }],
    });
    list = rows.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      website: c.website,
      careersUrl: c.careersUrl,
      logoUrl: c.logoUrl,
      industry: c.industry,
      sector: c.sector,
      companySize: c.companySize,
      headquarters: c.headquarters,
      provinceCode: c.provinceCode,
      atsProvider: c.atsProvider,
      atsSlug: c.atsSlug,
      sourceStatus: c.sourceStatus,
      lastScannedAt: c.lastScannedAt ? c.lastScannedAt.toISOString() : null,
      activeJobsCount: c.activeJobsCount,
      locations: c.locations.map((l) => ({
        city: l.city,
        provinceCode: l.provinceCode,
        provinceName: l.provinceName,
        isPrimary: l.isPrimary,
      })),
    }));
  } else {
    list = loadLocalDb().companies.slice().sort((a, b) => b.activeJobsCount - a.activeJobsCount || a.name.localeCompare(b.name));
  }

  if (filters?.province && filters.province !== "ALL") {
    const p = filters.province.toUpperCase();
    list = list.filter(
      (c) => c.provinceCode === p || c.locations.some((l) => l.provinceCode === p)
    );
  }
  if (filters?.sector && filters.sector !== "ALL") {
    const s = filters.sector.toLowerCase();
    list = list.filter((c) => c.sector?.toLowerCase().includes(s) || c.industry?.toLowerCase().includes(s));
  }
  if (filters?.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase();
    list = list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.industry && c.industry.toLowerCase().includes(q)) ||
        (c.headquarters && c.headquarters.toLowerCase().includes(q))
    );
  }
  return list;
}

export async function createCompanyRepo(input: {
  name: string;
  website?: string;
  careersUrl: string;
  industry?: string;
  sector?: string;
  headquarters?: string;
  provinceCode?: string;
  atsProvider?: string;
  atsSlug?: string;
}): Promise<CompanyRecord> {
  const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const isConnectable =
    (input.atsProvider === "ashby" || input.atsProvider === "greenhouse" || input.atsProvider === "lever") &&
    Boolean(input.atsSlug);

  if (await isPostgresAvailable()) {
    const created = await prisma.company.upsert({
      where: { slug },
      update: {
        careersUrl: input.careersUrl,
        website: input.website || null,
        industry: input.industry || "Technology",
        sector: input.sector || "Canadian Technology",
        atsProvider: input.atsProvider || "custom_portal",
        atsSlug: input.atsSlug || null,
        sourceStatus: isConnectable ? "CONNECTED" : "AWAITING_CONFIG",
      },
      create: {
        name: input.name,
        slug,
        website: input.website || null,
        careersUrl: input.careersUrl,
        industry: input.industry || "Technology",
        sector: input.sector || "Canadian Technology",
        headquarters: input.headquarters || "Canada",
        provinceCode: input.provinceCode || "ON",
        atsProvider: input.atsProvider || "custom_portal",
        atsSlug: input.atsSlug || null,
        sourceStatus: isConnectable ? "CONNECTED" : "AWAITING_CONFIG",
      },
      include: { locations: true },
    });
    return {
      id: created.id,
      name: created.name,
      slug: created.slug,
      website: created.website,
      careersUrl: created.careersUrl,
      logoUrl: created.logoUrl,
      industry: created.industry,
      sector: created.sector,
      companySize: created.companySize,
      headquarters: created.headquarters,
      provinceCode: created.provinceCode,
      atsProvider: created.atsProvider,
      atsSlug: created.atsSlug,
      sourceStatus: created.sourceStatus,
      lastScannedAt: created.lastScannedAt ? created.lastScannedAt.toISOString() : null,
      activeJobsCount: created.activeJobsCount,
      locations: [],
    };
  }

  const db = loadLocalDb();
  const comp: CompanyRecord = {
    id: `comp-${slug}-${Date.now()}`,
    name: input.name,
    slug,
    website: input.website || null,
    careersUrl: input.careersUrl,
    logoUrl: null,
    industry: input.industry || "Technology",
    sector: input.sector || "Canadian Technology",
    companySize: "Unknown",
    headquarters: input.headquarters || "Canada",
    provinceCode: input.provinceCode || "ON",
    atsProvider: input.atsProvider || "custom_portal",
    atsSlug: input.atsSlug || null,
    sourceStatus: isConnectable ? "CONNECTED" : "AWAITING_CONFIG",
    lastScannedAt: null,
    activeJobsCount: 0,
    locations: [],
  };
  db.companies.push(comp);
  saveLocalDb(db);
  return comp;
}

export async function listCategoriesRepo(): Promise<Array<CategoryDefinition & { jobCount: number }>> {
  await ensureJobsBootstrapped();

  if (await isPostgresAvailable()) {
    await ensurePostgresSeeded();
    const cats = await prisma.jobCategory.findMany({
      where: { isActive: true },
      include: { keywords: true, _count: { select: { jobs: { where: { isActive: true } } } } },
      orderBy: { sortOrder: "asc" },
    });
    return cats.map((c) => ({
      slug: c.slug,
      name: c.name,
      description: c.description || "",
      sortOrder: c.sortOrder,
      titleKeywords: c.keywords.filter((k) => k.isTitle).map((k) => k.keyword),
      skillKeywords: c.keywords.filter((k) => !k.isTitle).map((k) => k.keyword),
      synonyms: [],
      jobCount: c._count.jobs,
    }));
  }

  const db = loadLocalDb();
  return db.categories
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({
      ...c,
      jobCount: db.jobs.filter((j) => j.isActive && j.categorySlug === c.slug).length,
    }));
}

export async function upsertCategoryRepo(input: {
  slug?: string;
  name: string;
  description: string;
  titleKeywords: string[];
  skillKeywords: string[];
}): Promise<CategoryDefinition> {
  const slug =
    input.slug ||
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  if (await isPostgresAvailable()) {
    const existing = await prisma.jobCategory.findUnique({ where: { slug } });
    if (existing) {
      await prisma.jobCategoryKeyword.deleteMany({ where: { categoryId: existing.id } });
      await prisma.jobCategory.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          description: input.description,
          keywords: {
            create: [
              ...input.titleKeywords.map((k) => ({ keyword: k, isTitle: true })),
              ...input.skillKeywords.map((k) => ({ keyword: k, isTitle: false })),
            ],
          },
        },
      });
    } else {
      await prisma.jobCategory.create({
        data: {
          slug,
          name: input.name,
          description: input.description,
          sortOrder: 99,
          keywords: {
            create: [
              ...input.titleKeywords.map((k) => ({ keyword: k, isTitle: true })),
              ...input.skillKeywords.map((k) => ({ keyword: k, isTitle: false })),
            ],
          },
        },
      });
    }
    return {
      slug,
      name: input.name,
      description: input.description,
      sortOrder: 99,
      titleKeywords: input.titleKeywords,
      skillKeywords: input.skillKeywords,
      synonyms: [],
    };
  }

  const db = loadLocalDb();
  const idx = db.categories.findIndex((c) => c.slug === slug);
  const record: CategoryDefinition = {
    slug,
    name: input.name,
    description: input.description,
    sortOrder: idx >= 0 ? db.categories[idx].sortOrder : db.categories.length + 1,
    titleKeywords: input.titleKeywords,
    skillKeywords: input.skillKeywords,
    synonyms: idx >= 0 ? db.categories[idx].synonyms : [],
  };
  if (idx >= 0) db.categories[idx] = record;
  else db.categories.push(record);
  saveLocalDb(db);
  return record;
}

export async function deleteCategoryRepo(slug: string): Promise<boolean> {
  if (await isPostgresAvailable()) {
    const res = await prisma.jobCategory.deleteMany({ where: { slug } });
    return res.count > 0;
  }
  const db = loadLocalDb();
  const prev = db.categories.length;
  db.categories = db.categories.filter((c) => c.slug !== slug);
  saveLocalDb(db);
  return db.categories.length < prev;
}

export async function getScanStatusAndConnectorsRepo(): Promise<{
  connectors: ConnectorRecord[];
  recentScans: LocalScanRun[];
}> {
  if (await isPostgresAvailable()) {
    await ensurePostgresSeeded();
    const conns = await prisma.sourceConnector.findMany({
      include: { source: true },
      orderBy: { name: "asc" },
    });
    const runs = await prisma.scanRun.findMany({
      take: 10,
      orderBy: { startedAt: "desc" },
      include: { logs: true },
    });

    return {
      connectors: conns.map((c) => ({
        id: c.id,
        name: c.name,
        sourceName: c.source.name,
        sourceCategory: c.source.category,
        providerKey: c.providerKey,
        boardSlug: c.boardSlug,
        endpointUrl: c.endpointUrl,
        requiresKey: c.requiresKey,
        envKeyName: c.envKeyName,
        status: c.status,
        lastRunAt: c.lastRunAt ? c.lastRunAt.toISOString() : null,
        lastSuccessAt: c.lastSuccessAt ? c.lastSuccessAt.toISOString() : null,
        lastError: c.lastError,
        jobsRetrieved: c.jobsRetrieved,
        isEnabled: c.isEnabled,
        notes: c.source.notes,
      })),
      recentScans: runs.map((r) => ({
        id: r.id,
        trigger: r.trigger,
        status: r.status,
        startedAt: r.startedAt.toISOString(),
        finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null,
        nextScheduledAt: r.nextScheduledAt ? r.nextScheduledAt.toISOString() : null,
        totalRetrieved: r.totalRetrieved,
        newJobs: r.newJobs,
        updatedJobs: r.updatedJobs,
        duplicates: r.duplicates,
        expiredJobs: r.expiredJobs,
        failedSources: r.failedSources,
        logs: r.logs.map((l) => ({
          id: l.id,
          sourceName: l.sourceName,
          status: l.status,
          retrieved: l.retrieved,
          inserted: l.inserted,
          duplicates: l.duplicates,
          durationMs: l.durationMs,
          message: l.message,
        })),
      })),
    };
  }

  const db = loadLocalDb();
  return {
    connectors: db.connectors,
    recentScans: db.scanRuns.slice(0, 10),
  };
}
