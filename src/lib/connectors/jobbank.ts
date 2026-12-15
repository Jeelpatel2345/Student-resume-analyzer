import { ConnectorFetchResult, RawDiscoveredJob } from "./types";
import { stripHtml } from "../normalizer";

// Job Bank Canada robots.txt specifies Crawl-delay: 5 seconds.
const JOBBANK_CRAWL_DELAY_MS = 5100;
let lastJobBankRequestAt = 0;

async function waitCrawlDelay() {
  const elapsed = Date.now() - lastJobBankRequestAt;
  if (lastJobBankRequestAt > 0 && elapsed < JOBBANK_CRAWL_DELAY_MS) {
    await new Promise((resolve) => setTimeout(resolve, JOBBANK_CRAWL_DELAY_MS - elapsed));
  }
  lastJobBankRequestAt = Date.now();
}

export function parseJobBankSearchHtml(html: string, queryHint: string): RawDiscoveredJob[] {
  const articles = html.match(/<article[\s\S]*?<\/article>/gi) || [];
  const jobs: RawDiscoveredJob[] = [];

  for (const article of articles) {
    const hrefMatch = article.match(/href="(\/jobsearch\/jobposting\/\d+[^"]*)"/i);
    const idMatch = article.match(/jobposting\/(\d+)/i);
    const titleMatch = article.match(/<span class="noctitle">([\s\S]*?)<\/span>/i);
    const dateMatch = article.match(/<li class="date">([\s\S]*?)<\/li>/i);
    const companyMatch = article.match(/<li class="business">([\s\S]*?)<\/li>/i);
    const locMatch = article.match(/<li class="location">([\s\S]*?)<\/li>/i);
    const salaryMatch = article.match(/<li class="salary">([\s\S]*?)<\/li>/i);

    if (!hrefMatch || !titleMatch) continue;

    const cleanTitle = stripHtml(titleMatch[1]).replace(/\s+/g, " ").trim();
    const companyName = companyMatch ? stripHtml(companyMatch[1]).trim() : "Canadian Employer";
    const locRaw = locMatch
      ? stripHtml(locMatch[1]).replace(/\bLocation\b/gi, "").replace(/\s+/g, " ").trim()
      : "Canada";
    const dateRaw = dateMatch ? stripHtml(dateMatch[1]).trim() : "";
    const salaryRaw = salaryMatch
      ? stripHtml(salaryMatch[1]).replace(/\bSalary\b/gi, "").replace(/\s+/g, " ").trim()
      : null;

    let publishedAt = new Date().toISOString();
    if (dateRaw) {
      const parsedDate = Date.parse(dateRaw);
      if (!Number.isNaN(parsedDate)) {
        // Guard against future dates if test clock differs
        const now = Date.now();
        publishedAt = new Date(Math.min(parsedDate, now)).toISOString();
      }
    }

    const cleanHref = hrefMatch[1].replace(/;jsessionid=[^?]+/i, "");
    const applyUrl = `https://www.jobbank.gc.ca${cleanHref}`;
    const extId = idMatch ? `jobbank-${idMatch[1]}` : `jobbank-${Buffer.from(cleanHref).toString("base64").slice(0, 12)}`;

    jobs.push({
      externalId: extId,
      sourceName: "Government of Canada Job Bank",
      companyName: companyName || "Canadian Employer",
      companySlug: (companyName || "canadian-employer").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title: cleanTitle,
      locationRaw: locRaw.includes("Canada") ? locRaw : `${locRaw}, Canada`,
      salaryText: salaryRaw,
      descriptionHtmlOrText: `${cleanTitle} at ${companyName} in ${locRaw}. Sourced from Government of Canada Job Bank (${queryHint}).`,
      applyUrl,
      publishedAt,
      directApply: true,
      easyApply: false,
    });
  }

  return jobs;
}

const JOBBANK_CATEGORY_QUERIES = [
  "cybersecurity",
  "software engineer",
  "machine learning",
  "cloud engineer",
  "data engineer",
  "network administrator",
];

/**
 * Queries Government of Canada Job Bank public search responsibly,
 * strictly enforcing robots.txt Crawl-delay: 5 between requests.
 */
export async function fetchJobBankCanada(queries: string[] = JOBBANK_CATEGORY_QUERIES.slice(0, 3)): Promise<ConnectorFetchResult> {
  const started = Date.now();
  const collected: RawDiscoveredJob[] = [];
  const seenIds = new Set<string>();

  try {
    for (const q of queries) {
      await waitCrawlDelay();
      const url = `https://www.jobbank.gc.ca/jobsearch/jobsearch?searchstring=${encodeURIComponent(q)}&locationstring=Canada&sort=D`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "ResumePulseCanada/1.0 (Respectful robots.txt crawl-delay 5s)",
          Accept: "text/html",
        },
      });
      clearTimeout(timeout);

      if (!res.ok) {
        if (res.status === 429) {
          return {
            connectorName: "Government of Canada Job Bank",
            providerKey: "jobbank",
            status: "RATE_LIMITED",
            jobs: collected,
            durationMs: Date.now() - started,
            message: `HTTP 429 on query "${q}"`,
          };
        }
        continue;
      }

      const html = await res.text();
      const parsed = parseJobBankSearchHtml(html, q);
      for (const job of parsed) {
        if (!seenIds.has(job.externalId)) {
          seenIds.add(job.externalId);
          collected.push(job);
        }
      }
    }

    return {
      connectorName: "Government of Canada Job Bank",
      providerKey: "jobbank",
      status: "CONNECTED",
      jobs: collected,
      durationMs: Date.now() - started,
      message: `Retrieved ${collected.length} official Canadian listings across ${queries.length} tech searches`,
    };
  } catch (err: any) {
    return {
      connectorName: "Government of Canada Job Bank",
      providerKey: "jobbank",
      status: collected.length > 0 ? "CONNECTED" : "UNAVAILABLE",
      jobs: collected,
      durationMs: Date.now() - started,
      message: err?.message || "Job Bank fetch unavailable",
    };
  }
}
