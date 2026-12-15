"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Search, ExternalLink, MapPin, Plus, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { CompanyRecord } from "@/lib/types";
import { CANADIAN_PROVINCES } from "@/lib/canada";
import { useAuth } from "@/components/AuthProvider";

export default function CompaniesPage() {
  const { user } = useAuth();
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [province, setProvince] = useState("ALL");
  const [sector, setSector] = useState("ALL");
  const [q, setQ] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState("");
  const [newCareersUrl, setNewCareersUrl] = useState("");
  const [newSector, setNewSector] = useState("Canadian Technology");
  const [newProvince, setNewProvince] = useState("ON");
  const [newAts, setNewAts] = useState("greenhouse");
  const [newAtsSlug, setNewAtsSlug] = useState("");

  const loadCompanies = async () => {
    const qs = new URLSearchParams();
    if (province !== "ALL") qs.set("province", province);
    if (sector !== "ALL") qs.set("sector", sector);
    if (q.trim()) qs.set("q", q.trim());

    const res = await fetch(`/api/companies?${qs.toString()}`, { cache: "no-store" });
    const data = await res.json();
    if (data.companies) setCompanies(data.companies);
  };

  useEffect(() => {
    loadCompanies();
  }, [province, sector, q]);

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/companies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        careersUrl: newCareersUrl,
        sector: newSector,
        provinceCode: newProvince,
        atsProvider: newAts,
        atsSlug: newAtsSlug || undefined,
      }),
    });
    if (res.ok) {
      setShowAdd(false);
      setNewName("");
      setNewCareersUrl("");
      setNewAtsSlug("");
      await loadCompanies();
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-6 h-6 text-blue-600" />
              <span>Canadian Employer & ATS Directory</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Covers Canadian tech, banks, cybersecurity, AI labs, telecom, consulting, healthcare tech, universities, and public sector employers.
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setShowAdd(!showAdd)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Canadian Company</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search company, industry, or city..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <select
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-700"
          >
            <option value="ALL">All Canadian Provinces & Territories</option>
            {CANADIAN_PROVINCES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name} ({p.code})
              </option>
            ))}
          </select>

          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-700"
          >
            <option value="ALL">All Employer Sectors</option>
            <option value="Canadian Technology">Canadian Technology</option>
            <option value="Cybersecurity">Cybersecurity</option>
            <option value="AI & Machine Learning">AI & Machine Learning</option>
            <option value="Cloud & Infrastructure">Cloud & Infrastructure</option>
            <option value="Financial Institutions">Financial Institutions & Banks</option>
            <option value="Telecommunications">Telecommunications</option>
            <option value="Consulting">Consulting & IT Services</option>
            <option value="Healthcare Technology">Healthcare Technology</option>
            <option value="Government">Government & Public Sector</option>
            <option value="Universities">Universities & Research</option>
          </select>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleAddCompany} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Register Canadian Company Connector</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              placeholder="Company Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200"
            />
            <input
              type="url"
              required
              placeholder="Official Careers URL"
              value={newCareersUrl}
              onChange={(e) => setNewCareersUrl(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200"
            />
            <input
              type="text"
              placeholder="Sector (e.g. Cybersecurity)"
              value={newSector}
              onChange={(e) => setNewSector(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200"
            />
            <select
              value={newProvince}
              onChange={(e) => setNewProvince(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
            >
              {CANADIAN_PROVINCES.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
            <select
              value={newAts}
              onChange={(e) => setNewAts(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="greenhouse">Greenhouse Public Board</option>
              <option value="ashby">Ashby Public Board</option>
              <option value="lever">Lever Public Board</option>
              <option value="workday">Workday</option>
              <option value="custom_portal">Custom Career Portal</option>
            </select>
            <input
              type="text"
              placeholder="ATS Board Slug (optional)"
              value={newAtsSlug}
              onChange={(e) => setNewAtsSlug(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
            Save Company
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {companies.map((c) => (
          <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{c.name}</h2>
                  <p className="text-xs text-slate-500">{c.industry}</p>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    c.sourceStatus === "CONNECTED"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {c.sourceStatus === "CONNECTED" ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  <span>{c.sourceStatus === "CONNECTED" ? "Connected" : "Awaiting Config"}</span>
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {c.sector && (
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">{c.sector}</span>
                )}
                {c.atsProvider && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium uppercase">
                    ATS: {c.atsProvider}
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-600 flex items-center gap-1.5 pt-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{c.headquarters || "Canada"}</span>
              </div>

              <div className="text-[11px] text-slate-500 flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Last scan: {c.lastScannedAt ? new Date(c.lastScannedAt).toLocaleDateString("en-CA") : "Pending"}
                </span>
                <span>
                  Active Canadian jobs: <strong className="text-slate-800">{c.activeJobsCount}</strong>
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
              <Link
                href={`/jobs?companyName=${encodeURIComponent(c.name)}`}
                className="font-semibold text-blue-600 hover:underline"
              >
                View Open Roles ({c.activeJobsCount})
              </Link>
              {c.careersUrl && (
                <a
                  href={c.careersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-600 font-medium"
                >
                  <span>Careers</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
