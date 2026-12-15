"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Bookmark,
  Star,
  PlusCircle,
  CheckCircle2,
  EyeOff,
  Flag,
  MapPin,
  Clock,
  DollarSign,
  Shield,
  GraduationCap,
  Briefcase,
  Building2,
  Sparkles,
  FileText,
  AlertCircle,
} from "lucide-react";
import { JobRecord, ResumeRecord } from "@/lib/types";
import { MatchEvaluation } from "@/lib/matcher";
import { useAuth } from "./AuthProvider";

interface JobWithMatch extends JobRecord {
  matchEvaluation?: MatchEvaluation | null;
}

interface JobDetailsPanelProps {
  job: JobWithMatch;
  resumes?: ResumeRecord[];
  selectedResumeId?: string | null;
  onSelectResume?: (resumeId: string) => void;
  onActionDone?: (action: string) => void;
  fullPageLink?: boolean;
}

export function JobDetailsPanel({
  job,
  resumes = [],
  selectedResumeId,
  onSelectResume,
  onActionDone,
  fullPageLink = true,
}: JobDetailsPanelProps) {
  const { user } = useAuth();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const runJobAction = async (action: "save" | "interested" | "hide" | "report_expired") => {
    if (!user) {
      setFeedback({ type: "err", text: "Please sign in to save or manage jobs." });
      return;
    }
    setBusy(action);
    setFeedback(null);
    try {
      const res = await fetch(`/api/jobs/${job.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, resumeId: selectedResumeId || null }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Action failed" });
      } else {
        const msgMap: Record<string, string> = {
          save: "Saved to Saved Jobs.",
          interested: "Marked as Interested and saved.",
          hide: "Job hidden from search results.",
          report_expired: "Marked as Expired.",
        };
        setFeedback({ type: "ok", text: msgMap[action] });
        onActionDone?.(action);
      }
    } catch {
      setFeedback({ type: "err", text: "Network error" });
    } finally {
      setBusy(null);
    }
  };

  const trackApplication = async (status: "DISCOVERED" | "APPLIED") => {
    if (!user) {
      setFeedback({ type: "err", text: "Please sign in to track applications." });
      return;
    }
    setBusy(status);
    setFeedback(null);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
          resumeId: selectedResumeId || null,
          company: job.companyName,
          jobTitle: job.title,
          location: job.locationRaw,
          provinceCode: job.provinceCode,
          jobUrl: job.applyUrl,
          originalSource: job.sourceName,
          status,
          salary: job.salaryOriginal,
          workAuthorization: job.workAuthorization,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Could not add application" });
      } else if (json.duplicateWarning) {
        setFeedback({
          type: "ok",
          text: `Already in Application Tracker (Status: ${json.application.status}).`,
        });
      } else {
        setFeedback({
          type: "ok",
          text: status === "APPLIED" ? "Marked as Applied in Application Tracker." : "Added to Application Tracker.",
        });
        onActionDone?.("tracked");
      }
    } catch {
      setFeedback({ type: "err", text: "Network error" });
    } finally {
      setBusy(null);
    }
  };

  const match = job.matchEvaluation;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-5">
      {/* Header */}
      <div className="space-y-2 border-b border-slate-100 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug">{job.title}</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                {job.companyName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {job.locationRaw}
              </span>
            </div>
          </div>

          {fullPageLink && (
            <Link
              href={`/jobs/${job.id}`}
              className="shrink-0 text-xs font-semibold text-blue-600 hover:underline"
            >
              Full Page →
            </Link>
          )}
        </div>

        {/* Metadata Badges */}
        <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-medium">
            {job.workplaceType}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-medium">
            {job.employmentType.replace("_", " ")}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-medium">
            {job.experienceLevel}
            {job.experienceMinYears !== null ? ` (${job.experienceMinYears}${job.experienceMaxYears ? `–${job.experienceMaxYears}` : "+"} yrs)` : ""}
          </span>
          {job.salaryOriginal && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
              <DollarSign className="w-3 h-3" />
              {job.salaryOriginal}
            </span>
          )}
          {job.isRemoteCanada && (
            <span className="px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-700 border border-cyan-200 font-medium">
              {job.remoteScope || "Remote in Canada"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Published: {new Date(job.publishedAt).toLocaleDateString("en-CA", { dateStyle: "medium" })}
          </span>
          <span>Verified: {new Date(job.lastVerifiedAt).toLocaleDateString("en-CA")}</span>
          <span>Source: <strong className="text-slate-700">{job.sourceName}</strong></span>
          {!job.isActive && (
            <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
              Expired
            </span>
          )}
        </div>
      </div>

      {/* Primary Action Buttons */}
      <div className="space-y-2">
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
        >
          <span>Apply on Company Website</span>
          <ExternalLink className="w-4 h-4" />
        </a>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => runJobAction("save")}
            className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Bookmark className="w-3.5 h-3.5 text-blue-600" />
            <span>Save Job</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => runJobAction("interested")}
            className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Star className="w-3.5 h-3.5 text-amber-500" />
            <span>Interested</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => trackApplication("DISCOVERED")}
            className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-3.5 h-3.5 text-indigo-600" />
            <span>Add to Tracker</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => trackApplication("APPLIED")}
            className="py-2 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Mark Applied</span>
          </button>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => runJobAction("hide")}
            className="text-[11px] text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
          >
            <EyeOff className="w-3 h-3" />
            <span>Hide Job</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => runJobAction("report_expired")}
            className="text-[11px] text-slate-500 hover:text-red-600 inline-flex items-center gap-1"
          >
            <Flag className="w-3 h-3" />
            <span>Report Expired</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs border flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Resume Match Section */}
      <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Resume Match Analysis</span>
          </div>
          {match && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-600 text-white">
              {match.overallScore}% Match
            </span>
          )}
        </div>

        {resumes.length > 0 && onSelectResume ? (
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">Compare using resume:</label>
            <select
              value={selectedResumeId || ""}
              onChange={(e) => onSelectResume(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white text-xs text-slate-800"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} {r.isDefault ? "(Default)" : ""}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="text-xs text-slate-600 flex items-center justify-between gap-2">
            <span>{user ? "Upload a resume to see skill & experience match." : "Sign in & upload a resume for match scores."}</span>
            <Link href={user ? "/resumes" : "/login"} className="text-blue-600 font-semibold hover:underline shrink-0">
              {user ? "Upload →" : "Sign In →"}
            </Link>
          </div>
        )}

        {match && (
          <div className="space-y-2 text-xs">
            <p className="text-slate-700 leading-relaxed">{match.explanation}</p>
            <div className="text-[11px] text-slate-600">
              <strong>Experience:</strong> {match.experienceMatch}
            </div>
            <div className="text-[11px] text-slate-600">
              <strong>Education:</strong> {match.educationMatch}
            </div>
            {match.matchingSkills.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {match.matchingSkills.map((sk) => (
                  <span key={sk} className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-medium">
                    ✓ {sk}
                  </span>
                ))}
              </div>
            )}
            {match.missingSkills.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {match.missingSkills.map((sk) => (
                  <span key={sk} className="px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200 text-[11px]">
                    Missing: {sk}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Eligibility & Requirements */}
      {(job.workAuthorization || job.clearanceRequired || job.educationRequired || job.applicationDeadline) && (
        <div className="space-y-1.5 text-xs text-slate-700 border-t border-slate-100 pt-3">
          {job.workAuthorization && (
            <div className="flex items-start gap-2">
              <Shield className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <span><strong>Work Authorization:</strong> {job.workAuthorization}</span>
            </div>
          )}
          {job.clearanceRequired && (
            <div className="flex items-start gap-2">
              <Shield className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
              <span><strong>Security Clearance:</strong> {job.clearanceRequired}</span>
            </div>
          )}
          {job.educationRequired && (
            <div className="flex items-start gap-2">
              <GraduationCap className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <span><strong>Education:</strong> {job.educationRequired}</span>
            </div>
          )}
          {job.applicationDeadline && (
            <div className="flex items-start gap-2">
              <Briefcase className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <span><strong>Deadline:</strong> {new Date(job.applicationDeadline).toLocaleDateString("en-CA")}</span>
            </div>
          )}
        </div>
      )}

      {/* Required Skills */}
      {job.requiredSkills.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <h3 className="text-xs font-bold text-slate-800 mb-2">Extracted Skills & Technologies</h3>
          <div className="flex flex-wrap gap-1.5">
            {job.requiredSkills.map((sk) => (
              <span
                key={sk}
                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium"
              >
                {sk}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Description */}
      <div className="border-t border-slate-100 pt-3">
        <h3 className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-blue-600" />
          <span>Job Description</span>
        </h3>
        <div className="text-xs text-slate-600 whitespace-pre-line leading-relaxed max-h-96 overflow-y-auto pr-1">
          {job.description}
        </div>
      </div>
    </div>
  );
}
