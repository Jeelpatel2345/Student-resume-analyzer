import { describe, expect, it } from "vitest";
import { CANADIAN_PROVINCES, parseCanadianLocation } from "@/lib/canada";
import { classifyJobCategory, expandSearchSynonyms } from "@/lib/categories";
import {
  computeDedupeHash,
  extractAndNormalizeSalary,
  extractExperienceRequirements,
} from "@/lib/normalizer";
import { filterAndSortJobs } from "@/lib/job-query";
import { parseJobBankSearchHtml } from "@/lib/connectors/jobbank";
import { parseResumeText } from "@/lib/parser";
import { evaluateResumeJobMatch, recommendBestResumeForJob } from "@/lib/matcher";
import { validateResumeFile } from "@/lib/storage";
import { buildApplicationsCsv } from "@/lib/repositories";
import { ApplicationRecord, JobRecord, ResumeRecord } from "@/lib/types";

function makeJob(overrides: Partial<JobRecord>): JobRecord {
  const now = new Date().toISOString();
  return {
    id: overrides.id || "job-1",
    externalId: null,
    dedupeHash: overrides.dedupeHash || "hash-1",
    sourceName: overrides.sourceName || "Ashby ATS",
    companyId: "comp-1",
    companyName: overrides.companyName || "Cohere",
    companyLogo: null,
    categorySlug: overrides.categorySlug || "cybersecurity",
    title: overrides.title || "SOC Analyst L2",
    normalizedTitle: "soc analyst l2",
    locationRaw: overrides.locationRaw || "Toronto, ON, Canada",
    city: overrides.city ?? "Toronto",
    provinceCode: overrides.provinceCode ?? "ON",
    provinceName: overrides.provinceName ?? "Ontario",
    country: "Canada",
    isRemoteCanada: overrides.isRemoteCanada ?? false,
    remoteScope: overrides.remoteScope ?? null,
    workplaceType: overrides.workplaceType || "HYBRID",
    employmentType: overrides.employmentType || "FULL_TIME",
    experienceLevel: overrides.experienceLevel || "Mid Level",
    experienceMinYears: overrides.experienceMinYears ?? 2,
    experienceMaxYears: overrides.experienceMaxYears ?? 4,
    experienceBuckets: overrides.experienceBuckets || ["2-3 years", "3-4 years"],
    salaryOriginal: overrides.salaryOriginal ?? "$110,000 - $135,000 CAD",
    salaryCurrency: "CAD",
    salaryPeriod: overrides.salaryPeriod || "annual",
    salaryMinCad: overrides.salaryMinCad ?? 110000,
    salaryMaxCad: overrides.salaryMaxCad ?? 135000,
    description: overrides.description || "Monitor SIEM alerts, Splunk, CrowdStrike, and Linux incident response.",
    responsibilities: [],
    requiredSkills: overrides.requiredSkills || ["SIEM", "Splunk", "Linux", "Incident Response"],
    preferredSkills: [],
    requirements: [],
    workAuthorization: null,
    sponsorshipAvailable: overrides.sponsorshipAvailable ?? false,
    clearanceRequired: overrides.clearanceRequired ?? null,
    educationRequired: overrides.educationRequired ?? null,
    easyApply: false,
    directApply: true,
    companySize: "500-1,000",
    industry: "Cybersecurity",
    applyUrl: "https://example.ca/jobs/1",
    publishedAt: overrides.publishedAt || now,
    discoveredAt: now,
    lastVerifiedAt: now,
    applicationDeadline: null,
    isActive: overrides.isActive ?? true,
  };
}

describe("Canada-Only Location Restrictions & 13 Provinces/Territories", () => {
  it("covers all 13 Canadian provinces and territories", () => {
    expect(CANADIAN_PROVINCES).toHaveLength(13);
    const codes = CANADIAN_PROVINCES.map((p) => p.code);
    expect(codes).toEqual(expect.arrayContaining(["ON", "BC", "AB", "QC", "MB", "SK", "NS", "NB", "NL", "PE", "YT", "NT", "NU"]));
  });

  it("parses Canadian cities, provinces, territories, and accents properly", () => {
    const toronto = parseCanadianLocation("Toronto, ON, Canada");
    expect(toronto?.provinceCode).toBe("ON");
    expect(toronto?.city).toBe("Toronto");

    const montreal = parseCanadianLocation("Montréal, QC");
    expect(montreal?.provinceCode).toBe("QC");
    expect(montreal?.city).toBe("Montreal");

    const yukon = parseCanadianLocation("Whitehorse, YT");
    expect(yukon?.provinceCode).toBe("YT");
    expect(yukon?.city).toBe("Whitehorse");

    const remoteCa = parseCanadianLocation("Remote - Canada", { isRemoteFlag: true });
    expect(remoteCa?.isCanada).toBe(true);
    expect(remoteCa?.isRemoteCanada).toBe(true);
  });

  it("strictly rejects non-Canadian locations including California (, CA) and London UK", () => {
    expect(parseCanadianLocation("San Francisco, CA")).toBeNull();
    expect(parseCanadianLocation("New York, NY, United States")).toBeNull();
    expect(parseCanadianLocation("London, UK")).toBeNull();
    expect(parseCanadianLocation("Berlin, Germany")).toBeNull();
    expect(parseCanadianLocation("Remote - US Only", { isRemoteFlag: true })).toBeNull();
  });
});

describe("Category Classification, Normalizer & Deduplication", () => {
  it("classifies Cybersecurity, AI/ML, Cloud, Data, Networking, and Software jobs accurately", () => {
    expect(classifyJobCategory("SOC Analyst L2", "SIEM Splunk CrowdStrike incident response")).toBe("cybersecurity");
    expect(classifyJobCategory("Generative AI Engineer", "PyTorch LLM RAG LangChain")).toBe("ai-ml");
    expect(classifyJobCategory("Site Reliability Engineer", "AWS Kubernetes Terraform CI/CD")).toBe("cloud-devops");
    expect(classifyJobCategory("Data Engineer", "Snowflake dbt Airflow SQL ETL")).toBe("data-engineering");
    expect(classifyJobCategory("Linux Systems Administrator", "Cisco BGP Active Directory")).toBe("networking-it");
    expect(classifyJobCategory("Full Stack React Developer", "React TypeScript Node.js")).toBe("software-development");
  });

  it("normalizes hourly, monthly, and USD salaries to CAD annual equivalents", () => {
    const hourly = extractAndNormalizeSalary("$50.00 to $75.00 hourly");
    expect(hourly.salaryPeriod).toBe("hourly");
    expect(hourly.salaryMinCad).toBe(104000);
    expect(hourly.salaryMaxCad).toBe(156000);

    const usd = extractAndNormalizeSalary("$100,000 - $120,000 USD");
    expect(usd.salaryCurrency).toBe("USD");
    expect(usd.salaryMinCad).toBe(138000);
  });

  it("extracts experience min/max years and multi-range buckets", () => {
    const exp = extractExperienceRequirements("Senior Security Engineer", "Requires 3-5 years of experience in SIEM.");
    expect(exp.minYears).toBe(3);
    expect(exp.maxYears).toBe(5);
    expect(exp.buckets).toEqual(expect.arrayContaining(["2-3 years", "3-4 years", "4-5 years", "Senior"]));
  });

  it("detects duplicate listings across sources via canonical hash", () => {
    const h1 = computeDedupeHash("Cohere", "Machine Learning Engineer", "ON", "Toronto", "1", "Ashby");
    const h2 = computeDedupeHash("Cohere", "Machine Learning Engineer (Remote)", "ON", "Toronto", "2", "Job Bank");
    expect(h1).toBe(h2);
  });
});

describe("Advanced Filtering, Past 24h, Multi-Select Experience, Synonyms & Pagination", () => {
  const now = Date.now();
  const sampleJobs: JobRecord[] = [
    makeJob({
      id: "j-recent-cyber",
      title: "Cybersecurity Analyst",
      categorySlug: "cybersecurity",
      provinceCode: "ON",
      city: "Waterloo",
      locationRaw: "Waterloo, ON, Canada",
      workplaceType: "REMOTE",
      isRemoteCanada: true,
      experienceBuckets: ["2-3 years", "3-4 years"],
      experienceMinYears: 2,
      experienceMaxYears: 4,
      salaryMinCad: 115000,
      salaryMaxCad: 140000,
      publishedAt: new Date(now - 6 * 3_600_000).toISOString(), // 6 hours ago
    }),
    makeJob({
      id: "j-week-ai",
      title: "Machine Learning Engineer",
      companyName: "Wealthsimple",
      categorySlug: "ai-ml",
      provinceCode: "QC",
      city: "Montreal",
      locationRaw: "Montreal, QC, Canada",
      workplaceType: "HYBRID",
      experienceBuckets: ["5-6 years", "Senior"],
      experienceMinYears: 5,
      experienceMaxYears: 7,
      salaryMinCad: 165000,
      salaryMaxCad: 195000,
      requiredSkills: ["Python", "PyTorch", "LLM"],
      publishedAt: new Date(now - 5 * 86_400_000).toISOString(), // 5 days ago
    }),
    makeJob({
      id: "j-old-swe",
      title: "Backend Python Developer",
      companyName: "Geotab",
      categorySlug: "software-development",
      provinceCode: "BC",
      city: "Vancouver",
      locationRaw: "Vancouver, BC, Canada",
      workplaceType: "ONSITE",
      experienceBuckets: ["0-1 years", "1-2 years"],
      experienceMinYears: 1,
      experienceMaxYears: 2,
      salaryMinCad: 85000,
      salaryMaxCad: 100000,
      publishedAt: new Date(now - 45 * 86_400_000).toISOString(), // 45 days ago
    }),
  ];

  it("filters Past 24 hours vs All Time accurately using publishedAt", () => {
    const h24 = filterAndSortJobs(sampleJobs, { datePosted: "24h" });
    expect(h24.total).toBe(1);
    expect(h24.items[0].id).toBe("j-recent-cyber");

    const all = filterAndSortJobs(sampleJobs, { datePosted: "all" });
    expect(all.total).toBe(3);
  });

  it("supports multiple categories, multiple experience ranges, province/city, remote, salary & sorting", () => {
    const multiCat = filterAndSortJobs(sampleJobs, { categories: ["cybersecurity", "ai-ml"] });
    expect(multiCat.total).toBe(2);

    const multiExp = filterAndSortJobs(sampleJobs, { experienceRanges: ["2-3 years", "5-6 years"] });
    expect(multiExp.total).toBe(2);

    const provRemote = filterAndSortJobs(sampleJobs, { provinces: ["ON"], remoteCanadaOnly: true });
    expect(provRemote.total).toBe(1);
    expect(provRemote.items[0].city).toBe("Waterloo");

    const highSal = filterAndSortJobs(sampleJobs, { salaryMin: 150000, includeUndisclosedSalary: false });
    expect(highSal.total).toBe(1);
    expect(highSal.items[0].companyName).toBe("Wealthsimple");
  });

  it("supports synonym search and server-side pagination", () => {
    const syns = expandSearchSynonyms("InfoSec");
    expect(syns).toContain("cybersecurity");

    const res = filterAndSortJobs(sampleJobs, { q: "InfoSec", page: 1, pageSize: 2 });
    expect(res.total).toBe(1);
    expect(res.items[0].id).toBe("j-recent-cyber");

    const p2 = filterAndSortJobs(sampleJobs, { page: 2, pageSize: 2, sort: "latest" });
    expect(p2.total).toBe(3);
    expect(p2.totalPages).toBe(2);
    expect(p2.items).toHaveLength(1);
    expect(p2.items[0].id).toBe("j-old-swe");
  });
});

describe("Job Bank Canada Parser, Resume Parsing, File Validation, AI Matching & CSV Export", () => {
  it("parses Job Bank Canada article HTML cleanly", () => {
    const sampleHtml = `
      <article id="article-50845050">
        <a href="/jobsearch/jobposting/50845050;jsessionid=ABC?source=searchresults" class="resultJobItem">
          <h3 class="title"><span class="noctitle">Cybersecurity Specialist</span></h3>
          <ul>
            <li class="date">December 10, 2026</li>
            <li class="business">Ottawa Cyber Corp</li>
            <li class="location">Location Ottawa (ON)</li>
            <li class="salary">Salary $55.00 to $70.00 hourly</li>
          </ul>
        </a>
      </article>
    `;
    const parsed = parseJobBankSearchHtml(sampleHtml, "cybersecurity");
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe("Cybersecurity Specialist");
    expect(parsed[0].companyName).toBe("Ottawa Cyber Corp");
    expect(parsed[0].applyUrl).toBe("https://www.jobbank.gc.ca/jobsearch/jobposting/50845050?source=searchresults");
  });

  it("validates PDF/DOCX magic bytes and blocks invalid files", () => {
    const badPdf = validateResumeFile(Buffer.from("MZ-fake-exe"), "malware.pdf", "application/pdf");
    expect(badPdf.valid).toBe(false);

    const goodPdf = validateResumeFile(Buffer.from("%PDF-1.7 sample"), "resume.pdf", "application/pdf");
    expect(goodPdf.valid).toBe(true);

    const goodDocx = validateResumeFile(Buffer.from([0x50, 0x4b, 0x03, 0x04]), "resume.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(goodDocx.valid).toBe(true);
  });

  it("parses Cybersecurity resume and computes explainable job match + best resume recommendation", () => {
    const cyberText = `
      Jordan Lee
      jordan.lee@example.ca | +1 416-555-0199 | Toronto, ON
      Cybersecurity Analyst
      4+ years of industry experience in SOC operations, SIEM (Splunk, CrowdStrike), Linux, Incident Response, and NIST.
      Education
      Bachelor of Science in Computer Science, 2021
      Certifications
      CompTIA Security+
    `;
    const parsed = parseResumeText(cyberText);
    expect(parsed.skills).toEqual(expect.arrayContaining(["SIEM", "Splunk", "CrowdStrike", "Linux", "Incident Response"]));
    expect(parsed.totalYearsExp).toBe(4);
    expect(parsed.certifications).toContain("CompTIA Security+");

    const cyberResume: ResumeRecord = {
      id: "res-cyber",
      userId: "u1",
      title: "Cybersecurity Resume",
      categorySlug: "cybersecurity",
      fileName: "cyber.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 1024,
      storageKey: null,
      isDefault: true,
      version: 1,
      candidateName: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      location: parsed.location,
      targetRole: parsed.targetRole,
      rawText: parsed.rawText,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      parsedData: {
        fullName: parsed.name,
        email: parsed.email,
        phone: parsed.phone,
        location: parsed.location,
        summary: parsed.summary,
        totalYearsExp: parsed.totalYearsExp,
        skills: parsed.skills,
        technicalSkills: parsed.skills,
        workExperience: parsed.experience,
        education: parsed.education,
        certifications: parsed.certifications,
        projects: [],
      },
    };

    const mlResume: ResumeRecord = {
      ...cyberResume,
      id: "res-ml",
      title: "AI/ML Resume",
      categorySlug: "ai-ml",
      rawText: "Python PyTorch Machine Learning",
      parsedData: {
        ...cyberResume.parsedData,
        skills: ["Python", "PyTorch"],
        technicalSkills: ["Python", "PyTorch"],
      },
    };

    const cyberJob = makeJob({});
    const ev = evaluateResumeJobMatch(cyberResume, cyberJob);
    expect(ev.overallScore).toBeGreaterThanOrEqual(80);
    expect(ev.matchingSkills).toEqual(expect.arrayContaining(["SIEM", "Splunk", "Linux", "Incident Response"]));

    const rec = recommendBestResumeForJob([mlResume, cyberResume], cyberJob);
    expect(rec.resume?.id).toBe("res-cyber");
  });

  it("exports applications cleanly to CSV format", () => {
    const apps: ApplicationRecord[] = [
      {
        id: "app-1",
        userId: "u1",
        jobId: "j1",
        resumeId: "r1",
        resumeTitle: "Cybersecurity Resume",
        company: 'Acme "North", Inc.',
        jobTitle: "SOC Analyst",
        location: "Ottawa, ON, Canada",
        provinceCode: "ON",
        jobUrl: "https://example.ca/apply",
        originalSource: "Job Bank",
        dateDiscovered: "2026-12-10T00:00:00.000Z",
        applicationDate: "2026-12-11T00:00:00.000Z",
        status: "INTERVIEW",
        contactInfo: "hr@example.ca",
        followUpDate: null,
        interviewDate: "2026-12-18T00:00:00.000Z",
        salary: "$110,000 CAD",
        workAuthorization: "Canadian Citizen/PR",
        notes: [{ id: "n1", content: "Completed technical screen", createdAt: "2026-12-12T00:00:00.000Z" }],
        createdAt: "2026-12-10T00:00:00.000Z",
        updatedAt: "2026-12-12T00:00:00.000Z",
      },
    ];
    const csv = buildApplicationsCsv(apps);
    expect(csv).toContain("Company,Job Title,Location,Province,Status");
    expect(csv).toContain('"Acme ""North"", Inc."');
    expect(csv).toContain('"INTERVIEW"');
  });

  it("isolates connector failures so one broken source does not fail other sources", async () => {
    const { fetchGreenhouseBoard } = await import("@/lib/connectors/greenhouse");
    const { fetchAshbyBoard } = await import("@/lib/connectors/ashby");

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: any) => {
      if (String(url).includes("greenhouse")) {
        return new Response("Server Error", { status: 500 });
      }
      return new Response(
        JSON.stringify({
          jobs: [
            {
              id: "ash-1",
              title: "Cloud Security Engineer",
              location: "Toronto, ON, Canada",
              isRemote: false,
              applyUrl: "https://jobs.ashbyhq.com/test/ash-1",
              publishedAt: new Date().toISOString(),
              descriptionPlain: "AWS IAM Cloud Security Engineer in Toronto",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    try {
      const [ghRes, ashRes] = await Promise.all([
        fetchGreenhouseBoard({
          companyName: "BrokenBoard",
          companySlug: "broken",
          boardSlug: "broken",
          industry: "Tech",
          companySize: "100",
        }),
        fetchAshbyBoard({
          companyName: "HealthyBoard",
          companySlug: "healthy",
          boardSlug: "healthy",
          industry: "Cybersecurity",
          companySize: "500",
        }),
      ]);

      expect(ghRes.status).toBe("ERROR");
      expect(ghRes.jobs).toHaveLength(0);
      expect(ashRes.status).toBe("CONNECTED");
      expect(ashRes.jobs).toHaveLength(1);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
