"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, ExternalLink, Trash2, PlusCircle, Loader2, Star } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export default function SavedJobsPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/saved-jobs", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.savedJobs || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user?.id]);

  const unsave = async (jobId: string) => {
    await fetch(`/api/jobs/${jobId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unsave" }),
    });
    await load();
  };

  const addToTracker = async (job: any) => {
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId: job.id,
        company: job.companyName,
        jobTitle: job.title,
        location: job.locationRaw,
        provinceCode: job.provinceCode,
        jobUrl: job.applyUrl,
        originalSource: job.sourceName,
        status: "SHORTLISTED",
        salary: job.salaryOriginal,
      }),
    });
    const data = await res.json();
    if (data.duplicateWarning) {
      setMsg(`"${job.title}" is already tracked (Status: ${data.application.status}).`);
    } else if (res.ok) {
      setMsg(`Added "${job.title}" to Application Tracker.`);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto p-8 my-12 bg-white border border-slate-200 rounded-2xl text-center space-y-4">
        <Bookmark className="w-10 h-10 text-blue-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Saved Canadian Jobs</h1>
        <p className="text-xs text-slate-600">Sign in to save jobs and mark opportunities of interest.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bookmark className="w-6 h-6 text-blue-600" />
            <span>Saved Jobs ({items.length})</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Shortlisted Canadian roles ready for resume matching and application.
          </p>
        </div>
        <Link href="/jobs" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
          Find More Jobs
        </Link>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800">{msg}</div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
        </div>
      ) : items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const j = item.job;
            return (
              <div key={item.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/jobs/${j.id}`} className="font-bold text-sm text-slate-900 hover:text-blue-600">
                      {j.title}
                    </Link>
                    {item.isInterested && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold">
                        <Star className="w-3 h-3" /> Interested
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    <strong>{j.companyName}</strong> • {j.locationRaw}
                  </p>
                  {j.salaryOriginal && (
                    <p className="text-xs font-semibold text-emerald-700 mt-1">{j.salaryOriginal}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addToTracker(j)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-blue-600" />
                      <span>Track</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => unsave(j.id)}
                      className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                      title="Remove from saved"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <a
                    href={j.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    <span>Apply</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-500">
          No saved jobs yet. Click &quot;Save Job&quot; on any Canadian posting to keep it here.
        </div>
      )}
    </div>
  );
}
