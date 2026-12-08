"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "../../../utils/supabase/client";

interface WatchlistItem {
  id: string;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  created_at: string;
}

interface UserCommentItem {
  id: string;
  movie_id: number;
  movie_title: string | null;
  content: string;
  rating: number | null;
  created_at: string;
}

interface FriendshipRelation {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: "pending" | "accepted";
}

export default function PublicUserProfilePage() {
  const params = useParams();
  const rawUsername =
    typeof params?.username === "string"
      ? decodeURIComponent(params.username)
      : "";

  const [activeTab, setActiveTab] = useState<"watchlist" | "comments">(
    "watchlist"
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<{
    id: string;
    username: string;
  } | null>(null);
  const [isOwnProfile, setIsOwnProfile] = useState(false);

  const [friendship, setFriendship] = useState<FriendshipRelation | null>(null);
  const [friendsCount, setFriendsCount] = useState(0);
  const [friendActionLoading, setFriendActionLoading] = useState(false);
  const [confirmUnfriend, setConfirmUnfriend] = useState(false);

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [comments, setComments] = useState<UserCommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const supabase = createClient();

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
          .select("id, username")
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
      setProfile({ id: profileData.id, username: profileData.username });
      setIsOwnProfile(loggedUserId === profileData.id);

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
          .select("id, movie_id, movie_title, content, rating, created_at")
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
      setFriendsCount(
        allFriendships.filter((f) => f.status === "accepted").length
      );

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

      const loadedWatchlist = watchlistData || [];
      let loadedComments = commentsData || [];

      const missingIds = Array.from(
        new Set(
          loadedComments.filter((c) => !c.movie_title).map((c) => c.movie_id)
        )
      );

      if (missingIds.length > 0) {
        const resolvedTitles: Record<number, string> = {};
        for (const id of missingIds) {
          const fromWatchlist = loadedWatchlist.find(
            (w) => w.movie_id === id
          )?.movie_title;
          if (fromWatchlist) resolvedTitles[id] = fromWatchlist;
        }

        const stillMissing = missingIds.filter((id) => !resolvedTitles[id]);
        if (stillMissing.length > 0) {
          try {
            const res = await fetch(
              `/api/movies/titles?ids=${stillMissing.join(",")}`
            );
            if (res.ok) {
              const json = await res.json();
              if (json?.titles) Object.assign(resolvedTitles, json.titles);
            }
          } catch {
            // Hata durumunda yedek başlık kullanılır
          }
        }

        loadedComments = loadedComments.map((c) =>
          !c.movie_title && resolvedTitles[c.movie_id]
            ? { ...c, movie_title: resolvedTitles[c.movie_id] }
            : c
        );
      }

      setWatchlist(loadedWatchlist);
      setComments(loadedComments);
      setLoading(false);
    }

    loadUserProfile();
  }, [rawUsername]);

  const handleSendFriendRequest = async () => {
    if (!currentUserId || !profile || friendActionLoading) return;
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
    if (!friendship || friendActionLoading) return;
    setFriendActionLoading(true);

    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("id", friendship.id);

    if (!error) {
      setFriendship({ ...friendship, status: "accepted" });
      setFriendsCount((prev) => prev + 1);
    }
    setFriendActionLoading(false);
  };

  const handleRemoveFriendship = async () => {
    if (!friendship || friendActionLoading) return;
    setFriendActionLoading(true);

    const wasAccepted = friendship.status === "accepted";
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("id", friendship.id);

    if (!error) {
      setFriendship(null);
      setConfirmUnfriend(false);
      if (wasAccepted) {
        setFriendsCount((prev) => Math.max(0, prev - 1));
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

  const ratedComments = comments.filter((c) => typeof c.rating === "number");
  const averageGivenRating =
    ratedComments.length > 0
      ? (
          ratedComments.reduce((sum, c) => sum + (c.rating || 0), 0) /
          ratedComments.length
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
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-white">
                @{profile.username}
              </h1>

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
            <p className="text-sm text-zinc-400 mt-1">Movifolk Üyesi</p>
          </div>
        </div>

        <div className="flex items-center gap-5 sm:gap-6 border-t lg:border-t-0 pt-4 lg:pt-0 border-zinc-800 flex-wrap">
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{friendsCount}</p>
            <p className="text-xs text-zinc-400">Arkadaş</p>
          </div>
          <div className="h-8 w-px bg-zinc-800" />
          <div className="text-center">
            <p className="text-2xl font-bold text-amber-400">
              {watchlist.length}
            </p>
            <p className="text-xs text-zinc-400">İzleme Listesi</p>
          </div>
          <div className="h-8 w-px bg-zinc-800" />
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{comments.length}</p>
            <p className="text-xs text-zinc-400">Yorum</p>
          </div>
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
      <div className="flex items-center gap-2 border-b border-zinc-800 mb-8">
        <button
          onClick={() => setActiveTab("watchlist")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
            activeTab === "watchlist"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          İzleme Listesi ({watchlist.length})
        </button>
        <button
          onClick={() => setActiveTab("comments")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
            activeTab === "comments"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Yorumları ({comments.length})
        </button>
      </div>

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

      {/* Yorumları */}
      {activeTab === "comments" && (
        <>
          {comments.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-neutral-400 text-sm">
                @{profile.username} henüz hiçbir filme yorum yapmamış.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="bg-zinc-900/70 p-5 rounded-xl border border-zinc-800"
                >
                  <div className="flex items-center justify-between gap-4 mb-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Link
                        href={`/movie/${comment.movie_id}`}
                        className="text-sm font-semibold text-amber-400 hover:underline"
                      >
                        {comment.movie_title || `Film #${comment.movie_id}`} →
                      </Link>
                      {comment.rating && (
                        <span className="text-xs font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                          ★ {comment.rating}/10
                        </span>
                      )}
                    </div>

                    <span className="text-xs text-zinc-500 shrink-0">
                      {new Date(comment.created_at).toLocaleDateString("tr-TR")}
                    </span>
                  </div>

                  <p className="text-zinc-300 text-sm leading-relaxed whitespace-pre-line">
                    {comment.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}