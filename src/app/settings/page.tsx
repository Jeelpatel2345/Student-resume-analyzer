"use client";

import React, { useEffect, useState } from "react";
import {
  Settings,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Save,
  Database,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CANADIAN_PROVINCES } from "@/lib/canada";

export default function SettingsPage() {
  const { user } = useAuth();
  const [connectors, setConnectors] = useState<any[]>([]);
  const [recentScans, setRecentScans] = useState<any[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);

  const [headline, setHeadline] = useState("");
  const [city, setCity] = useState("");
  const [provinceCode, setProvinceCode] = useState("ON");
  const [workAuth, setWorkAuth] = useState("");
  const [yearsExp, setYearsExp] = useState("");
  const [minSalaryCad, setMinSalaryCad] = useState("");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const loadData = async () => {
    const [scanRes, meRes] = await Promise.all([
      fetch("/api/scans", { cache: "no-store" }),
      fetch("/api/auth/me", { cache: "no-store" }),
    ]);
    if (scanRes.ok) {
      const sd = await scanRes.json();
      setConnectors(sd.connectors || []);
      setRecentScans(sd.recentScans || []);
    }
    if (meRes.ok) {
      const md = await meRes.json();
      if (md.profile) {
        setHeadline(md.profile.headline || "");
        setCity(md.profile.city || "");
        setProvinceCode(md.profile.provinceCode || "ON");
        setWorkAuth(md.profile.workAuthorization || "");
        setYearsExp(md.profile.yearsExperience !== null ? String(md.profile.yearsExperience) : "");
        setMinSalaryCad(md.profile.minSalaryCad !== null ? String(md.profile.minSalaryCad) : "");
      }
    }
  };

  useEffect(() => {
    loadData();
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
      const data = await res.json();
      if (!res.ok) {
        setScanMsg(data.error || "Sign in to trigger a scan.");
      } else {
        setScanMsg(
          `Scan completed: ${data.scanRun.totalRetrieved} retrieved, ${data.scanRun.newJobs} new, ${data.scanRun.duplicates} duplicates, ${data.scanRun.expiredJobs} expired.`
        );
        await loadData();
      }
    } finally {
      setScanning(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        headline,
        city,
        provinceCode,
        workAuthorization: workAuth,
        yearsExperience: yearsExp ? Number(yearsExp) : null,
        minSalaryCad: minSalaryCad ? Number(minSalaryCad) : null,
      }),
    });
    if (res.ok) setProfileMsg("Profile & Canadian job preferences saved.");
  };

  const latestScan = recentScans[0];

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-600" />
            <span>Settings, Job Sources & Automated Discovery</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Monitor live connector health, schedule scans, inspect source logs, and configure your Canadian profile.
          </p>
        </div>

        <button
          type="button"
          onClick={handleManualScan}
          disabled={scanning}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${scanning ? "animate-spin" : ""}`} />
          <span>{scanning ? "Scanning All Connectors..." : "Manual Scan Now"}</span>
        </button>
      </div>

      {scanMsg && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800">{scanMsg}</div>
      )}

      {/* Latest Scan Telemetry */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-slate-500">Last Scan</div>
          <div className="font-bold text-slate-900 mt-1">
            {latestScan ? new Date(latestScan.startedAt).toLocaleString("en-CA") : "Not run"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-slate-500">Next Scheduled</div>
          <div className="font-bold text-slate-900 mt-1">
            {latestScan?.nextScheduledAt ? new Date(latestScan.nextScheduledAt).toLocaleTimeString("en-CA") : "Every 6h Cron"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-slate-500">Retrieved</div>
          <div className="text-lg font-bold text-slate-900">{latestScan?.totalRetrieved ?? 0}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-slate-500">New Jobs</div>
          <div className="text-lg font-bold text-emerald-600">{latestScan?.newJobs ?? 0}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-slate-500">Duplicates</div>
          <div className="text-lg font-bold text-blue-600">{latestScan?.duplicates ?? 0}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-slate-500">Failed / Expired</div>
          <div className="text-lg font-bold text-amber-600">
            {latestScan?.failedSources ?? 0} / {latestScan?.expiredJobs ?? 0}
          </div>
        </div>
      </div>

      {/* User Profile & Preferences */}
      {user && (
        <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm text-xs">
          <h2 className="text-base font-bold text-slate-900">Your Canadian Candidate Profile & Preferences</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input type="text" placeholder="Headline (e.g. Cybersecurity Analyst)" value={headline} onChange={(e) => setHeadline(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <input type="text" placeholder="Preferred City (e.g. Toronto, Ottawa)" value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <select value={provinceCode} onChange={(e) => setProvinceCode(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
              {CANADIAN_PROVINCES.map((p) => (
                <option key={p.code} value={p.code}>{p.name} ({p.code})</option>
              ))}
            </select>
            <input type="text" placeholder="Work Authorization (e.g. Canadian Citizen, PR, PGWP)" value={workAuth} onChange={(e) => setWorkAuth(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <input type="number" placeholder="Years of Experience" value={yearsExp} onChange={(e) => setYearsExp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <input type="number" placeholder="Minimum Salary (CAD/year)" value={minSalaryCad} onChange={(e) => setMinSalaryCad(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
              <Save className="w-3.5 h-3.5" /> Save Profile
            </button>
            {profileMsg && <span className="text-emerald-700 font-medium">{profileMsg}</span>}
          </div>
        </form>
      )}

      {/* Source Connector Health Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-600" />
            <span>Connected & Configurable Job Sources ({connectors.length})</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            Cron endpoint: <code>/api/cron/scan</code>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Source / Connector</th>
                <th className="py-2.5 px-3">Provider</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Jobs Retrieved</th>
                <th className="py-2.5 px-3">Configuration / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {connectors.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{c.name}</td>
                  <td className="py-2.5 px-3 uppercase text-slate-600">{c.providerKey}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        c.status === "CONNECTED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : c.status === "AWAITING_CONFIG"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-red-50 text-red-700 border-red-200"
                      }`}
                    >
                      {c.status === "CONNECTED" ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : c.status === "AWAITING_CONFIG" ? (
                        <AlertTriangle className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      <span>{c.status}</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-bold text-slate-800">{c.jobsRetrieved}</td>
                  <td className="py-2.5 px-3 text-slate-500">
                    {c.envKeyName ? `Requires ${c.envKeyName} • ` : ""}
                    {c.lastError || c.notes || "Ready"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
