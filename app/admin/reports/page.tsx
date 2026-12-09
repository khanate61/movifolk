"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../utils/supabase/client";

type UserRole = "user" | "moderator" | "admin";

interface ReportEntry {
  id: string;
  comment_id: string;
  reporter_id: string;
  reporter_username: string;
  reason: string;
  details: string | null;
  status: "pending" | "resolved" | "dismissed";
  created_at: string;
  comment_exists: boolean;
  comment_content: string | null;
  comment_author_id: string | null;
  comment_author_username: string;
  movie_id: number | null;
  movie_title: string | null;
}

export default function AdminReportsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [role, setRole] = useState<UserRole>("user");
  const [reports, setReports] = useState<ReportEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pending" | "resolved" | "dismissed"
  >("pending");

  useEffect(() => {
    let active = true;

    async function loadReports() {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      const { data: myProfile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      const myRole = (myProfile?.role as UserRole) || "user";
      if (!active) return;
      setRole(myRole);

      if (myRole !== "admin" && myRole !== "moderator") {
        setLoading(false);
        return;
      }

      const { data: rawReports } = await supabase
        .from("comment_reports")
        .select(
          "id, comment_id, reporter_id, reason, details, status, created_at"
        )
        .order("created_at", { ascending: false });

      const reportList = rawReports || [];
      const commentIds = Array.from(
        new Set(reportList.map((r: any) => r.comment_id).filter(Boolean))
      );

      const commentMap: Record<
        string,
        {
          content: string;
          user_id: string;
          movie_id: number | null;
          movie_title: string | null;
        }
      > = {};

      if (commentIds.length > 0) {
        const { data: commentsData } = await supabase
          .from("comments")
          .select("id, user_id, content, movie_id, movie_title")
          .in("id", commentIds);

        for (const c of commentsData || []) {
          commentMap[c.id] = {
            content: c.content || "",
            user_id: c.user_id,
            movie_id: c.movie_id ?? null,
            movie_title: c.movie_title ?? null,
          };
        }
      }

      const allUserIds = Array.from(
        new Set([
          ...reportList.map((r: any) => r.reporter_id).filter(Boolean),
          ...Object.values(commentMap)
            .map((c) => c.user_id)
            .filter(Boolean),
        ])
      );

      const usernameMap: Record<string, string> = {};
      if (allUserIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, username")
          .in("id", allUserIds);

        for (const p of profilesData || []) {
          if (p.username) usernameMap[p.id] = p.username;
        }
      }

      const mapped: ReportEntry[] = reportList.map((r: any) => {
        const c = commentMap[r.comment_id];
        return {
          id: r.id,
          comment_id: r.comment_id,
          reporter_id: r.reporter_id,
          reporter_username: usernameMap[r.reporter_id] || "kullanici",
          reason: r.reason,
          details: r.details || null,
          status: (r.status as "pending" | "resolved" | "dismissed") || "pending",
          created_at: r.created_at,
          comment_exists: Boolean(c),
          comment_content: c ? c.content : null,
          comment_author_id: c ? c.user_id : null,
          comment_author_username: c
            ? usernameMap[c.user_id] || "kullanici"
            : "silinmis_kullanici",
          movie_id: c ? c.movie_id : null,
          movie_title: c ? c.movie_title : null,
        };
      });

      if (!active) return;
      setReports(mapped);
      setLoading(false);
    }

    loadReports();
    return () => {
      active = false;
    };
  }, [supabase, router]);

  const handleUpdateStatus = async (
    reportId: string,
    nextStatus: "resolved" | "dismissed"
  ) => {
    if (busyId) return;
    setBusyId(reportId);

    const { error } = await supabase
      .from("comment_reports")
      .update({ status: nextStatus })
      .eq("id", reportId);

    if (!error) {
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: nextStatus } : r))
      );
    }
    setBusyId(null);
  };

  const handleDeleteReportedComment = async (report: ReportEntry) => {
    if (busyId) return;
    setBusyId(report.id);

    await supabase.from("comments").delete().eq("id", report.comment_id);
    await supabase
      .from("comment_reports")
      .update({ status: "resolved" })
      .eq("comment_id", report.comment_id);

    setReports((prev) =>
      prev.map((r) =>
        r.comment_id === report.comment_id
          ? { ...r, status: "resolved", comment_exists: false }
          : r
      )
    );
    setBusyId(null);
  };

  if (loading) {
    return (
      <main className="max-w-5xl mx-auto px-6 py-12">
        <p className="text-sm text-zinc-400">Moderasyon raporları yükleniyor...</p>
      </main>
    );
  }

  if (role !== "admin" && role !== "moderator") {
    return (
      <main className="max-w-3xl mx-auto px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-white mb-2">
          Yetkisiz Erişim
        </h1>
        <p className="text-sm text-zinc-400 mb-6">
          Bu sayfa yalnızca admin ve moderatör yetkisine sahip hesaplara açıktır.
        </p>
        <Link
          href="/"
          className="inline-block px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition"
        >
          Ana Sayfaya Dön
        </Link>
      </main>
    );
  }

  const visibleReports =
    filterStatus === "all"
      ? reports
      : reports.filter((r) => r.status === filterStatus);

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 text-zinc-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <Link
            href="/"
            className="text-xs text-amber-400 hover:underline inline-block mb-2"
          >
            ← Ana sayfaya dön
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            İçerik Moderasyon ve Raporlar
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Kullanıcılar tarafından bildirilen yorumları inceleyin, silin veya
            raporu kapatın.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { key: "pending", label: "Bekleyen" },
              { key: "resolved", label: "Çözüldü" },
              { key: "dismissed", label: "Reddedildi" },
              { key: "all", label: "Tümü" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filterStatus === tab.key
                  ? "bg-amber-500 text-zinc-950"
                  : "bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleReports.length === 0 ? (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-10 text-center text-sm text-zinc-400">
          Bu filtrede görüntülenecek rapor bulunmuyor.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleReports.map((rep) => (
            <article
              key={rep.id}
              className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 font-semibold">
                    {rep.reason}
                  </span>
                  <span className="text-zinc-400">
                    Raporlayan:{" "}
                    <Link
                      href={`/user/${encodeURIComponent(rep.reporter_username)}`}
                      className="text-zinc-200 hover:text-amber-400 font-medium"
                    >
                      @{rep.reporter_username}
                    </Link>
                  </span>
                  <span className="text-zinc-500">•</span>
                  <span className="text-zinc-500">
                    {new Date(rep.created_at).toLocaleString("tr-TR")}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider text-[10px] ${
                    rep.status === "pending"
                      ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                      : rep.status === "resolved"
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {rep.status === "pending"
                    ? "Bekliyor"
                    : rep.status === "resolved"
                      ? "Çözüldü"
                      : "Reddedildi"}
                </span>
              </div>

              {rep.details && (
                <p className="text-xs text-zinc-300 bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3">
                  <strong className="text-zinc-400">Not:</strong> {rep.details}
                </p>
              )}

              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-sm">
                <div className="flex items-center justify-between gap-2 mb-1.5 text-xs text-zinc-400 flex-wrap">
                  <span>
                    Yorum Sahibi:{" "}
                    <Link
                      href={`/user/${encodeURIComponent(
                        rep.comment_author_username
                      )}`}
                      className="text-amber-400 hover:underline font-semibold"
                    >
                      @{rep.comment_author_username}
                    </Link>
                  </span>
                  {rep.movie_id && (
                    <Link
                      href={`/movie/${rep.movie_id}`}
                      className="text-zinc-400 hover:text-white underline"
                    >
                      {rep.movie_title || `Film #${rep.movie_id}`} →
                    </Link>
                  )}
                </div>

                {rep.comment_exists ? (
                  <p className="text-zinc-200 whitespace-pre-line">
                    {rep.comment_content}
                  </p>
                ) : (
                  <p className="text-zinc-500 italic text-xs">
                    Bu yorum daha önce silinmiş.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1 flex-wrap">
                {rep.comment_exists && (
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() => handleDeleteReportedComment(rep)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500 hover:bg-rose-400 text-white transition disabled:opacity-50 cursor-pointer"
                  >
                    Yorumu Sil ve Çöz
                  </button>
                )}

                {rep.status !== "resolved" && (
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() => handleUpdateStatus(rep.id, "resolved")}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 transition disabled:opacity-50 cursor-pointer"
                  >
                    Çözüldü İşaretle
                  </button>
                )}

                {rep.status !== "dismissed" && (
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() => handleUpdateStatus(rep.id, "dismissed")}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition disabled:opacity-50 cursor-pointer"
                  >
                    Raporu Reddet
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}