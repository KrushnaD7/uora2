import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileUp,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { api } from "@/lib/api/client";

export interface AuthorDraft {
  id?: string;
  fullName: string;
  email: string;
  mobile: string;
  designation: string;
  institution: string;
  country: string;
  orcid: string;
  isCorresponding: boolean;
}

export interface WorkspaceArticle {
  id: string;
  journalId: string;
  issueId: string;
  submissionId: string;
  title: string;
  doi: string | null;
  pages: string | null;
  pdfUrl: string | null;
  scheduledPublishAt?: string | null;
  publishedAt: string | null;
  submission?: {
    id: string;
    paperId: string;
    title: string;
    abstract: string;
    correspondingEmail: string;
    correspondingPhone?: string | null;
    status: string;
    authors?: Array<{
      id: string;
      authorOrder: number;
      isCorresponding: boolean;
      author: {
        id: string;
        fullName: string;
        email?: string | null;
        mobile?: string | null;
        designation?: string | null;
        institution?: string | null;
        country?: string | null;
        orcid?: string | null;
      };
    }>;
    files?: Array<{
      id: string;
      fileType: string;
      originalName: string;
      storedName: string;
    }>;
  };
}

export interface IssueOption {
  id: string;
  issueNumber: number;
  title: string | null;
  status: "UPCOMING" | "PUBLISHED";
  volumeNumber: number;
  year: number;
}

interface ArticleFormModalProps {
  mode: "CREATE" | "EDIT";
  journalId: string;
  journalShortName?: string;
  issueId: string;
  issueOptions: IssueOption[];
  article?: WorkspaceArticle | null;
  onClose: () => void;
  onSaved: (message: string, issueId?: string) => void;
}

const EMPTY_AUTHOR = (isCorresponding = false): AuthorDraft => ({
  fullName: "",
  email: "",
  mobile: "",
  designation: "",
  institution: "",
  country: "",
  orcid: "",
  isCorresponding,
});

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toDateInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function ArticleFormModal({
  mode,
  journalId,
  journalShortName,
  issueId,
  issueOptions,
  article,
  onClose,
  onSaved,
}: ArticleFormModalProps) {
  const [createTab, setCreateTab] = useState<"DIRECT" | "SUBMISSION">("DIRECT");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Direct / Edit Form State
  const [targetIssueId, setTargetIssueId] = useState(article?.issueId || issueId);
  const [title, setTitle] = useState(article?.title || "");
  const [abstract, setAbstract] = useState(article?.submission?.abstract || "");
  const [keywords, setKeywords] = useState("");
  const [paperId, setPaperId] = useState(article?.submission?.paperId || "");
  const [doi, setDoi] = useState(article?.doi || "");
  const [pages, setPages] = useState(article?.pages || "");
  const [correspondingEmail, setCorrespondingEmail] = useState(
    article?.submission?.correspondingEmail || ""
  );
  const [correspondingPhone, setCorrespondingPhone] = useState(
    article?.submission?.correspondingPhone || ""
  );
  const [authors, setAuthors] = useState<AuthorDraft[]>(() => {
    if (article?.submission?.authors && article.submission.authors.length > 0) {
      return article.submission.authors.map((sa) => ({
        id: sa.author.id,
        fullName: sa.author.fullName || "",
        email: sa.author.email || "",
        mobile: sa.author.mobile || "",
        designation: sa.author.designation || "",
        institution: sa.author.institution || "",
        country: sa.author.country || "",
        orcid: sa.author.orcid || "",
        isCorresponding: Boolean(sa.isCorresponding),
      }));
    }
    return [EMPTY_AUTHOR(true)];
  });

  const [publishTiming, setPublishTiming] = useState<"IMMEDIATE" | "CUSTOM_DATE" | "SCHEDULED">(
    () => {
      if (article?.scheduledPublishAt && new Date(article.scheduledPublishAt) > new Date()) {
        return "SCHEDULED";
      }
      if (mode === "EDIT" && article?.publishedAt) {
        return "CUSTOM_DATE";
      }
      return "IMMEDIATE";
    }
  );
  const [customPublishDate, setCustomPublishDate] = useState(() =>
    toDateInput(article?.publishedAt)
  );
  const [scheduledPublishAt, setScheduledPublishAt] = useState(() =>
    toLocalDateTimeInput(article?.scheduledPublishAt)
  );
  const [publishIssueToo, setPublishIssueToo] = useState(true);
  const [file, setFile] = useState<File | null>(null);

  // Accepted-submission picker state (CREATE -> SUBMISSION tab)
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [subSearch, setSubSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [subForm, setSubForm] = useState({
    title: "",
    doi: "",
    pages: "",
    scheduledPublishAt: "",
  });

  useEffect(() => {
    if (mode !== "CREATE") return;
    setSubsLoading(true);
    api
      .get("/submissions")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setSubmissions(list);
      })
      .catch(() => setSubmissions([]))
      .finally(() => setSubsLoading(false));
  }, [mode]);

  const acceptedSubs = submissions.filter(
    (s: any) => s.journalId === journalId && s.status === "ACCEPTED"
  );

  const filteredAcceptedSubs = acceptedSubs.filter(
    (s: any) =>
      s.title?.toLowerCase().includes(subSearch.toLowerCase()) ||
      s.paperId?.toLowerCase().includes(subSearch.toLowerCase())
  );

  const currentIssueObj = issueOptions.find((i) => i.id === targetIssueId);

  const formatAuthors = (s: any) =>
    s.authors?.map((a: any) => a.author?.fullName).filter(Boolean).join(", ") || "—";

  const updateAuthor = (index: number, patch: Partial<AuthorDraft>) => {
    setAuthors((prev) => {
      const next = prev.map((a, idx) => {
        if (patch.isCorresponding === true) {
          return idx === index
            ? { ...a, ...patch, isCorresponding: true }
            : { ...a, isCorresponding: false };
        }
        return idx === index ? { ...a, ...patch } : a;
      });

      const corr = next.find((a) => a.isCorresponding) || next[0];
      if (corr) {
        if (patch.email !== undefined && corr === next[index] && !correspondingEmail) {
          setCorrespondingEmail(patch.email);
        }
        if (patch.mobile !== undefined && corr === next[index] && !correspondingPhone) {
          setCorrespondingPhone(patch.mobile);
        }
        if (patch.isCorresponding === true) {
          if (corr.email) setCorrespondingEmail(corr.email);
          if (corr.mobile) setCorrespondingPhone(corr.mobile);
        }
      }
      return next;
    });
  };

  const addAuthor = () => {
    setAuthors((prev) => [...prev, EMPTY_AUTHOR(false)]);
  };

  const removeAuthor = (index: number) => {
    if (authors.length <= 1) return;
    setAuthors((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      if (!next.some((a) => a.isCorresponding) && next.length > 0) {
        next[0] = { ...next[0], isCorresponding: true };
      }
      return next;
    });
  };

  const moveAuthor = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= authors.length) return;
    setAuthors((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleDirectOrEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (title.trim().length < 3) {
      setError("Article title must be at least 3 characters.");
      return;
    }
    if (abstract.trim().length < 10) {
      setError("Abstract must be at least 10 characters.");
      return;
    }
    const validAuthors = authors.filter((a) => a.fullName.trim().length > 0);
    if (validAuthors.length === 0) {
      setError("Please add at least one author with a full name.");
      return;
    }
    const resolvedEmail =
      correspondingEmail.trim() ||
      validAuthors.find((a) => a.isCorresponding)?.email?.trim() ||
      validAuthors[0]?.email?.trim() ||
      "";
    if (!resolvedEmail) {
      setError("Corresponding email is required.");
      return;
    }

    if (publishTiming === "SCHEDULED" && !scheduledPublishAt) {
      setError("Please select a future date/time for scheduled publishing.");
      return;
    }
    if (publishTiming === "CUSTOM_DATE" && !customPublishDate) {
      setError("Please select a publish date.");
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      if (mode === "CREATE") {
        formData.append("journalId", journalId);
      }
      formData.append("issueId", targetIssueId);
      formData.append("title", title.trim());
      formData.append("abstract", abstract.trim());
      if (mode === "CREATE" && keywords.trim()) {
        formData.append("keywords", keywords.trim());
      }
      if (paperId.trim()) {
        formData.append("paperId", paperId.trim());
      }
      formData.append("correspondingEmail", resolvedEmail);
      formData.append("correspondingPhone", correspondingPhone.trim());
      formData.append("doi", doi.trim());
      formData.append("pages", pages.trim());
      formData.append(
        "authors",
        JSON.stringify(
          validAuthors.map((a) => ({
            ...(a.id ? { id: a.id } : {}),
            fullName: a.fullName.trim(),
            email: a.email.trim(),
            mobile: a.mobile.trim(),
            designation: a.designation.trim(),
            institution: a.institution.trim(),
            country: a.country.trim(),
            orcid: a.orcid.trim(),
            isCorresponding: Boolean(a.isCorresponding),
          }))
        )
      );

      if (publishTiming === "SCHEDULED") {
        formData.append("scheduledPublishAt", new Date(scheduledPublishAt).toISOString());
      } else if (publishTiming === "CUSTOM_DATE" && customPublishDate) {
        formData.append("scheduledPublishAt", "");
        formData.append("publishedAt", new Date(`${customPublishDate}T12:00:00`).toISOString());
      } else {
        formData.append("scheduledPublishAt", "");
        formData.append("publishedAt", new Date().toISOString());
      }

      if (mode === "CREATE" && currentIssueObj?.status === "UPCOMING" && publishTiming !== "SCHEDULED") {
        formData.append("publishIssue", String(publishIssueToo));
      }

      if (file) {
        formData.append("file", file);
      }

      if (mode === "CREATE") {
        await api.upload("/articles/direct", formData);
        onSaved("Article added successfully.", targetIssueId);
      } else if (article) {
        await api.patch(`/articles/${article.id}`, formData);
        onSaved("Article updated successfully.", targetIssueId);
      }
    } catch (err: any) {
      setError(err.message || "Failed to save article.");
    } finally {
      setSaving(false);
    }
  };

  const handlePublishSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmission) return;
    setError("");
    setSaving(true);
    try {
      const payload: any = {
        journalId,
        issueId: targetIssueId,
        submissionId: selectedSubmission.id,
        title: subForm.title.trim() || selectedSubmission.title,
        doi: subForm.doi.trim(),
        pages: subForm.pages.trim(),
      };
      if (subForm.scheduledPublishAt) {
        payload.scheduledPublishAt = new Date(subForm.scheduledPublishAt).toISOString();
      }
      await api.post("/articles/publish", payload);
      onSaved("Submission published as article.", targetIssueId);
    } catch (err: any) {
      setError(err.message || "Error publishing submission.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex justify-between items-center px-6 py-5 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {mode === "EDIT" ? "Edit Article" : "Add Article to Issue"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentIssueObj
                ? `Volume ${currentIssueObj.volumeNumber} (${currentIssueObj.year}) · Issue ${currentIssueObj.issueNumber}`
                : "Fill in article, author, and manuscript file details"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Mode Tabs (only on CREATE) */}
        {mode === "CREATE" && (
          <div className="flex gap-2 px-6 pt-3 border-b border-slate-100 bg-slate-50/60 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCreateTab("DIRECT");
                setError("");
              }}
              className={`px-4 py-2.5 text-sm font-semibold rounded-t-xl border-b-2 transition-colors ${
                createTab === "DIRECT"
                  ? "border-[#0B8A83] text-[#0B8A83] bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Add New Article (Admin Entry)
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateTab("SUBMISSION");
                setError("");
              }}
              className={`px-4 py-2.5 text-sm font-semibold rounded-t-xl border-b-2 transition-colors flex items-center gap-2 ${
                createTab === "SUBMISSION"
                  ? "border-[#0B8A83] text-[#0B8A83] bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              From Accepted Submission
              <span
                className={`px-2 py-0.5 text-[11px] rounded-full font-bold ${
                  acceptedSubs.length > 0
                    ? "bg-[#0B8A83]/10 text-[#0B8A83]"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {subsLoading ? "…" : acceptedSubs.length}
              </span>
            </button>
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-start gap-2.5">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === "CREATE" && createTab === "SUBMISSION" ? (
            <form onSubmit={handlePublishSubmission} className="space-y-4">
              <div className="bg-blue-50 text-blue-700 p-3.5 rounded-xl text-xs flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>
                  Pick an <strong>ACCEPTED</strong> author submission from peer review to publish
                  into this issue. Want to add a paper without an author submission? Use{" "}
                  <button
                    type="button"
                    onClick={() => setCreateTab("DIRECT")}
                    className="underline font-bold"
                  >
                    Add New Article (Admin Entry)
                  </button>
                  .
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Accepted Submission *
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPickerOpen((o) => !o)}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 text-left outline-none focus:border-[#0B8A83] bg-white"
                  >
                    {selectedSubmission ? (
                      <>
                        <span className="block font-semibold text-slate-800 text-sm">
                          {selectedSubmission.title}
                        </span>
                        <span className="block text-xs text-slate-500 mt-0.5">
                          {selectedSubmission.paperId} • {formatAuthors(selectedSubmission)}
                        </span>
                      </>
                    ) : (
                      <span className="text-sm text-slate-400">
                        Select an accepted submission…
                      </span>
                    )}
                  </button>

                  {pickerOpen && (
                    <div className="mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                      <div className="relative border-b border-slate-100">
                        <Search
                          size={15}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          type="text"
                          value={subSearch}
                          onChange={(e) => setSubSearch(e.target.value)}
                          placeholder="Search by title or paper ID…"
                          className="w-full pl-9 pr-4 py-2.5 text-sm outline-none"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto">
                        {filteredAcceptedSubs.length === 0 ? (
                          <div className="p-4 text-center">
                            <p className="text-sm text-slate-500 font-medium">
                              No accepted submissions found for this journal.
                            </p>
                            <p className="text-xs text-slate-400 mt-1">
                              Use the &quot;Add New Article (Admin Entry)&quot; tab to add an
                              article directly.
                            </p>
                          </div>
                        ) : (
                          filteredAcceptedSubs.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSelectedSubmission(s);
                                setSubForm((f) => ({ ...f, title: s.title }));
                                setPickerOpen(false);
                                setSubSearch("");
                              }}
                              className="w-full text-left px-4 py-3 border-b border-slate-50 hover:bg-slate-50"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-slate-800 truncate">
                                  {s.title}
                                </span>
                                <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700">
                                  ACCEPTED
                                </span>
                              </div>
                              <span className="block text-xs text-slate-500 mt-0.5">
                                <span className="font-mono text-[#0B8A83]">{s.paperId}</span> •{" "}
                                {formatAuthors(s)}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {selectedSubmission && (
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 space-y-1.5 text-xs text-slate-600">
                  <p>
                    <span className="font-semibold">Authors:</span>{" "}
                    {formatAuthors(selectedSubmission)}
                  </p>
                  <p>
                    <span className="font-semibold">Corresponding Email:</span>{" "}
                    {selectedSubmission.correspondingEmail}
                  </p>
                  <p className="leading-relaxed">
                    <span className="font-semibold">Abstract:</span>{" "}
                    {selectedSubmission.abstract?.slice(0, 200)}
                    {selectedSubmission.abstract?.length > 200 ? "…" : ""}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Article Title *
                </label>
                <input
                  type="text"
                  required
                  value={subForm.title}
                  onChange={(e) => setSubForm({ ...subForm, title: e.target.value })}
                  className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    DOI (Optional)
                  </label>
                  <input
                    type="text"
                    value={subForm.doi}
                    onChange={(e) => setSubForm({ ...subForm, doi: e.target.value })}
                    placeholder="10.67232/uora.2026...."
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Pages</label>
                  <input
                    type="text"
                    value={subForm.pages}
                    onChange={(e) => setSubForm({ ...subForm, pages: e.target.value })}
                    placeholder="1-15"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Schedule Publish Date (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={subForm.scheduledPublishAt}
                  onChange={(e) =>
                    setSubForm({ ...subForm, scheduledPublishAt: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                />
                <p className="text-xs text-slate-400 mt-1">
                  Leave empty to publish immediately.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !selectedSubmission}
                  className="px-6 py-2.5 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? "Publishing..." : "Publish Submission"}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleDirectOrEditSubmit} className="space-y-6">
              {/* Section 1: Article & Manuscript Info */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Manuscript &amp; Publication Details
                </h3>

                {issueOptions.length > 0 && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Target Issue *
                    </label>
                    <select
                      value={targetIssueId}
                      onChange={(e) => setTargetIssueId(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white outline-none focus:border-[#0B8A83]"
                    >
                      {issueOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          Vol. {opt.volumeNumber} ({opt.year}) — Issue {opt.issueNumber}
                          {opt.title ? `: ${opt.title}` : ""} ({opt.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Article Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter the full research paper title"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83] focus:ring-1 focus:ring-[#0B8A83]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Abstract *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={abstract}
                    onChange={(e) => setAbstract(e.target.value)}
                    placeholder="Enter the full manuscript abstract..."
                    className="w-full p-3.5 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83] focus:ring-1 focus:ring-[#0B8A83] resize-y text-sm"
                  />
                </div>

                {mode === "CREATE" && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Keywords (Optional)
                    </label>
                    <input
                      type="text"
                      value={keywords}
                      onChange={(e) => setKeywords(e.target.value)}
                      placeholder="e.g. Sustainable Engineering, Supply Chain, Machine Learning"
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Paper ID {mode === "CREATE" ? "(Optional)" : "*"}
                    </label>
                    <input
                      type="text"
                      required={mode === "EDIT"}
                      value={paperId}
                      onChange={(e) => setPaperId(e.target.value)}
                      placeholder={
                        journalShortName
                          ? `Auto (${journalShortName}-${new Date().getFullYear()}-...)`
                          : "Auto-generated if blank"
                      }
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83] font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      DOI (Optional)
                    </label>
                    <input
                      type="text"
                      value={doi}
                      onChange={(e) => setDoi(e.target.value)}
                      placeholder="10.67232/..."
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Pages (Optional)
                    </label>
                    <input
                      type="text"
                      value={pages}
                      onChange={(e) => setPages(e.target.value)}
                      placeholder="1-15"
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Authors */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      2. Authors ({authors.length})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Add one or more authors in citation order, with affiliation and contact
                      details.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addAuthor}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B8A83]/10 text-[#0B8A83] hover:bg-[#0B8A83]/20 text-xs font-bold transition-colors"
                  >
                    <UserPlus size={14} /> Add Co-Author
                  </button>
                </div>

                <div className="space-y-3">
                  {authors.map((author, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-bold">
                            Author #{idx + 1}
                          </span>
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="radio"
                              name="correspondingAuthor"
                              checked={author.isCorresponding}
                              onChange={() => updateAuthor(idx, { isCorresponding: true })}
                              className="accent-[#0B8A83]"
                            />
                            Corresponding Author
                          </label>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveAuthor(idx, -1)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-white disabled:opacity-30"
                            title="Move up"
                          >
                            <ChevronUp size={15} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === authors.length - 1}
                            onClick={() => moveAuthor(idx, 1)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-white disabled:opacity-30"
                            title="Move down"
                          >
                            <ChevronDown size={15} />
                          </button>
                          {authors.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeAuthor(idx)}
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                              title="Remove author"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="sm:col-span-2 lg:col-span-1">
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={author.fullName}
                            onChange={(e) => updateAuthor(idx, { fullName: e.target.value })}
                            placeholder="Dr. Jane Doe"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0B8A83]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Email
                          </label>
                          <input
                            type="email"
                            value={author.email}
                            onChange={(e) => updateAuthor(idx, { email: e.target.value })}
                            placeholder="author@university.edu"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0B8A83]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Mobile / Phone
                          </label>
                          <input
                            type="text"
                            value={author.mobile}
                            onChange={(e) => updateAuthor(idx, { mobile: e.target.value })}
                            placeholder="+91 98765 43210"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0B8A83]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Designation
                          </label>
                          <input
                            type="text"
                            value={author.designation}
                            onChange={(e) => updateAuthor(idx, { designation: e.target.value })}
                            placeholder="Assistant Professor / Research Scholar"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0B8A83]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Institution / Affiliation
                          </label>
                          <input
                            type="text"
                            value={author.institution}
                            onChange={(e) => updateAuthor(idx, { institution: e.target.value })}
                            placeholder="University / Institute"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0B8A83]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              Country
                            </label>
                            <input
                              type="text"
                              value={author.country}
                              onChange={(e) => updateAuthor(idx, { country: e.target.value })}
                              placeholder="India"
                              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0B8A83]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              ORCID iD
                            </label>
                            <input
                              type="text"
                              value={author.orcid}
                              onChange={(e) => updateAuthor(idx, { orcid: e.target.value })}
                              placeholder="0000-0002-..."
                              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0B8A83]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 3: Corresponding Contact */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  3. Corresponding Contact
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Corresponding Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={correspondingEmail}
                      onChange={(e) => setCorrespondingEmail(e.target.value)}
                      placeholder="corresponding@university.edu"
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Corresponding Phone (Optional)
                    </label>
                    <input
                      type="tel"
                      value={correspondingPhone}
                      onChange={(e) => setCorrespondingPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Manuscript File & Publication Timing */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  4. Manuscript PDF &amp; Publishing
                </h3>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Manuscript File (.pdf, .doc, .docx)
                  </label>
                  {mode === "EDIT" && article?.pdfUrl && !file && (
                    <div className="mb-2.5 flex items-center justify-between gap-3 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
                      <span className="flex items-center gap-2 font-medium truncate">
                        <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                        Current file:{" "}
                        {article.submission?.files?.[0]?.originalName ||
                          article.pdfUrl.split("/").pop()}
                      </span>
                      <a
                        href={`/api/public/articles/${article.id}/download?view=1`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline shrink-0"
                      >
                        <Eye size={13} /> View
                      </a>
                    </div>
                  )}

                  <div className="relative flex flex-col items-center justify-center px-5 py-5 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 hover:bg-slate-100/60 transition-colors text-center">
                    <FileUp className="h-8 w-8 text-slate-400 mb-1.5" />
                    <p className="text-sm text-slate-600">
                      <span className="font-semibold text-[#0B8A83]">
                        {mode === "EDIT" && article?.pdfUrl ? "Replace file" : "Upload manuscript"}
                      </span>{" "}
                      or drag and drop
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">PDF, DOC, DOCX up to 20 MB</p>
                    {file && (
                      <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800">
                        <span>
                          {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFile(null);
                          }}
                          className="text-teal-600 hover:text-red-600 z-10 relative"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="block text-sm font-semibold text-slate-700">
                    Publication Timing
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: "IMMEDIATE", label: "Publish Now" },
                        { id: "CUSTOM_DATE", label: "Custom Publish Date" },
                        { id: "SCHEDULED", label: "Schedule Future" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPublishTiming(opt.id)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                          publishTiming === opt.id
                            ? "border-[#0B8A83] bg-[#0B8A83]/10 text-[#0B8A83]"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {publishTiming === "CUSTOM_DATE" && (
                    <input
                      type="date"
                      value={customPublishDate}
                      onChange={(e) => setCustomPublishDate(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                  )}

                  {publishTiming === "SCHEDULED" && (
                    <input
                      type="datetime-local"
                      value={scheduledPublishAt}
                      onChange={(e) => setScheduledPublishAt(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                  )}

                  {mode === "CREATE" &&
                    currentIssueObj?.status === "UPCOMING" &&
                    publishTiming !== "SCHEDULED" && (
                      <label className="flex items-center gap-2 text-xs text-slate-600 pt-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={publishIssueToo}
                          onChange={(e) => setPublishIssueToo(e.target.checked)}
                          className="accent-[#0B8A83] rounded"
                        />
                        Also publish Issue {currentIssueObj.issueNumber} (currently Upcoming) so
                        this article is visible on the public site
                      </label>
                    )}
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-[#0B8A83] hover:bg-[#09756f] text-white font-bold rounded-xl transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                >
                  <Plus size={16} />
                  {saving
                    ? "Saving..."
                    : mode === "EDIT"
                      ? "Save Changes"
                      : publishTiming === "SCHEDULED"
                        ? "Schedule Article"
                        : "Add & Publish Article"}
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
