import { ConnectorFetchResult, RawDiscoveredJob } from "./types";

interface GreenhouseBoardConfig {
  companyName: string;
  companySlug: string;
  boardSlug: string;
  industry: string;
  companySize: string;
}

export async function fetchGreenhouseBoard(config: GreenhouseBoardConfig): Promise<ConnectorFetchResult> {
  const started = Date.now();
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(config.boardSlug)}/jobs?content=true`;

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
        connectorName: `Greenhouse (${config.companyName})`,
        providerKey: "greenhouse",
        status: "RATE_LIMITED",
        jobs: [],
        durationMs: Date.now() - started,
        message: "Rate limited (HTTP 429)",
      };
    }

    if (!res.ok) {
      return {
        connectorName: `Greenhouse (${config.companyName})`,
        providerKey: "greenhouse",
        status: "ERROR",
        jobs: [],
        durationMs: Date.now() - started,
        message: `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const items: any[] = Array.isArray(data?.jobs) ? data.jobs : [];

    const jobs: RawDiscoveredJob[] = items
      .filter((item) => item && item.title && item.absolute_url)
      .map((item) => {
        const officeNames: string[] = Array.isArray(item.offices)
          ? item.offices.map((o: any) => o?.name).filter(Boolean)
          : [];
        const locName: string = item.location?.name || officeNames[0] || "";
        const publishedAt =
          item.first_published || item.updated_at || new Date().toISOString();

        return {
          externalId: `gh-${config.boardSlug}-${item.id}`,
          sourceName: "Greenhouse ATS",
          companyName: config.companyName,
          companySlug: config.companySlug,
          companySize: config.companySize,
          industry: config.industry,
          title: String(item.title),
          locationRaw: locName,
          secondaryLocations: officeNames,
          workplaceHint: locName,
          descriptionHtmlOrText: String(item.content || item.title),
          applyUrl: String(item.absolute_url),
          publishedAt: new Date(publishedAt).toISOString(),
          applicationDeadline: item.application_deadline
            ? new Date(item.application_deadline).toISOString()
            : null,
          directApply: true,
          easyApply: false,
        };
      });

    return {
      connectorName: `Greenhouse (${config.companyName})`,
      providerKey: "greenhouse",
      status: "CONNECTED",
      jobs,
      durationMs: Date.now() - started,
      message: `Retrieved ${jobs.length} total postings`,
    };
  } catch (err: any) {
    return {
      connectorName: `Greenhouse (${config.companyName})`,
      providerKey: "greenhouse",
      status: "UNAVAILABLE",
      jobs: [],
      durationMs: Date.now() - started,
      message: err?.message || "Fetch error",
    };
  }
}
