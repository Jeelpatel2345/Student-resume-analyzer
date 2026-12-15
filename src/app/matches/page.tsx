"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, ExternalLink, Loader2, FileText } from "lucide-react";
import { JobRecord, ResumeRecord } from "@/lib/types";
import { MatchEvaluation } from "@/lib/matcher";
import { CANADIAN_PROVINCES } from "@/lib/canada";
import { useAuth } from "@/components/AuthProvider";

interface RankedMatch {
  job: JobRecord;
  evaluation: MatchEvaluation;
}

export default function MatchesPage() {
  const { user, loading: authLoading } = useAuth();
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [category, setCategory] = useState("ALL");
  const [province, setProvince] = useState("ALL");
  const [matches, setMatches] = useState<RankedMatch[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMatches = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (selectedResumeId) qs.set("resumeId", selectedResumeId);
      if (category !== "ALL") qs.set("category", category);
      if (province !== "ALL") qs.set("province", province);

      const res = await fetch(`/api/matches?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setResumes(data.resumes || []);
        if (!selectedResumeId && data.resume?.id) setSelectedResumeId(data.resume.id);
        setMatches(data.matches || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadMatches();
    else setLoading(false);
  }, [user?.id, selectedResumeId, category, province]);

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto p-8 my-12 bg-white border border-slate-200 rounded-2xl text-center space-y-4">
        <Sparkles className="w-10 h-10 text-blue-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">AI Job Matching Engine</h1>
        <p className="text-xs text-slate-600">
          Sign in and upload your resume to generate explainable 0–100 match rankings across Canadian tech openings.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/login" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-blue-600" />
              <span>AI Job Matches (Canada-Wide)</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Explainable 0–100 scoring across required skills, preferred keywords, years of experience, education, and certifications.
            </p>
          </div>
          <Link
            href="/resumes"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileText className="w-4 h-4 text-blue-600" />
            <span>Manage Resumes</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <select
            value={selectedResumeId}
            onChange={(e) => setSelectedResumeId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 font-medium"
          >
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                Resume: {r.title} {r.isDefault ? "(Default)" : ""}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
          >
            <option value="ALL">All Categories</option>
            <option value="cybersecurity">Cybersecurity</option>
            <option value="ai-ml">AI & Machine Learning</option>
            <option value="cloud-devops">Cloud Computing & DevOps</option>
            <option value="software-development">Software Development</option>
            <option value="data-engineering">Data Engineering & Analytics</option>
            <option value="networking-it">Networking & IT</option>
          </select>

          <select
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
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

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
          <p className="text-xs text-slate-500">Computing explainable AI matches...</p>
        </div>
      ) : resumes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800">Upload a resume first</p>
          <Link href="/resumes" className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
            Go to Resume Manager
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map(({ job, evaluation }) => (
            <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link href={`/jobs/${job.id}`} className="text-base font-bold text-slate-900 hover:text-blue-600">
                      {job.title}
                    </Link>
                    <p className="text-xs text-slate-600">
                      <strong>{job.companyName}</strong> • {job.locationRaw}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold border ${
                      evaluation.overallScore >= 80
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : evaluation.overallScore >= 60
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    {evaluation.overallScore}% Match
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{evaluation.explanation}</p>

                <div className="flex flex-wrap gap-1 pt-1">
                  {evaluation.matchingSkills.map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                      ✓ {sk}
                    </span>
                  ))}
                  {evaluation.missingSkills.slice(0, 4).map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]">
                      Missing: {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <Link href={`/jobs/${job.id}`} className="font-semibold text-blue-600 hover:underline">
                  Inspect Full Match
                </Link>
                <a
                  href={job.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                >
                  <span>Apply</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
