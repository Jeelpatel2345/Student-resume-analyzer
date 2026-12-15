import { ConnectorFetchResult, RawDiscoveredJob } from "./types";

interface AshbyBoardConfig {
  companyName: string;
  companySlug: string;
  boardSlug: string;
  industry: string;
  companySize: string;
}

export async function fetchAshbyBoard(config: AshbyBoardConfig): Promise<ConnectorFetchResult> {
  const started = Date.now();
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(config.boardSlug)}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "ResumePulseCanada/1.0" },
    });
    clearTimeout(timeout);

    if (res.status === 429) {
      return {
        connectorName: `Ashby (${config.companyName})`,
        providerKey: "ashby",
        status: "RATE_LIMITED",
        jobs: [],
        durationMs: Date.now() - started,
        message: "Rate limited (HTTP 429)",
      };
    }

    if (!res.ok) {
      return {
        connectorName: `Ashby (${config.companyName})`,
        providerKey: "ashby",
        status: "ERROR",
        jobs: [],
        durationMs: Date.now() - started,
        message: `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const items: any[] = Array.isArray(data?.jobs) ? data.jobs : [];

    const jobs: RawDiscoveredJob[] = items
      .filter((item) => item && item.isListed !== false && item.title && (item.applyUrl || item.jobUrl))
      .map((item) => {
        const secondaryLocs: string[] = Array.isArray(item.secondaryLocations)
          ? item.secondaryLocations
              .map((sl: any) => sl?.location || sl?.address?.postalAddress?.addressLocality)
              .filter(Boolean)
          : [];
        const postalCountry = item.address?.postalAddress?.addressCountry || "";
        const postalRegion = item.address?.postalAddress?.addressRegion || "";
        const postalCity = item.address?.postalAddress?.addressLocality || "";
        const locParts = [item.location, postalCity, postalRegion, postalCountry].filter(Boolean);
        const locationRaw = locParts.join(", ");

        return {
          externalId: `ashby-${config.boardSlug}-${item.id}`,
          sourceName: "Ashby ATS",
          companyName: config.companyName,
          companySlug: config.companySlug,
          companySize: config.companySize,
          industry: config.industry,
          title: String(item.title),
          locationRaw,
          secondaryLocations: secondaryLocs,
          isRemoteFlag: Boolean(item.isRemote),
          workplaceHint: item.workplaceType || (item.isRemote ? "Remote" : null),
          employmentHint: item.employmentType || null,
          descriptionHtmlOrText: String(item.descriptionPlain || item.descriptionHtml || item.title),
          applyUrl: String(item.applyUrl || item.jobUrl),
          publishedAt: item.publishedAt
            ? new Date(item.publishedAt).toISOString()
            : new Date().toISOString(),
          directApply: true,
          easyApply: false,
        };
      });

    return {
      connectorName: `Ashby (${config.companyName})`,
      providerKey: "ashby",
      status: "CONNECTED",
      jobs,
      durationMs: Date.now() - started,
      message: `Retrieved ${jobs.length} total postings`,
    };
  } catch (err: any) {
    return {
      connectorName: `Ashby (${config.companyName})`,
      providerKey: "ashby",
      status: "UNAVAILABLE",
      jobs: [],
      durationMs: Date.now() - started,
      message: err?.message || "Fetch error",
    };
  }
}
