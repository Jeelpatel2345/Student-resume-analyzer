"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Download,
  Plus,
  Search,
  Table2,
  Columns3,
  ExternalLink,
  Trash2,
  MessageSquarePlus,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  APPLICATION_STATUSES,
  ApplicationRecord,
  ApplicationStatusValue,
  ResumeRecord,
} from "@/lib/types";
import { CANADIAN_PROVINCES } from "@/lib/canada";
import { useAuth } from "@/components/AuthProvider";

const STATUS_COLORS: Record<ApplicationStatusValue, string> = {
  DISCOVERED: "bg-slate-100 text-slate-700",
  INTERESTED: "bg-sky-50 text-sky-700",
  SHORTLISTED: "bg-indigo-50 text-indigo-700",
  READY_TO_APPLY: "bg-blue-50 text-blue-700",
  APPLIED: "bg-blue-600 text-white",
  ASSESSMENT: "bg-amber-50 text-amber-700",
  INTERVIEW: "bg-purple-100 text-purple-800",
  OFFER: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-50 text-red-700",
  WITHDRAWN: "bg-slate-200 text-slate-600",
  EXPIRED: "bg-slate-200 text-slate-500",
};

export default function ApplicationsPage() {
  const { user, loading: authLoading } = useAuth();
  const [apps, setApps] = useState<ApplicationRecord[]>([]);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [view, setView] = useState<"table" | "kanban">("table");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [provinceFilter, setProvinceFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Add manual application form
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [location, setLocation] = useState("Toronto, ON, Canada");
  const [provinceCode, setProvinceCode] = useState("ON");
  const [jobUrl, setJobUrl] = useState("");
  const [salary, setSalary] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [status, setStatus] = useState<ApplicationStatusValue>("APPLIED");
  const [note, setNote] = useState("");

  // Quick note editing
  const [activeNoteAppId, setActiveNoteAppId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (provinceFilter !== "ALL") qs.set("province", provinceFilter);
      if (q.trim()) qs.set("q", q.trim());

      const [aRes, rRes] = await Promise.all([
        fetch(`/api/applications?${qs.toString()}`, { cache: "no-store" }),
        fetch("/api/resumes", { cache: "no-store" }),
      ]);
      if (aRes.ok) {
        const d = await aRes.json();
        setApps(d.applications || []);
      }
      if (rRes.ok) {
        const rd = await rRes.json();
        setResumes(rd.resumes || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user?.id, statusFilter, provinceFilter, q]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        company,
        jobTitle,
        location,
        provinceCode,
        jobUrl,
        originalSource: "Manual Entry",
        salary: salary || null,
        resumeId: resumeId || null,
        status,
        note: note || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Could not create application.");
      return;
    }
    if (data.duplicateWarning) {
      setNotice(`Duplicate detected: "${jobTitle}" at ${company} is already tracked (${data.application.status}).`);
    } else {
      setNotice("Application added.");
      setShowAdd(false);
      setCompany("");
      setJobTitle("");
      setJobUrl("");
      setSalary("");
      setNote("");
      await load();
    }
  };

  const updateApp = async (id: string, patch: Record<string, any>) => {
    await fetch(`/api/applications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await load();
  };

  const deleteApp = async (id: string) => {
    await fetch(`/api/applications/${id}`, { method: "DELETE" });
    await load();
  };

  const submitNote = async (appId: string) => {
    if (!noteText.trim()) return;
    await updateApp(appId, { note: noteText.trim() });
    setNoteText("");
    setActiveNoteAppId(null);
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto p-8 my-12 bg-white border border-slate-200 rounded-2xl text-center space-y-4">
        <Briefcase className="w-10 h-10 text-blue-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Canadian Application Tracker</h1>
        <p className="text-xs text-slate-600">Sign in to track your applications, interviews, notes, and export CSV reports.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  const counts = {
    total: apps.length,
    applied: apps.filter((a) => ["APPLIED", "ASSESSMENT", "INTERVIEW", "OFFER"].includes(a.status)).length,
    interviews: apps.filter((a) => a.status === "INTERVIEW").length,
    offers: apps.filter((a) => a.status === "OFFER").length,
  };

  return (
    <div className="max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Briefcase className="w-6 h-6 text-blue-600" />
              <span>Application Tracker</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Track hundreds of Canadian applications with 11 statuses, duplicate detection, notes, and CSV export. Submission always stays under your control.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50">
              <button
                type="button"
                onClick={() => setView("table")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  view === "table" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600"
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setView("kanban")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  view === "kanban" ? "bg-white text-blue-600 shadow-sm" : "text-slate-600"
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Kanban</span>
              </button>
            </div>

            <a
              href="/api/applications/export"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Download className="w-4 h-4 text-blue-600" />
              <span>Export CSV</span>
            </a>

            <button
              type="button"
              onClick={() => setShowAdd(!showAdd)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Add Application</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Total Tracked</div>
            <div className="text-lg font-bold text-slate-900">{counts.total}</div>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
            <div className="text-blue-700">Submitted</div>
            <div className="text-lg font-bold text-blue-900">{counts.applied}</div>
          </div>
          <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
            <div className="text-purple-700">Interviews</div>
            <div className="text-lg font-bold text-purple-900">{counts.interviews}</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="text-emerald-700">Offers</div>
            <div className="text-lg font-bold text-emerald-900">{counts.offers}</div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search company, role, or city..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
          >
            <option value="ALL">All 11 Statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <select
            value={provinceFilter}
            onChange={(e) => setProvinceFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
          >
            <option value="ALL">All Canadian Provinces</option>
            {CANADIAN_PROVINCES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name} ({p.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Manual Add Form */}
      {showAdd && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm text-xs">
          <h2 className="text-base font-bold text-slate-900">Track New Application</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input type="text" required placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <input type="text" required placeholder="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <input type="text" required placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <select value={provinceCode} onChange={(e) => setProvinceCode(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
              {CANADIAN_PROVINCES.map((p) => (
                <option key={p.code} value={p.code}>{p.name} ({p.code})</option>
              ))}
            </select>
            <input type="url" required placeholder="Original Job URL (https://...)" value={jobUrl} onChange={(e) => setJobUrl(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <input type="text" placeholder="Salary (optional)" value={salary} onChange={(e) => setSalary(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <select value={resumeId} onChange={(e) => setResumeId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
              <option value="">Select Resume Used...</option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>{r.title}</option>
              ))}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatusValue)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
              ))}
            </select>
          </div>
          <input type="text" placeholder="Initial note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
            Save Application
          </button>
        </form>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
        </div>
      ) : view === "table" ? (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Company & Role</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Resume</th>
                <th className="py-3 px-4">Follow-up / Interview</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apps.length > 0 ? (
                apps.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/60 align-top">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{app.jobTitle}</div>
                      <div className="text-slate-600">{app.company} • <span className="text-slate-400">{app.originalSource}</span></div>
                      {app.salary && <div className="text-emerald-700 font-semibold mt-0.5">{app.salary}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{app.location}</td>
                    <td className="py-3 px-4">
                      <select
                        value={app.status}
                        onChange={(e) => updateApp(app.id, { status: e.target.value })}
                        className={`px-2 py-1 rounded-lg font-semibold text-[11px] border border-slate-200 ${STATUS_COLORS[app.status]}`}
                      >
                        {APPLICATION_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white text-slate-900">
                            {s.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={app.resumeId || ""}
                        onChange={(e) => updateApp(app.id, { resumeId: e.target.value || null })}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] max-w-[150px]"
                      >
                        <option value="">None</option>
                        {resumes.map((r) => (
                          <option key={r.id} value={r.id}>{r.title}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <input
                        type="date"
                        value={app.followUpDate ? app.followUpDate.slice(0, 10) : ""}
                        onChange={(e) => updateApp(app.id, { followUpDate: e.target.value || null })}
                        title="Follow-up date"
                        className="block px-2 py-1 rounded border border-slate-200 text-[11px]"
                      />
                      <input
                        type="date"
                        value={app.interviewDate ? app.interviewDate.slice(0, 10) : ""}
                        onChange={(e) => updateApp(app.id, { interviewDate: e.target.value || null })}
                        title="Interview date"
                        className="block px-2 py-1 rounded border border-slate-200 text-[11px]"
                      />
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      {app.notes[0] && (
                        <p className="text-[11px] text-slate-600 mb-1 line-clamp-2">{app.notes[0].content}</p>
                      )}
                      {activeNoteAppId === app.id ? (
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            placeholder="Add note..."
                            className="px-2 py-1 rounded border border-slate-200 text-[11px] flex-1"
                          />
                          <button type="button" onClick={() => submitNote(app.id)} className="px-2 py-1 rounded bg-blue-600 text-white text-[11px]">
                            Save
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveNoteAppId(app.id);
                            setNoteText("");
                          }}
                          className="text-[11px] text-blue-600 hover:underline inline-flex items-center gap-1"
                        >
                          <MessageSquarePlus className="w-3 h-3" /> Add Note
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <a
                          href={app.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg border border-slate-200 text-blue-600 hover:bg-blue-50"
                          title="Open original job URL"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => deleteApp(app.id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                          title="Delete application"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No applications tracked yet. Add jobs directly from Find Jobs or click &quot;Add Application&quot;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Kanban Board */
        <div className="flex gap-4 overflow-x-auto pb-4">
          {APPLICATION_STATUSES.map((colStatus) => {
            const colApps = apps.filter((a) => a.status === colStatus);
            return (
              <div
                key={colStatus}
                className="w-72 shrink-0 bg-white border border-slate-200 rounded-2xl p-3 flex flex-col gap-2.5 shadow-sm"
              >
                <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100">
                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${STATUS_COLORS[colStatus]}`}>
                    {colStatus.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs font-bold text-slate-500">{colApps.length}</span>
                </div>

                <div className="space-y-2 max-h-[540px] overflow-y-auto">
                  {colApps.map((app) => (
                    <div key={app.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{app.jobTitle}</div>
                        <div className="text-[11px] text-slate-600">{app.company} • {app.location}</div>
                      </div>
                      <select
                        value={app.status}
                        onChange={(e) => updateApp(app.id, { status: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-[11px]"
                      >
                        {APPLICATION_STATUSES.map((s) => (
                          <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                        ))}
                      </select>
                      <div className="flex items-center justify-between text-[11px]">
                        <a href={app.jobUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                          Job Link <ExternalLink className="w-3 h-3" />
                        </a>
                        <button type="button" onClick={() => deleteApp(app.id)} className="text-red-500 hover:underline">
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  {colApps.length === 0 && (
                    <div className="text-[11px] text-slate-400 text-center py-4">Empty</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
