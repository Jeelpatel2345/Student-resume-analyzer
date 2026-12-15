"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Upload,
  Download,
  Trash2,
  Star,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  Eye,
} from "lucide-react";
import { ResumeRecord } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";

const RESUME_CATEGORIES = [
  { slug: "", label: "General Technology" },
  { slug: "cybersecurity", label: "Cybersecurity / SOC" },
  { slug: "ai-ml", label: "AI / Machine Learning" },
  { slug: "cloud-devops", label: "Cloud & DevOps" },
  { slug: "software-development", label: "Software Engineering" },
  { slug: "data-engineering", label: "Data Engineering & Analytics" },
  { slug: "networking-it", label: "Networking & IT" },
];

export default function ResumesPage() {
  const { user, loading: authLoading } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selected, setSelected] = useState<ResumeRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Editable parsed profile fields
  const [editTitle, setEditTitle] = useState("");
  const [editFullName, setEditFullName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editYears, setEditYears] = useState("");
  const [editSkills, setEditSkills] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [showRawPreview, setShowRawPreview] = useState(false);

  const loadResumes = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/resumes", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setResumes(data.resumes || []);
        if (data.resumes?.length > 0) {
          const target = selected
            ? data.resumes.find((r: ResumeRecord) => r.id === selected.id) || data.resumes[0]
            : data.resumes[0];
          selectResume(target);
        } else {
          setSelected(null);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadResumes();
    else setLoading(false);
  }, [user?.id]);

  const selectResume = (r: ResumeRecord) => {
    setSelected(r);
    setEditTitle(r.title);
    setEditFullName(r.parsedData?.fullName || "");
    setEditEmail(r.parsedData?.email || "");
    setEditPhone(r.parsedData?.phone || "");
    setEditLocation(r.parsedData?.location || "");
    setEditYears(r.parsedData?.totalYearsExp !== null ? String(r.parsedData.totalYearsExp) : "");
    setEditSkills((r.parsedData?.skills || []).join(", "));
    setEditSummary(r.parsedData?.summary || "");
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setMsg({ type: "err", text: "Select a PDF, DOC, or DOCX file first." });
      return;
    }
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title || file.name.replace(/\.[^.]+$/, ""));
      fd.append("categorySlug", categorySlug);
      fd.append("isDefault", String(isDefault));

      const res = await fetch("/api/resumes", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Upload failed" });
      } else {
        setMsg({ type: "ok", text: `Uploaded and parsed "${data.resume.title}".` });
        setFile(null);
        setTitle("");
        await loadResumes();
        selectResume(data.resume);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSetDefault = async (resumeId: string) => {
    await fetch(`/api/resumes/${resumeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    await loadResumes();
  };

  const handleDelete = async (resumeId: string) => {
    await fetch(`/api/resumes/${resumeId}`, { method: "DELETE" });
    setSelected(null);
    await loadResumes();
  };

  const handleSaveParsedEdits = async () => {
    if (!selected) return;
    const skillsArr = editSkills.split(",").map((s) => s.trim()).filter(Boolean);
    const res = await fetch(`/api/resumes/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        parsedData: {
          fullName: editFullName,
          email: editEmail,
          phone: editPhone,
          location: editLocation,
          totalYearsExp: editYears ? Number(editYears) : null,
          skills: skillsArr,
          technicalSkills: skillsArr,
          summary: editSummary,
        },
      }),
    });
    if (res.ok) {
      setMsg({ type: "ok", text: "Saved parsed resume details (original file preserved unchanged)." });
      await loadResumes();
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto p-8 my-12 bg-white border border-slate-200 rounded-2xl text-center space-y-4">
        <FileText className="w-10 h-10 text-blue-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Private Resume Manager</h1>
        <p className="text-xs text-slate-600">
          Sign in to securely upload multiple role-specific resumes (PDF, DOC, DOCX) and unlock AI job matching.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/login" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
            Sign In
          </Link>
          <Link href="/register" className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold">
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileText className="w-6 h-6 text-blue-600" />
          <span>Resume Manager & AI Resume Parser</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Upload multiple resumes (e.g., Cybersecurity Resume, AI/ML Resume, Cloud Resume), review/correct parsed data, and pick a default resume.
        </p>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            msg.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {msg.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload + List */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleUpload}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
            }}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="text-sm font-bold text-slate-900">Upload New Resume (PDF, DOC, DOCX)</h2>

            <div
              onClick={() => fileRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl p-5 text-center bg-slate-50/70"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <Upload className="w-6 h-6 text-blue-600 mx-auto mb-1.5" />
              <p className="text-xs font-semibold text-slate-700">
                {file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : "Drop PDF / DOC / DOCX here or browse"}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Private encrypted storage • Max 10MB</p>
            </div>

            <input
              type="text"
              placeholder="Resume Label (e.g. Cybersecurity Resume)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />

            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            >
              {RESUME_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  Category: {c.label}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Set as default resume</span>
            </label>

            <button
              type="submit"
              disabled={uploading}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{uploading ? "Uploading & Parsing..." : "Upload & Parse Resume"}</span>
            </button>
          </form>

          {/* Upload History List */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">Your Resumes ({resumes.length})</h2>
            {loading ? (
              <p className="text-xs text-slate-500">Loading resumes...</p>
            ) : resumes.length > 0 ? (
              <div className="space-y-2">
                {resumes.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => selectResume(r)}
                    className={`cursor-pointer p-3 rounded-xl border transition-colors ${
                      selected?.id === r.id ? "border-blue-600 bg-blue-50/40" : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{r.title}</span>
                          {r.isDefault && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-semibold">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          v{r.version} • {r.fileName || "Text Resume"} • {new Date(r.createdAt).toLocaleDateString("en-CA")}
                        </div>
                      </div>

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        {!r.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(r.id)}
                            title="Set as default"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <a
                          href={`/api/resumes/${r.id}/download`}
                          title="Download original file"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          title="Delete resume"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No resumes uploaded yet.</p>
            )}
          </div>
        </div>

        {/* Parsed Data Inspector & Editor */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          {selected ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                    <Edit3 className="w-4 h-4 text-blue-600" />
                    <span>Review & Edit Extracted Resume Information</span>
                  </h2>
                  <p className="text-xs text-slate-500">Editing metadata improves matching without altering your uploaded file.</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRawPreview(!showRawPreview)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showRawPreview ? "Edit Fields" : "Preview Text"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveParsedEdits}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </button>
                </div>
              </div>

              {showRawPreview ? (
                <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap max-h-[540px] overflow-y-auto font-mono">
                  {selected.rawText}
                </pre>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Resume Title</label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Email</label>
                      <input
                        type="text"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                      <input
                        type="text"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Location</label>
                      <input
                        type="text"
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Total Years Experience</label>
                      <input
                        type="number"
                        value={editYears}
                        onChange={(e) => setEditYears(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Professional Summary</label>
                    <textarea
                      rows={3}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Extracted Skills & Technical Skills (comma-separated)
                    </label>
                    <textarea
                      rows={3}
                      value={editSkills}
                      onChange={(e) => setEditSkills(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>

                  {/* Parsed Work Experience, Education, Certifications, Projects */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-800 mb-1.5">Extracted Experience</h3>
                      <div className="space-y-2">
                        {(selected.parsedData?.workExperience || []).map((exp, i) => (
                          <div key={i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                            <div className="font-semibold text-slate-900">{exp.role}</div>
                            <div className="text-[11px] text-slate-500">
                              {exp.company} • {exp.duration}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <h3 className="font-bold text-slate-800 mb-1.5">Education</h3>
                        {(selected.parsedData?.education || []).map((ed, i) => (
                          <div key={i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 mb-1.5">
                            <div className="font-semibold text-slate-900">{ed.degree}</div>
                            <div className="text-[11px] text-slate-500">
                              {ed.institution} {ed.year ? `• ${ed.year}` : ""}
                            </div>
                          </div>
                        ))}
                      </div>

                      {selected.parsedData?.certifications?.length > 0 && (
                        <div>
                          <h3 className="font-bold text-slate-800 mb-1.5">Certifications</h3>
                          <div className="flex flex-wrap gap-1">
                            {selected.parsedData.certifications.map((c) => (
                              <span key={c} className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                                {c}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-slate-500">
              Upload or select a resume on the left to inspect and edit extracted information.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
