import { ConnectorFetchResult, RawDiscoveredJob } from "./types";

/**
 * Authorized Adzuna Canada API Connector (https://developer.adzuna.com/)
 * Requires ADZUNA_APP_ID & ADZUNA_APP_KEY in environment variables.
 */
export async function fetchAdzunaCanada(): Promise<ConnectorFetchResult> {
  const started = Date.now();
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;

  if (!appId || !appKey) {
    return {
      connectorName: "Adzuna Canada API",
      providerKey: "adzuna",
      status: "AWAITING_CONFIG",
      jobs: [],
      durationMs: Date.now() - started,
      message: "Set ADZUNA_APP_ID and ADZUNA_APP_KEY in .env to enable Adzuna Canada aggregation.",
    };
  }

  try {
    const url = `https://api.adzuna.com/v1/api/jobs/ca/search/1?app_id=${encodeURIComponent(
      appId
    )}&app_key=${encodeURIComponent(appKey)}&results_per_page=50&what=software%20cybersecurity%20cloud%20ai`;
    const res = await fetch(url);
    if (!res.ok) {
      return {
        connectorName: "Adzuna Canada API",
        providerKey: "adzuna",
        status: "ERROR",
        jobs: [],
        durationMs: Date.now() - started,
        message: `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const results: any[] = Array.isArray(data?.results) ? data.results : [];
    const jobs: RawDiscoveredJob[] = results.map((r) => ({
      externalId: `adzuna-ca-${r.id}`,
      sourceName: "Adzuna Canada",
      companyName: r.company?.display_name || "Canadian Employer",
      companySlug: (r.company?.display_name || "employer").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title: r.title,
      locationRaw: `${r.location?.display_name || "Canada"}, Canada`,
      salaryText:
        r.salary_min && r.salary_max ? `$${Math.round(r.salary_min)} - $${Math.round(r.salary_max)} CAD` : null,
      descriptionHtmlOrText: r.description || r.title,
      applyUrl: r.redirect_url,
      publishedAt: r.created ? new Date(r.created).toISOString() : new Date().toISOString(),
      directApply: false,
    }));

    return {
      connectorName: "Adzuna Canada API",
      providerKey: "adzuna",
      status: "CONNECTED",
      jobs,
      durationMs: Date.now() - started,
      message: `Retrieved ${jobs.length} jobs from Adzuna Canada`,
    };
  } catch (err: any) {
    return {
      connectorName: "Adzuna Canada API",
      providerKey: "adzuna",
      status: "UNAVAILABLE",
      jobs: [],
      durationMs: Date.now() - started,
      message: err?.message || "Adzuna fetch error",
    };
  }
}

/**
 * Authorized SerpAPI Google Jobs Canada Connector
 * Requires SERPAPI_KEY in environment variables.
 */
export async function fetchGoogleJobsCanada(): Promise<ConnectorFetchResult> {
  const started = Date.now();
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) {
    return {
      connectorName: "Google Jobs Canada (SerpAPI)",
      providerKey: "serpapi",
      status: "AWAITING_CONFIG",
      jobs: [],
      durationMs: Date.now() - started,
      message: "Set SERPAPI_KEY in .env to enable Google Jobs Canada discovery.",
    };
  }

  try {
    const url = `https://serpapi.com/search.json?engine=google_jobs&q=Cybersecurity+OR+AI+Engineer+OR+Software+Engineer&gl=ca&hl=en&location=Canada&api_key=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(url);
    if (!res.ok) {
      return {
        connectorName: "Google Jobs Canada (SerpAPI)",
        providerKey: "serpapi",
        status: "ERROR",
        jobs: [],
        durationMs: Date.now() - started,
        message: `HTTP ${res.status}`,
      };
    }
    const data = await res.json();
    const list: any[] = Array.isArray(data?.jobs_results) ? data.jobs_results : [];
    const jobs: RawDiscoveredJob[] = list.map((item, idx) => ({
      externalId: `gjobs-${item.job_id || idx}`,
      sourceName: "Google Jobs Canada",
      companyName: item.company_name || "Canadian Employer",
      companySlug: (item.company_name || "employer").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title: item.title,
      locationRaw: `${item.location || "Canada"}, Canada`,
      descriptionHtmlOrText: item.description || item.title,
      applyUrl: item.apply_options?.[0]?.link || item.share_link || "https://www.google.com/search?q=jobs+canada",
      publishedAt: new Date().toISOString(),
      directApply: false,
    }));
    return {
      connectorName: "Google Jobs Canada (SerpAPI)",
      providerKey: "serpapi",
      status: "CONNECTED",
      jobs,
      durationMs: Date.now() - started,
      message: `Retrieved ${jobs.length} Google Jobs results`,
    };
  } catch (err: any) {
    return {
      connectorName: "Google Jobs Canada (SerpAPI)",
      providerKey: "serpapi",
      status: "UNAVAILABLE",
      jobs: [],
      durationMs: Date.now() - started,
      message: err?.message || "SerpAPI error",
    };
  }
}

export function getOptionalBoardRegistryStatus(): ConnectorFetchResult[] {
  const boards = [
    {
      name: "LinkedIn Jobs (Authorized API)",
      providerKey: "linkedin",
      env: "LINKEDIN_ACCESS_TOKEN",
    },
    {
      name: "Indeed Canada (Publisher / Partner Feed)",
      providerKey: "indeed",
      env: "INDEED_PUBLISHER_ID",
    },
    {
      name: "Glassdoor / Workopolis / Monster CA / Eluta / ZipRecruiter",
      providerKey: "partner_aggregators",
      env: "SERPAPI_KEY",
    },
  ];

  return boards.map((b) => ({
    connectorName: b.name,
    providerKey: b.providerKey,
    status: process.env[b.env] ? "CONNECTED" : "AWAITING_CONFIG",
    jobs: [],
    durationMs: 0,
    message: process.env[b.env]
      ? `Configured via ${b.env}`
      : `Awaiting ${b.env} configuration (never bypassed or scraped illegally)`,
  }));
}
