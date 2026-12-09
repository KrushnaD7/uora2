import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Book,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  FileIcon,
  FileLock2,
  FileText,
  Globe,
  LayoutTemplate,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { Link, useParams, usePathname } from "@/lib/nav";
import ArticleFormModal, {
  IssueOption,
  WorkspaceArticle,
} from "@/components/admin/ArticleFormModal";

const API_URL = "/api";

interface Issue {
  id: string;
  issueNumber: number;
  title: string | null;
  status: "UPCOMING" | "PUBLISHED";
  publishedAt: string | null;
  articles: WorkspaceArticle[];
}

interface Volume {
  id: string;
  volumeNumber: number;
  year: number;
  issues: Issue[];
}

interface Journal {
  id: string;
  name: string;
  shortName: string;
  slug: string;
}

export default function JournalWorkspacePage() {
  const { id: journalId = "" } = useParams<{ id: string }>();
  const pathname = usePathname();
  const basePath = pathname.startsWith("/editor") ? "/editor" : "/admin";

  const [journal, setJournal] = useState<Journal | null>(null);
  const [volumes, setVolumes] = useState<Volume[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [articleSearch, setArticleSearch] = useState("");

  // Volume Modal (Create / Edit)
  const [volumeModal, setVolumeModal] = useState<{
    open: boolean;
    editing: Volume | null;
  }>({ open: false, editing: null });
  const [volumeForm, setVolumeForm] = useState({
    volumeNumber: 1,
    year: new Date().getFullYear(),
  });
  const [volumeSaving, setVolumeSaving] = useState(false);
  const [volumeError, setVolumeError] = useState("");

  // Issue Modal (Create / Edit)
  const [issueModal, setIssueModal] = useState<{
    open: boolean;
    volumeId: string | null;
    editing: Issue | null;
  }>({ open: false, volumeId: null, editing: null });
  const [issueForm, setIssueForm] = useState({
    issueNumber: 1,
    title: "",
    status: "UPCOMING" as "UPCOMING" | "PUBLISHED",
    publishedAt: "",
  });
  const [issueSaving, setIssueSaving] = useState(false);
  const [issueError, setIssueError] = useState("");

  // Article Modal (Create / Edit)
  const [articleModal, setArticleModal] = useState<{
    open: boolean;
    mode: "CREATE" | "EDIT";
    issueId: string;
    article: WorkspaceArticle | null;
  }>({ open: false, mode: "CREATE", issueId: "", article: null });

  const [busyId, setBusyId] = useState<string | null>(null);

  const showFeedback = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
  };

  const fetchData = async (preferredIssueId?: string | null) => {
    try {
      setPageError("");
      const [jRes, vRes] = await Promise.all([
        api.get(`/journals/${journalId}`),
        api.get(`/volumes/journal/${journalId}`),
      ]);
      if (jRes.success) setJournal(jRes.data.data || jRes.data);
      const loadedVolumes: Volume[] = vRes.success ? vRes.data.data || vRes.data || [] : [];
      setVolumes(loadedVolumes);

      const allIssues = loadedVolumes.flatMap((v) => v.issues || []);
      setSelectedIssueId((current) => {
        const candidate = preferredIssueId !== undefined ? preferredIssueId : current;
        if (candidate && allIssues.some((i) => i.id === candidate)) {
          return candidate;
        }
        return allIssues[0]?.id || null;
      });
    } catch (err: any) {
      setPageError(err.message || "Failed to load journal workspace.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [journalId]);

  const issueOptions: IssueOption[] = useMemo(
    () =>
      volumes.flatMap((v) =>
        (v.issues || []).map((iss) => ({
          id: iss.id,
          issueNumber: iss.issueNumber,
          title: iss.title,
          status: iss.status,
          volumeNumber: v.volumeNumber,
          year: v.year,
        }))
      ),
    [volumes]
  );

  const selectedContext = useMemo(() => {
    for (const v of volumes) {
      const iss = (v.issues || []).find((i) => i.id === selectedIssueId);
      if (iss) return { volume: v, issue: iss };
    }
    return null;
  }, [volumes, selectedIssueId]);

  const selectedIssue = selectedContext?.issue || null;
  const selectedVolume = selectedContext?.volume || null;

  const totalIssues = issueOptions.length;
  const totalArticles = useMemo(
    () =>
      volumes.reduce(
        (sum, v) =>
          sum + (v.issues || []).reduce((iSum, iss) => iSum + (iss.articles?.length || 0), 0),
        0
      ),
    [volumes]
  );

  const filteredArticles = useMemo(() => {
    const list = selectedIssue?.articles || [];
    const q = articleSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((art) => {
      const authorNames =
        art.submission?.authors?.map((a) => a.author?.fullName || "").join(" ") || "";
      return (
        art.title?.toLowerCase().includes(q) ||
        art.doi?.toLowerCase().includes(q) ||
        art.submission?.paperId?.toLowerCase().includes(q) ||
        authorNames.toLowerCase().includes(q)
      );
    });
  }, [selectedIssue, articleSearch]);

  // --- Volume Handlers ---
  const openCreateVolumeModal = () => {
    const nextVolNumber =
      volumes.length > 0 ? Math.max(...volumes.map((v) => v.volumeNumber)) + 1 : 1;
    setVolumeForm({ volumeNumber: nextVolNumber, year: new Date().getFullYear() });
    setVolumeError("");
    setVolumeModal({ open: true, editing: null });
  };

  const openEditVolumeModal = (volume: Volume) => {
    setVolumeForm({ volumeNumber: volume.volumeNumber, year: volume.year });
    setVolumeError("");
    setVolumeModal({ open: true, editing: volume });
  };

  const handleSaveVolume = async (e: React.FormEvent) => {
    e.preventDefault();
    setVolumeSaving(true);
    setVolumeError("");
    try {
      if (volumeModal.editing) {
        await api.patch(`/volumes/${volumeModal.editing.id}`, volumeForm);
        showFeedback("success", `Volume ${volumeForm.volumeNumber} updated.`);
      } else {
        await api.post("/volumes", { journalId, ...volumeForm });
        showFeedback("success", `Volume ${volumeForm.volumeNumber} created.`);
      }
      setVolumeModal({ open: false, editing: null });
      await fetchData();
    } catch (err: any) {
      setVolumeError(err.message || "Error saving volume");
    } finally {
      setVolumeSaving(false);
    }
  };

  const handleDeleteVolume = async (volume: Volume) => {
    const issueCount = volume.issues?.length || 0;
    const articleCount = (volume.issues || []).reduce(
      (sum, iss) => sum + (iss.articles?.length || 0),
      0
    );
    const msg =
      issueCount > 0 || articleCount > 0
        ? `Delete Volume ${volume.volumeNumber} (${volume.year})? This will also delete ${issueCount} issue(s) and ${articleCount} article(s) inside it.`
        : `Delete Volume ${volume.volumeNumber} (${volume.year})?`;
    if (!window.confirm(msg)) return;

    setBusyId(volume.id);
    try {
      await api.delete(`/volumes/${volume.id}`);
      showFeedback("success", `Volume ${volume.volumeNumber} deleted.`);
      await fetchData();
    } catch (err: any) {
      showFeedback("error", err.message || "Error deleting volume");
    } finally {
      setBusyId(null);
    }
  };

  // --- Issue Handlers ---
  const openCreateIssueModal = (volume: Volume) => {
    const nextIssueNum =
      volume.issues.length > 0 ? Math.max(...volume.issues.map((i) => i.issueNumber)) + 1 : 1;
    setIssueForm({ issueNumber: nextIssueNum, title: "", status: "UPCOMING", publishedAt: "" });
    setIssueError("");
    setIssueModal({ open: true, volumeId: volume.id, editing: null });
  };

  const openEditIssueModal = (issue: Issue) => {
    const pubDate = issue.publishedAt
      ? new Date(issue.publishedAt).toISOString().slice(0, 10)
      : "";
    setIssueForm({
      issueNumber: issue.issueNumber,
      title: issue.title || "",
      status: issue.status,
      publishedAt: pubDate,
    });
    setIssueError("");
    setIssueModal({ open: true, volumeId: null, editing: issue });
  };

  const handleSaveIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssueSaving(true);
    setIssueError("");
    try {
      if (issueModal.editing) {
        const payload: Record<string, any> = {
          issueNumber: Number(issueForm.issueNumber),
          title: issueForm.title.trim() || null,
          status: issueForm.status,
        };
        if (issueForm.status === "PUBLISHED" && issueForm.publishedAt) {
          payload.publishedAt = new Date(`${issueForm.publishedAt}T12:00:00`).toISOString();
        } else if (issueForm.status === "UPCOMING") {
          payload.publishedAt = null;
        }
        await api.patch(`/issues/${issueModal.editing.id}`, payload);
        showFeedback("success", `Issue ${issueForm.issueNumber} updated.`);
        setIssueModal({ open: false, volumeId: null, editing: null });
        await fetchData(issueModal.editing.id);
      } else {
        const payload: Record<string, any> = {
          journalId,
          volumeId: issueModal.volumeId,
          issueNumber: Number(issueForm.issueNumber),
          title: issueForm.title.trim() || undefined,
          status: issueForm.status,
        };
        if (issueForm.status === "PUBLISHED" && issueForm.publishedAt) {
          payload.publishedAt = new Date(`${issueForm.publishedAt}T12:00:00`).toISOString();
        }
        const res = await api.post("/issues", payload);
        const createdId = res.data?.id;
        showFeedback("success", `Issue ${issueForm.issueNumber} created.`);
        setIssueModal({ open: false, volumeId: null, editing: null });
        await fetchData(createdId || undefined);
      }
    } catch (err: any) {
      setIssueError(err.message || "Error saving issue");
    } finally {
      setIssueSaving(false);
    }
  };

  const handlePublishIssue = async (issue: Issue) => {
    if (
      !window.confirm(
        `Publish Issue ${issue.issueNumber}? Its published articles become visible on the public site.`
      )
    ) {
      return;
    }
    setBusyId(issue.id);
    try {
      await api.patch(`/issues/${issue.id}/publish`, {});
      showFeedback("success", `Issue ${issue.issueNumber} is now published.`);
      await fetchData(issue.id);
    } catch (err: any) {
      showFeedback("error", err.message || "Error publishing issue");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteIssue = async (issue: Issue) => {
    const artCount = issue.articles?.length || 0;
    const msg =
      artCount > 0
        ? `Delete Issue ${issue.issueNumber}? This will remove ${artCount} article(s) in this issue.`
        : `Delete Issue ${issue.issueNumber}?`;
    if (!window.confirm(msg)) return;

    setBusyId(issue.id);
    try {
      await api.delete(`/issues/${issue.id}`);
      showFeedback("success", `Issue ${issue.issueNumber} deleted.`);
      await fetchData(selectedIssueId === issue.id ? null : undefined);
    } catch (err: any) {
      showFeedback("error", err.message || "Error deleting issue");
    } finally {
      setBusyId(null);
    }
  };

  // --- Article Handlers ---
  const openCreateArticleModal = (issueId: string) => {
    setArticleModal({ open: true, mode: "CREATE", issueId, article: null });
  };

  const openEditArticleModal = (article: WorkspaceArticle) => {
    setArticleModal({
      open: true,
      mode: "EDIT",
      issueId: article.issueId,
      article,
    });
  };

  const handleDeleteArticle = async (article: WorkspaceArticle) => {
    if (
      !window.confirm(
        `Delete article "${article.title}"? This will remove it from this issue.`
      )
    ) {
      return;
    }
    setBusyId(article.id);
    try {
      await api.delete(`/articles/${article.id}`);
      showFeedback("success", "Article deleted.");
      await fetchData(selectedIssueId);
    } catch (err: any) {
      showFeedback("error", err.message || "Error deleting article");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-slate-500">
        Loading Workspace...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50 overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4 shrink-0 shadow-sm z-10">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            href={`${basePath}/journals`}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors shrink-0"
            title="Back to Journals"
          >
            <ArrowLeft size={20} className="text-slate-600" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900 truncate">{journal?.name}</h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium mt-0.5">
              <span className="uppercase tracking-wider">Journal Workspace</span>
              <span>•</span>
              <span>{volumes.length} Volumes</span>
              <span>•</span>
              <span>{totalIssues} Issues</span>
              <span>•</span>
              <span>{totalArticles} Articles</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {journal?.slug && (
            <a
              href={`/journals/${journal.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
            >
              <ExternalLink size={14} /> View Public Site
            </a>
          )}
          <button
            onClick={openCreateVolumeModal}
            className="flex items-center gap-2 bg-[#0B8A83] hover:bg-[#09756f] text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm"
          >
            <Plus size={16} /> New Volume
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-6 py-2.5 text-sm font-medium flex items-center justify-between shrink-0 border-b ${feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
            }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            {feedback.text}
          </span>
          <button onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      {pageError && (
        <div className="m-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          {pageError}
        </div>
      )}

      {/* Main Split Pane */}
      <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
        {/* Left Pane: Volumes & Issues */}
        <div className="w-full md:w-[42%] lg:w-[40%] border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 overflow-y-auto p-4 md:p-6 space-y-5">
          {volumes.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-200 p-8">
              <LayoutTemplate className="mx-auto text-slate-300 mb-4" size={48} />
              <h3 className="text-lg font-semibold text-slate-700">No Volumes Yet</h3>
              <p className="text-sm text-slate-500 mt-2 mb-5">
                Create the first volume to start adding issues and articles.
              </p>
              <button
                onClick={openCreateVolumeModal}
                className="inline-flex items-center gap-2 bg-[#0B8A83] text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[#09756f]"
              >
                <Plus size={16} /> Create Volume 1
              </button>
            </div>
          ) : (
            volumes.map((volume) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={volume.id}
                className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
              >
                <div className="bg-slate-100/70 px-4 py-3.5 border-b border-slate-200 flex justify-between items-center gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 bg-teal-100 text-[#0B8A83] rounded-lg shrink-0">
                      <Book size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-800 truncate">
                        Volume {volume.volumeNumber}
                      </h3>
                      <p className="text-xs text-slate-500">Year: {volume.year}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditVolumeModal(volume)}
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Edit Volume"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteVolume(volume)}
                      disabled={busyId === volume.id}
                      className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
                      title="Delete Volume"
                    >
                      <Trash2 size={14} />
                    </button>
                    <button
                      onClick={() => openCreateIssueModal(volume)}
                      className="ml-1 text-xs font-semibold text-[#0B8A83] hover:bg-[#0B8A83]/10 px-2.5 py-1.5 rounded-lg transition-colors"
                    >
                      + Issue
                    </button>
                  </div>
                </div>

                <div className="p-2 space-y-1">
                  {volume.issues.length === 0 ? (
                    <p className="text-xs text-slate-400 p-4 text-center">
                      No issues in this volume yet.
                    </p>
                  ) : (
                    volume.issues.map((issue) => {
                      const isSelected = selectedIssueId === issue.id;
                      return (
                        <div
                          key={issue.id}
                          onClick={() => setSelectedIssueId(issue.id)}
                          className={`group flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer transition-all border ${isSelected
                              ? "bg-[#0B8A83]/5 border-[#0B8A83]/30 shadow-xs"
                              : "bg-white border-transparent hover:bg-slate-50 hover:border-slate-200/70"
                            }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <FileText
                              size={16}
                              className={`shrink-0 ${isSelected ? "text-[#0B8A83]" : "text-slate-400"
                                }`}
                            />
                            <div className="min-w-0">
                              <p
                                className={`font-semibold text-sm truncate ${isSelected ? "text-[#0B8A83]" : "text-slate-700"
                                  }`}
                              >
                                Issue {issue.issueNumber}
                                {issue.title ? ` — ${issue.title}` : ""}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${issue.status === "PUBLISHED"
                                      ? "bg-green-100 text-green-700"
                                      : "bg-amber-100 text-amber-700"
                                    }`}
                                >
                                  {issue.status}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {issue.articles?.length || 0}{" "}
                                  {issue.articles?.length === 1 ? "Article" : "Articles"}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditIssueModal(issue);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              title="Edit Issue"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              disabled={busyId === issue.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteIssue(issue);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                              title="Delete Issue"
                            >
                              <Trash2 size={14} />
                            </button>
                            <ChevronRight
                              size={16}
                              className={isSelected ? "text-[#0B8A83]" : "text-slate-300"}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Right Pane: Selected Issue & Articles */}
        <div className="w-full md:w-[58%] lg:w-[60%] bg-white overflow-y-auto">
          {!selectedIssue ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 p-8 text-center">
              <Globe className="mb-4 opacity-20" size={64} />
              <h2 className="text-xl font-semibold text-slate-700">Select an Issue</h2>
              <p className="text-sm mt-2 max-w-sm">
                Click any issue on the left to add, edit, or delete articles and manage issue
                publication.
              </p>
            </div>
          ) : (
            <div className="p-5 md:p-8 space-y-6">
              {/* Issue Header */}
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-slate-500">
                      Volume {selectedVolume?.volumeNumber} ({selectedVolume?.year})
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${selectedIssue.status === "PUBLISHED"
                          ? "bg-green-100 text-green-700"
                          : "bg-amber-100 text-amber-700"
                        }`}
                    >
                      {selectedIssue.status}
                    </span>
                    {selectedIssue.publishedAt && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Calendar size={12} />
                        {new Date(selectedIssue.publishedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 break-words">
                    Issue {selectedIssue.issueNumber}
                    {selectedIssue.title && (
                      <span className="font-normal text-slate-500"> — {selectedIssue.title}</span>
                    )}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    {selectedIssue.articles?.length || 0}{" "}
                    {selectedIssue.articles?.length === 1 ? "Article" : "Articles"} in this issue
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => openEditIssueModal(selectedIssue)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
                  >
                    <Edit2 size={14} /> Edit Issue
                  </button>
                  {selectedIssue.status === "UPCOMING" && (
                    <button
                      onClick={() => handlePublishIssue(selectedIssue)}
                      disabled={busyId === selectedIssue.id}
                      className="inline-flex items-center gap-1.5 bg-[#0B8A83] text-white px-3.5 py-2 rounded-xl text-xs font-semibold hover:bg-[#09756f] transition-colors disabled:opacity-60"
                    >
                      <Globe size={14} />
                      {busyId === selectedIssue.id ? "Publishing..." : "Publish Issue"}
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteIssue(selectedIssue)}
                    disabled={busyId === selectedIssue.id}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors disabled:opacity-50"
                    title="Delete Issue"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                  <button
                    onClick={() => openCreateArticleModal(selectedIssue.id)}
                    className="inline-flex items-center gap-1.5 bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors shadow-sm"
                  >
                    <Plus size={16} /> Add Article
                  </button>
                </div>
              </div>

              {selectedIssue.status === "UPCOMING" && (
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <span className="flex items-start gap-2">
                    <AlertCircle size={15} className="mt-0.5 shrink-0" />
                    This issue is currently <strong>UPCOMING</strong>, so its articles are hidden
                    from the public site until published.
                  </span>
                  <button
                    onClick={() => handlePublishIssue(selectedIssue)}
                    className="shrink-0 font-bold text-amber-900 underline hover:no-underline"
                  >
                    Publish now
                  </button>
                </div>
              )}

              {/* Article Search */}
              {(selectedIssue.articles?.length || 0) > 0 && (
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={articleSearch}
                    onChange={(e) => setArticleSearch(e.target.value)}
                    placeholder="Filter articles by title, author, paper ID, or DOI..."
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0B8A83]"
                  />
                </div>
              )}

              {/* Articles List */}
              <div className="space-y-4">
                {!selectedIssue.articles || selectedIssue.articles.length === 0 ? (
                  <div className="bg-slate-50 border border-slate-200 border-dashed rounded-2xl p-10 text-center">
                    <FileIcon className="mx-auto text-slate-300 mb-3" size={36} />
                    <p className="text-slate-700 font-semibold">
                      No articles in this issue yet.
                    </p>
                    <p className="text-xs text-slate-500 mt-1 mb-5">
                      Add an article directly with all author details, or publish an accepted
                      author submission.
                    </p>
                    <button
                      onClick={() => openCreateArticleModal(selectedIssue.id)}
                      className="inline-flex items-center gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-800"
                    >
                      <Plus size={16} /> Add Article
                    </button>
                  </div>
                ) : filteredArticles.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 bg-slate-50 rounded-2xl border border-slate-100">
                    No articles match &quot;{articleSearch}&quot;.
                  </div>
                ) : (
                  filteredArticles.map((article) => {
                    const authors = article.submission?.authors || [];
                    const isScheduled =
                      !article.publishedAt && Boolean(article.scheduledPublishAt);
                    return (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={article.id}
                        className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm hover:shadow-md transition-all space-y-3 group"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              {article.submission?.paperId && (
                                <span className="font-mono text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                  {article.submission.paperId}
                                </span>
                              )}
                              {isScheduled ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                                  <Clock size={11} />
                                  Scheduled:{" "}
                                  {new Date(article.scheduledPublishAt!).toLocaleString()}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                                  <CheckCircle2 size={11} />
                                  Published
                                  {article.publishedAt
                                    ? ` · ${new Date(article.publishedAt).toLocaleDateString()}`
                                    : ""}
                                </span>
                              )}
                            </div>

                            <h4 className="font-bold text-slate-900 text-base sm:text-lg leading-snug group-hover:text-[#0B8A83] transition-colors break-words">
                              {article.title}
                            </h4>

                            {authors.length > 0 && (
                              <p className="text-xs text-slate-600 flex items-start gap-1.5">
                                <Users size={13} className="mt-0.5 shrink-0 text-slate-400" />
                                <span>
                                  {authors
                                    .map(
                                      (sa) =>
                                        sa.author.fullName +
                                        (sa.isCorresponding ? " (Corresponding)" : "")
                                    )
                                    .join(", ")}
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {article.pdfUrl && (
                              <>
                                {article.pdfUrl.toLowerCase().endsWith(".pdf") && (
                                  <a
                                    href={`${API_URL}/public/articles/${article.id}/download?view=1`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl text-xs font-semibold text-slate-700 transition-colors"
                                    title="View PDF"
                                  >
                                    <Eye size={13} /> View
                                  </a>
                                )}
                                <a
                                  href={`${API_URL}/public/articles/${article.id}/download`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl text-xs font-semibold text-slate-700 transition-colors"
                                  title="Download"
                                >
                                  <Download size={13} /> PDF
                                </a>
                              </>
                            )}
                            <button
                              onClick={() => openEditArticleModal(article)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 border border-blue-100 hover:bg-blue-100 rounded-xl text-xs font-semibold text-blue-700 transition-colors"
                              title="Edit Article"
                            >
                              <Edit2 size={13} /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteArticle(article)}
                              disabled={busyId === article.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 border border-red-100 hover:bg-red-100 rounded-xl text-xs font-semibold text-red-600 transition-colors disabled:opacity-40"
                              title="Delete Article"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1 border-t border-slate-100">
                          {article.doi && (
                            <span className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md truncate max-w-full">
                              <FileLock2 size={12} className="shrink-0" /> DOI: {article.doi}
                            </span>
                          )}
                          {article.pages && <span>Pages: {article.pages}</span>}
                          {article.submission?.correspondingEmail && (
                            <span className="truncate">
                              Contact: {article.submission.correspondingEmail}
                            </span>
                          )}
                          {!article.pdfUrl && (
                            <span className="text-amber-600 font-medium">No manuscript file</span>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Volume Modal (Create / Edit) */}
      <AnimatePresence>
        {volumeModal.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="flex justify-between items-center p-6 border-b border-slate-100">
                <h2 className="text-xl font-bold text-slate-900">
                  {volumeModal.editing ? "Edit Volume" : "Create New Volume"}
                </h2>
                <button
                  onClick={() => setVolumeModal({ open: false, editing: null })}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSaveVolume} className="p-6 space-y-4">
                {volumeError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle size={15} /> {volumeError}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Volume Number *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={volumeForm.volumeNumber}
                    onChange={(e) =>
                      setVolumeForm({
                        ...volumeForm,
                        volumeNumber: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Year *
                  </label>
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    required
                    value={volumeForm.year}
                    onChange={(e) =>
                      setVolumeForm({
                        ...volumeForm,
                        year: parseInt(e.target.value, 10) || new Date().getFullYear(),
                      })
                    }
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setVolumeModal({ open: false, editing: null })}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={volumeSaving}
                    className="px-5 py-2.5 bg-[#0B8A83] text-white text-sm font-bold rounded-xl hover:bg-[#09756f] disabled:opacity-50"
                  >
                    {volumeSaving
                      ? "Saving..."
                      : volumeModal.editing
                        ? "Save Volume"
                        : "Create Volume"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Issue Modal (Create / Edit) */}
      <AnimatePresence>
        {issueModal.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="flex justify-between items-center p-6 border-b border-slate-100">
                <h2 className="text-xl font-bold text-slate-900">
                  {issueModal.editing ? "Edit Issue" : "Create New Issue"}
                </h2>
                <button
                  onClick={() => setIssueModal({ open: false, volumeId: null, editing: null })}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSaveIssue} className="p-6 space-y-4">
                {issueError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle size={15} /> {issueError}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Issue Number *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={issueForm.issueNumber}
                    onChange={(e) =>
                      setIssueForm({
                        ...issueForm,
                        issueNumber: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={issueForm.title}
                    onChange={(e) => setIssueForm({ ...issueForm, title: e.target.value })}
                    placeholder="e.g. Vol. 1 No. 2 (2025): September–October Issue"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={issueForm.status}
                    onChange={(e) =>
                      setIssueForm({
                        ...issueForm,
                        status: e.target.value as "UPCOMING" | "PUBLISHED",
                      })
                    }
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83] bg-white"
                  >
                    <option value="UPCOMING">Upcoming (Hidden from public)</option>
                    <option value="PUBLISHED">Published (Visible on public site)</option>
                  </select>
                </div>
                {issueForm.status === "PUBLISHED" && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Published Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={issueForm.publishedAt}
                      onChange={(e) =>
                        setIssueForm({ ...issueForm, publishedAt: e.target.value })
                      }
                      className="w-full h-11 px-4 rounded-xl border border-slate-200 outline-none focus:border-[#0B8A83]"
                    />
                    <p className="text-xs text-slate-400 mt-1">
                      Defaults to today if left blank.
                    </p>
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setIssueModal({ open: false, volumeId: null, editing: null })
                    }
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={issueSaving}
                    className="px-5 py-2.5 bg-[#0B8A83] text-white text-sm font-bold rounded-xl hover:bg-[#09756f] disabled:opacity-50"
                  >
                    {issueSaving
                      ? "Saving..."
                      : issueModal.editing
                        ? "Save Issue"
                        : "Create Issue"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Article Modal (Create Direct / From Submission / Edit) */}
      <AnimatePresence>
        {articleModal.open && (
          <ArticleFormModal
            mode={articleModal.mode}
            journalId={journalId}
            journalShortName={journal?.shortName}
            issueId={articleModal.issueId}
            issueOptions={issueOptions}
            article={articleModal.article}
            onClose={() =>
              setArticleModal({ open: false, mode: "CREATE", issueId: "", article: null })
            }
            onSaved={async (msg, savedIssueId) => {
              const target = savedIssueId || articleModal.issueId;
              setArticleModal({ open: false, mode: "CREATE", issueId: "", article: null });
              showFeedback("success", msg);
              await fetchData(target);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
