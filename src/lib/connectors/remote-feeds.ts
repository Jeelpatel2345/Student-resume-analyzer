import { ConnectorFetchResult, RawDiscoveredJob } from "./types";

export async function fetchRemotiveCanadaJobs(): Promise<ConnectorFetchResult> {
  const started = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch("https://remotive.com/api/remote-jobs?limit=60", {
      signal: controller.signal,
      headers: { "User-Agent": "ResumePulseCanada/1.0" },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return {
        connectorName: "Remotive Public Feed",
        providerKey: "remotive",
        status: "ERROR",
        jobs: [],
        durationMs: Date.now() - started,
        message: `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const items: any[] = Array.isArray(data?.jobs) ? data.jobs : [];

    const jobs: RawDiscoveredJob[] = items
      .filter((item) => item && item.title && item.url)
      .filter((item) => {
        const loc = String(item.candidate_required_location || "");
        // Allow Canada, North America, Americas, Worldwide, Anywhere (Canada parser enforces final filter)
        return /canada|north america|americas|worldwide|anywhere/i.test(loc);
      })
      .map((item) => ({
        externalId: `remotive-${item.id}`,
        sourceName: "Remotive",
        companyName: String(item.company_name || "Remote Employer"),
        companySlug: String(item.company_name || "remote-employer").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        companyLogo: item.company_logo || null,
        title: String(item.title),
        locationRaw: String(item.candidate_required_location || "Remote — Canada"),
        isRemoteFlag: true,
        workplaceHint: "Remote",
        employmentHint: item.job_type || "full_time",
        salaryText: item.salary || null,
        descriptionHtmlOrText: String(item.description || item.title),
        applyUrl: String(item.url),
        publishedAt: item.publication_date
          ? new Date(item.publication_date).toISOString()
          : new Date().toISOString(),
        seedSkills: Array.isArray(item.tags) ? item.tags.slice(0, 8) : [],
        allowNorthAmericaRemote: true,
        directApply: true,
      }));

    return {
      connectorName: "Remotive Public Feed",
      providerKey: "remotive",
      status: "CONNECTED",
      jobs,
      durationMs: Date.now() - started,
      message: `Retrieved ${jobs.length} Canada-eligible remote postings`,
    };
  } catch (err: any) {
    return {
      connectorName: "Remotive Public Feed",
      providerKey: "remotive",
      status: "UNAVAILABLE",
      jobs: [],
      durationMs: Date.now() - started,
      message: err?.message || "Remotive unavailable",
    };
  }
}

export async function fetchRemoteOkCanadaJobs(): Promise<ConnectorFetchResult> {
  const started = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch("https://remoteok.com/api?tag=engineer", {
      signal: controller.signal,
      headers: { "User-Agent": "ResumePulseCanada/1.0" },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return {
        connectorName: "RemoteOK Public Feed",
        providerKey: "remoteok",
        status: "ERROR",
        jobs: [],
        durationMs: Date.now() - started,
        message: `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const items: any[] = Array.isArray(data) ? data.slice(1, 50) : [];

    const jobs: RawDiscoveredJob[] = items
      .filter((item) => item && item.position && item.company && item.url)
      .filter((item) => {
        const loc = String(item.location || "Worldwide");
        return /canada|north america|worldwide|anywhere|remote/i.test(loc) && !/\bus only\b|\beurope only\b/i.test(loc);
      })
      .map((item) => {
        const salaryText =
          item.salary_min && item.salary_max
            ? `$${item.salary_min} - $${item.salary_max} USD`
            : null;
        return {
          externalId: `remoteok-${item.id}`,
          sourceName: "RemoteOK",
          companyName: String(item.company),
          companySlug: String(item.company).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          companyLogo: item.company_logo || null,
          title: String(item.position),
          locationRaw: String(item.location || "Worldwide Remote (Canada Eligible)"),
          isRemoteFlag: true,
          workplaceHint: "Remote",
          salaryText,
          descriptionHtmlOrText: String(item.description || item.position),
          applyUrl: String(item.apply_url || item.url),
          publishedAt: item.date
            ? new Date(item.date).toISOString()
            : item.epoch
            ? new Date(Number(item.epoch) * 1000).toISOString()
            : new Date().toISOString(),
          seedSkills: Array.isArray(item.tags) ? item.tags.slice(0, 8) : [],
          allowNorthAmericaRemote: true,
          directApply: true,
        };
      });

    return {
      connectorName: "RemoteOK Public Feed",
      providerKey: "remoteok",
      status: "CONNECTED",
      jobs,
      durationMs: Date.now() - started,
      message: `Retrieved ${jobs.length} Canada-eligible remote engineering roles`,
    };
  } catch (err: any) {
    return {
      connectorName: "RemoteOK Public Feed",
      providerKey: "remoteok",
      status: "UNAVAILABLE",
      jobs: [],
      durationMs: Date.now() - started,
      message: err?.message || "RemoteOK unavailable",
    };
  }
}
