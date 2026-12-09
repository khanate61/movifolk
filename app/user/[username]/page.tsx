"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "../../../utils/supabase/client";
import ReviewCard, {
  ReviewItem,
  ReviewLikeUser,
} from "../../../components/ReviewCard";

interface WatchlistItem {
  id: string;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  created_at: string;
}

interface FriendshipRelation {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: "pending" | "accepted";
}

type UserRole = "user" | "moderator" | "admin";

interface PublicFriendItem {
  id: string;
  username: string;
  role: UserRole;
}

export default function PublicUserProfilePage() {
  const params = useParams();
  const rawUsername =
    typeof params?.username === "string"
      ? decodeURIComponent(params.username)
      : "";

  const [activeTab, setActiveTab] = useState<
    "comments" | "watchlist" | "friends"
  >("comments");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUsername, setCurrentUsername] = useState<string>("kullanici");
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>("user");
  const [currentUserBanned, setCurrentUserBanned] = useState<boolean>(false);

  const [profile, setProfile] = useState<{
    id: string;
    username: string;
    role: UserRole;
    is_banned: boolean;
  } | null>(null);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [banActionLoading, setBanActionLoading] = useState(false);
  const [roleActionLoading, setRoleActionLoading] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [friendship, setFriendship] = useState<FriendshipRelation | null>(null);
  const [friendsList, setFriendsList] = useState<PublicFriendItem[]>([]);
  const [friendActionLoading, setFriendActionLoading] = useState(false);
  const [confirmUnfriend, setConfirmUnfriend] = useState(false);

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const supabase = createClient();

  const writeModerationLog = async (payload: {
    action_type:
      | "ban_user"
      | "unban_user"
      | "delete_comment"
      | "set_role_moderator"
      | "set_role_user";
    target_user_id?: string | null;
    target_comment_id?: string | null;
    details?: string | null;
  }) => {
    if (!currentUserId) return;
    if (currentUserRole !== "admin" && currentUserRole !== "moderator") return;

    await supabase.from("moderation_logs").insert({
      actor_id: currentUserId,
      actor_role: currentUserRole,
      action_type: payload.action_type,
      target_user_id: payload.target_user_id ?? null,
      target_comment_id: payload.target_comment_id ?? null,
      details: payload.details ?? null,
    });
  };

  useEffect(() => {
    async function loadUserProfile() {
      if (!rawUsername) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const [{ data: authData }, { data: profileData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from("profiles")
          .select("id, username, role, is_banned")
          .ilike("username", rawUsername)
          .maybeSingle(),
      ]);

      if (!profileData || !profileData.username) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const loggedUserId = authData.user?.id ?? null;
      setCurrentUserId(loggedUserId);
      setProfile({
        id: profileData.id,
        username: profileData.username,
        role: (profileData.role as UserRole) || "user",
        is_banned: Boolean(profileData.is_banned),
      });
      setIsOwnProfile(loggedUserId === profileData.id);

      if (loggedUserId) {
        const { data: myProf } = await supabase
          .from("profiles")
          .select("username, role, is_banned")
          .eq("id", loggedUserId)
          .maybeSingle();
        if (myProf?.username) setCurrentUsername(myProf.username);
        if (myProf?.role) setCurrentUserRole(myProf.role as UserRole);
        setCurrentUserBanned(Boolean(myProf?.is_banned));
      }

      const [
        { data: watchlistData },
        { data: commentsData },
        { data: friendshipsData },
      ] = await Promise.all([
        supabase
          .from("watchlist")
          .select("id, movie_id, movie_title, poster_path, created_at")
          .eq("user_id", profileData.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("comments")
          .select(
            "id, movie_id, movie_title, poster_path, release_year, watched_date, content, rating, created_at, user_id"
          )
          .eq("user_id", profileData.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("friendships")
          .select("id, requester_id, receiver_id, status")
          .or(
            `requester_id.eq.${profileData.id},receiver_id.eq.${profileData.id}`
          ),
      ]);

      const allFriendships = (friendshipsData || []) as FriendshipRelation[];

      if (loggedUserId && loggedUserId !== profileData.id) {
        const relation =
          allFriendships.find(
            (f) =>
              (f.requester_id === loggedUserId &&
                f.receiver_id === profileData.id) ||
              (f.requester_id === profileData.id &&
                f.receiver_id === loggedUserId)
          ) || null;
        setFriendship(relation);
      }

      const acceptedRelations = allFriendships.filter(
        (f) => f.status === "accepted"
      );
      if (acceptedRelations.length > 0) {
        const friendIds = Array.from(
          new Set(
            acceptedRelations.map((f) =>
              f.requester_id === profileData.id ? f.receiver_id : f.requester_id
            )
          )
        );

        const { data: friendProfiles } = await supabase
          .from("profiles")
          .select("id, username, role")
          .in("id", friendIds);

        const mappedFriends: PublicFriendItem[] = (friendProfiles || [])
          .filter((p: any) => p.username)
          .map((p: any) => ({
            id: p.id,
            username: p.username,
            role: (p.role as UserRole) || "user",
          }));

        setFriendsList(mappedFriends);
      } else {
        setFriendsList([]);
      }

      const loadedWatchlist = watchlistData || [];
      const rawComments = commentsData || [];
      const commentIds = rawComments.map((c: any) => c.id);

      const likesByComment: Record<string, ReviewLikeUser[]> = {};
      if (commentIds.length > 0) {
        const { data: likesData } = await supabase
          .from("comment_likes")
          .select("comment_id, user_id")
          .in("comment_id", commentIds);

        if (likesData && likesData.length > 0) {
          const likerIds = Array.from(
            new Set(likesData.map((l: any) => l.user_id))
          );
          const { data: likerProfiles } = await supabase
            .from("profiles")
            .select("id, username")
            .in("id", likerIds);

          const usernameMap: Record<string, string> = {};
          for (const p of likerProfiles || []) {
            if (p.username) usernameMap[p.id] = p.username;
          }

          for (const l of likesData) {
            if (!likesByComment[l.comment_id]) {
              likesByComment[l.comment_id] = [];
            }
            likesByComment[l.comment_id].push({
              user_id: l.user_id,
              username: usernameMap[l.user_id] || "kullanici",
            });
          }
        }
      }

      const mappedReviews: ReviewItem[] = rawComments.map((c: any) => {
        const fromWatchlist = loadedWatchlist.find(
          (w) => w.movie_id === c.movie_id
        );
        return {
          id: c.id,
          movie_id: c.movie_id,
          movie_title: c.movie_title || fromWatchlist?.movie_title || null,
          poster_path: c.poster_path || fromWatchlist?.poster_path || null,
          release_year: c.release_year || null,
          watched_date: c.watched_date || null,
          content: c.content,
          rating: c.rating,
          created_at: c.created_at,
          user_id: c.user_id,
          username: profileData.username!,
          likes: likesByComment[c.id] || [],
        };
      });

      setWatchlist(loadedWatchlist);
      setReviews(mappedReviews);
      setLoading(false);
    }

    loadUserProfile();
  }, [rawUsername]);

  const canModerateTarget =
    !currentUserBanned &&
    !isOwnProfile &&
    (currentUserRole === "admin" ||
      (currentUserRole === "moderator" && profile?.role === "user"));

  const canManageModeratorRole =
    !currentUserBanned &&
    !isOwnProfile &&
    currentUserRole === "admin" &&
    profile?.role !== "admin";

  const handleToggleLike = async (commentId: string) => {
    if (!currentUserId || currentUserBanned) return;
    const target = reviews.find((r) => r.id === commentId);
    if (!target) return;

    const alreadyLiked = target.likes.some((l) => l.user_id === currentUserId);

    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== commentId) return r;
        return {
          ...r,
          likes: alreadyLiked
            ? r.likes.filter((l) => l.user_id !== currentUserId)
            : [...r.likes, { user_id: currentUserId, username: currentUsername }],
        };
      })
    );

    if (alreadyLiked) {
      await supabase
        .from("comment_likes")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", currentUserId);
    } else {
      await supabase.from("comment_likes").insert({
        comment_id: commentId,
        user_id: currentUserId,
      });
    }
  };

  const handleDeleteReview = async (commentId: string) => {
    if (currentUserBanned) return;
    const targetReview = reviews.find((r) => r.id === commentId);
    const { error } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId);

    if (!error) {
      setReviews((prev) => prev.filter((r) => r.id !== commentId));
      await writeModerationLog({
        action_type: "delete_comment",
        target_user_id: targetReview?.user_id ?? null,
        target_comment_id: commentId,
        details: `@${profile?.username || "kullanici"} profilindeki yorum silindi`,
      });
    }
  };

  const handleToggleBan = async () => {
    if (!profile || !canModerateTarget || banActionLoading) return;

    setBanActionLoading(true);
    setActionNotice(null);
    const nextBannedState = !profile.is_banned;

    const { error } = await supabase
      .from("profiles")
      .update({ is_banned: nextBannedState })
      .eq("id", profile.id);

    if (!error) {
      setProfile({ ...profile, is_banned: nextBannedState });
      await writeModerationLog({
        action_type: nextBannedState ? "ban_user" : "unban_user",
        target_user_id: profile.id,
        details: nextBannedState
          ? `@${profile.username} hesabı askıya alındı`
          : `@${profile.username} hesabının askıya alınması kaldırıldı`,
      });
      setActionNotice(
        nextBannedState
          ? `@${profile.username} hesabı askıya alındı.`
          : `@${profile.username} hesabının askıya alınması kaldırıldı.`
      );
    } else {
      setActionNotice("İşlem sırasında bir hata oluştu.");
    }

    setBanActionLoading(false);
  };

  const handleToggleModeratorRole = async () => {
    if (!profile || !canManageModeratorRole || roleActionLoading) return;

    setRoleActionLoading(true);
    setActionNotice(null);
    const nextRole: UserRole =
      profile.role === "moderator" ? "user" : "moderator";

    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", profile.id);

    if (!error) {
      setProfile({ ...profile, role: nextRole });
      await writeModerationLog({
        action_type:
          nextRole === "moderator" ? "set_role_moderator" : "set_role_user",
        target_user_id: profile.id,
        details:
          nextRole === "moderator"
            ? `@${profile.username} moderatör yapıldı`
            : `@${profile.username} moderatörlük yetkisi alındı`,
      });
      setActionNotice(
        nextRole === "moderator"
          ? `@${profile.username} artık moderatör.`
          : `@${profile.username} normal kullanıcı rolüne döndürüldü.`
      );
    } else {
      setActionNotice("Rol güncellenirken bir hata oluştu.");
    }

    setRoleActionLoading(false);
  };

  const handleSendFriendRequest = async () => {
    if (!currentUserId || !profile || friendActionLoading || currentUserBanned)
      return;
    setFriendActionLoading(true);

    const { data, error } = await supabase
      .from("friendships")
      .insert({
        requester_id: currentUserId,
        receiver_id: profile.id,
        status: "pending",
      })
      .select("id, requester_id, receiver_id, status")
      .single();

    if (!error && data) {
      setFriendship(data as FriendshipRelation);
    }
    setFriendActionLoading(false);
  };

  const handleAcceptFriendRequest = async () => {
    if (!friendship || friendActionLoading || currentUserBanned) return;
    setFriendActionLoading(true);

    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("id", friendship.id);

    if (!error) {
      setFriendship({ ...friendship, status: "accepted" });
      if (currentUserId) {
        setFriendsList((prev) =>
          prev.some((f) => f.id === currentUserId)
            ? prev
            : [
                ...prev,
                {
                  id: currentUserId,
                  username: currentUsername,
                  role: currentUserRole,
                },
              ]
        );
      }
    }
    setFriendActionLoading(false);
  };

  const handleRemoveFriendship = async () => {
    if (!friendship || friendActionLoading || currentUserBanned) return;
    setFriendActionLoading(true);

    const wasAccepted = friendship.status === "accepted";
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("id", friendship.id);

    if (!error) {
      setFriendship(null);
      setConfirmUnfriend(false);
      if (wasAccepted && currentUserId) {
        setFriendsList((prev) => prev.filter((f) => f.id !== currentUserId));
      }
    }
    setFriendActionLoading(false);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white p-8 max-w-6xl mx-auto">
        <p className="text-neutral-400">Kullanıcı profili yükleniyor...</p>
      </main>
    );
  }

  if (notFound || !profile) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white p-8 max-w-6xl mx-auto flex flex-col items-center justify-center text-center">
        <h1 className="text-2xl font-bold mb-2">Kullanıcı bulunamadı.</h1>
        <p className="text-neutral-400 text-sm mb-6">
          Aradığın kullanıcı adı mevcut değil veya silinmiş olabilir.
        </p>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition"
        >
          Ana Sayfaya Dön
        </Link>
      </main>
    );
  }

  const ratedComments = reviews.filter((c) => typeof c.rating === "number");
  const averageGivenRating =
    ratedComments.length > 0
      ? (
          ratedComments.reduce(
            (sum, c) => sum + Math.max(0.5, Math.min(5, (c.rating || 0) / 2)),
            0
          ) / ratedComments.length
        ).toFixed(1)
      : null;

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-6 md:p-10 max-w-6xl mx-auto">
      <Link
        href="/"
        className="text-sm text-neutral-400 hover:text-white mb-6 inline-block transition-colors"
      >
        ← Ana Sayfaya Dön
      </Link>

      {/* Kullanıcı Üst Kartı */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6 md:p-8 mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-center text-2xl font-bold uppercase shrink-0">
            {profile.username.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-white">
                @{profile.username}
              </h1>

              {profile.role === "admin" && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  Admin
                </span>
              )}
              {profile.role === "moderator" && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/30">
                  Moderatör
                </span>
              )}
              {profile.is_banned && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30">
                  Askıya Alındı
                </span>
              )}

              {canModerateTarget && (
                <button
                  type="button"
                  disabled={banActionLoading}
                  onClick={handleToggleBan}
                  className={`text-xs px-3 py-1.5 rounded-lg font-semibold border transition disabled:opacity-50 cursor-pointer ${
                    profile.is_banned
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25"
                      : "bg-rose-500/15 text-rose-400 border-rose-500/30 hover:bg-rose-500/25"
                  }`}
                >
                  {banActionLoading
                    ? "İşleniyor..."
                    : profile.is_banned
                      ? "Askıyı Kaldır"
                      : "Hesabı Askıya Al"}
                </button>
              )}

              {canManageModeratorRole && (
                <button
                  type="button"
                  disabled={roleActionLoading}
                  onClick={handleToggleModeratorRole}
                  className={`text-xs px-3 py-1.5 rounded-lg font-semibold border transition disabled:opacity-50 cursor-pointer ${
                    profile.role === "moderator"
                      ? "bg-zinc-800 text-zinc-200 border-zinc-700 hover:bg-zinc-700"
                      : "bg-sky-500/15 text-sky-400 border-sky-500/30 hover:bg-sky-500/25"
                  }`}
                >
                  {roleActionLoading
                    ? "Güncelleniyor..."
                    : profile.role === "moderator"
                      ? "Moderatörlüğü Al"
                      : "Moderatör Yap"}
                </button>
              )}

              {isOwnProfile ? (
                <Link
                  href="/profile"
                  className="text-xs bg-zinc-800 hover:bg-zinc-700 text-amber-400 px-3 py-1.5 rounded-lg font-medium transition"
                >
                  Kendi Profilimi Yönet →
                </Link>
              ) : !currentUserId ? (
                <Link
                  href="/login"
                  className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-3.5 py-1.5 rounded-lg font-medium transition"
                >
                  Arkadaş Eklemek İçin Giriş Yap
                </Link>
              ) : currentUserBanned ? (
                <span className="text-xs bg-rose-500/10 text-rose-400 border border-rose-500/20 px-3 py-1.5 rounded-lg">
                  Askıya alınan hesaplar arkadaş ekleyemez
                </span>
              ) : !friendship ? (
                <button
                  type="button"
                  disabled={friendActionLoading}
                  onClick={handleSendFriendRequest}
                  className="text-xs bg-amber-500 hover:bg-amber-400 text-zinc-950 px-4 py-1.5 rounded-lg font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  {friendActionLoading ? "Gönderiliyor..." : "+ Arkadaş Ekle"}
                </button>
              ) : friendship.status === "pending" &&
                friendship.requester_id === currentUserId ? (
                <button
                  type="button"
                  disabled={friendActionLoading}
                  onClick={handleRemoveFriendship}
                  className="text-xs bg-zinc-800 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-400 border border-zinc-700 hover:border-rose-500/30 px-3.5 py-1.5 rounded-lg font-medium transition disabled:opacity-50 cursor-pointer"
                >
                  {friendActionLoading
                    ? "İptal ediliyor..."
                    : "İstek Gönderildi • İptal Et"}
                </button>
              ) : friendship.status === "pending" &&
                friendship.receiver_id === currentUserId ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={friendActionLoading}
                    onClick={handleAcceptFriendRequest}
                    className="text-xs bg-emerald-500 hover:bg-emerald-400 text-zinc-950 px-3.5 py-1.5 rounded-lg font-semibold transition disabled:opacity-50 cursor-pointer"
                  >
                    İsteği Kabul Et
                  </button>
                  <button
                    type="button"
                    disabled={friendActionLoading}
                    onClick={handleRemoveFriendship}
                    className="text-xs bg-zinc-800 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-400 px-3 py-1.5 rounded-lg font-medium transition disabled:opacity-50 cursor-pointer"
                  >
                    Reddet
                  </button>
                </div>
              ) : confirmUnfriend ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={friendActionLoading}
                    onClick={handleRemoveFriendship}
                    className="text-xs bg-rose-500/20 text-rose-400 border border-rose-500/30 px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer"
                  >
                    Çıkarmayı Onayla
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmUnfriend(false)}
                    className="text-xs text-zinc-400 hover:text-white px-2 py-1.5 cursor-pointer"
                  >
                    Vazgeç
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmUnfriend(true)}
                  className="text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-rose-500/15 hover:text-rose-400 hover:border-rose-500/30 px-3.5 py-1.5 rounded-lg font-semibold transition cursor-pointer"
                >
                  ✓ Arkadaşsınız
                </button>
              )}
            </div>
            <p className="text-sm text-zinc-400 mt-1">
              {profile.is_banned
                ? "Hesap Askıya Alındı • Ziyaretçi Görünümü"
                : "Movifolk Üyesi"}
            </p>
            {actionNotice && (
              <p className="text-xs text-amber-400 mt-1.5">{actionNotice}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-5 sm:gap-6 border-t lg:border-t-0 pt-4 lg:pt-0 border-zinc-800 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab("friends")}
            className="text-center cursor-pointer group"
          >
            <p className="text-2xl font-bold text-white group-hover:text-amber-400 transition-colors">
              {friendsList.length}
            </p>
            <p className="text-xs text-zinc-400">Arkadaş</p>
          </button>
          <div className="h-8 w-px bg-zinc-800" />
          <button
            type="button"
            onClick={() => setActiveTab("watchlist")}
            className="text-center cursor-pointer group"
          >
            <p className="text-2xl font-bold text-amber-400 group-hover:text-amber-300 transition-colors">
              {watchlist.length}
            </p>
            <p className="text-xs text-zinc-400">İzleme Listesi</p>
          </button>
          <div className="h-8 w-px bg-zinc-800" />
          <button
            type="button"
            onClick={() => setActiveTab("comments")}
            className="text-center cursor-pointer group"
          >
            <p className="text-2xl font-bold text-white group-hover:text-amber-400 transition-colors">
              {reviews.length}
            </p>
            <p className="text-xs text-zinc-400">İnceleme</p>
          </button>
          {averageGivenRating && (
            <>
              <div className="h-8 w-px bg-zinc-800" />
              <div className="text-center">
                <p className="text-2xl font-bold text-emerald-400">
                  ★ {averageGivenRating}
                </p>
                <p className="text-xs text-zinc-400">Puan Ort.</p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Sekmeler */}
      <div className="flex items-center gap-2 border-b border-zinc-800 mb-8 overflow-x-auto">
        <button
          onClick={() => setActiveTab("comments")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === "comments"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Son İncelemeleri ({reviews.length})
        </button>
        <button
          onClick={() => setActiveTab("watchlist")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === "watchlist"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          İzleme Listesi ({watchlist.length})
        </button>
        <button
          onClick={() => setActiveTab("friends")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === "friends"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Arkadaşları ({friendsList.length})
        </button>
      </div>

      {/* Son İncelemeleri */}
      {activeTab === "comments" && (
        <div className="max-w-4xl">
          {reviews.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-neutral-400 text-sm">
                @{profile.username} henüz hiçbir filme inceleme yazmamış.
              </p>
            </div>
          ) : (
            <div>
              {reviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  currentUserId={currentUserBanned ? null : currentUserId}
                  currentUserRole={currentUserBanned ? "user" : currentUserRole}
                  showAuthor={false}
                  onToggleLike={handleToggleLike}
                  onDelete={handleDeleteReview}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* İzleme Listesi */}
      {activeTab === "watchlist" && (
        <>
          {watchlist.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-neutral-400 text-sm">
                @{profile.username} henüz izleme listesine film eklememiş.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
              {watchlist.map((item) => (
                <Link
                  key={item.id}
                  href={`/movie/${item.movie_id}`}
                  className="flex flex-col gap-2.5 group"
                >
                  <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 group-hover:border-amber-500/50 transition-colors">
                    {item.poster_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w500${item.poster_path}`}
                        alt={item.movie_title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-neutral-600 text-sm p-4 text-center">
                        Afiş Yok
                      </div>
                    )}
                  </div>
                  <h2 className="font-semibold text-sm text-neutral-200 truncate group-hover:text-amber-400 transition-colors">
                    {item.movie_title}
                  </h2>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {/* Arkadaşları */}
      {activeTab === "friends" && (
        <>
          {friendsList.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-neutral-400 text-sm">
                @{profile.username} henüz kimseyle arkadaş olmamış.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {friendsList.map((friend) => (
                <Link
                  key={friend.id}
                  href={`/user/${encodeURIComponent(friend.username)}`}
                  className="bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 p-4 rounded-2xl flex items-center justify-between gap-3 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center text-base font-bold uppercase shrink-0">
                      {friend.username.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-semibold text-white truncate group-hover:text-amber-400 transition-colors">
                          @{friend.username}
                        </p>
                        {friend.role === "admin" && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">Movifolk Üyesi</p>
                    </div>
                  </div>
                  <span className="text-xs text-zinc-500 group-hover:text-amber-400 transition-colors shrink-0">
                    Profil →
                  </span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}