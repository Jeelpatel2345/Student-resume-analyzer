import fs from "fs";
import path from "path";
import crypto from "crypto";
import { prisma, isPostgresAvailable } from "./prisma";
import { CANADIAN_COMPANY_DIRECTORY } from "./company-directory";
import { DEFAULT_JOB_CATEGORIES, CategoryDefinition } from "./categories";
import {
  ApplicationRecord,
  ApplicationStatusValue,
  CompanyRecord,
  ConnectorRecord,
  ConnectorStatusValue,
  JobRecord,
  ResumeRecord,
  SafeUser,
} from "./types";

export interface LocalUser extends SafeUser {
  passwordHash: string;
}

export interface LocalSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface LocalUserProfile {
  userId: string;
  headline: string | null;
  phone: string | null;
  city: string | null;
  provinceCode: string | null;
  workAuthorization: string | null;
  yearsExperience: number | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  preferredProvinces: string[];
  preferredCategories: string[];
  preferredWorkTypes: string[];
  minSalaryCad: number | null;
  emailAlerts: boolean;
  scanDigestFrequency: string;
}

export interface LocalSavedJob {
  id: string;
  userId: string;
  jobId: string;
  resumeId: string | null;
  isSaved: boolean;
  isHidden: boolean;
  isInterested: boolean;
  createdAt: string;
}

export interface LocalJobMatch {
  id: string;
  userId: string;
  resumeId: string;
  jobId: string;
  overallScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  experienceMatch: string;
  educationMatch: string;
  explanation: string;
  updatedAt: string;
}

export interface LocalSavedSearch {
  id: string;
  userId: string;
  name: string;
  query: string;
  filters: Record<string, any>;
  alertsEnabled: boolean;
  lastMatchedAt: string | null;
  newMatchesCount: number;
  createdAt: string;
}

export interface LocalScanRun {
  id: string;
  trigger: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  nextScheduledAt: string | null;
  totalRetrieved: number;
  newJobs: number;
  updatedJobs: number;
  duplicates: number;
  expiredJobs: number;
  failedSources: number;
  logs: Array<{
    id: string;
    sourceName: string;
    status: string;
    retrieved: number;
    inserted: number;
    duplicates: number;
    durationMs: number;
    message: string | null;
  }>;
}

export interface LocalNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface LocalAuditLog {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface LocalDatabase {
  users: LocalUser[];
  sessions: LocalSession[];
  profiles: LocalUserProfile[];
  resumes: ResumeRecord[];
  categories: CategoryDefinition[];
  companies: CompanyRecord[];
  connectors: ConnectorRecord[];
  jobs: JobRecord[];
  savedJobs: LocalSavedJob[];
  jobMatches: LocalJobMatch[];
  applications: ApplicationRecord[];
  savedSearches: LocalSavedSearch[];
  searchHistory: Array<{ id: string; userId: string | null; query: string; filtersJson: string; resultCount: number; createdAt: string }>;
  scanRuns: LocalScanRun[];
  notifications: LocalNotification[];
  auditLogs: LocalAuditLog[];
}

function getDbFilePath(): string {
  return path.join(process.cwd(), ".local-store", "db.json");
}

function buildInitialConnectors(): ConnectorRecord[] {
  const connectors: ConnectorRecord[] = [
    {
      id: "conn-jobbank",
      name: "Government of Canada Job Bank",
      sourceName: "Government of Canada Job Bank",
      sourceCategory: "government",
      providerKey: "jobbank",
      boardSlug: "canada",
      endpointUrl: "https://www.jobbank.gc.ca/jobsearch/jobsearch",
      requiresKey: false,
      envKeyName: null,
      status: "CONNECTED",
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      jobsRetrieved: 0,
      isEnabled: true,
      notes: "Official federal portal; enforces robots.txt Crawl-delay: 5s",
    },
    {
      id: "conn-remotive",
      name: "Remotive Public Feed",
      sourceName: "Remotive",
      sourceCategory: "remote_feed",
      providerKey: "remotive",
      boardSlug: "remote-jobs",
      endpointUrl: "https://remotive.com/api/remote-jobs",
      requiresKey: false,
      envKeyName: null,
      status: "CONNECTED",
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      jobsRetrieved: 0,
      isEnabled: true,
      notes: "Filtered strictly to Canada-eligible remote postings",
    },
    {
      id: "conn-remoteok",
      name: "RemoteOK Public Feed",
      sourceName: "RemoteOK",
      sourceCategory: "remote_feed",
      providerKey: "remoteok",
      boardSlug: "engineer",
      endpointUrl: "https://remoteok.com/api?tag=engineer",
      requiresKey: false,
      envKeyName: null,
      status: "CONNECTED",
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      jobsRetrieved: 0,
      isEnabled: true,
      notes: "Filtered strictly to Canada-eligible remote postings",
    },
    {
      id: "conn-adzuna",
      name: "Adzuna Canada API",
      sourceName: "Adzuna Canada",
      sourceCategory: "job_board",
      providerKey: "adzuna",
      boardSlug: "ca",
      endpointUrl: "https://api.adzuna.com/v1/api/jobs/ca/search/1",
      requiresKey: true,
      envKeyName: "ADZUNA_APP_ID / ADZUNA_APP_KEY",
      status: process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY ? "CONNECTED" : "AWAITING_CONFIG",
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      jobsRetrieved: 0,
      isEnabled: true,
      notes: "Authorized Canadian job board API aggregation",
    },
    {
      id: "conn-serpapi",
      name: "Google Jobs Canada (SerpAPI)",
      sourceName: "Google Jobs Canada",
      sourceCategory: "job_board",
      providerKey: "serpapi",
      boardSlug: "ca",
      endpointUrl: "https://serpapi.com/search.json?engine=google_jobs",
      requiresKey: true,
      envKeyName: "SERPAPI_KEY",
      status: process.env.SERPAPI_KEY ? "CONNECTED" : "AWAITING_CONFIG",
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      jobsRetrieved: 0,
      isEnabled: true,
      notes: "Covers Google Jobs Canada (Indeed, Glassdoor, Monster CA, Workopolis, Eluta, ZipRecruiter)",
    },
    {
      id: "conn-linkedin",
      name: "LinkedIn Jobs (Authorized Integration)",
      sourceName: "LinkedIn Jobs",
      sourceCategory: "job_board",
      providerKey: "linkedin",
      boardSlug: "ca",
      endpointUrl: null,
      requiresKey: true,
      envKeyName: "LINKEDIN_ACCESS_TOKEN",
      status: process.env.LINKEDIN_ACCESS_TOKEN ? "CONNECTED" : "AWAITING_CONFIG",
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      jobsRetrieved: 0,
      isEnabled: false,
      notes: "Requires authorized LinkedIn Partner API token",
    },
    {
      id: "conn-indeed",
      name: "Indeed Canada (Publisher Integration)",
      sourceName: "Indeed Canada",
      sourceCategory: "job_board",
      providerKey: "indeed",
      boardSlug: "ca",
      endpointUrl: null,
      requiresKey: true,
      envKeyName: "INDEED_PUBLISHER_ID",
      status: process.env.INDEED_PUBLISHER_ID ? "CONNECTED" : "AWAITING_CONFIG",
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      jobsRetrieved: 0,
      isEnabled: false,
      notes: "Requires authorized Indeed Publisher credentials",
    },
  ];

  // Add all live ATS board connectors from Canadian Company Directory
  for (const comp of CANADIAN_COMPANY_DIRECTORY) {
    if ((comp.atsProvider === "ashby" || comp.atsProvider === "greenhouse" || comp.atsProvider === "lever") && comp.atsSlug) {
      connectors.push({
        id: `conn-${comp.atsProvider}-${comp.atsSlug}`,
        name: `${comp.atsProvider.charAt(0).toUpperCase() + comp.atsProvider.slice(1)} (${comp.name})`,
        sourceName: `${comp.atsProvider.charAt(0).toUpperCase() + comp.atsProvider.slice(1)} ATS`,
        sourceCategory: "ats_feed",
        providerKey: comp.atsProvider,
        boardSlug: comp.atsSlug,
        endpointUrl:
          comp.atsProvider === "ashby"
            ? `https://api.ashbyhq.com/posting-api/job-board/${comp.atsSlug}`
            : comp.atsProvider === "greenhouse"
            ? `https://boards-api.greenhouse.io/v1/boards/${comp.atsSlug}/jobs?content=true`
            : `https://api.lever.co/v0/postings/${comp.atsSlug}?mode=json`,
        requiresKey: false,
        envKeyName: null,
        status: "CONNECTED",
        lastRunAt: null,
        lastSuccessAt: null,
        lastError: null,
        jobsRetrieved: 0,
        isEnabled: true,
        notes: `${comp.sector} — ${comp.headquarters}`,
      });
    }
  }

  return connectors;
}

function buildInitialCompanies(): CompanyRecord[] {
  return CANADIAN_COMPANY_DIRECTORY.map((c) => ({
    id: `comp-${c.slug}`,
    name: c.name,
    slug: c.slug,
    website: c.website,
    careersUrl: c.careersUrl,
    logoUrl: null,
    industry: c.industry,
    sector: c.sector,
    companySize: c.companySize,
    headquarters: c.headquarters,
    provinceCode: c.provinceCode,
    atsProvider: c.atsProvider,
    atsSlug: c.atsSlug,
    sourceStatus: c.sourceStatus,
    lastScannedAt: null,
    activeJobsCount: 0,
    locations: c.locations,
  }));
}

const globalForStore = globalThis as unknown as {
  localDb?: LocalDatabase;
};

export function loadLocalDb(): LocalDatabase {
  if (globalForStore.localDb) {
    return globalForStore.localDb;
  }

  const filePath = getDbFilePath();
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as LocalDatabase;
      // Ensure new fields exist
      parsed.categories = parsed.categories?.length ? parsed.categories : DEFAULT_JOB_CATEGORIES;
      parsed.companies = parsed.companies?.length ? parsed.companies : buildInitialCompanies();
      parsed.connectors = parsed.connectors?.length ? parsed.connectors : buildInitialConnectors();
      globalForStore.localDb = parsed;
      return parsed;
    } catch {
      // Recreate corrupted file
    }
  }

  const initial: LocalDatabase = {
    users: [],
    sessions: [],
    profiles: [],
    resumes: [],
    categories: JSON.parse(JSON.stringify(DEFAULT_JOB_CATEGORIES)),
    companies: buildInitialCompanies(),
    connectors: buildInitialConnectors(),
    jobs: [],
    savedJobs: [],
    jobMatches: [],
    applications: [],
    savedSearches: [],
    searchHistory: [],
    scanRuns: [],
    notifications: [],
    auditLogs: [],
  };

  globalForStore.localDb = initial;
  saveLocalDb(initial);
  return initial;
}

export function saveLocalDb(db: LocalDatabase): void {
  globalForStore.localDb = db;
  const filePath = getDbFilePath();
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(db, null, 2), "utf-8");
  } catch {
    // Graceful on read-only serverless FS
  }
}

/**
 * Ensures PostgreSQL has baseline categories, companies, and sources seeded when connected.
 */
export async function ensurePostgresSeeded(): Promise<void> {
  if (!(await isPostgresAvailable())) return;

  const existingCats = await prisma.jobCategory.count();
  if (existingCats === 0) {
    for (const cat of DEFAULT_JOB_CATEGORIES) {
      await prisma.jobCategory.upsert({
        where: { slug: cat.slug },
        update: {},
        create: {
          slug: cat.slug,
          name: cat.name,
          description: cat.description,
          sortOrder: cat.sortOrder,
          keywords: {
            create: [
              ...cat.titleKeywords.map((k) => ({ keyword: k, isTitle: true })),
              ...cat.skillKeywords.map((k) => ({ keyword: k, isTitle: false })),
            ],
          },
        },
      });
    }
  }

  const existingCompanies = await prisma.company.count();
  if (existingCompanies === 0) {
    for (const c of CANADIAN_COMPANY_DIRECTORY) {
      await prisma.company.upsert({
        where: { slug: c.slug },
        update: {},
        create: {
          name: c.name,
          slug: c.slug,
          website: c.website,
          careersUrl: c.careersUrl,
          industry: c.industry,
          sector: c.sector,
          companySize: c.companySize,
          headquarters: c.headquarters,
          provinceCode: c.provinceCode,
          atsProvider: c.atsProvider,
          atsSlug: c.atsSlug,
          sourceStatus: c.sourceStatus,
          locations: {
            create: c.locations.map((loc) => ({
              city: loc.city,
              provinceCode: loc.provinceCode,
              provinceName: loc.provinceName,
              country: "Canada",
              isPrimary: loc.isPrimary,
            })),
          },
        },
      });
    }
  }

  const existingConnectors = await prisma.sourceConnector.count();
  if (existingConnectors === 0) {
    const baseConnectors = buildInitialConnectors();
    const sourcesBySlug = new Map<string, string>();
    for (const conn of baseConnectors) {
      const sourceSlug = conn.sourceName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      let sourceId = sourcesBySlug.get(sourceSlug);
      if (!sourceId) {
        const src = await prisma.jobSource.upsert({
          where: { slug: sourceSlug },
          update: {},
          create: {
            name: conn.sourceName,
            slug: sourceSlug,
            category: conn.sourceCategory,
            baseUrl: conn.endpointUrl || "https://canada.ca",
            status: conn.status,
            notes: conn.notes || null,
          },
        });
        sourceId = src.id;
        sourcesBySlug.set(sourceSlug, sourceId);
      }
      await prisma.sourceConnector.upsert({
        where: { name: conn.name },
        update: {},
        create: {
          sourceId,
          name: conn.name,
          providerKey: conn.providerKey,
          boardSlug: conn.boardSlug,
          endpointUrl: conn.endpointUrl,
          requiresKey: conn.requiresKey,
          envKeyName: conn.envKeyName,
          status: conn.status,
          isEnabled: conn.isEnabled,
        },
      });
    }
  }
}

export async function recordAuditLog(entry: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, any>;
  ipAddress?: string | null;
}): Promise<void> {
  const metaStr = entry.metadata ? JSON.stringify(entry.metadata) : null;
  if (await isPostgresAvailable()) {
    try {
      await prisma.auditLog.create({
        data: {
          userId: entry.userId || null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId || null,
          metadata: metaStr,
          ipAddress: entry.ipAddress || null,
        },
      });
      return;
    } catch {
      // Fallback safely
    }
  }

  const db = loadLocalDb();
  db.auditLogs.unshift({
    id: crypto.randomUUID(),
    userId: entry.userId || null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId || null,
    metadata: metaStr,
    ipAddress: entry.ipAddress || null,
    createdAt: new Date().toISOString(),
  });
  db.auditLogs = db.auditLogs.slice(0, 500);
  saveLocalDb(db);
}
