"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Clock,
  Calendar,
  Bookmark,
  Send,
  CalendarCheck,
  MessageSquare,
  Award,
  Search,
  RefreshCw,
  ArrowRight,
  Building2,
  FileText,
  Sparkles,
  Loader2,
} from "lucide-react";
import { useAuth } from "./AuthProvider";

interface AnalyticsData {
  overview: {
    totalJobsDiscovered: number;
    jobsLast24Hours: number;
    jobsLast7Days: number;
    savedJobs: number;
    applicationsSubmitted: number;
    totalApplicationsTracked: number;
    interviews: number;
    responses: number;
    offers: number;
    responseRate: number;
    interviewConversionRate: number;
  };
  breakdowns: {
    byCategory: Array<{ label: string; count: number }>;
    byProvince: Array<{ label: string; count: number }>;
    byCompany: Array<{ label: string; count: number }>;
  };
}

const QUICK_CATEGORIES = [
  { slug: "cybersecurity", label: "Cybersecurity & SOC", desc: "SOC Analyst, AppSec, IAM, Cloud Security" },
  { slug: "ai-ml", label: "AI & Machine Learning", desc: "ML Engineer, LLM, Data Scientist, MLOps" },
  { slug: "cloud-devops", label: "Cloud & DevOps", desc: "AWS, Azure, GCP, SRE, Kubernetes" },
  { slug: "software-development", label: "Software Engineering", desc: "Full Stack, Backend, Frontend, Mobile" },
  { slug: "data-engineering", label: "Data Engineering & BI", desc: "Data Engineer, Analytics, Snowflake, SQL" },
  { slug: "networking-it", label: "Networking & IT", desc: "Network Engineer, SysAdmin, Linux, Support" },
];

export function DashboardView() {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    setLoadErr(null);
    try {
      const res = await fetch("/api/analytics?days=30", { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setData(json);
      } else {
        setLoadErr(json.error || `Failed to load dashboard metrics (HTTP ${res.status})`);
      }
    } catch (e: any) {
      setLoadErr(e?.message || "Failed to connect to dashboard API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [user?.id]);

  const handleManualScan = async () => {
    setScanning(true);
    setScanMsg(null);
    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeJobBank: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setScanMsg(json.error || "Sign in to run a live manual scan.");
      } else {
        setScanMsg(
          `Scan complete: ${json.scanRun.totalRetrieved} retrieved, ${json.scanRun.newJobs} new Canadian jobs added.`
        );
        await loadAnalytics();
      }
    } catch {
      setScanMsg("Failed to run scan.");
    } finally {
      setScanning(false);
    }
  };

  const ov = data?.overview;

  const statCards = [
    { label: "Total Jobs Discovered", value: ov?.totalJobsDiscovered ?? 0, icon: Briefcase, color: "text-blue-600 bg-blue-50" },
    { label: "Posted Last 24 Hours", value: ov?.jobsLast24Hours ?? 0, icon: Clock, color: "text-emerald-600 bg-emerald-50" },
    { label: "Posted Last 7 Days", value: ov?.jobsLast7Days ?? 0, icon: Calendar, color: "text-indigo-600 bg-indigo-50" },
    { label: "Saved Jobs", value: ov?.savedJobs ?? 0, icon: Bookmark, color: "text-amber-600 bg-amber-50" },
    { label: "Applications Submitted", value: ov?.applicationsSubmitted ?? 0, icon: Send, color: "text-blue-600 bg-blue-50" },
    { label: "Interviews", value: ov?.interviews ?? 0, icon: CalendarCheck, color: "text-purple-600 bg-purple-50" },
    { label: "Responses", value: ov?.responses ?? 0, icon: MessageSquare, color: "text-cyan-600 bg-cyan-50" },
    { label: "Offers", value: ov?.offers ?? 0, icon: Award, color: "text-emerald-600 bg-emerald-50" },
  ];

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-2">
            <span>🍁</span>
            <span>Canada-Only Job Intelligence Platform</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {user ? `Welcome back, ${user.name}` : "Canada Tech Job Intelligence Dashboard"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Real postings aggregated across all 13 Canadian provinces & territories from Job Bank Canada, Ashby, Greenhouse, Lever, and permitted feeds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleManualScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-blue-600 ${scanning ? "animate-spin" : ""}`} />
            <span>{scanning ? "Scanning Canada..." : "Scan Sources Now"}</span>
          </button>

          <Link
            href="/jobs"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
          >
            <Search className="w-4 h-4" />
            <span>Find Canadian Jobs</span>
          </Link>
        </div>
      </div>

      {scanMsg && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs sm:text-sm text-blue-800">
          {scanMsg}
        </div>
      )}

      {loadErr && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-800">
          <strong>Database / Sync Notice:</strong> {loadErr}
        </div>
      )}

      {/* 8 Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {loading ? <Loader2 className="w-5 h-5 animate-spin text-slate-400" /> : card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Launchpad */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Browse by Technology Category</h2>
            <p className="text-xs text-slate-500">
              Jump directly into active Canadian openings filtered by discipline
            </p>
          </div>
          <Link href="/categories" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
            <span>Manage Categories</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_CATEGORIES.map((cat) => {
            const count = data?.breakdowns.byCategory.find((b) => b.label === cat.slug)?.count ?? 0;
            return (
              <Link
                key={cat.slug}
                href={`/jobs?categories=${cat.slug}`}
                className="p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <span className="font-semibold text-sm text-slate-900">{cat.label}</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    {count}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{cat.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Two Column Breakdown + Workflow Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Provinces */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Active Jobs by Canadian Province / Territory</h3>
            <Link href="/analytics" className="text-xs font-semibold text-blue-600 hover:underline">
              Full Analytics
            </Link>
          </div>
          {loading ? (
            <p className="text-xs text-slate-500">Loading distribution...</p>
          ) : (data?.breakdowns.byProvince || []).length > 0 ? (
            <div className="space-y-2.5">
              {data!.breakdowns.byProvince.slice(0, 7).map((row) => {
                const max = data!.breakdowns.byProvince[0]?.count || 1;
                const pct = Math.max(6, Math.round((row.count / max) * 100));
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{row.label}</span>
                      <span className="font-semibold text-slate-900">{row.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No jobs scanned yet. Click &quot;Scan Sources Now&quot; to fetch live Canadian openings.</p>
          )}
        </div>

        {/* Quick Workflow Cards */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-slate-900 mb-2">Your Canadian Job Search Workflow</h3>

          <Link
            href="/resumes"
            className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">1. Manage Role-Specific Resumes</div>
                <div className="text-xs text-slate-500">Upload Cybersecurity, AI/ML, Cloud & SWE PDFs/DOCX</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            href="/matches"
            className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">2. Explainable AI Job Matches</div>
                <div className="text-xs text-slate-500">Compare resume skills, experience & missing keywords (0–100)</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            href="/companies"
            className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">3. Canadian Employer Directory</div>
                <div className="text-xs text-slate-500">Banks, tech, cybersecurity, AI labs, telecom & public sector</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </Link>

          <Link
            href="/applications"
            className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">4. Kanban & Table Application Tracker</div>
                <div className="text-xs text-slate-500">11 statuses, duplicate detection, notes & CSV export</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </Link>
        </div>
      </div>
    </div>
  );
}
