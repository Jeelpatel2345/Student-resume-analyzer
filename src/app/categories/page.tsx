"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Layers, Plus, Trash2, ArrowRight, Edit3, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

interface CategoryItem {
  slug: string;
  name: string;
  description: string;
  titleKeywords: string[];
  skillKeywords: string[];
  jobCount: number;
}

export default function CategoriesPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [titleKw, setTitleKw] = useState("");
  const [skillKw, setSkillKw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/categories", { cache: "no-store" });
    const data = await res.json();
    if (data.categories) setCategories(data.categories);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: editingSlug,
        name,
        description,
        titleKeywords: titleKw.split(",").map((s) => s.trim()).filter(Boolean),
        skillKeywords: skillKw.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed to save category");
      return;
    }
    setShowForm(false);
    setEditingSlug(undefined);
    setName("");
    setDescription("");
    setTitleKw("");
    setSkillKw("");
    await load();
  };

  const handleEdit = (cat: CategoryItem) => {
    setEditingSlug(cat.slug);
    setName(cat.name);
    setDescription(cat.description);
    setTitleKw(cat.titleKeywords.join(", "));
    setSkillKw(cat.skillKeywords.join(", "));
    setShowForm(true);
  };

  const handleDelete = async (slug: string) => {
    const res = await fetch(`/api/categories?slug=${encodeURIComponent(slug)}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setMsg(data.error || "Admin permission required to delete categories");
      return;
    }
    await load();
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-600" />
            <span>Technology Job Categories</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Explore specialized Canadian tech disciplines and keyword taxonomies.
          </p>
        </div>

        {user?.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => {
              setEditingSlug(undefined);
              setName("");
              setDescription("");
              setTitleKw("");
              setSkillKw("");
              setShowForm(!showForm);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Add / Edit Category</span>
          </button>
        )}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          <span>{msg}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            {editingSlug ? `Edit Category (${editingSlug})` : "Create New Job Category"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role Title Keywords (comma-separated)
              </label>
              <textarea
                rows={3}
                value={titleKw}
                onChange={(e) => setTitleKw(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Technical Skill Keywords (comma-separated)
              </label>
              <textarea
                rows={3}
                value={skillKw}
                onChange={(e) => setSkillKw(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
              Save Category
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {categories.map((cat) => (
          <div key={cat.slug} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{cat.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{cat.description}</p>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {cat.jobCount} Active Jobs
                </span>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1">Target Role Titles:</div>
                <div className="flex flex-wrap gap-1">
                  {cat.titleKeywords.slice(0, 12).map((kw) => (
                    <Link
                      key={kw}
                      href={`/jobs?categories=${cat.slug}&q=${encodeURIComponent(kw)}`}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-[11px] font-medium"
                    >
                      {kw}
                    </Link>
                  ))}
                  {cat.titleKeywords.length > 12 && (
                    <span className="text-[11px] text-slate-400 px-1">+{cat.titleKeywords.length - 12} more</span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1">Core Technical Keywords:</div>
                <div className="flex flex-wrap gap-1">
                  {cat.skillKeywords.slice(0, 10).map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded bg-blue-50/70 text-blue-700 text-[11px]">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <Link
                href={`/jobs?categories=${cat.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
              >
                <span>Search {cat.name} in Canada</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              {user?.role === "ADMIN" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(cat)}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                    title="Edit category"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat.slug)}
                    className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                    title="Delete category"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
