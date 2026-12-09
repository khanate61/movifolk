"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../utils/supabase/client";
import ReviewCard, {
  ReviewItem,
  ReviewLikeUser,
} from "../../components/ReviewCard";

interface WatchlistItem {
  id: string;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  created_at: string;
}

interface FriendshipItem {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: "pending" | "accepted";
  created_at: string;
  other_user_id: string;
  other_username: string;
}

type UserRole = "user" | "moderator" | "admin";

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<
    "comments" | "watchlist" | "friends"
  >("comments");
  const [userId, setUserId] = useState<string>("");
  const [username, setUsername] = useState<string>("");
  const [role, setRole] = useState<UserRole>("user");
  const [isBanned, setIsBanned] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [friendships, setFriendships] = useState<FriendshipItem[]>([]);
  const [loading, setLoading] = useState(true);

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function loadProfileData() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUserId(user.id);
      setEmail(user.email || "");

      const [
        { data: profileData },
        { data: watchlistData },
        { data: commentsData },
        { data: friendshipsData },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("username, role, is_banned")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("watchlist")
          .select("id, movie_id, movie_title, poster_path, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("comments")
          .select(
            "id, movie_id, movie_title, poster_path, release_year, watched_date, content, rating, created_at, user_id"
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("friendships")
          .select("id, requester_id, receiver_id, status, created_at")
          .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order("created_at", { ascending: false }),
      ]);

      const resolvedUsername =
        profileData?.username || user.email?.split("@")[0] || "kullanici";
      setUsername(resolvedUsername);
      setRole((profileData?.role as UserRole) || "user");
      setIsBanned(Boolean(profileData?.is_banned));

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
          username: resolvedUsername,
          likes: likesByComment[c.id] || [],
        };
      });

      const rawFriendships = friendshipsData || [];
      if (rawFriendships.length > 0) {
        const otherUserIds = Array.from(
          new Set(
            rawFriendships.map((f) =>
              f.requester_id === user.id ? f.receiver_id : f.requester_id
            )
          )
        );

        const { data: otherProfiles } = await supabase
          .from("profiles")
          .select("id, username")
          .in("id", otherUserIds);

        const usernameMap: Record<string, string> = {};
        for (const p of otherProfiles || []) {
          if (p.username) usernameMap[p.id] = p.username;
        }

        const enrichedFriendships: FriendshipItem[] = rawFriendships.map(
          (f) => {
            const otherId =
              f.requester_id === user.id ? f.receiver_id : f.requester_id;
            return {
              id: f.id,
              requester_id: f.requester_id,
              receiver_id: f.receiver_id,
              status: f.status as "pending" | "accepted",
              created_at: f.created_at,
              other_user_id: otherId,
              other_username: usernameMap[otherId] || "kullanici",
            };
          }
        );

        setFriendships(enrichedFriendships);
      }

      setWatchlist(loadedWatchlist);
      setReviews(mappedReviews);
      setLoading(false);
    }

    loadProfileData();
  }, []);

  const handleRemoveWatchlist = async (id: string) => {
    if (isBanned) return;
    const { error } = await supabase.from("watchlist").delete().eq("id", id);
    if (!error) {
      setWatchlist((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleToggleLike = async (commentId: string) => {
    if (!userId || isBanned) return;
    const target = reviews.find((r) => r.id === commentId);
    if (!target) return;

    const alreadyLiked = target.likes.some((l) => l.user_id === userId);

    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== commentId) return r;
        return {
          ...r,
          likes: alreadyLiked
            ? r.likes.filter((l) => l.user_id !== userId)
            : [...r.likes, { user_id: userId, username }],
        };
      })
    );

    if (alreadyLiked) {
      await supabase
        .from("comment_likes")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", userId);
    } else {
      await supabase.from("comment_likes").insert({
        comment_id: commentId,
        user_id: userId,
      });
    }
  };

  const handleUpdateReview = async (
    commentId: string,
    updated: { content: string; rating: number; watched_date: string | null }
  ) => {
    if (isBanned) return;
    const { error } = await supabase
      .from("comments")
      .update(updated)
      .eq("id", commentId);

    if (!error) {
      setReviews((prev) =>
        prev.map((r) => (r.id === commentId ? { ...r, ...updated } : r))
      );
    }
  };

  const handleDeleteReview = async (id: string) => {
    if (isBanned) return;
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (!error) {
      setReviews((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleAcceptFriend = async (id: string) => {
    if (isBanned) return;
    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("id", id);

    if (!error) {
      setFriendships((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: "accepted" } : f))
      );
    }
  };

  const handleDeleteFriendship = async (id: string) => {
    if (isBanned) return;
    const { error } = await supabase.from("friendships").delete().eq("id", id);
    if (!error) {
      setFriendships((prev) => prev.filter((f) => f.id !== id));
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white p-8 max-w-6xl mx-auto">
        <p className="text-neutral-400">Profil bilgilerin yükleniyor...</p>
      </main>
    );
  }

  const acceptedFriends = friendships.filter((f) => f.status === "accepted");
  const incomingRequests = friendships.filter(
    (f) => f.status === "pending" && f.receiver_id === userId
  );
  const sentRequests = friendships.filter(
    (f) => f.status === "pending" && f.requester_id === userId
  );

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-6 md:p-10 max-w-6xl mx-auto">
      {isBanned && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 mb-6">
          <p className="text-sm font-semibold text-rose-400">
            Hesabınız Askıya Alındı
          </p>
          <p className="text-xs text-zinc-300 mt-0.5">
            Hesabınız silinmedi ancak kurallar gereği ziyaretçi moduna
            alındınız; içerik ekleme, düzenleme, beğeni, liste ve arkadaşlık
            işlemleri kapalıdır.
          </p>
        </div>
      )}

      {/* Profil Üst Kartı */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6 md:p-8 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-center text-2xl font-bold uppercase shrink-0">
            {username.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-white">@{username}</h1>
              {role === "admin" && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  Admin
                </span>
              )}
              {role === "moderator" && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-sky-500/15 text-sky-400 border border-sky-500/30">
                  Moderatör
                </span>
              )}
              {isBanned && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-rose-500/15 text-rose-400 border border-rose-500/30">
                  Askıya Alındı
                </span>
              )}
            </div>
            <p className="text-sm text-zinc-400 mt-0.5">{email}</p>
          </div>
        </div>

        <div className="flex items-center gap-6 border-t sm:border-t-0 pt-4 sm:pt-0 border-zinc-800">
          <button
            type="button"
            onClick={() => setActiveTab("friends")}
            className="text-center cursor-pointer group"
          >
            <p className="text-2xl font-bold text-white group-hover:text-amber-400 transition-colors">
              {acceptedFriends.length}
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
          Son İncelemelerim ({reviews.length})
        </button>
        <button
          onClick={() => setActiveTab("watchlist")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
            activeTab === "watchlist"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          İzleme Listem ({watchlist.length})
        </button>
        <button
          onClick={() => setActiveTab("friends")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition flex items-center gap-2 cursor-pointer ${
            activeTab === "friends"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <span>Arkadaşlarım ({acceptedFriends.length})</span>
          {!isBanned && incomingRequests.length > 0 && (
            <span className="text-[11px] font-bold bg-amber-500 text-zinc-950 px-2 py-0.5 rounded-full">
              +{incomingRequests.length}
            </span>
          )}
        </button>
      </div>

      {/* Sekme 1: Son İncelemelerim */}
      {activeTab === "comments" && (
        <div className="max-w-4xl">
          {reviews.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-neutral-300 text-lg mb-2">
                Henüz hiç inceleme yazmamışsın.
              </p>
              <p className="text-neutral-500 text-sm">
                İzlediğin filmlerin detay sayfasına girip puan vererek inceleme yazabilirsin.
              </p>
            </div>
          ) : (
            <div>
              {reviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  currentUserId={isBanned ? null : userId}
                  currentUserRole={isBanned ? "user" : role}
                  showAuthor={false}
                  onToggleLike={handleToggleLike}
                  onUpdate={handleUpdateReview}
                  onDelete={handleDeleteReview}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sekme 2: İzleme Listesi */}
      {activeTab === "watchlist" && (
        <>
          {watchlist.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-neutral-300 text-lg mb-2">
                İzleme listen henüz boş.
              </p>
              <p className="text-neutral-500 text-sm mb-6">
                Daha sonra izlemek istediğin filmleri detay sayfalarından listene ekleyebilirsin.
              </p>
              <Link
                href="/"
                className="inline-block px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition"
              >
                Filmleri Keşfet
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
              {watchlist.map((item) => (
                <div key={item.id} className="flex flex-col gap-3 group">
                  <Link href={`/movie/${item.movie_id}`}>
                    <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800">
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
                    <h2 className="font-semibold text-neutral-200 truncate mt-3 group-hover:text-amber-400 transition-colors">
                      {item.movie_title}
                    </h2>
                  </Link>

                  {!isBanned && (
                    <button
                      onClick={() => handleRemoveWatchlist(item.id)}
                      className="w-full py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 border border-zinc-800 hover:border-red-500/30 transition cursor-pointer"
                    >
                      Listeden Çıkar
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Sekme 3: Arkadaşlarım */}
      {activeTab === "friends" && (
        <div className="space-y-8">
          {!isBanned && incomingRequests.length > 0 && (
            <div>
              <h2 className="text-sm uppercase tracking-wider text-amber-400 font-semibold mb-3">
                Gelen Arkadaşlık İstekleri ({incomingRequests.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-zinc-900/80 border border-amber-500/30 p-4 rounded-2xl flex items-center justify-between gap-4"
                  >
                    <Link
                      href={`/user/${encodeURIComponent(req.other_username)}`}
                      className="flex items-center gap-3 group min-w-0"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center text-base font-bold uppercase shrink-0">
                        {req.other_username.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate group-hover:text-amber-400 transition-colors">
                          @{req.other_username}
                        </p>
                        <p className="text-xs text-zinc-400">
                          Sana arkadaşlık isteği gönderdi
                        </p>
                      </div>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAcceptFriend(req.id)}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition cursor-pointer"
                      >
                        Kabul Et
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFriendship(req.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-400 transition cursor-pointer"
                      >
                        Reddet
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm uppercase tracking-wider text-zinc-400 font-semibold">
                Arkadaşlarım ({acceptedFriends.length})
              </h2>
              <Link
                href="/"
                className="text-xs text-amber-400 hover:underline"
              >
                Ana Sayfadan Kullanıcı Ara →
              </Link>
            </div>

            {acceptedFriends.length === 0 ? (
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
                <p className="text-neutral-300 text-lg mb-2">
                  Henüz arkadaşın bulunmuyor.
                </p>
                <p className="text-neutral-500 text-sm mb-6">
                  Üstteki arama kutusundan kullanıcıları arayıp profillerinden arkadaşlık isteği gönderebilirsin.
                </p>
                <Link
                  href="/"
                  className="inline-block px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition"
                >
                  Kullanıcı Ara
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {acceptedFriends.map((friend) => (
                  <div
                    key={friend.id}
                    className="bg-zinc-900/70 border border-zinc-800 p-4 rounded-2xl flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/user/${encodeURIComponent(
                        friend.other_username
                      )}`}
                      className="flex items-center gap-3 group min-w-0"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center text-base font-bold uppercase shrink-0">
                        {friend.other_username.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate group-hover:text-amber-400 transition-colors">
                          @{friend.other_username}
                        </p>
                        <p className="text-xs text-zinc-500">Profili Gör →</p>
                      </div>
                    </Link>

                    {!isBanned && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFriendship(friend.id)}
                        className="text-xs text-zinc-500 hover:text-rose-400 px-2.5 py-1 rounded-lg hover:bg-rose-500/10 transition shrink-0 cursor-pointer"
                      >
                        Çıkar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {!isBanned && sentRequests.length > 0 && (
            <div>
              <h2 className="text-sm uppercase tracking-wider text-zinc-500 font-semibold mb-3">
                Gönderilen İstekler ({sentRequests.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-zinc-900/40 border border-zinc-800/80 p-4 rounded-2xl flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/user/${encodeURIComponent(req.other_username)}`}
                      className="flex items-center gap-3 group min-w-0"
                    >
                      <div className="w-10 h-10 rounded-xl bg-zinc-800 text-zinc-300 flex items-center justify-center text-sm font-bold uppercase shrink-0">
                        {req.other_username.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-zinc-200 truncate group-hover:text-amber-400 transition-colors">
                          @{req.other_username}
                        </p>
                        <p className="text-xs text-zinc-500">Onay bekleniyor</p>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleDeleteFriendship(req.id)}
                      className="text-xs text-zinc-400 hover:text-rose-400 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 transition shrink-0 cursor-pointer"
                    >
                      İptal Et
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}