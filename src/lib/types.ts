export type WorkplaceTypeValue = "REMOTE" | "HYBRID" | "ONSITE";

export type EmploymentTypeValue =
  | "FULL_TIME"
  | "PART_TIME"
  | "CONTRACT"
  | "PERMANENT"
  | "INTERNSHIP"
  | "TEMPORARY"
  | "FREELANCE";

export type ApplicationStatusValue =
  | "DISCOVERED"
  | "INTERESTED"
  | "SHORTLISTED"
  | "READY_TO_APPLY"
  | "APPLIED"
  | "ASSESSMENT"
  | "INTERVIEW"
  | "OFFER"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export type ConnectorStatusValue =
  | "CONNECTED"
  | "AWAITING_CONFIG"
  | "RATE_LIMITED"
  | "UNAVAILABLE"
  | "ERROR";

export const EXPERIENCE_RANGE_OPTIONS = [
  "Internship",
  "Fresher",
  "0-1 years",
  "1-2 years",
  "2-3 years",
  "3-4 years",
  "4-5 years",
  "5-6 years",
  "6-8 years",
  "8-10 years",
  "10+ years",
  "Senior",
  "Lead",
  "Principal",
  "Manager",
] as const;

export const APPLICATION_STATUSES: ApplicationStatusValue[] = [
  "DISCOVERED",
  "INTERESTED",
  "SHORTLISTED",
  "READY_TO_APPLY",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "WITHDRAWN",
  "EXPIRED",
];

export interface JobRecord {
  id: string;
  externalId: string | null;
  dedupeHash: string;
  sourceName: string;
  companyId: string | null;
  companyName: string;
  companyLogo: string | null;
  categorySlug: string;
  title: string;
  normalizedTitle: string;
  locationRaw: string;
  city: string | null;
  provinceCode: string | null;
  provinceName: string | null;
  country: string;
  isRemoteCanada: boolean;
  remoteScope: string | null;
  workplaceType: WorkplaceTypeValue;
  employmentType: EmploymentTypeValue;
  experienceLevel: string;
  experienceMinYears: number | null;
  experienceMaxYears: number | null;
  experienceBuckets: string[];
  salaryOriginal: string | null;
  salaryCurrency: string | null;
  salaryPeriod: "annual" | "monthly" | "hourly" | "not_disclosed";
  salaryMinCad: number | null;
  salaryMaxCad: number | null;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  requirements: string[];
  workAuthorization: string | null;
  sponsorshipAvailable: boolean;
  clearanceRequired: string | null;
  educationRequired: string | null;
  easyApply: boolean;
  directApply: boolean;
  companySize: string | null;
  industry: string | null;
  applyUrl: string;
  publishedAt: string; // ISO string
  discoveredAt: string;
  lastVerifiedAt: string;
  applicationDeadline: string | null;
  isActive: boolean;
}

export interface CompanyRecord {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  careersUrl: string | null;
  logoUrl: string | null;
  industry: string | null;
  sector: string | null;
  companySize: string | null;
  headquarters: string | null;
  provinceCode: string | null;
  atsProvider: string | null;
  atsSlug: string | null;
  sourceStatus: ConnectorStatusValue;
  lastScannedAt: string | null;
  activeJobsCount: number;
  locations: Array<{
    city: string;
    provinceCode: string;
    provinceName: string;
    isPrimary: boolean;
  }>;
}

export interface ConnectorRecord {
  id: string;
  name: string;
  sourceName: string;
  sourceCategory: string;
  providerKey: string;
  boardSlug: string | null;
  endpointUrl: string | null;
  requiresKey: boolean;
  envKeyName: string | null;
  status: ConnectorStatusValue;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  jobsRetrieved: number;
  isEnabled: boolean;
  notes?: string | null;
}

export interface JobSearchParams {
  q?: string;
  categories?: string[];
  datePosted?: "24h" | "48h" | "3d" | "7d" | "14d" | "30d" | "90d" | "all" | "custom";
  dateFrom?: string;
  dateTo?: string;
  experienceRanges?: string[];
  expMinYears?: number;
  expMaxYears?: number;
  employmentTypes?: EmploymentTypeValue[];
  workplaceTypes?: WorkplaceTypeValue[];
  provinces?: string[];
  city?: string;
  remoteCanadaOnly?: boolean;
  salaryMin?: number;
  salaryMax?: number;
  salaryPeriod?: "annual" | "monthly" | "hourly" | "not_disclosed" | "any";
  includeUndisclosedSalary?: boolean;
  sponsorshipOnly?: boolean;
  clearance?: string;
  education?: string;
  companySize?: string;
  industry?: string;
  easyApplyOnly?: boolean;
  directApplyOnly?: boolean;
  activeOnly?: boolean;
  sourceName?: string;
  companyName?: string;
  sort?: "latest" | "relevance" | "salary" | "company";
  page?: number;
  pageSize?: number;
  resumeId?: string;
}

export interface ResumeRecord {
  id: string;
  userId: string;
  title: string;
  categorySlug: string | null;
  fileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
  storageKey: string | null;
  isDefault: boolean;
  version: number;
  candidateName: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  targetRole: string | null;
  rawText: string;
  createdAt: string;
  updatedAt: string;
  parsedData: {
    fullName: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    summary: string | null;
    totalYearsExp: number | null;
    skills: string[];
    technicalSkills: string[];
    workExperience: Array<{ company: string; role: string; duration: string; bullets: string[] }>;
    education: Array<{ institution: string; degree: string; year: string }>;
    certifications: string[];
    projects: Array<{ title: string; description: string; technologies: string[] }>;
  };
}

export interface ApplicationRecord {
  id: string;
  userId: string;
  jobId: string | null;
  resumeId: string | null;
  resumeTitle?: string | null;
  company: string;
  jobTitle: string;
  location: string;
  provinceCode: string | null;
  jobUrl: string;
  originalSource: string;
  dateDiscovered: string;
  applicationDate: string | null;
  status: ApplicationStatusValue;
  contactInfo: string | null;
  followUpDate: string | null;
  interviewDate: string | null;
  salary: string | null;
  workAuthorization: string | null;
  notes: Array<{ id: string; content: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: "USER" | "ADMIN";
  createdAt: string;
}
