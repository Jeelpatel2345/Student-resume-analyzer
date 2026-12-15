import { JobRecord, ConnectorStatusValue } from "../types";

export interface RawDiscoveredJob {
  externalId: string;
  sourceName: string;
  companyName: string;
  companySlug: string;
  companyLogo?: string | null;
  companySize?: string | null;
  industry?: string | null;
  title: string;
  locationRaw: string;
  secondaryLocations?: string[];
  isRemoteFlag?: boolean;
  workplaceHint?: string | null;
  employmentHint?: string | null;
  salaryText?: string | null;
  descriptionHtmlOrText: string;
  applyUrl: string;
  publishedAt: string; // ISO string from original source whenever available
  applicationDeadline?: string | null;
  seedSkills?: string[];
  easyApply?: boolean;
  directApply?: boolean;
  allowNorthAmericaRemote?: boolean;
}

export interface ConnectorFetchResult {
  connectorName: string;
  providerKey: string;
  status: ConnectorStatusValue;
  jobs: RawDiscoveredJob[];
  durationMs: number;
  message?: string;
}

export interface JobConnector {
  name: string;
  providerKey: string;
  requiresKey: boolean;
  envKeyName?: string;
  fetchJobs: () => Promise<ConnectorFetchResult>;
}
