"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ScoreGauge } from "@/components/ScoreGauge";
import { ResumeUploader } from "@/components/ResumeUploader";
import { SAMPLE_RESUMES } from "@/lib/sampleResumes";
import { Sparkles, CheckCircle2, XCircle, ExternalLink, Edit3, RefreshCw, ArrowRight } from "lucide-react";

export default function AnalyzePage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"jobs" | "rewrites" | "skills" | "checklist">("jobs");

  useEffect(() => {
    const stored = sessionStorage.getItem("last_analysis");
    if (stored) {
      try {
        setData(JSON.parse(stored));
        setLoading(false);
        return;
      } catch {}
    }

    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: SAMPLE_RESUMES[0].text }),
    })
      .then((r) => r.json())
      .then((result) => {
        if (result.success) {
          setData(result);
          sessionStorage.setItem("last_analysis", JSON.stringify(result));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <Sparkles className="w-8 h-8 text-blue-600 animate-spin mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Analyzing Resume & Matching Canadian Jobs...</h2>
      </div>
    );
  }

  if (!data?.analysis) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Analyze Your Resume</h1>
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <ResumeUploader onAnalysisComplete={(r) => setData(r)} redirectOnSuccess={false} />
        </div>
      </div>
    );
  }

  const { parsed, analysis, jobs } = data;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
            ATS Resume & Canadian Match Report
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-2">{parsed.name}</h1>
          <p className="text-xs text-slate-600 mt-1">
            Target Role: <strong>{parsed.targetRole}</strong> {parsed.location ? `• ${parsed.location}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem("builder_prefill", JSON.stringify(parsed));
              router.push("/builder");
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
          >
            <Edit3 className="w-4 h-4" /> Edit in Builder
          </button>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem("last_analysis");
              window.location.reload();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
          >
            <RefreshCw className="w-4 h-4" /> Re-scan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col items-center text-center shadow-sm">
          <ScoreGauge score={analysis.overallScore} size={180} />
          <p className="text-xs text-slate-600 mt-4">{analysis.summary}</p>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">ATS Category Scores</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ["Skills", analysis.skillsScore],
              ["Experience", analysis.experienceScore],
              ["Education", analysis.educationScore],
              ["Formatting", analysis.formattingScore],
            ].map(([label, score]) => (
              <div key={String(label)} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">{label}</div>
                <div className="text-xl font-bold text-blue-600 mt-1">{score}/100</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
              <div className="font-bold text-emerald-800">Strengths</div>
              {(analysis.strengths || []).map((s: string, i: number) => (
                <p key={i} className="text-emerald-700">• {s}</p>
              ))}
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
              <div className="font-bold text-amber-800">Improvements</div>
              {(analysis.weaknesses || []).map((w: string, i: number) => (
                <p key={i} className="text-amber-700">• {w}</p>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          ["jobs", `Top Canadian Job Matches (${(jobs || []).length})`],
          ["rewrites", "Bullet Impact Rewrites"],
          ["skills", "Skills & Missing Keywords"],
          ["checklist", "ATS Compliance Checklist"],
        ].map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${
              activeTab === id ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {activeTab === "jobs" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Matched Canadian Opportunities</h2>
            <Link href="/jobs" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
              Open Full Canada Job Search <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(jobs || []).slice(0, 12).map((j: any) => (
              <div key={j.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between space-y-3 text-xs">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/jobs/${j.id}`} className="font-bold text-sm text-slate-900 hover:text-blue-600">
                      {j.title}
                    </Link>
                    {j.matchEvaluation && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                        {j.matchEvaluation.overallScore}% Match
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 mt-0.5">
                    <strong>{j.companyName}</strong> • {j.locationRaw}
                  </p>
                  {j.matchEvaluation?.explanation && (
                    <p className="text-slate-500 mt-2">{j.matchEvaluation.explanation}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <Link href={`/jobs/${j.id}`} className="text-blue-600 font-semibold hover:underline">
                    View Details
                  </Link>
                  <a href={j.applyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-600">
                    Apply <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "rewrites" && (
        <div className="space-y-3">
          {(analysis.bulletCritique || []).map((b: any, i: number) => (
            <div key={i} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
              <div className="text-red-700"><strong>Original:</strong> {b.original}</div>
              <div className="text-emerald-700"><strong>Improved:</strong> {b.improved}</div>
              <div className="text-slate-500">{b.reason}</div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "skills" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
            <h3 className="font-bold text-slate-900">Extracted Skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {(analysis.extractedSkills || []).map((s: string) => (
                <span key={s} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
            <h3 className="font-bold text-slate-900">Suggested Keywords to Add</h3>
            <div className="flex flex-wrap gap-1.5">
              {(analysis.missingSkills || []).map((s: string) => (
                <span key={s} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                  + {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "checklist" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-xs">
          {(analysis.atsChecklist || []).map((item: any, i: number) => (
            <div key={i} className="flex items-start gap-2.5 pb-2 border-b border-slate-100 last:border-0">
              {item.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-bold text-slate-900">{item.item}</div>
                <div className="text-slate-500">{item.tip}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
