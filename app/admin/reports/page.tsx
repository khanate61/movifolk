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

interface ContactMessageEntry {
  id: string;
  sender_id: string | null;
  sender_username: string | null;
  category: string;
  email: string | null;
  target_url: string | null;
  message: string;
  status: "pending" | "resolved" | "dismissed";
  created_at: string;
}

interface ModerationLogEntry {
  id: string;
  actor_id: string;
  actor_username: string;
  actor_role: UserRole;
  action_type: string;
  target_user_id: string | null;
  target_username: string | null;
  details: string | null;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  ban_user: "Hesap Askıya Alma",
  unban_user: "Askı Kaldırma",
  delete_comment: "Yorum Silme",
  set_role_moderator: "Moderatör Yetkisi Verme",
  set_role_user: "Moderatör Yetkisi Alma",
  resolve_report: "Rapor / Bildirim Çözümleme",
};

export default function AdminReportsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>("user");
  const [reports, setReports] = useState<ReportEntry[]>([]);
  const [contactMessages, setContactMessages] = useState<
    ContactMessageEntry[]
  >([]);
  const [logs, setLogs] = useState<ModerationLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pending" | "resolved" | "dismissed"
  >("pending");

  const writeLog = async (
    actorId: string,
    actorRole: UserRole,
    payload: {
      action_type:
        | "ban_user"
        | "unban_user"
        | "delete_comment"
        | "set_role_moderator"
        | "set_role_user"
        | "resolve_report";
      target_user_id?: string | null;
      target_comment_id?: string | null;
      details?: string | null;
    }
  ) => {
    if (actorRole !== "admin" && actorRole !== "moderator") return;
    await supabase.from("moderation_logs").insert({
      actor_id: actorId,
      actor_role: actorRole,
      action_type: payload.action_type,
      target_user_id: payload.target_user_id ?? null,
      target_comment_id: payload.target_comment_id ?? null,
      details: payload.details ?? null,
    });
  };

  const refreshLogs = async () => {
    const { data: rawLogs } = await supabase
      .from("moderation_logs")
      .select(
        "id, actor_id, actor_role, action_type, target_user_id, details, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50);

    const logList = rawLogs || [];
    const userIds = Array.from(
      new Set([
        ...logList.map((l: any) => l.actor_id).filter(Boolean),
        ...logList.map((l: any) => l.target_user_id).filter(Boolean),
      ])
    );

    const usernameMap: Record<string, string> = {};
    if (userIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, username")
        .in("id", userIds);
      for (const p of profilesData || []) {
        if (p.username) usernameMap[p.id] = p.username;
      }
    }

    setLogs(
      logList.map((l: any) => ({
        id: l.id,
        actor_id: l.actor_id,
        actor_username: usernameMap[l.actor_id] || "yetkili",
        actor_role: (l.actor_role as UserRole) || "moderator",
        action_type: l.action_type,
        target_user_id: l.target_user_id || null,
        target_username: l.target_user_id
          ? usernameMap[l.target_user_id] || "kullanici"
          : null,
        details: l.details || null,
        created_at: l.created_at,
      }))
    );
  };

  useEffect(() => {
    let active = true;

    async function loadReportsAndLogs() {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setCurrentUserId(user.id);

      const { data: myProfile } = await supabase
        .from("profiles")
        .select("role, is_banned")
        .eq("id", user.id)
        .maybeSingle();

      const myRole = (myProfile?.role as UserRole) || "user";
      const banned = Boolean(myProfile?.is_banned);
      if (!active) return;
      setRole(myRole);

      if (banned || (myRole !== "admin" && myRole !== "moderator")) {
        setLoading(false);
        return;
      }

      const [{ data: rawReports }, { data: rawMessages }, { data: rawLogs }] =
        await Promise.all([
          supabase
            .from("comment_reports")
            .select(
              "id, comment_id, reporter_id, reason, details, status, created_at"
            )
            .order("created_at", { ascending: false }),
          supabase
            .from("contact_messages")
            .select(
              "id, sender_id, category, email, target_url, message, status, created_at"
            )
            .order("created_at", { ascending: false }),
          supabase
            .from("moderation_logs")
            .select(
              "id, actor_id, actor_role, action_type, target_user_id, details, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(50),
        ]);

      const reportList = rawReports || [];
      const messageList = rawMessages || [];
      const logList = rawLogs || [];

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
          ...messageList.map((m: any) => m.sender_id).filter(Boolean),
          ...logList.map((l: any) => l.actor_id).filter(Boolean),
          ...logList.map((l: any) => l.target_user_id).filter(Boolean),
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

      const mappedReports: ReportEntry[] = reportList.map((r: any) => {
        const c = commentMap[r.comment_id];
        return {
          id: r.id,
          comment_id: r.comment_id,
          reporter_id: r.reporter_id,
          reporter_username: usernameMap[r.reporter_id] || "kullanici",
          reason: r.reason,
          details: r.details || null,
          status:
            (r.status as "pending" | "resolved" | "dismissed") || "pending",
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

      const mappedMessages: ContactMessageEntry[] = messageList.map((m: any) => ({
        id: m.id,
        sender_id: m.sender_id || null,
        sender_username: m.sender_id
          ? usernameMap[m.sender_id] || "kullanici"
          : null,
        category: m.category,
        email: m.email || null,
        target_url: m.target_url || null,
        message: m.message,
        status:
          (m.status as "pending" | "resolved" | "dismissed") || "pending",
        created_at: m.created_at,
      }));

      const mappedLogs: ModerationLogEntry[] = logList.map((l: any) => ({
        id: l.id,
        actor_id: l.actor_id,
        actor_username: usernameMap[l.actor_id] || "yetkili",
        actor_role: (l.actor_role as UserRole) || "moderator",
        action_type: l.action_type,
        target_user_id: l.target_user_id || null,
        target_username: l.target_user_id
          ? usernameMap[l.target_user_id] || "kullanici"
          : null,
        details: l.details || null,
        created_at: l.created_at,
      }));

      if (!active) return;
      setReports(mappedReports);
      setContactMessages(mappedMessages);
      setLogs(mappedLogs);
      setLoading(false);
    }

    loadReportsAndLogs();
    return () => {
      active = false;
    };
  }, [supabase, router]);

  const handleUpdateStatus = async (
    report: ReportEntry,
    nextStatus: "resolved" | "dismissed"
  ) => {
    if (busyId || !currentUserId) return;
    setBusyId(report.id);

    const { error } = await supabase
      .from("comment_reports")
      .update({ status: nextStatus })
      .eq("id", report.id);

    if (!error) {
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: nextStatus } : r))
      );
      if (nextStatus === "resolved") {
        await writeLog(currentUserId, role, {
          action_type: "resolve_report",
          target_user_id: report.comment_author_id,
          target_comment_id: report.comment_id,
          details: `@${report.comment_author_username} yorumu raporu çözüldü`,
        });
        await refreshLogs();
      }
    }
    setBusyId(null);
  };

  const handleDeleteReportedComment = async (report: ReportEntry) => {
    if (busyId || !currentUserId) return;
    setBusyId(report.id);

    await supabase.from("comments").delete().eq("id", report.comment_id);
    await supabase
      .from("comment_reports")
      .update({ status: "resolved" })
      .eq("comment_id", report.comment_id);

    await writeLog(currentUserId, role, {
      action_type: "delete_comment",
      target_user_id: report.comment_author_id,
      target_comment_id: report.comment_id,
      details: `Raporlanan yorum silindi (@${report.comment_author_username})`,
    });

    setReports((prev) =>
      prev.map((r) =>
        r.comment_id === report.comment_id
          ? { ...r, status: "resolved", comment_exists: false }
          : r
      )
    );
    await refreshLogs();
    setBusyId(null);
  };

  const handleUpdateContactStatus = async (
    msgItem: ContactMessageEntry,
    nextStatus: "resolved" | "dismissed"
  ) => {
    if (busyId || !currentUserId) return;
    setBusyId(msgItem.id);

    const { error } = await supabase
      .from("contact_messages")
      .update({ status: nextStatus })
      .eq("id", msgItem.id);

    if (!error) {
      setContactMessages((prev) =>
        prev.map((m) => (m.id === msgItem.id ? { ...m, status: nextStatus } : m))
      );
      if (nextStatus === "resolved") {
        await writeLog(currentUserId, role, {
          action_type: "resolve_report",
          target_user_id: msgItem.sender_id,
          details: `İletişim bildirimi çözüldü: ${msgItem.category}`,
        });
        await refreshLogs();
      }
    }

    setBusyId(null);
  };

  if (loading) {
    return (
      <main className="max-w-5xl mx-auto px-6 py-12">
        <p className="text-sm text-zinc-400">Moderasyon verileri yükleniyor...</p>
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

  const visibleMessages =
    filterStatus === "all"
      ? contactMessages
      : contactMessages.filter((m) => m.status === filterStatus);

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 text-zinc-200 space-y-12">
      {/* Yorum Raporları */}
      <div>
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
            Bu filtrede görüntülenecek yorum raporu bulunmuyor.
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
                      onClick={() => handleUpdateStatus(rep, "resolved")}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 transition disabled:opacity-50 cursor-pointer"
                    >
                      Çözüldü İşaretle
                    </button>
                  )}

                  {rep.status !== "dismissed" && (
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => handleUpdateStatus(rep, "dismissed")}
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
      </div>

      {/* İletişim ve Talep Bildirimleri */}
      <section className="border-t border-zinc-800 pt-10">
        <h2 className="text-xl font-bold text-white mb-1">
          İletişim ve Talep Bildirimleri
        </h2>
        <p className="text-xs text-zinc-400 mb-6">
          /contact formundan gönderilen kural ihlali, KVKK/telif ve destek
          bildirimleri.
        </p>

        {visibleMessages.length === 0 ? (
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
            Bu filtrede görüntülenecek iletişim bildirimi bulunmuyor.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleMessages.map((msgItem) => (
              <article
                key={msgItem.id}
                className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/30 font-semibold">
                      {msgItem.category}
                    </span>
                    {msgItem.sender_username && (
                      <Link
                        href={`/user/${encodeURIComponent(
                          msgItem.sender_username
                        )}`}
                        className="text-zinc-200 hover:text-amber-400 font-medium"
                      >
                        @{msgItem.sender_username}
                      </Link>
                    )}
                    {msgItem.email && (
                      <span className="text-zinc-400">{msgItem.email}</span>
                    )}
                    <span className="text-zinc-500">•</span>
                    <span className="text-zinc-500">
                      {new Date(msgItem.created_at).toLocaleString("tr-TR")}
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider text-[10px] ${
                      msgItem.status === "pending"
                        ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                        : msgItem.status === "resolved"
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {msgItem.status === "pending"
                      ? "Bekliyor"
                      : msgItem.status === "resolved"
                        ? "Çözüldü"
                        : "Reddedildi"}
                  </span>
                </div>

                {msgItem.target_url && (
                  <p className="text-xs text-amber-400 break-all">
                    Bağlantı: {msgItem.target_url}
                  </p>
                )}

                <p className="text-sm text-zinc-200 bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 whitespace-pre-line">
                  {msgItem.message}
                </p>

                <div className="flex items-center justify-end gap-2.5 pt-1 flex-wrap">
                  {msgItem.status !== "resolved" && (
                    <button
                      type="button"
                      disabled={busyId === msgItem.id}
                      onClick={() =>
                        handleUpdateContactStatus(msgItem, "resolved")
                      }
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 transition disabled:opacity-50 cursor-pointer"
                    >
                      Çözüldü İşaretle
                    </button>
                  )}

                  {msgItem.status !== "dismissed" && (
                    <button
                      type="button"
                      disabled={busyId === msgItem.id}
                      onClick={() =>
                        handleUpdateContactStatus(msgItem, "dismissed")
                      }
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition disabled:opacity-50 cursor-pointer"
                    >
                      Reddet
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Moderasyon İşlem Kayıtları */}
      <section className="border-t border-zinc-800 pt-10">
        <h2 className="text-xl font-bold text-white mb-1">
          Moderasyon İşlem Kayıtları
        </h2>
        <p className="text-xs text-zinc-400 mb-6">
          Admin ve moderatörlerin gerçekleştirdiği ban, rol ve silme
          eylemlerinin son kayıtları.
        </p>

        {logs.length === 0 ? (
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
            Henüz moderasyon işlemi kaydedilmemiş.
          </div>
        ) : (
          <div className="space-y-2.5">
            {logs.map((item) => (
              <div
                key={item.id}
                className="bg-zinc-900/60 border border-zinc-800/90 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-amber-400">
                      {ACTION_LABELS[item.action_type] || item.action_type}
                    </span>
                    <span className="text-zinc-500">•</span>
                    <span className="text-zinc-200 font-medium">
                      @{item.actor_username}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 uppercase text-[10px]">
                      {item.actor_role}
                    </span>
                    {item.target_username && (
                      <>
                        <span className="text-zinc-500">→</span>
                        <Link
                          href={`/user/${encodeURIComponent(
                            item.target_username
                          )}`}
                          className="text-rose-300 hover:underline font-medium"
                        >
                          @{item.target_username}
                        </Link>
                      </>
                    )}
                  </div>
                  {item.details && (
                    <p className="text-zinc-400">{item.details}</p>
                  )}
                </div>
                <span className="text-zinc-500 shrink-0">
                  {new Date(item.created_at).toLocaleString("tr-TR")}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}