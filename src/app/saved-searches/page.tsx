"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookmarkCheck, Bell, Trash2, Search, CheckCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export default function SavedSearchesPage() {
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const [searches, setSearches] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  const load = async () => {
    const [sRes, nRes] = await Promise.all([
      fetch("/api/saved-searches", { cache: "no-store" }),
      fetch("/api/notifications", { cache: "no-store" }),
    ]);
    if (sRes.ok) setSearches((await sRes.json()).savedSearches || []);
    if (nRes.ok) setNotifications((await nRes.json()).notifications || []);
  };

  useEffect(() => {
    if (user) load();
  }, [user?.id]);

  const removeSearch = async (id: string) => {
    await fetch(`/api/saved-searches?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", { method: "PATCH" });
    await load();
    await refreshAuth();
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto p-8 my-12 bg-white border border-slate-200 rounded-2xl text-center space-y-4">
        <BookmarkCheck className="w-10 h-10 text-blue-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Saved Searches & Job Alerts</h1>
        <p className="text-xs text-slate-600">Sign in to save filter presets and get alerts when matching Canadian jobs arrive.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BookmarkCheck className="w-6 h-6 text-blue-600" />
            <span>Saved Searches & Notifications</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Re-run your Canadian job filter presets or check automated scan alerts.
          </p>
        </div>
        <Link href="/jobs" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
          Create New Search in Find Jobs
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Saved Search Presets ({searches.length})</h2>
          {searches.length > 0 ? (
            <div className="space-y-2.5">
              {searches.map((s) => (
                <div key={s.id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{s.name}</div>
                    <div className="text-slate-500">
                      Query: &quot;{s.query || "All"}&quot; • New matches: <strong>{s.newMatchesCount}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/jobs?q=${encodeURIComponent(s.query || "")}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold"
                    >
                      <Search className="w-3.5 h-3.5" /> Run
                    </Link>
                    <button type="button" onClick={() => removeSearch(s.id)} className="p-1.5 rounded-lg border border-slate-200 text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No saved searches yet. Use &quot;Save Search&quot; in the Find Jobs filter panel.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-blue-600" />
              <span>Alert Notifications ({notifications.length})</span>
            </h2>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark Read
              </button>
            )}
          </div>

          {notifications.length > 0 ? (
            <div className="space-y-2">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-xl border text-xs ${
                    n.isRead ? "bg-white border-slate-200" : "bg-blue-50/70 border-blue-200"
                  }`}
                >
                  <div className="font-bold text-slate-900">{n.title}</div>
                  <p className="text-slate-600 mt-0.5">{n.message}</p>
                  {n.linkUrl && (
                    <Link href={n.linkUrl} className="inline-block mt-1 text-blue-600 font-semibold hover:underline">
                      View Matching Jobs →
                    </Link>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No notifications yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
