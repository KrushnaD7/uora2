import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Users,
  FileText,
  CheckCircle,
  Clock,
  XCircle,
  BookOpen,
  Files,
  CheckSquare,
  ClipboardCheck,
  ArrowRight,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { Link } from "@/lib/nav";

export default function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadAdminDashboard() {
      try {
        const res = await api.get("/dashboard");
        if (res.success && res.data) {
          setData(res.data);
        }
      } catch (err: any) {
        setError(err.message || "Failed to load dashboard statistics");
      } finally {
        setLoading(false);
      }
    }
    loadAdminDashboard();
  }, []);

  const totalUsers =
    (data?.statistics?.authors || 0) + (data?.statistics?.reviewers || 0);
  const activeJournals = data?.statistics?.journals || 0;
  const publishedArticles =
    data?.statistics?.articles ?? data?.statistics?.published ?? 0;
  const underReview = data?.statistics?.underReview || 0;
  const rejected = data?.statistics?.rejected || 0;

  const stats = [
    {
      title: "Authors & Reviewers",
      value: totalUsers.toString(),
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50",
      href: "/admin/users",
    },
    {
      title: "Under Review",
      value: underReview.toString(),
      icon: Clock,
      color: "text-orange-600",
      bg: "bg-orange-50",
      href: "/admin/submissions",
    },
    {
      title: "Active Journals",
      value: activeJournals.toString(),
      icon: FileText,
      color: "text-green-600",
      bg: "bg-green-50",
      href: "/admin/journals",
    },
    {
      title: "Published Articles",
      value: publishedArticles.toString(),
      icon: CheckCircle,
      color: "text-purple-600",
      bg: "bg-purple-50",
      href: "/admin/journals",
    },
    {
      title: "Rejected Papers",
      value: rejected.toString(),
      icon: XCircle,
      color: "text-red-600",
      bg: "bg-red-50",
      href: "/admin/submissions",
    },
  ];

  const recentSubmissions = data?.recentSubmissions || [];
  const rejectedSubmissions = data?.recentRejectedSubmissions || [];
  const recentArticles = data?.recentArticles || [];

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            System Overview
          </h1>
          <p className="text-slate-500 mt-1">
            Welcome back to the Admin control panel.
          </p>
        </div>
        <Link
          href="/admin/journals"
          className="inline-flex items-center gap-2 bg-[#0B8A83] hover:bg-[#09756f] text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm self-start sm:self-auto"
        >
          <BookOpen size={16} /> Manage Journals &amp; Articles
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {stats.map((stat, index) => (
          <Link key={stat.title} href={stat.href} className="block group">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.06 }}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 group-hover:border-[#0B8A83]/30 group-hover:shadow-md transition-all flex items-center gap-4 h-full"
            >
              <div className={`p-3.5 rounded-xl shrink-0 ${stat.bg} ${stat.color}`}>
                <stat.icon size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500 truncate">
                  {stat.title}
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-0.5">
                  {stat.value}
                </p>
              </div>
            </motion.div>
          </Link>
        ))}
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Recent Submissions
              </h2>
              <Link
                href="/admin/submissions"
                className="text-xs font-semibold text-[#0B8A83] hover:underline inline-flex items-center gap-1"
              >
                View all <ArrowRight size={13} />
              </Link>
            </div>
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-solid border-teal-700 border-r-transparent" />
              </div>
            ) : error ? (
              <div className="text-red-500 text-center py-12">{error}</div>
            ) : recentSubmissions.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-12 border-2 border-dashed border-slate-100 rounded-xl">
                No recent submissions.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentSubmissions.map((sub: any) => (
                  <div
                    key={sub.id}
                    className="py-4 flex justify-between items-center gap-4 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {sub.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        ID: {sub.paperId} • Journal: {sub.journal?.name} • Created:{" "}
                        {new Date(sub.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${sub.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-700"
                            : sub.status === "REJECTED"
                              ? "bg-red-100 text-red-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                      >
                        {sub.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6"
          >
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Recently Rejected Papers
            </h2>
            {loading ? (
              <div className="flex justify-center py-10">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-solid border-teal-700 border-r-transparent" />
              </div>
            ) : error ? (
              <div className="text-red-500 text-center py-10">{error}</div>
            ) : rejectedSubmissions.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-10 border-2 border-dashed border-slate-100 rounded-xl">
                No rejected papers.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {rejectedSubmissions.map((sub: any) => (
                  <div
                    key={sub.id}
                    className="py-4 flex justify-between items-center gap-4 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {sub.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        ID: {sub.paperId} • Journal: {sub.journal?.name} • Updated:{" "}
                        {new Date(sub.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                        {sub.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6"
          >
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Quick Actions
            </h2>
            <div className="space-y-2.5">
              <Link
                href="/admin/journals"
                className="flex items-center justify-between w-full px-4 py-3 border border-[#0B8A83]/20 bg-[#DDF6F4]/60 rounded-xl hover:bg-[#DDF6F4] transition-all font-semibold text-[#0F608A] text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen size={17} className="text-[#0B8A83]" />
                  Journals, Issues &amp; Articles
                </span>
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/admin/submissions"
                className="flex items-center justify-between w-full px-4 py-3 border border-slate-100 rounded-xl hover:border-slate-300 bg-slate-50 transition-all font-medium text-slate-700 text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <Files size={17} className="text-slate-500" />
                  All Submissions
                </span>
                <ArrowRight size={15} className="text-slate-400" />
              </Link>
              <Link
                href="/admin/decisions"
                className="flex items-center justify-between w-full px-4 py-3 border border-slate-100 rounded-xl hover:border-slate-300 bg-slate-50 transition-all font-medium text-slate-700 text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <CheckSquare size={17} className="text-slate-500" />
                  Editorial Decisions
                </span>
                <ArrowRight size={15} className="text-slate-400" />
              </Link>
              <Link
                href="/admin/users"
                className="flex items-center justify-between w-full px-4 py-3 border border-slate-100 rounded-xl hover:border-slate-300 bg-slate-50 transition-all font-medium text-slate-700 text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <Users size={17} className="text-slate-500" />
                  Manage Users
                </span>
                <ArrowRight size={15} className="text-slate-400" />
              </Link>
              <Link
                href="/admin/applications"
                className="flex items-center justify-between w-full px-4 py-3 border border-slate-100 rounded-xl hover:border-slate-300 bg-slate-50 transition-all font-medium text-slate-700 text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardCheck size={17} className="text-slate-500" />
                  Reviewer Applications
                </span>
                <ArrowRight size={15} className="text-slate-400" />
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6"
          >
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Recent Published Articles
            </h2>
            {recentArticles.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6 border-2 border-dashed border-slate-100 rounded-xl">
                No published articles yet.
              </p>
            ) : (
              <div className="space-y-3">
                {recentArticles.map((art: any) => (
                  <Link
                    key={art.id}
                    href={`/admin/journals/${art.journalId}/workspace`}
                    className="block p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 transition-colors"
                  >
                    <p className="text-sm font-semibold text-slate-800 line-clamp-2">
                      {art.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {art.journal?.shortName || art.journal?.name} • Issue{" "}
                      {art.issue?.issueNumber ?? "—"}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
