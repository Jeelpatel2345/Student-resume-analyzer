"use client";

import React from "react";
import Link from "next/link";
import { Database, CheckCircle2, Layers } from "lucide-react";

const SCHEMA_TABLES = [
  "users", "sessions", "user_profiles", "user_preferences",
  "resumes", "resume_parsed_data", "analysis_results",
  "companies", "company_locations", "job_sources", "source_connectors",
  "jobs", "job_categories", "job_category_keywords", "job_skills", "job_requirements",
  "saved_jobs", "job_matches", "applications", "application_notes",
  "saved_searches", "search_history", "scan_runs", "scan_logs",
  "notifications", "audit_logs",
];

export default function DatabasePage() {
  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold mb-3">
          <Database className="w-3.5 h-3.5" />
          <span>Neon PostgreSQL & Prisma ORM Architecture</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Database Schema & Persistence</h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Powered by Prisma PostgreSQL with full relational foreign keys, deduplication unique constraints, GIN full-text indexing, and automatic local-dev fallback when PostgreSQL is unconfigured.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-600" />
          <span>26 Relational Tables Defined in prisma/schema.prisma</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
          {SCHEMA_TABLES.map((t) => (
            <div key={t} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{t}</span>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 flex items-center justify-between">
          <span>Deploy migrations to Neon with: <code className="bg-slate-100 px-2 py-0.5 rounded">npx prisma migrate deploy</code></span>
          <Link href="/settings" className="text-blue-600 font-semibold hover:underline">
            View Source Connectors & Scans →
          </Link>
        </div>
      </div>
    </div>
  );
}
