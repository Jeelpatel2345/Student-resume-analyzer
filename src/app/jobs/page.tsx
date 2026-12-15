"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  X,
  Clock,
  MapPin,
  Briefcase,
  DollarSign,
  Building2,
  ExternalLink,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Loader2,
  BookmarkPlus,
  Check,
  Sparkles,
} from "lucide-react";
import { CANADIAN_PROVINCES } from "@/lib/canada";
import {
  EXPERIENCE_RANGE_OPTIONS,
  EmploymentTypeValue,
  JobRecord,
  ResumeRecord,
  WorkplaceTypeValue,
} from "@/lib/types";
import { MatchEvaluation } from "@/lib/matcher";
import { JobDetailsPanel } from "@/components/JobDetailsPanel";
import { useAuth } from "@/components/AuthProvider";

interface JobWithMatch extends JobRecord {
  matchEvaluation?: MatchEvaluation | null;
}

interface CategoryItem {
  slug: string;
  name: string;
  jobCount: number;
}

interface FilterState {
  q: string;
  categories: string[];
  datePosted: string;
  dateFrom: string;
  dateTo: string;
  experienceRanges: string[];
  expMinYears: string;
  expMaxYears: string;
  employmentTypes: EmploymentTypeValue[];
  workplaceTypes: WorkplaceTypeValue[];
  provinces: string[];
  city: string;
  remoteCanadaOnly: boolean;
  salaryMin: string;
  salaryMax: string;
  salaryPeriod: string;
  includeUndisclosedSalary: boolean;
  sponsorshipOnly: boolean;
  clearance: string;
  education: string;
  companySize: string;
  industry: string;
  directApplyOnly: boolean;
  easyApplyOnly: boolean;
  activeOnly: boolean;
  sort: "latest" | "relevance" | "salary" | "company";
}

const DEFAULT_FILTERS: FilterState = {
  q: "",
  categories: [],
  datePosted: "all",
  dateFrom: "",
  dateTo: "",
  experienceRanges: [],
  expMinYears: "",
  expMaxYears: "",
  employmentTypes: [],
  workplaceTypes: [],
  provinces: [],
  city: "",
  remoteCanadaOnly: false,
  salaryMin: "",
  salaryMax: "",
  salaryPeriod: "any",
  includeUndisclosedSalary: true,
  sponsorshipOnly: false,
  clearance: "any",
  education: "any",
  companySize: "any",
  industry: "",
  directApplyOnly: false,
  easyApplyOnly: false,
  activeOnly: true,
  sort: "latest",
};

function JobsExplorerInner() {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const initialCat = searchParams.get("categories");
  const initialQ = searchParams.get("q") || "";
  const initialComp = searchParams.get("companyName") || "";

  const [draft, setDraft] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    q: initialQ,
    categories: initialCat ? initialCat.split(",").filter(Boolean) : [],
  }));
  const [applied, setApplied] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    q: initialQ,
    categories: initialCat ? initialCat.split(",").filter(Boolean) : [],
  }));
  const [companyFilter, setCompanyFilter] = useState(initialComp);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>("");

  const [jobs, setJobs] = useState<JobWithMatch[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobWithMatch | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [saveSearchName, setSaveSearchName] = useState("");
  const [showSaveSearch, setShowSaveSearch] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => {
        if (d.categories) setCategories(d.categories);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setResumes([]);
      setSelectedResumeId("");
      return;
    }
    fetch("/api/resumes")
      .then((r) => r.json())
      .then((d) => {
        if (d.resumes) {
          setResumes(d.resumes);
          const def = d.resumes.find((r: ResumeRecord) => r.isDefault) || d.resumes[0];
          if (def) setSelectedResumeId(def.id);
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const fetchJobs = useCallback(
    async (f: FilterState, targetPage: number) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (f.q.trim()) qs.set("q", f.q.trim());
        if (f.categories.length > 0) qs.set("categories", f.categories.join(","));
        if (f.datePosted !== "all") qs.set("datePosted", f.datePosted);
        if (f.datePosted === "custom" && f.dateFrom) qs.set("dateFrom", f.dateFrom);
        if (f.datePosted === "custom" && f.dateTo) qs.set("dateTo", f.dateTo);
        if (f.experienceRanges.length > 0) qs.set("experienceRanges", f.experienceRanges.join(","));
        if (f.expMinYears) qs.set("expMinYears", f.expMinYears);
        if (f.expMaxYears) qs.set("expMaxYears", f.expMaxYears);
        if (f.employmentTypes.length > 0) qs.set("employmentTypes", f.employmentTypes.join(","));
        if (f.workplaceTypes.length > 0) qs.set("workplaceTypes", f.workplaceTypes.join(","));
        if (f.provinces.length > 0) qs.set("provinces", f.provinces.join(","));
        if (f.city.trim()) qs.set("city", f.city.trim());
        if (f.remoteCanadaOnly) qs.set("remoteCanadaOnly", "true");
        if (f.salaryMin) qs.set("salaryMin", f.salaryMin);
        if (f.salaryMax) qs.set("salaryMax", f.salaryMax);
        if (f.salaryPeriod !== "any") qs.set("salaryPeriod", f.salaryPeriod);
        qs.set("includeUndisclosedSalary", String(f.includeUndisclosedSalary));
        if (f.sponsorshipOnly) qs.set("sponsorshipOnly", "true");
        if (f.clearance !== "any") qs.set("clearance", f.clearance);
        if (f.education !== "any") qs.set("education", f.education);
        if (f.companySize !== "any") qs.set("companySize", f.companySize);
        if (f.industry.trim()) qs.set("industry", f.industry.trim());
        if (f.directApplyOnly) qs.set("directApplyOnly", "true");
        if (f.easyApplyOnly) qs.set("easyApplyOnly", "true");
        qs.set("activeOnly", String(f.activeOnly));
        if (companyFilter) qs.set("companyName", companyFilter);
        qs.set("sort", f.sort);
        qs.set("page", String(targetPage));
        qs.set("pageSize", "20");
        if (selectedResumeId) qs.set("resumeId", selectedResumeId);

        const res = await fetch(`/api/jobs?${qs.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (data.success) {
          setJobs(data.jobs);
          setTotal(data.total);
          setPage(data.page);
          setTotalPages(data.totalPages);
          setSelectedJob((prev) =>
            prev && data.jobs.some((j: JobWithMatch) => j.id === prev.id)
              ? data.jobs.find((j: JobWithMatch) => j.id === prev.id)
              : data.jobs[0] || null
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [selectedResumeId, companyFilter]
  );

  useEffect(() => {
    fetchJobs(applied, page);
  }, [applied, page, fetchJobs]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (applied.categories.length) count += applied.categories.length;
    if (applied.datePosted !== "all") count += 1;
    if (applied.experienceRanges.length) count += applied.experienceRanges.length;
    if (applied.expMinYears || applied.expMaxYears) count += 1;
    if (applied.employmentTypes.length) count += applied.employmentTypes.length;
    if (applied.workplaceTypes.length) count += applied.workplaceTypes.length;
    if (applied.provinces.length) count += applied.provinces.length;
    if (applied.city.trim()) count += 1;
    if (applied.remoteCanadaOnly) count += 1;
    if (applied.salaryMin || applied.salaryMax || applied.salaryPeriod !== "any") count += 1;
    if (applied.sponsorshipOnly) count += 1;
    if (applied.clearance !== "any") count += 1;
    if (applied.education !== "any") count += 1;
    if (applied.companySize !== "any") count += 1;
    if (applied.industry.trim()) count += 1;
    if (applied.directApplyOnly || applied.easyApplyOnly) count += 1;
    if (!applied.activeOnly) count += 1;
    if (companyFilter) count += 1;
    return count;
  }, [applied, companyFilter]);

  const toggleArr = <T extends string>(arr: T[], val: T): T[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleApplyFilters = () => {
    setPage(1);
    setApplied({ ...draft });
    setMobileFiltersOpen(false);
  };

  const handleClearAll = () => {
    setDraft({ ...DEFAULT_FILTERS });
    setApplied({ ...DEFAULT_FILTERS });
    setCompanyFilter("");
    setPage(1);
  };

  const handleSaveSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setToast("Sign in to save searches and enable job alerts.");
      return;
    }
    const res = await fetch("/api/saved-searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: saveSearchName || draft.q || "Canada Tech Search",
        query: draft.q,
        filters: draft,
        alertsEnabled: true,
      }),
    });
    if (res.ok) {
      setShowSaveSearch(false);
      setSaveSearchName("");
      setToast("Saved search created! You'll receive alerts when new matching Canadian jobs arrive.");
    }
  };

  const filterSidebarContent = (
    <div className="space-y-5 text-xs">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-blue-600" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-blue-600 text-white font-semibold">
              {activeFilterCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleClearAll}
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          Clear All
        </button>
      </div>

      {/* Action Buttons Top */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleApplyFilters}
          className="py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
        >
          Apply Filters
        </button>
        <button
          type="button"
          onClick={() => setShowSaveSearch(!showSaveSearch)}
          className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold flex items-center justify-center gap-1"
        >
          <BookmarkPlus className="w-3.5 h-3.5 text-blue-600" />
          <span>Save Search</span>
        </button>
      </div>

      {showSaveSearch && (
        <form onSubmit={handleSaveSearch} className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
          <input
            type="text"
            required
            placeholder="Name (e.g. Ontario Cybersecurity 24h)"
            value={saveSearchName}
            onChange={(e) => setSaveSearchName(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white text-xs"
          />
          <button type="submit" className="w-full py-1.5 rounded-lg bg-blue-600 text-white font-semibold">
            Save & Enable Alerts
          </button>
        </form>
      )}

      {/* 1. Job Categories */}
      <div>
        <h3 className="font-bold text-slate-800 mb-2">Job Categories</h3>
        <div className="space-y-1.5">
          {categories.map((cat) => (
            <label key={cat.slug} className="flex items-center justify-between gap-2 cursor-pointer py-0.5">
              <span className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.categories.includes(cat.slug)}
                  onChange={() => setDraft({ ...draft, categories: toggleArr(draft.categories, cat.slug) })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>{cat.name}</span>
              </span>
              <span className="text-[11px] text-slate-400">{cat.jobCount}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 2. Date Posted */}
      <div className="border-t border-slate-100 pt-4">
        <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-blue-600" />
          <span>Date Posted (Original Timestamp)</span>
        </h3>
        <select
          value={draft.datePosted}
          onChange={(e) => setDraft({ ...draft, datePosted: e.target.value })}
          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
        >
          <option value="all">All Time</option>
          <option value="24h">Past 24 Hours</option>
          <option value="48h">Past 48 Hours</option>
          <option value="3d">Past 3 Days</option>
          <option value="7d">Past 7 Days</option>
          <option value="14d">Past 14 Days</option>
          <option value="30d">Past 30 Days</option>
          <option value="90d">Past 90 Days</option>
          <option value="custom">Custom Date Range</option>
        </select>

        {draft.datePosted === "custom" && (
          <div className="grid grid-cols-2 gap-2 mt-2">
            <input
              type="date"
              value={draft.dateFrom}
              onChange={(e) => setDraft({ ...draft, dateFrom: e.target.value })}
              className="px-2 py-1.5 rounded-lg border border-slate-200"
            />
            <input
              type="date"
              value={draft.dateTo}
              onChange={(e) => setDraft({ ...draft, dateTo: e.target.value })}
              className="px-2 py-1.5 rounded-lg border border-slate-200"
            />
          </div>
        )}
      </div>

      {/* 3. Experience Level (Multi-select + Min/Max Years) */}
      <div className="border-t border-slate-100 pt-4">
        <h3 className="font-bold text-slate-800 mb-2">Experience (Multi-Select)</h3>
        <div className="grid grid-cols-2 gap-1.5 mb-2.5">
          <input
            type="number"
            min={0}
            max={30}
            placeholder="Min yrs"
            value={draft.expMinYears}
            onChange={(e) => setDraft({ ...draft, expMinYears: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200"
          />
          <input
            type="number"
            min={0}
            max={30}
            placeholder="Max yrs"
            value={draft.expMaxYears}
            onChange={(e) => setDraft({ ...draft, expMaxYears: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200"
          />
        </div>
        <div className="grid grid-cols-2 gap-1 max-h-44 overflow-y-auto pr-1">
          {EXPERIENCE_RANGE_OPTIONS.map((opt) => (
            <label key={opt} className="flex items-center gap-1.5 text-slate-700 cursor-pointer py-0.5">
              <input
                type="checkbox"
                checked={draft.experienceRanges.includes(opt)}
                onChange={() =>
                  setDraft({ ...draft, experienceRanges: toggleArr(draft.experienceRanges, opt) })
                }
                className="rounded border-slate-300 text-blue-600"
              />
              <span className="truncate">{opt}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 4. Location (Canada-Only: All 13 Provinces/Territories + City + Remote) */}
      <div className="border-t border-slate-100 pt-4">
        <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-blue-600" />
          <span>Canadian Location (Default: Canada)</span>
        </h3>
        <input
          type="text"
          placeholder="City (e.g. Toronto, Waterloo, Halifax)"
          value={draft.city}
          onChange={(e) => setDraft({ ...draft, city: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 mb-2"
        />
        <label className="flex items-center gap-2 text-slate-700 font-medium mb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.remoteCanadaOnly}
            onChange={(e) => setDraft({ ...draft, remoteCanadaOnly: e.target.checked })}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Remote across Canada</span>
        </label>
        <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
          {CANADIAN_PROVINCES.map((prov) => (
            <label key={prov.code} className="flex items-center gap-2 text-slate-700 cursor-pointer py-0.5">
              <input
                type="checkbox"
                checked={draft.provinces.includes(prov.code)}
                onChange={() =>
                  setDraft({ ...draft, provinces: toggleArr(draft.provinces, prov.code) })
                }
                className="rounded border-slate-300 text-blue-600"
              />
              <span>
                {prov.name} ({prov.code})
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* 5. Workplace & Employment Type */}
      <div className="border-t border-slate-100 pt-4 space-y-3">
        <div>
          <h3 className="font-bold text-slate-800 mb-1.5">Workplace Type</h3>
          <div className="flex flex-wrap gap-2">
            {(["REMOTE", "HYBRID", "ONSITE"] as WorkplaceTypeValue[]).map((wt) => (
              <label key={wt} className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.workplaceTypes.includes(wt)}
                  onChange={() =>
                    setDraft({ ...draft, workplaceTypes: toggleArr(draft.workplaceTypes, wt) })
                  }
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>{wt === "ONSITE" ? "On-site" : wt.charAt(0) + wt.slice(1).toLowerCase()}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-bold text-slate-800 mb-1.5">Employment Type</h3>
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                ["FULL_TIME", "Full-time"],
                ["PART_TIME", "Part-time"],
                ["CONTRACT", "Contract"],
                ["PERMANENT", "Permanent"],
                ["INTERNSHIP", "Internship"],
                ["TEMPORARY", "Temporary"],
                ["FREELANCE", "Freelance"],
              ] as Array<[EmploymentTypeValue, string]>
            ).map(([val, lbl]) => (
              <label key={val} className="flex items-center gap-1.5 text-slate-700 cursor-pointer py-0.5">
                <input
                  type="checkbox"
                  checked={draft.employmentTypes.includes(val)}
                  onChange={() =>
                    setDraft({ ...draft, employmentTypes: toggleArr(draft.employmentTypes, val) })
                  }
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* 6. Salary (CAD Normalized) */}
      <div className="border-t border-slate-100 pt-4 space-y-2">
        <h3 className="font-bold text-slate-800 flex items-center gap-1.5">
          <DollarSign className="w-3.5 h-3.5 text-blue-600" />
          <span>Salary (Normalized CAD/yr)</span>
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min CAD"
            value={draft.salaryMin}
            onChange={(e) => setDraft({ ...draft, salaryMin: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200"
          />
          <input
            type="number"
            placeholder="Max CAD"
            value={draft.salaryMax}
            onChange={(e) => setDraft({ ...draft, salaryMax: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200"
          />
        </div>
        <select
          value={draft.salaryPeriod}
          onChange={(e) => setDraft({ ...draft, salaryPeriod: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
        >
          <option value="any">Any Pay Period</option>
          <option value="annual">Annual Salary</option>
          <option value="monthly">Monthly</option>
          <option value="hourly">Hourly</option>
          <option value="not_disclosed">Salary Not Disclosed</option>
        </select>
        <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.includeUndisclosedSalary}
            onChange={(e) => setDraft({ ...draft, includeUndisclosedSalary: e.target.checked })}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Include undisclosed salaries</span>
        </label>
      </div>

      {/* 7. Additional Filters */}
      <div className="border-t border-slate-100 pt-4 space-y-2">
        <h3 className="font-bold text-slate-800">Eligibility & Additional Filters</h3>
        <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.sponsorshipOnly}
            onChange={(e) => setDraft({ ...draft, sponsorshipOnly: e.target.checked })}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Visa Sponsorship Noted</span>
        </label>
        <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.directApplyOnly}
            onChange={(e) => setDraft({ ...draft, directApplyOnly: e.target.checked })}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Direct Company Application</span>
        </label>
        <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.activeOnly}
            onChange={(e) => setDraft({ ...draft, activeOnly: e.target.checked })}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Active Jobs Only</span>
        </label>

        <select
          value={draft.clearance}
          onChange={(e) => setDraft({ ...draft, clearance: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
        >
          <option value="any">Any Security Clearance</option>
          <option value="none">No Clearance Required</option>
          <option value="required">Clearance Required</option>
          <option value="secret">Secret / Top Secret</option>
        </select>

        <select
          value={draft.education}
          onChange={(e) => setDraft({ ...draft, education: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
        >
          <option value="any">Any Education</option>
          <option value="bachelor">Bachelor&apos;s Degree</option>
          <option value="master">Master&apos;s Degree</option>
          <option value="phd">PhD / Doctorate</option>
          <option value="diploma">College Diploma</option>
        </select>

        <select
          value={draft.companySize}
          onChange={(e) => setDraft({ ...draft, companySize: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
        >
          <option value="any">Any Company Size</option>
          <option value="200-500">200–500 Employees</option>
          <option value="500-1,000">500–1,000 Employees</option>
          <option value="1,000-5,000">1,000–5,000 Employees</option>
          <option value="5,000+">5,000+ / Enterprise</option>
        </select>

        <input
          type="text"
          placeholder="Industry (e.g. FinTech, Cybersecurity)"
          value={draft.industry}
          onChange={(e) => setDraft({ ...draft, industry: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
        />
      </div>

      <button
        type="button"
        onClick={handleApplyFilters}
        className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
      >
        Apply Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-[1600px] mx-auto p-4 sm:p-6 space-y-4">
      {/* Top Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder='Search Canadian jobs (e.g. "Cybersecurity Analyst", "SOC Analyst", "AI Engineer", "React AND Toronto")...'
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleApplyFilters();
              }}
              className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
            />
            {draft.q && (
              <button
                type="button"
                onClick={() => {
                  const next = { ...draft, q: "" };
                  setDraft(next);
                  setApplied(next);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleApplyFilters}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            Search Canada
          </button>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold flex items-center justify-center gap-2"
          >
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <span>Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Showing <strong className="text-slate-900">{total}</strong> Canadian opportunities
            </span>
            {companyFilter && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Company: {companyFilter}
                <button type="button" onClick={() => setCompanyFilter("")}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {resumes.length > 0 && (
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    Resume: {r.title}
                  </option>
                ))}
              </select>
            )}

            <select
              value={applied.sort}
              onChange={(e) => {
                const s = e.target.value as FilterState["sort"];
                setDraft({ ...draft, sort: s });
                setApplied({ ...applied, sort: s });
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium"
            >
              <option value="latest">Sort: Latest Published</option>
              <option value="relevance">Sort: Relevance & Match</option>
              <option value="salary">Sort: Highest Salary (CAD)</option>
              <option value="company">Sort: Company (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 3-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
          {filterSidebarContent}
        </aside>

        {/* Mobile Filter Drawer */}
        {mobileFiltersOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileFiltersOpen(false)} />
            <div className="relative z-10 w-80 max-w-[90vw] bg-white p-4 overflow-y-auto h-full">
              <div className="flex justify-end mb-2">
                <button type="button" onClick={() => setMobileFiltersOpen(false)} className="p-1.5 rounded-lg border border-slate-200">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {filterSidebarContent}
            </div>
          </div>
        )}

        {/* Center Job List */}
        <section className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-2" />
              <p className="text-xs text-slate-500">Searching Canadian opportunities...</p>
            </div>
          ) : jobs.length > 0 ? (
            <>
              {jobs.map((job) => {
                const isSelected = selectedJob?.id === job.id;
                const score = job.matchEvaluation?.overallScore;
                return (
                  <div
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                    className={`cursor-pointer bg-white rounded-2xl p-4 border transition-all ${
                      isSelected
                        ? "border-blue-600 ring-1 ring-blue-600 shadow-sm"
                        : "border-slate-200 hover:border-blue-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <h3 className="font-bold text-sm text-slate-900 leading-snug">{job.title}</h3>
                      {typeof score === "number" && (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          <Sparkles className="w-3 h-3" />
                          {score}%
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 mb-2">
                      <span className="font-semibold text-slate-800">{job.companyName}</span>
                      <span>•</span>
                      <span>{job.locationRaw}</span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px] mb-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {job.workplaceType}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {job.experienceLevel}
                      </span>
                      {job.salaryOriginal && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                          {job.salaryOriginal}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                        {job.sourceName}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                      <span>
                        Published {new Date(job.publishedAt).toLocaleDateString("en-CA")}
                      </span>
                      <div className="flex items-center gap-3">
                        <a
                          href={`/jobs/${job.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-blue-600 font-semibold hover:underline"
                        >
                          Details
                        </a>
                        <a
                          href={job.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-slate-700 font-semibold hover:text-blue-600"
                        >
                          <span>Apply</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Pagination */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3 flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold text-slate-700"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <span className="text-slate-600">
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total)
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold text-slate-700"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <Briefcase className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">No Canadian jobs match these filters</p>
              <p className="text-xs text-slate-500">
                Try widening your posting date window (e.g. Past 7 or 30 Days) or clearing category/province filters.
              </p>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                Clear All Filters
              </button>
            </div>
          )}
        </section>

        {/* Right Split-Pane Details */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
          {selectedJob ? (
            <JobDetailsPanel
              job={selectedJob}
              resumes={resumes}
              selectedResumeId={selectedResumeId}
              onSelectResume={(rid) => setSelectedResumeId(rid)}
              onActionDone={(act) => {
                if (act === "hide" || act === "report_expired") {
                  fetchJobs(applied, page);
                }
              }}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
              Select a Canadian job from the list to inspect description, eligibility, and resume match breakdown.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
          Loading Canada job explorer...
        </div>
      }
    >
      <JobsExplorerInner />
    </Suspense>
  );
}
