import crypto from "crypto";
import { prisma, isPostgresAvailable } from "./prisma";
import { loadLocalDb, saveLocalDb, ensurePostgresSeeded, LocalScanRun } from "./store";
import { CANADIAN_COMPANY_DIRECTORY } from "./company-directory";
import { parseCanadianLocation } from "./canada";
import { classifyJobCategory } from "./categories";
import {
  computeDedupeHash,
  extractAndNormalizeSalary,
  extractExperienceRequirements,
  extractRequirementsAndMetadata,
  extractSkillsFromText,
  normalizeTitle,
  stripHtml,
} from "./normalizer";
import { fetchAshbyBoard } from "./connectors/ashby";
import { fetchGreenhouseBoard } from "./connectors/greenhouse";
import { fetchLeverBoard } from "./connectors/lever";
import { fetchJobBankCanada } from "./connectors/jobbank";
import { fetchRemoteOkCanadaJobs, fetchRemotiveCanadaJobs } from "./connectors/remote-feeds";
import {
  fetchAdzunaCanada,
  fetchGoogleJobsCanada,
  getOptionalBoardRegistryStatus,
} from "./connectors/external-apis";
import { ConnectorFetchResult, RawDiscoveredJob } from "./connectors/types";
import { JobRecord } from "./types";

/**
 * Normalizes a raw connector job into a strictly Canada-only JobRecord.
 * Returns null if the position is not eligible in Canada.
 */
export function normalizeDiscoveredJob(raw: RawDiscoveredJob): JobRecord | null {
  const locParsed = parseCanadianLocation(raw.locationRaw, {
    isRemoteFlag: raw.isRemoteFlag,
    secondaryLocations: raw.secondaryLocations,
    allowNorthAmericaRemote: raw.allowNorthAmericaRemote,
  });

  if (!locParsed || !locParsed.isCanada) {
    return null;
  }

  const cleanDesc = stripHtml(raw.descriptionHtmlOrText);
  const skills = extractSkillsFromText(`${raw.title}\n${cleanDesc}`, raw.seedSkills || []);
  const categorySlug = classifyJobCategory(raw.title, cleanDesc, skills);
  const exp = extractExperienceRequirements(raw.title, cleanDesc);
  const salary = extractAndNormalizeSalary(raw.salaryText, cleanDesc);
  const meta = extractRequirementsAndMetadata(cleanDesc);

  const combinedLocHint = `${raw.locationRaw} ${raw.workplaceHint || ""}`.toLowerCase();
  let workplaceType: JobRecord["workplaceType"] = "HYBRID";
  if (combinedLocHint.includes("hybrid")) workplaceType = "HYBRID";
  else if (locParsed.isRemoteCanada || raw.isRemoteFlag || /\bremote\b/i.test(combinedLocHint)) {
    workplaceType = "REMOTE";
  } else if (/\bon-?site\b|\bin-?office\b/i.test(combinedLocHint)) {
    workplaceType = "ONSITE";
  }

  const empCombined = `${raw.title} ${raw.employmentHint || ""}`.toLowerCase();
  let employmentType: JobRecord["employmentType"] = "FULL_TIME";
  if (/\bintern(?:ship)?\b|\bco-?op\b/i.test(empCombined)) employmentType = "INTERNSHIP";
  else if (/\bpart[\s-]?time\b/i.test(empCombined)) employmentType = "PART_TIME";
  else if (/\bfreelance\b/i.test(empCombined)) employmentType = "FREELANCE";
  else if (/\bcontract\b/i.test(empCombined)) employmentType = "CONTRACT";
  else if (/\btemporary\b/i.test(empCombined)) employmentType = "TEMPORARY";
  else if (/\bpermanent\b/i.test(empCombined)) employmentType = "PERMANENT";

  const dedupeHash = computeDedupeHash(
    raw.companyName,
    raw.title,
    locParsed.provinceCode,
    locParsed.city,
    raw.externalId,
    raw.sourceName
  );

  const nowIso = new Date().toISOString();
  const parsedPub = Date.parse(raw.publishedAt);
  const publishedAt = !Number.isNaN(parsedPub) ? new Date(parsedPub).toISOString() : nowIso;

  return {
    id: crypto.randomUUID(),
    externalId: raw.externalId,
    dedupeHash,
    sourceName: raw.sourceName,
    companyId: `comp-${raw.companySlug}`,
    companyName: raw.companyName,
    companyLogo: raw.companyLogo || null,
    categorySlug,
    title: raw.title.trim(),
    normalizedTitle: normalizeTitle(raw.title),
    locationRaw: locParsed.normalizedLabel,
    city: locParsed.city,
    provinceCode: locParsed.provinceCode,
    provinceName: locParsed.provinceName,
    country: "Canada",
    isRemoteCanada: locParsed.isRemoteCanada,
    remoteScope: locParsed.remoteScope,
    workplaceType,
    employmentType,
    experienceLevel: exp.level,
    experienceMinYears: exp.minYears,
    experienceMaxYears: exp.maxYears,
    experienceBuckets: exp.buckets,
    salaryOriginal: salary.salaryOriginal,
    salaryCurrency: salary.salaryCurrency,
    salaryPeriod: salary.salaryPeriod,
    salaryMinCad: salary.salaryMinCad,
    salaryMaxCad: salary.salaryMaxCad,
    description: cleanDesc.slice(0, 6000),
    responsibilities: [],
    requiredSkills: skills,
    preferredSkills: [],
    requirements: [],
    workAuthorization: meta.workAuthorization,
    sponsorshipAvailable: meta.sponsorshipAvailable,
    clearanceRequired: meta.clearanceRequired,
    educationRequired: meta.educationRequired,
    easyApply: Boolean(raw.easyApply),
    directApply: raw.directApply !== false,
    companySize: raw.companySize || null,
    industry: raw.industry || null,
    applyUrl: raw.applyUrl,
    publishedAt,
    discoveredAt: nowIso,
    lastVerifiedAt: nowIso,
    applicationDeadline: raw.applicationDeadline || null,
    isActive: true,
  };
}

let activeScanPromise: Promise<LocalScanRun> | null = null;

/**
 * Executes a multi-source Canadian job scan across connected Ashby, Greenhouse, Lever,
 * Government of Canada Job Bank, Remotive, RemoteOK, and configured API connectors.
 * Deduplicates by canonical hash, expires stale postings, and logs per-source telemetry.
 */
export async function runCanadaJobScan(
  trigger: "manual" | "cron" | "bootstrap" = "manual",
  options?: { includeJobBank?: boolean; maxBoards?: number }
): Promise<LocalScanRun> {
  if (activeScanPromise) return activeScanPromise;

  activeScanPromise = (async () => {
    const startedAt = new Date().toISOString();
    const logs: LocalScanRun["logs"] = [];
    const results: ConnectorFetchResult[] = [];

    const atsCompanies = CANADIAN_COMPANY_DIRECTORY.filter(
      (c) => (c.atsProvider === "ashby" || c.atsProvider === "greenhouse" || c.atsProvider === "lever") && c.atsSlug
    ).slice(0, options?.maxBoards ?? 25);

    // Run ATS boards and fast JSON feeds concurrently in controlled chunks
    const tasks: Array<() => Promise<ConnectorFetchResult>> = atsCompanies.map((comp) => {
      if (comp.atsProvider === "ashby") {
        return () =>
          fetchAshbyBoard({
            companyName: comp.name,
            companySlug: comp.slug,
            boardSlug: comp.atsSlug!,
            industry: comp.industry,
            companySize: comp.companySize,
          });
      }
      if (comp.atsProvider === "greenhouse") {
        return () =>
          fetchGreenhouseBoard({
            companyName: comp.name,
            companySlug: comp.slug,
            boardSlug: comp.atsSlug!,
            industry: comp.industry,
            companySize: comp.companySize,
          });
      }
      return () =>
        fetchLeverBoard({
          companyName: comp.name,
          companySlug: comp.slug,
          boardSlug: comp.atsSlug!,
          industry: comp.industry,
          companySize: comp.companySize,
        });
    });

    tasks.push(() => fetchRemotiveCanadaJobs());
    tasks.push(() => fetchRemoteOkCanadaJobs());
    tasks.push(() => fetchAdzunaCanada());
    tasks.push(() => fetchGoogleJobsCanada());

    const chunkSize = 6;
    for (let i = 0; i < tasks.length; i += chunkSize) {
      const batch = await Promise.all(tasks.slice(i, i + chunkSize).map((fn) => fn()));
      results.push(...batch);
    }

    // Run Government of Canada Job Bank sequentially respecting Crawl-delay: 5s
    if (options?.includeJobBank !== false) {
      const jbResult = await fetchJobBankCanada(
        trigger === "bootstrap" ? ["cybersecurity", "software engineer"] : undefined
      );
      results.push(jbResult);
    }

    // Also include optional registry statuses so source monitor accurately shows AWAITING_CONFIG
    const optionalStatuses = getOptionalBoardRegistryStatus();

    const normalizedJobs: JobRecord[] = [];
    const seenBatchHashes = new Set<string>();
    let failedSources = 0;
    let totalRetrieved = 0;
    let batchDuplicates = 0;

    for (const res of results) {
      totalRetrieved += res.jobs.length;
      if (res.status === "ERROR" || res.status === "UNAVAILABLE" || res.status === "RATE_LIMITED") {
        failedSources += 1;
      }

      let insertedFromSource = 0;
      let dupesFromSource = 0;

      for (const raw of res.jobs) {
        const norm = normalizeDiscoveredJob(raw);
        if (!norm) continue;

        if (seenBatchHashes.has(norm.dedupeHash)) {
          dupesFromSource += 1;
          batchDuplicates += 1;
          continue;
        }
        seenBatchHashes.add(norm.dedupeHash);
        normalizedJobs.push(norm);
        insertedFromSource += 1;
      }

      logs.push({
        id: crypto.randomUUID(),
        sourceName: res.connectorName,
        status: res.status === "CONNECTED" ? "success" : res.status === "AWAITING_CONFIG" ? "skipped" : "error",
        retrieved: res.jobs.length,
        inserted: insertedFromSource,
        duplicates: dupesFromSource,
        durationMs: res.durationMs,
        message: res.message || null,
      });
    }

    for (const opt of optionalStatuses) {
      logs.push({
        id: crypto.randomUUID(),
        sourceName: opt.connectorName,
        status: opt.status === "CONNECTED" ? "success" : "skipped",
        retrieved: 0,
        inserted: 0,
        duplicates: 0,
        durationMs: 0,
        message: opt.message || null,
      });
    }

    const { newCount, updatedCount, dupesCount, expiredCount } = await persistScannedJobs(
      normalizedJobs,
      results
    );

    const finishedAt = new Date().toISOString();
    const nextScheduledAt = new Date(Date.now() + 6 * 3_600_000).toISOString(); // every 6 hours

    const scanRun: LocalScanRun = {
      id: crypto.randomUUID(),
      trigger,
      status: failedSources > 0 ? (normalizedJobs.length > 0 ? "partial" : "failed") : "completed",
      startedAt,
      finishedAt,
      nextScheduledAt,
      totalRetrieved,
      newJobs: newCount,
      updatedJobs: updatedCount,
      duplicates: batchDuplicates + dupesCount,
      expiredJobs: expiredCount,
      failedSources,
      logs,
    };

    await persistScanRun(scanRun, results);
    await evaluateSavedSearchAlerts(normalizedJobs);

    return scanRun;
  })();

  try {
    return await activeScanPromise;
  } finally {
    activeScanPromise = null;
  }
}

async function persistScannedJobs(
  jobs: JobRecord[],
  connectorResults: ConnectorFetchResult[]
): Promise<{ newCount: number; updatedCount: number; dupesCount: number; expiredCount: number }> {
  const now = new Date();
  let newCount = 0;
  let updatedCount = 0;
  let dupesCount = 0;
  let expiredCount = 0;

  if (await isPostgresAvailable()) {
    await ensurePostgresSeeded();

    const [allCompanies, allCategories, existingRows] = await Promise.all([
      prisma.company.findMany({ select: { id: true, name: true } }),
      prisma.jobCategory.findMany({ select: { id: true, slug: true } }),
      prisma.job.findMany({
        where: { dedupeHash: { in: jobs.map((j) => j.dedupeHash) } },
        select: { id: true, dedupeHash: true },
      }),
    ]);

    const companyByName = new Map(allCompanies.map((c) => [c.name.toLowerCase(), c.id]));
    const categoryBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));
    const existingByHash = new Map(existingRows.map((r) => [r.dedupeHash, r.id]));

    const existingIds: string[] = [];
    const newJobRows: any[] = [];
    const newSkillRows: Array<{ jobId: string; skill: string; isRequired: boolean }> = [];

    for (const j of jobs) {
      const existingId = existingByHash.get(j.dedupeHash);
      if (existingId) {
        dupesCount += 1;
        updatedCount += 1;
        existingIds.push(existingId);
      } else {
        newCount += 1;
        newJobRows.push({
          id: j.id,
          externalId: j.externalId,
          dedupeHash: j.dedupeHash,
          sourceName: j.sourceName,
          companyId: companyByName.get(j.companyName.toLowerCase()) || null,
          companyName: j.companyName,
          companyLogo: j.companyLogo,
          categoryId: categoryBySlug.get(j.categorySlug) || null,
          categorySlug: j.categorySlug,
          title: j.title,
          normalizedTitle: j.normalizedTitle,
          locationRaw: j.locationRaw,
          city: j.city,
          provinceCode: j.provinceCode,
          provinceName: j.provinceName,
          country: "Canada",
          isRemoteCanada: j.isRemoteCanada,
          remoteScope: j.remoteScope,
          workplaceType: j.workplaceType,
          employmentType: j.employmentType,
          experienceLevel: j.experienceLevel,
          experienceMinYears: j.experienceMinYears,
          experienceMaxYears: j.experienceMaxYears,
          experienceBuckets: JSON.stringify(j.experienceBuckets),
          salaryOriginal: j.salaryOriginal,
          salaryCurrency: j.salaryCurrency,
          salaryPeriod: j.salaryPeriod,
          salaryMinCad: j.salaryMinCad,
          salaryMaxCad: j.salaryMaxCad,
          description: j.description,
          responsibilities: JSON.stringify(j.responsibilities),
          workAuthorization: j.workAuthorization,
          sponsorshipAvailable: j.sponsorshipAvailable,
          clearanceRequired: j.clearanceRequired,
          educationRequired: j.educationRequired,
          easyApply: j.easyApply,
          directApply: j.directApply,
          applyUrl: j.applyUrl,
          publishedAt: new Date(j.publishedAt),
          discoveredAt: now,
          lastVerifiedAt: now,
          applicationDeadline: j.applicationDeadline ? new Date(j.applicationDeadline) : null,
          isActive: true,
        });
        for (const sk of j.requiredSkills) {
          newSkillRows.push({ jobId: j.id, skill: sk, isRequired: true });
        }
      }
    }

    if (existingIds.length > 0) {
      await prisma.job.updateMany({
        where: { id: { in: existingIds } },
        data: { lastVerifiedAt: now, isActive: true },
      });
    }

    if (newJobRows.length > 0) {
      await prisma.job.createMany({ data: newJobRows, skipDuplicates: true });
    }
    if (newSkillRows.length > 0) {
      await prisma.jobSkill.createMany({ data: newSkillRows, skipDuplicates: true });
    }

    // Expire jobs past applicationDeadline or not verified in 14+ days
    const staleCutoff = new Date(Date.now() - 14 * 86_400_000);
    const expiredRes = await prisma.job.updateMany({
      where: {
        isActive: true,
        OR: [
          { applicationDeadline: { lt: now } },
          { lastVerifiedAt: { lt: staleCutoff } },
        ],
      },
      data: { isActive: false },
    });
    expiredCount = expiredRes.count;

    // Update company activeJobsCount
    const counts = await prisma.job.groupBy({
      by: ["companyId"],
      where: { isActive: true, companyId: { not: null } },
      _count: { id: true },
    });
    await Promise.all(
      counts
        .filter((c) => c.companyId)
        .map((c) =>
          prisma.company.update({
            where: { id: c.companyId! },
            data: { activeJobsCount: c._count.id, lastScannedAt: now },
          })
        )
    );

    return { newCount, updatedCount, dupesCount, expiredCount };
  }

  // Local Disk Store
  const db = loadLocalDb();
  const byHash = new Map<string, number>();
  db.jobs.forEach((existing, idx) => byHash.set(existing.dedupeHash, idx));

  for (const j of jobs) {
    const idx = byHash.get(j.dedupeHash);
    if (typeof idx === "number") {
      dupesCount += 1;
      updatedCount += 1;
      const prev = db.jobs[idx];
      db.jobs[idx] = {
        ...prev,
        lastVerifiedAt: now.toISOString(),
        isActive: true,
        salaryOriginal: j.salaryOriginal ?? prev.salaryOriginal,
        salaryMinCad: j.salaryMinCad ?? prev.salaryMinCad,
        salaryMaxCad: j.salaryMaxCad ?? prev.salaryMaxCad,
        description: j.description.length > prev.description.length ? j.description : prev.description,
      };
    } else {
      newCount += 1;
      byHash.set(j.dedupeHash, db.jobs.length);
      db.jobs.push(j);
    }
  }

  // Expire jobs past deadline or stale >14 days
  const staleMs = Date.now() - 14 * 86_400_000;
  for (const job of db.jobs) {
    if (!job.isActive) continue;
    const pastDeadline = job.applicationDeadline && Date.parse(job.applicationDeadline) < Date.now();
    const isStale = Date.parse(job.lastVerifiedAt) < staleMs;
    if (pastDeadline || isStale) {
      job.isActive = false;
      expiredCount += 1;
    }
  }

  // Update company stats
  const countsByComp = new Map<string, number>();
  for (const job of db.jobs) {
    if (!job.isActive) continue;
    const key = job.companyName.toLowerCase();
    countsByComp.set(key, (countsByComp.get(key) || 0) + 1);
  }
  for (const comp of db.companies) {
    comp.activeJobsCount = countsByComp.get(comp.name.toLowerCase()) || 0;
    if (connectorResults.some((r) => r.connectorName.includes(comp.name) && r.status === "CONNECTED")) {
      comp.lastScannedAt = now.toISOString();
    }
  }

  saveLocalDb(db);
  return { newCount, updatedCount, dupesCount, expiredCount };
}

async function persistScanRun(run: LocalScanRun, connectorResults: ConnectorFetchResult[]): Promise<void> {
  if (await isPostgresAvailable()) {
    await prisma.scanRun.create({
      data: {
        id: run.id,
        trigger: run.trigger,
        status: run.status,
        startedAt: new Date(run.startedAt),
        finishedAt: run.finishedAt ? new Date(run.finishedAt) : null,
        nextScheduledAt: run.nextScheduledAt ? new Date(run.nextScheduledAt) : null,
        totalRetrieved: run.totalRetrieved,
        newJobs: run.newJobs,
        updatedJobs: run.updatedJobs,
        duplicates: run.duplicates,
        expiredJobs: run.expiredJobs,
        failedSources: run.failedSources,
        logs: {
          create: run.logs.map((l) => ({
            sourceName: l.sourceName,
            status: l.status,
            retrieved: l.retrieved,
            inserted: l.inserted,
            duplicates: l.duplicates,
            durationMs: l.durationMs,
            message: l.message,
          })),
        },
      },
    });

    for (const res of connectorResults) {
      await prisma.sourceConnector.updateMany({
        where: { name: res.connectorName },
        data: {
          status: res.status,
          lastRunAt: new Date(),
          lastSuccessAt: res.status === "CONNECTED" ? new Date() : undefined,
          lastError: res.status === "CONNECTED" ? null : res.message || null,
          jobsRetrieved: res.jobs.length,
        },
      });
    }
    return;
  }

  const db = loadLocalDb();
  db.scanRuns.unshift(run);
  db.scanRuns = db.scanRuns.slice(0, 30);

  for (const res of connectorResults) {
    const conn = db.connectors.find((c) => c.name === res.connectorName);
    if (conn) {
      conn.status = res.status;
      conn.lastRunAt = new Date().toISOString();
      if (res.status === "CONNECTED") {
        conn.lastSuccessAt = conn.lastRunAt;
        conn.lastError = null;
      } else {
        conn.lastError = res.message || null;
      }
      conn.jobsRetrieved = res.jobs.length;
    }
  }
  saveLocalDb(db);
}

async function evaluateSavedSearchAlerts(newJobs: JobRecord[]): Promise<void> {
  if (newJobs.length === 0) return;

  if (await isPostgresAvailable()) {
    const searches = await prisma.savedSearch.findMany({ where: { alertsEnabled: true } });
    for (const s of searches) {
      const q = (s.query || "").toLowerCase();
      const matched = newJobs.filter((j) =>
        !q || j.title.toLowerCase().includes(q) || j.description.toLowerCase().includes(q)
      );
      if (matched.length > 0) {
        await prisma.savedSearch.update({
          where: { id: s.id },
          data: { lastMatchedAt: new Date(), newMatchesCount: { increment: matched.length } },
        });
        await prisma.notification.create({
          data: {
            userId: s.userId,
            title: `${matched.length} new Canadian jobs match "${s.name}"`,
            message: `Latest: ${matched[0].title} at ${matched[0].companyName} (${matched[0].locationRaw})`,
            linkUrl: `/jobs?q=${encodeURIComponent(s.query || "")}`,
          },
        });
      }
    }
    return;
  }

  const db = loadLocalDb();
  for (const s of db.savedSearches) {
    if (!s.alertsEnabled) continue;
    const q = (s.query || "").toLowerCase();
    const matched = newJobs.filter((j) =>
      !q || j.title.toLowerCase().includes(q) || j.description.toLowerCase().includes(q)
    );
    if (matched.length > 0) {
      s.lastMatchedAt = new Date().toISOString();
      s.newMatchesCount += matched.length;
      db.notifications.unshift({
        id: crypto.randomUUID(),
        userId: s.userId,
        title: `${matched.length} new Canadian jobs match "${s.name}"`,
        message: `Latest: ${matched[0].title} at ${matched[0].companyName} (${matched[0].locationRaw})`,
        linkUrl: `/jobs?q=${encodeURIComponent(s.query || "")}`,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }
  saveLocalDb(db);
}
