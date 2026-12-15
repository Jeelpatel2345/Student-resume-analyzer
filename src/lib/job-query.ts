import { JobRecord, JobSearchParams } from "./types";
import { expandSearchSynonyms, classifyJobCategory } from "./categories";
import { getProvinceByCodeOrName } from "./canada";

/**
 * Evaluates all requested filters (datePosted, custom range, multi-select experience ranges,
 * min/max years, multi-select categories, province/city/remote Canada, CAD salary,
 * employment/workplace types, sponsorship, clearance, education, size, industry, easy/direct apply,
 * active/expired, boolean/synonym search, and sorting) consistently across store backends.
 */
export function filterAndSortJobs(
  jobs: JobRecord[],
  params: JobSearchParams,
  matchScoresByJobId?: Map<string, number>
): { items: JobRecord[]; total: number; page: number; pageSize: number; totalPages: number } {
  const nowMs = Date.now();
  let filtered = jobs.slice();

  // Active vs Expired
  if (params.activeOnly !== false) {
    filtered = filtered.filter((j) => j.isActive);
  } else if (params.activeOnly === false) {
    // Allow explicit expired filter when requested via activeOnly=false? Wait: handle explicit status param in caller if needed.
  }

  // Categories (multi-select)
  if (params.categories && params.categories.length > 0) {
    const catSet = new Set(params.categories.map((c) => c.toLowerCase()));
    filtered = filtered.filter((j) => catSet.has(j.categorySlug.toLowerCase()));
  }

  // Date Posted (uses original publishedAt timestamp, never discoveredAt!)
  if (params.datePosted && params.datePosted !== "all") {
    const hoursMap: Record<string, number> = {
      "24h": 24,
      "48h": 48,
      "3d": 72,
      "7d": 168,
      "14d": 336,
      "30d": 720,
      "90d": 2160,
    };
    if (params.datePosted === "custom") {
      const fromMs = params.dateFrom ? Date.parse(params.dateFrom) : null;
      const toMs = params.dateTo ? Date.parse(params.dateTo) + 86_400_000 - 1 : null;
      filtered = filtered.filter((j) => {
        const pubMs = Date.parse(j.publishedAt);
        if (Number.isNaN(pubMs)) return false;
        if (fromMs && !Number.isNaN(fromMs) && pubMs < fromMs) return false;
        if (toMs && !Number.isNaN(toMs) && pubMs > toMs) return false;
        return true;
      });
    } else if (hoursMap[params.datePosted]) {
      const cutoff = nowMs - hoursMap[params.datePosted] * 3_600_000;
      filtered = filtered.filter((j) => {
        const pubMs = Date.parse(j.publishedAt);
        return !Number.isNaN(pubMs) && pubMs >= cutoff;
      });
    }
  }

  // Multi-select Experience Ranges + Min/Max Years
  if (params.experienceRanges && params.experienceRanges.length > 0) {
    const targets = new Set(params.experienceRanges.map((r) => r.toLowerCase()));
    filtered = filtered.filter((j) => {
      const bucketsLower = j.experienceBuckets.map((b) => b.toLowerCase());
      const levelLower = j.experienceLevel.toLowerCase();
      return Array.from(targets).some(
        (t) => bucketsLower.includes(t) || levelLower.includes(t)
      );
    });
  }
  if (typeof params.expMinYears === "number" && !Number.isNaN(params.expMinYears)) {
    filtered = filtered.filter((j) => {
      const jMax = j.experienceMaxYears ?? j.experienceMinYears ?? 10;
      return jMax >= params.expMinYears!;
    });
  }
  if (typeof params.expMaxYears === "number" && !Number.isNaN(params.expMaxYears)) {
    filtered = filtered.filter((j) => {
      const jMin = j.experienceMinYears ?? 0;
      return jMin <= params.expMaxYears!;
    });
  }

  // Employment Type
  if (params.employmentTypes && params.employmentTypes.length > 0) {
    const empSet = new Set(params.employmentTypes.map((e) => e.toUpperCase()));
    filtered = filtered.filter((j) => empSet.has(j.employmentType));
  }

  // Workplace Type
  if (params.workplaceTypes && params.workplaceTypes.length > 0) {
    const wpSet = new Set(params.workplaceTypes.map((w) => w.toUpperCase()));
    filtered = filtered.filter((j) => wpSet.has(j.workplaceType));
  }

  // Provinces / Territories (multi-select)
  if (params.provinces && params.provinces.length > 0) {
    const provCodes = new Set(
      params.provinces.map((p) => (getProvinceByCodeOrName(p)?.code || p).toUpperCase())
    );
    filtered = filtered.filter((j) => {
      if (j.provinceCode && provCodes.has(j.provinceCode.toUpperCase())) return true;
      if (provCodes.has("REMOTE_CA") && j.isRemoteCanada) return true;
      return false;
    });
  }

  // City filter
  if (params.city && params.city.trim()) {
    const cityQ = params.city.trim().toLowerCase();
    filtered = filtered.filter(
      (j) =>
        (j.city && j.city.toLowerCase().includes(cityQ)) ||
        j.locationRaw.toLowerCase().includes(cityQ)
    );
  }

  // Remote across Canada
  if (params.remoteCanadaOnly) {
    filtered = filtered.filter((j) => j.isRemoteCanada || j.workplaceType === "REMOTE");
  }

  // Salary filtering (normalized CAD annual comparison)
  if (params.salaryPeriod && params.salaryPeriod !== "any") {
    filtered = filtered.filter((j) => j.salaryPeriod === params.salaryPeriod);
  }
  if (typeof params.salaryMin === "number" && params.salaryMin > 0) {
    filtered = filtered.filter((j) => {
      if (j.salaryMaxCad === null && j.salaryMinCad === null) {
        return Boolean(params.includeUndisclosedSalary);
      }
      const upper = j.salaryMaxCad ?? j.salaryMinCad ?? 0;
      return upper >= params.salaryMin!;
    });
  }
  if (typeof params.salaryMax === "number" && params.salaryMax > 0) {
    filtered = filtered.filter((j) => {
      if (j.salaryMinCad === null && j.salaryMaxCad === null) {
        return Boolean(params.includeUndisclosedSalary);
      }
      const lower = j.salaryMinCad ?? j.salaryMaxCad ?? 0;
      return lower <= params.salaryMax!;
    });
  }

  // Additional Filters
  if (params.sponsorshipOnly) {
    filtered = filtered.filter((j) => j.sponsorshipAvailable);
  }
  if (params.clearance && params.clearance !== "any") {
    const clQ = params.clearance.toLowerCase();
    if (clQ === "none") {
      filtered = filtered.filter((j) => !j.clearanceRequired);
    } else if (clQ === "required") {
      filtered = filtered.filter((j) => Boolean(j.clearanceRequired));
    } else {
      filtered = filtered.filter(
        (j) => j.clearanceRequired && j.clearanceRequired.toLowerCase().includes(clQ)
      );
    }
  }
  if (params.education && params.education !== "any") {
    const edQ = params.education.toLowerCase();
    filtered = filtered.filter(
      (j) => j.educationRequired && j.educationRequired.toLowerCase().includes(edQ)
    );
  }
  if (params.companySize && params.companySize !== "any") {
    const szQ = params.companySize.toLowerCase();
    filtered = filtered.filter(
      (j) => j.companySize && j.companySize.toLowerCase().includes(szQ)
    );
  }
  if (params.industry && params.industry !== "any") {
    const indQ = params.industry.toLowerCase();
    filtered = filtered.filter(
      (j) => j.industry && j.industry.toLowerCase().includes(indQ)
    );
  }
  if (params.easyApplyOnly) {
    filtered = filtered.filter((j) => j.easyApply);
  }
  if (params.directApplyOnly) {
    filtered = filtered.filter((j) => j.directApply);
  }
  if (params.sourceName && params.sourceName !== "all") {
    const srcQ = params.sourceName.toLowerCase();
    filtered = filtered.filter((j) => j.sourceName.toLowerCase().includes(srcQ));
  }
  if (params.companyName && params.companyName.trim()) {
    const compQ = params.companyName.trim().toLowerCase();
    filtered = filtered.filter((j) => j.companyName.toLowerCase().includes(compQ));
  }

  // Central Search with Boolean (AND / OR / NOT/-), exact/partial, synonyms, skill/company/location
  const relevanceMap = new Map<string, number>();
  if (params.q && params.q.trim()) {
    const rawQ = params.q.trim();
    const { mustTerms, orGroups, excludeTerms } = parseBooleanQuery(rawQ);

    filtered = filtered.filter((j) => {
      const haystack = [
        j.title,
        j.companyName,
        j.locationRaw,
        j.city || "",
        j.provinceName || "",
        j.provinceCode || "",
        j.description,
        j.requiredSkills.join(" "),
        j.preferredSkills.join(" "),
      ]
        .join(" ")
        .toLowerCase();

      // Exclusions (-term or NOT term)
      for (const ex of excludeTerms) {
        if (haystack.includes(ex)) return false;
      }

      // Required terms (AND) with synonym expansion
      for (const term of mustTerms) {
        const synonyms = expandSearchSynonyms(term);
        const matchedAny = synonyms.some((syn) => haystack.includes(syn));
        if (!matchedAny) return false;
      }

      // OR groups
      if (orGroups.length > 0) {
        const matchedOr = orGroups.some((term) => {
          const synonyms = expandSearchSynonyms(term);
          return synonyms.some((syn) => haystack.includes(syn));
        });
        if (!matchedOr) return false;
      }

      // Score relevance
      let score = 0;
      const titleLower = j.title.toLowerCase();
      const qLower = rawQ.toLowerCase();
      if (titleLower === qLower) score += 100;
      else if (titleLower.includes(qLower)) score += 60;
      if (j.companyName.toLowerCase().includes(qLower)) score += 35;
      for (const term of [...mustTerms, ...orGroups]) {
        if (titleLower.includes(term)) score += 25;
        if (j.requiredSkills.some((s) => s.toLowerCase().includes(term))) score += 20;
      }
      relevanceMap.set(j.id, score);
      return true;
    });
  }

  // Sorting
  const sort = params.sort || "latest";
  filtered.sort((a, b) => {
    if (sort === "latest") {
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    }
    if (sort === "salary") {
      const sa = a.salaryMaxCad ?? a.salaryMinCad ?? -1;
      const sb = b.salaryMaxCad ?? b.salaryMinCad ?? -1;
      if (sb !== sa) return sb - sa;
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    }
    if (sort === "company") {
      const cmp = a.companyName.localeCompare(b.companyName);
      if (cmp !== 0) return cmp;
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    }
    // relevance
    const ra = (relevanceMap.get(a.id) ?? 0) + (matchScoresByJobId?.get(a.id) ?? 0);
    const rb = (relevanceMap.get(b.id) ?? 0) + (matchScoresByJobId?.get(b.id) ?? 0);
    if (rb !== ra) return rb - ra;
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  });

  // Pagination (never load unbounded list into browser)
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 20));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return { items, total, page, pageSize, totalPages };
}

function parseBooleanQuery(raw: string): {
  mustTerms: string[];
  orGroups: string[];
  excludeTerms: string[];
} {
  const mustTerms: string[] = [];
  const orGroups: string[] = [];
  const excludeTerms: string[] = [];

  // Extract quoted phrases or tokens
  const hasOr = /\s+OR\s+/i.test(raw);
  if (hasOr) {
    const parts = raw.split(/\s+OR\s+/i);
    for (const p of parts) {
      const clean = p.replace(/^["']|["']$/g, "").trim().toLowerCase();
      if (clean) orGroups.push(clean);
    }
    return { mustTerms, orGroups, excludeTerms };
  }

  const tokens = raw.match(/"[^"]+"|[^\s]+/g) || [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.toUpperCase() === "AND") continue;
    if (tok.toUpperCase() === "NOT" && tokens[i + 1]) {
      excludeTerms.push(tokens[i + 1].replace(/^["']|["']$/g, "").toLowerCase());
      i++;
      continue;
    }
    if (tok.startsWith("-") && tok.length > 1) {
      excludeTerms.push(tok.slice(1).replace(/^["']|["']$/g, "").toLowerCase());
      continue;
    }
    const clean = tok.replace(/^["']|["']$/g, "").trim().toLowerCase();
    if (clean) mustTerms.push(clean);
  }

  return { mustTerms, orGroups, excludeTerms };
}
