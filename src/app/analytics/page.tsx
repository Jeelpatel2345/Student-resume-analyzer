"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/analytics?days=${days}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setData(d);
      })
      .finally(() => setLoading(false));
  }, [days]);

  const renderBars = (title: string, items: Array<{ label: string; count: number }>) => {
    const max = items[0]?.count || 1;
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900">{title}</h2>
        {items.length > 0 ? (
          <div className="space-y-2">
            {items.slice(0, 10).map((row) => (
              <div key={row.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-700 font-medium truncate pr-2">{row.label}</span>
                  <span className="font-bold text-slate-900">{row.count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.max(5, Math.round((row.count / max) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">No data in this date window.</p>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-600" />
            <span>Canadian Job Market & Application Analytics</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Computed strictly from persisted database records and live verified job scans.
          </p>
        </div>

        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
        >
          <option value={7}>Last 7 Days</option>
          <option value={30}>Last 30 Days</option>
          <option value={90}>Last 90 Days</option>
          <option value={365}>Last 12 Months</option>
        </select>
      </div>

      {loading || !data ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="text-slate-500">Jobs in Range ({days}d)</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{data.overview.jobsInRange}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="text-slate-500">Applications Submitted</div>
              <div className="text-2xl font-bold text-blue-600 mt-1">{data.overview.applicationsSubmitted}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="text-slate-500">Application Response Rate</div>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{data.overview.responseRate}%</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="text-slate-500">Interview Conversion Rate</div>
              <div className="text-2xl font-bold text-purple-600 mt-1">{data.overview.interviewConversionRate}%</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {renderBars("Jobs by Category", data.breakdowns.byCategory)}
            {renderBars("Jobs by Canadian Province", data.breakdowns.byProvince)}
            {renderBars("Jobs by Top Hiring Companies", data.breakdowns.byCompany)}
            {renderBars("Jobs by Experience Level", data.breakdowns.byExperience)}
            {renderBars("Jobs by Employment Type", data.breakdowns.byEmploymentType)}
            {renderBars("Applications by Date", data.breakdowns.applicationsByDate)}
          </div>
        </>
      )}
    </div>
  );
}
