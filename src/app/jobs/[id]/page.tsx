"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { JobDetailsPanel } from "@/components/JobDetailsPanel";
import { JobRecord, ResumeRecord } from "@/lib/types";
import { MatchEvaluation } from "@/lib/matcher";
import { useAuth } from "@/components/AuthProvider";

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const [job, setJob] = useState<(JobRecord & { matchEvaluation?: MatchEvaluation | null }) | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>("");
  const [recommendedTitle, setRecommendedTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDetail = async (resumeId?: string) => {
    setLoading(true);
    try {
      const qs = resumeId ? `?resumeId=${encodeURIComponent(resumeId)}` : "";
      const res = await fetch(`/api/jobs/${params.id}${qs}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.job) {
        setJob({ ...data.job, matchEvaluation: data.matchEvaluation });
        setRecommendedTitle(data.recommendedResumeTitle || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail(selectedResumeId || undefined);
  }, [params.id, selectedResumeId]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/resumes")
      .then((r) => r.json())
      .then((d) => {
        if (d.resumes) {
          setResumes(d.resumes);
          const def = d.resumes.find((r: ResumeRecord) => r.isDefault) || d.resumes[0];
          if (def && !selectedResumeId) setSelectedResumeId(def.id);
        }
      })
      .catch(() => {});
  }, [user?.id]);

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/jobs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Canadian Job Search</span>
        </Link>
        {recommendedTitle && (
          <span className="text-xs text-slate-600 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
            Recommended Resume: <strong>{recommendedTitle}</strong>
          </span>
        )}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
          <p className="text-xs text-slate-500">Loading job details...</p>
        </div>
      ) : job ? (
        <JobDetailsPanel
          job={job}
          resumes={resumes}
          selectedResumeId={selectedResumeId}
          onSelectResume={(rid) => setSelectedResumeId(rid)}
          fullPageLink={false}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-slate-800">Job not found</p>
        </div>
      )}
    </div>
  );
}
