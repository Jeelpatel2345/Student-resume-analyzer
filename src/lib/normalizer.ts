import crypto from "crypto";
import { EmploymentTypeValue, WorkplaceTypeValue } from "./types";

/**
 * Strips HTML tags and normalizes whitespace safely without XSS injection risk.
 */
export function stripHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeDedupeHash(
  companyName: string,
  title: string,
  provinceCode: string | null,
  city: string | null,
  externalId?: string | null,
  sourceName?: string
): string {
  // Prefer cross-source deduplication on company + normalized title + city/province
  const comp = companyName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const t = normalizeTitle(title);
  const loc = (city || provinceCode || "canada").toLowerCase().replace(/[^a-z0-9]/g, "");
  const canonical = `${comp}::${t}::${loc}`;
  // If title is very generic or missing, include externalId+source
  const input = t.length >= 4 ? canonical : `${sourceName || ""}::${externalId || ""}::${canonical}`;
  return crypto.createHash("sha256").update(input).digest("hex");
}

export interface ExtractedExperience {
  minYears: number | null;
  maxYears: number | null;
  level: string;
  buckets: string[];
}

export function extractExperienceRequirements(title: string, description: string): ExtractedExperience {
  const titleLower = title.toLowerCase();
  const text = `${title}\n${description}`;
  const buckets = new Set<string>();

  let minYears: number | null = null;
  let maxYears: number | null = null;

  // Match patterns like "3-5 years", "3 to 5 years", "5+ years", "at least 2 years"
  const rangeMatch = text.match(/(\d{1,2})\s*(?:-|to|–)\s*(\d{1,2})\s*\+?\s*years?(?:\s+of)?(?:\s+relevant|\s+industry|\s+professional|\s+work)?\s*(?:experience)?/i);
  const plusMatch = text.match(/(?:minimum|min\.?|at least|\+)?\s*(\d{1,2})\s*\+\s*years?(?:\s+of)?(?:\s+experience)?/i) ||
    text.match(/(?:minimum|min\.?|at least)\s+(?:of\s+)?(\d{1,2})\s*years?(?:\s+of)?\s+experience/i);

  if (rangeMatch) {
    minYears = parseInt(rangeMatch[1], 10);
    maxYears = parseInt(rangeMatch[2], 10);
  } else if (plusMatch) {
    minYears = parseInt(plusMatch[1], 10);
    maxYears = minYears + 3;
  }

  // Title seniority checks
  const isIntern = /\b(intern|internship|co-op|coop|student)\b/i.test(titleLower);
  const isFresher = /\b(new grad|fresher|entry[\s-]level|junior|jr\.?)\b/i.test(titleLower);
  const isSenior = /\b(senior|sr\.?|iii|iv)\b/i.test(titleLower);
  const isLead = /\b(lead|tech lead|team lead|staff)\b/i.test(titleLower);
  const isPrincipal = /\b(principal|distinguished|fellow|architect)\b/i.test(titleLower);
  const isManager = /\b(manager|director|head of|vp)\b/i.test(titleLower);

  if (isIntern) {
    buckets.add("Internship");
    if (minYears === null) { minYears = 0; maxYears = 1; }
  }
  if (isFresher) {
    buckets.add("Fresher");
    buckets.add("0-1 years");
    if (minYears === null) { minYears = 0; maxYears = 2; }
  }
  if (isSenior) {
    buckets.add("Senior");
    if (minYears === null) { minYears = 5; maxYears = 8; }
  }
  if (isLead) {
    buckets.add("Lead");
    if (minYears === null) { minYears = 6; maxYears = 10; }
  }
  if (isPrincipal) {
    buckets.add("Principal");
    if (minYears === null) { minYears = 8; maxYears = 15; }
  }
  if (isManager) {
    buckets.add("Manager");
    if (minYears === null) { minYears = 5; maxYears = 12; }
  }

  // Fallback default Mid Level if nothing explicit
  if (minYears === null && buckets.size === 0) {
    minYears = 2;
    maxYears = 5;
  }

  const lo = minYears ?? 0;
  const hi = maxYears ?? lo;

  const yearBuckets: Array<[string, number, number]> = [
    ["0-1 years", 0, 1],
    ["1-2 years", 1, 2],
    ["2-3 years", 2, 3],
    ["3-4 years", 3, 4],
    ["4-5 years", 4, 5],
    ["5-6 years", 5, 6],
    ["6-8 years", 6, 8],
    ["8-10 years", 8, 10],
    ["10+ years", 10, 99],
  ];

  for (const [label, bMin, bMax] of yearBuckets) {
    if (lo <= bMax && hi >= bMin) {
      buckets.add(label);
    }
  }

  if (lo >= 5) buckets.add("Senior");

  let level = "Mid Level";
  if (isIntern) level = "Internship";
  else if (isFresher || lo <= 1) level = "Entry Level";
  else if (isManager) level = "Manager";
  else if (isPrincipal) level = "Principal";
  else if (isLead) level = "Lead";
  else if (isSenior || lo >= 5) level = "Senior";

  return {
    minYears,
    maxYears,
    level,
    buckets: Array.from(buckets),
  };
}

export interface NormalizedSalary {
  salaryOriginal: string | null;
  salaryCurrency: string | null;
  salaryPeriod: "annual" | "monthly" | "hourly" | "not_disclosed";
  salaryMinCad: number | null;
  salaryMaxCad: number | null;
}

const USD_TO_CAD = 1.38;

export function extractAndNormalizeSalary(rawSalaryText?: string | null, description?: string): NormalizedSalary {
  const sourceText = rawSalaryText || "";
  const combined = sourceText || (description ? extractSalarySnippet(description) : "");

  if (!combined) {
    return {
      salaryOriginal: null,
      salaryCurrency: null,
      salaryPeriod: "not_disclosed",
      salaryMinCad: null,
      salaryMaxCad: null,
    };
  }

  const isUsd = /\busd\b|\bu\.s\./i.test(combined);
  const multiplier = isUsd ? USD_TO_CAD : 1;
  const currency = isUsd ? "USD" : "CAD";

  let period: NormalizedSalary["salaryPeriod"] = "annual";
  if (/hour|\/hr|\bhr\b/i.test(combined)) period = "hourly";
  else if (/month|\/mo\b/i.test(combined)) period = "monthly";

  // Extract numeric amounts like $120,000 - $150,000 or $120k - $150k or $35.00 to $91.35
  const nums: number[] = [];
  const rx = /\$\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k)?/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(combined)) !== null) {
    let val = parseFloat(m[1].replace(/,/g, ""));
    if (m[2]?.toLowerCase() === "k") val *= 1000;
    if (!Number.isNaN(val) && val > 0) nums.push(val);
  }

  if (nums.length === 0) {
    return {
      salaryOriginal: combined.slice(0, 120),
      salaryCurrency: currency,
      salaryPeriod: "not_disclosed",
      salaryMinCad: null,
      salaryMaxCad: null,
    };
  }

  let minRaw = nums[0];
  let maxRaw = nums[1] ?? nums[0];
  if (maxRaw < minRaw) [minRaw, maxRaw] = [maxRaw, minRaw];

  // Heuristic: if hourly (< 300), store annual equivalent in CAD OR keep annual normalized
  // Prompt: "Normalize salary comparisons to CAD while retaining the original published salary and pay period."
  // Normalize annual CAD for comparison! (hourly * 2080, monthly * 12)
  let factor = multiplier;
  if (period === "hourly" && maxRaw < 500) factor *= 2080;
  else if (period === "monthly" && maxRaw < 35000) factor *= 12;

  return {
    salaryOriginal: combined.slice(0, 120),
    salaryCurrency: currency,
    salaryPeriod: period,
    salaryMinCad: Math.round(minRaw * factor),
    salaryMaxCad: Math.round(maxRaw * factor),
  };
}

function extractSalarySnippet(text: string): string {
  const m = text.match(/(?:salary|compensation|pay range|base pay|remuneration)[^.\n]{0,40}\$\s*\d[\d,.k\s\-to–]+(?:\s*(?:CAD|USD|per year|annually|hourly|\/hr|\/yr))?/i);
  if (m) return m[0].trim();
  const m2 = text.match(/\$\s*\d{2,3}(?:,\d{3}|k)\s*(?:-|to|–)\s*\$\s*\d{2,3}(?:,\d{3}|k)(?:\s*(?:CAD|USD))?/i);
  return m2 ? m2[0].trim() : "";
}

export function inferWorkplaceType(location: string, workplaceHint?: string | null, isRemoteFlag?: boolean): WorkplaceTypeValue {
  const combined = `${location} ${workplaceHint || ""}`.toLowerCase();
  if (combined.includes("hybrid")) return "HYBRID";
  if (isRemoteFlag || /\bremote\b|\bdistributed\b|\bvirtual\b|\bwork from home\b/i.test(combined)) return "REMOTE";
  if (/\bon-?site\b|\bin-?office\b|\bin person\b/i.test(combined)) return "ONSITE";
  return "HYBRID";
}

export function inferEmploymentType(title: string, hint?: string | null): EmploymentTypeValue {
  const combined = `${title} ${hint || ""}`.toLowerCase();
  if (/\bintern(?:ship)?\b|\bco-?op\b/i.test(combined)) return "INTERNSHIP";
  if (/\bfreelance\b/i.test(combined)) return "FREELANCE";
  if (/\bpart[\s-]?time\b/i.test(combined)) return "PART_TIME";
  if (/\bcontract\b|\bconsultant\b/i.test(combined)) return "CONTRACT";
  if (/\btemporary\b|\btemp\b/i.test(combined)) return "TEMPORARY";
  if (/\bpermanent\b/i.test(combined)) return "PERMANENT";
  return "FULL_TIME";
}

export function extractRequirementsAndMetadata(description: string) {
  const lower = description.toLowerCase();
  let workAuthorization: string | null = null;
  let sponsorshipAvailable = false;
  let clearanceRequired: string | null = null;
  let educationRequired: string | null = null;

  if (/\bsponsorship\s+(?:is\s+)?available\b|\bvisa sponsorship\b|\blmia\b|\brelocation and visa\b/i.test(lower)) {
    sponsorshipAvailable = true;
    workAuthorization = "Visa sponsorship / LMIA noted";
  } else if (/\blegally\s+(?:authorized|entitled)\s+to\s+work\s+in\s+canada\b|\beligible\s+to\s+work\s+in\s+canada\b/i.test(lower)) {
    workAuthorization = "Must be legally authorized to work in Canada";
  } else if (/\bcanadian citizen\b|\bpermanent resident\b/i.test(lower)) {
    workAuthorization = "Canadian Citizen or Permanent Resident required";
  }

  if (/\btop secret\b/i.test(lower)) clearanceRequired = "Top Secret Clearance";
  else if (/\bsecret clearance\b|\blevel ii\b/i.test(lower)) clearanceRequired = "Secret Clearance";
  else if (/\breliability status\b|\bsecurity clearance\b|\bgovernment clearance\b/i.test(lower)) {
    clearanceRequired = "Reliability Status / Security Clearance";
  }

  if (/\bph\.?d\b|\bdoctorate\b/i.test(lower)) educationRequired = "PhD / Doctorate";
  else if (/\bmaster'?s\b|\bm\.?sc\b|\bm\.?eng\b/i.test(lower)) educationRequired = "Master's Degree";
  else if (/\bbachelor'?s\b|\bb\.?sc\b|\bb\.?eng\b|\buniversity degree\b/i.test(lower)) {
    educationRequired = "Bachelor's Degree";
  } else if (/\bcollege diploma\b|\bdiploma\b/i.test(lower)) {
    educationRequired = "College Diploma";
  }

  return {
    workAuthorization,
    sponsorshipAvailable,
    clearanceRequired,
    educationRequired,
  };
}

// Comprehensive tech skill dictionary for extraction from job descriptions
const KNOWN_SKILLS = [
  "Python", "TypeScript", "JavaScript", "React", "Next.js", "Angular", "Vue.js", "Node.js",
  "Java", "Spring Boot", "C#", ".NET", "Go", "Rust", "Ruby on Rails", "C++", "SQL",
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "Snowflake", "Databricks", "Spark", "Kafka",
  "dbt", "Airflow", "AWS", "Azure", "GCP", "Google Cloud", "Docker", "Kubernetes",
  "Terraform", "Ansible", "Linux", "CI/CD", "GitHub Actions", "Jenkins", "GraphQL",
  "REST API", "Microservices", "PyTorch", "TensorFlow", "Scikit-Learn", "LangChain",
  "LLM", "RAG", "NLP", "Computer Vision", "MLOps", "SIEM", "Splunk", "CrowdStrike",
  "Sentinel", "OWASP", "IAM", "Zero Trust", "Penetration Testing", "Incident Response",
  "Threat Intelligence", "DevSecOps", "NIST", "ISO 27001", "SOC 2", "Networking",
  "Cisco", "Palo Alto", "Fortinet", "Active Directory", "Power BI", "Tableau", "Git"
];

export function extractSkillsFromText(text: string, seedSkills: string[] = []): string[] {
  const found = new Set<string>(seedSkills);
  const lower = text.toLowerCase();
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|[\\s,;|(/])${escaped}(?:$|[\\s,;|)./])`, "i");
    if (rx.test(text) || (skill.length >= 5 && lower.includes(skill.toLowerCase()))) {
      found.add(skill);
    }
  }
  return Array.from(found).slice(0, 14);
}
