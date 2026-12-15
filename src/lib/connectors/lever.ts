import { ConnectorFetchResult, RawDiscoveredJob } from "./types";

interface LeverBoardConfig {
  companyName: string;
  companySlug: string;
  boardSlug: string;
  industry: string;
  companySize: string;
}

export async function fetchLeverBoard(config: LeverBoardConfig): Promise<ConnectorFetchResult> {
  const started = Date.now();
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(config.boardSlug)}?mode=json`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "ResumePulseCanada/1.0" },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return {
        connectorName: `Lever (${config.companyName})`,
        providerKey: "lever",
        status: res.status === 429 ? "RATE_LIMITED" : "ERROR",
        jobs: [],
        durationMs: Date.now() - started,
        message: `HTTP ${res.status}`,
      };
    }

    const items = await res.json();
    if (!Array.isArray(items)) {
      return {
        connectorName: `Lever (${config.companyName})`,
        providerKey: "lever",
        status: "CONNECTED",
        jobs: [],
        durationMs: Date.now() - started,
      };
    }

    const jobs: RawDiscoveredJob[] = items
      .filter((item) => item && item.text && item.hostedUrl)
      .map((item) => {
        const allLocations: string[] = Array.isArray(item.categories?.allLocations)
          ? item.categories.allLocations
          : [];
        const loc = item.categories?.location || allLocations[0] || "";
        const publishedAt = item.createdAt
          ? new Date(item.createdAt).toISOString()
          : new Date().toISOString();

        return {
          externalId: `lever-${config.boardSlug}-${item.id}`,
          sourceName: "Lever ATS",
          companyName: config.companyName,
          companySlug: config.companySlug,
          companySize: config.companySize,
          industry: config.industry,
          title: String(item.text),
          locationRaw: loc,
          secondaryLocations: allLocations,
          workplaceHint: item.workplaceType || loc,
          employmentHint: item.categories?.commitment || null,
          descriptionHtmlOrText: String(item.descriptionPlain || item.description || item.text),
          applyUrl: String(item.applyUrl || item.hostedUrl),
          publishedAt,
          directApply: true,
          easyApply: false,
        };
      });

    return {
      connectorName: `Lever (${config.companyName})`,
      providerKey: "lever",
      status: "CONNECTED",
      jobs,
      durationMs: Date.now() - started,
      message: `Retrieved ${jobs.length} total postings`,
    };
  } catch (err: any) {
    return {
      connectorName: `Lever (${config.companyName})`,
      providerKey: "lever",
      status: "UNAVAILABLE",
      jobs: [],
      durationMs: Date.now() - started,
      message: err?.message || "Fetch error",
    };
  }
}
