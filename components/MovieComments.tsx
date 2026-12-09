"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "../utils/supabase/client";
import ReviewCard, {
  ReviewItem,
  ReviewLikeUser,
  StarRatingInput,
  UserRole,
} from "./ReviewCard";

interface MovieCommentsProps {
  movieId: number;
  movieTitle: string;
  posterPath?: string | null;
  releaseYear?: string | null;
}

const BLOCKED_TERMS = [
  "amk",
  "aq",
  "orospu",
  "piç",
  "pic",
  "siktir",
  "sikik",
  "yarrak",
  "göt",
  "got",
  "kahpe",
  "şerefsiz",
  "serefsiz",
  "puşt",
  "pust",
  "pezevenk",
  "ibne",
  "fahişe",
  "fahise",
  "fuck",
  "shit",
  "bitch",
  "asshole",
];

const LINK_PATTERN = /(https?:\/\/|www\.|t\.me\/|discord\.gg\/)/i;

function normalizeForFilter(text: string): string {
  return text
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9\s]/g, " ");
}

function validateReviewContent(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return "Lütfen bir inceleme metni yazın.";
  }

  if (LINK_PATTERN.test(trimmed)) {
    return "İncelemelerde dış bağlantı (link) paylaşımına izin verilmemektedir.";
  }

  const normalized = normalizeForFilter(trimmed);
  const words = normalized.split(/\s+/).filter(Boolean);

  for (const word of words) {
    for (const blocked of BLOCKED_TERMS) {
      if (word === blocked || word.startsWith(blocked)) {
        return "İncelemeniz topluluk kurallarına aykırı ifadeler içeriyor. Lütfen dilinizi düzenleyin.";
      }
    }
  }

  return null;
}

export default function MovieComments({
  movieId,
  movieTitle,
  posterPath = null,
  releaseYear = null,
}: MovieCommentsProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [content, setContent] = useState("");
  const [rating, setRating] = useState<number>(8);
  const [userId, setUserId] = useState<string | null>(null);
  const [currentUsername, setCurrentUsername] = useState<string>("kullanici");
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>("user");
  const [isBanned, setIsBanned] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<
    "newest" | "popular" | "highest" | "lowest"
  >("newest");

  const supabase = useMemo(() => createClient(), []);

  const fetchCommentsAndLikes = async () => {
    const { data: commentsData } = await supabase
      .from("comments")
      .select(
        "id, movie_id, movie_title, poster_path, release_year, watched_date, content, rating, created_at, user_id, profiles(username)"
      )
      .eq("movie_id", movieId)
      .order("created_at", { ascending: false });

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

    const mapped: ReviewItem[] = rawComments.map((c: any) => {
      const authorUsername = Array.isArray(c.profiles)
        ? c.profiles[0]?.username || "kullanici"
        : c.profiles?.username || "kullanici";

      return {
        id: c.id,
        movie_id: c.movie_id,
        movie_title: c.movie_title || movieTitle,
        poster_path: c.poster_path || posterPath,
        release_year: c.release_year || releaseYear,
        watched_date: c.watched_date || c.created_at || null,
        content: c.content,
        rating: c.rating,
        created_at: c.created_at,
        user_id: c.user_id,
        username: authorUsername,
        likes: likesByComment[c.id] || [],
      };
    });

    setReviews(mapped);
    setLoading(false);
  };

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (uid) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("username, role, is_banned")
          .eq("id", uid)
          .maybeSingle();
        if (prof?.username) setCurrentUsername(prof.username);
        if (prof?.role) setCurrentUserRole(prof.role as UserRole);
        setIsBanned(Boolean(prof?.is_banned));
      }
    });
    fetchCommentsAndLikes();
  }, [movieId, supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !content.trim() || isBanned) return;

    setErrorMsg(null);
    const validationError = validateReviewContent(content);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);

    const todayStr = new Date().toISOString().split("T")[0];

    const { error } = await supabase.from("comments").insert({
      user_id: userId,
      movie_id: movieId,
      movie_title: movieTitle,
      poster_path: posterPath,
      release_year: releaseYear,
      watched_date: todayStr,
      content: content.trim(),
      rating,
    });

    if (error) {
      setErrorMsg("Yorum gönderilemedi: " + error.message);
    } else {
      setContent("");
      await fetchCommentsAndLikes();
    }

    setSubmitting(false);
  };

  const handleToggleLike = async (commentId: string) => {
    if (!userId) return;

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
            : [...r.likes, { user_id: userId, username: currentUsername }],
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

  const handleUpdate = async (
    commentId: string,
    updated: { content: string; rating: number; watched_date: string | null }
  ) => {
    if (isBanned) {
      setErrorMsg("Banlı hesaplar inceleme güncelleyemez.");
      return;
    }

    const validationError = validateReviewContent(updated.content);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setErrorMsg(null);
    const { error } = await supabase
      .from("comments")
      .update({
        content: updated.content,
        rating: updated.rating,
      })
      .eq("id", commentId);

    if (!error) {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === commentId
            ? { ...r, content: updated.content, rating: updated.rating }
            : r
        )
      );
    }
  };

  const handleDelete = async (commentId: string) => {
    const { error } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId);

    if (!error) {
      setReviews((prev) => prev.filter((r) => r.id !== commentId));
    }
  };

  const ratedReviews = reviews.filter((r) => typeof r.rating === "number");
  const averageRating =
    ratedReviews.length > 0
      ? (
          ratedReviews.reduce((sum, r) => sum + (r.rating || 0), 0) /
          ratedReviews.length
        ).toFixed(1)
      : null;

  const sortedReviews = useMemo(() => {
    const list = [...reviews];
    if (sortBy === "popular") {
      return list.sort((a, b) => b.likes.length - a.likes.length);
    }
    if (sortBy === "highest") {
      return list.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    }
    if (sortBy === "lowest") {
      return list.sort((a, b) => (a.rating ?? 99) - (b.rating ?? 99));
    }
    return list.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [reviews, sortBy]);

  return (
    <section className="mt-16 border-t border-neutral-800/80 pt-10 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-neutral-100">
            Topluluk İncelemeleri
          </h2>
          <span className="text-xs font-semibold bg-neutral-800 text-neutral-300 px-2.5 py-1 rounded-full">
            {reviews.length}
          </span>
        </div>

        <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 px-4 py-2.5 rounded-2xl self-start sm:self-auto">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center font-bold">
            ★
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-medium">
              Movifolk Puanı
            </p>
            {averageRating ? (
              <p className="text-sm font-bold text-white">
                <span className="text-amber-400">{averageRating}</span>
                <span className="text-zinc-500 font-normal">/10</span>{" "}
                <span className="text-xs font-normal text-zinc-400">
                  ({ratedReviews.length} oy)
                </span>
              </p>
            ) : (
              <p className="text-xs text-zinc-400">İlk puanı sen ver</p>
            )}
          </div>
        </div>
      </div>

      {userId ? (
        isBanned ? (
          <div className="bg-rose-500/10 p-6 rounded-2xl border border-rose-500/30 mb-10 text-center">
            <p className="text-rose-400 font-semibold mb-1">
              Hesabınız askıya alınmıştır
            </p>
            <p className="text-neutral-400 text-sm">
              Banlı olduğunuz sürece yeni inceleme paylaşamazsınız.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-zinc-900/70 p-6 rounded-2xl border border-zinc-800/90 shadow-lg mb-10"
          >
            <div className="mb-4">
              <label className="block text-xs uppercase tracking-wider text-zinc-400 font-semibold mb-2">
                Filme Puanın
              </label>
              <StarRatingInput value={rating} onChange={setRating} />
            </div>

            <div className="relative">
              <textarea
                value={content}
                onChange={(e) => {
                  setContent(e.target.value.slice(0, 1000));
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={`${movieTitle} hakkında düşüncelerini paylaş...`}
                required
                className="w-full bg-neutral-950/90 p-4 rounded-xl text-sm text-white placeholder-neutral-500 resize-none border border-neutral-800 focus:outline-none focus:border-amber-500/60 transition-colors"
                rows={3}
              />
              <span className="absolute bottom-3 right-3 text-[11px] text-neutral-600">
                {content.length}/1000
              </span>
            </div>

            {errorMsg && (
              <p className="text-rose-400 text-sm mt-2">{errorMsg}</p>
            )}

            <div className="flex items-center justify-between mt-4">
              <p className="text-xs text-neutral-500">
                İncelemen profilinde ve film sayfasında yayınlanır.
              </p>
              <button
                type="submit"
                disabled={submitting || !content.trim()}
                className="bg-amber-500 text-zinc-950 hover:bg-amber-400 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-40 cursor-pointer shadow-md shadow-amber-500/10"
              >
                {submitting ? "Paylaşılıyor..." : "İncelemeyi Paylaş"}
              </button>
            </div>
          </form>
        )
      ) : (
        <div className="bg-zinc-900/50 p-7 rounded-2xl border border-zinc-800 mb-10 text-center">
          <p className="text-neutral-200 font-medium mb-1">
            Bu filmi izledin mi?
          </p>
          <p className="text-neutral-400 text-sm mb-4">
            Puan vermek ve yorumları beğenmek için giriş yap.
          </p>
          <Link
            href="/login"
            className="inline-block bg-amber-500 text-zinc-950 hover:bg-amber-400 px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          >
            Giriş Yap
          </Link>
        </div>
      )}

      <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-1 flex-wrap gap-2">
        <span className="text-xs text-zinc-400 uppercase tracking-wider font-semibold">
          {sortBy === "popular" ? "Popüler İncelemeler" : "Son İncelemeler"}
        </span>

        {reviews.length > 1 && (
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 overflow-x-auto">
            {[
              { id: "newest", label: "En Yeni" },
              { id: "popular", label: "Popüler" },
              { id: "highest", label: "En Yüksek Puan" },
              { id: "lowest", label: "En Düşük Puan" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setSortBy(
                    tab.id as "newest" | "popular" | "highest" | "lowest"
                  )
                }
                className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  sortBy === tab.id
                    ? "bg-zinc-800 text-amber-400"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4 mt-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-zinc-900/50 border border-zinc-800/60 animate-pulse"
            />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-zinc-900/30 border border-dashed border-zinc-800 rounded-2xl p-10 mt-4 text-center">
          <p className="text-neutral-300 font-medium mb-1">
            Henüz inceleme yazılmamış
          </p>
          <p className="text-neutral-500 text-sm">
            {movieTitle} için ilk puanı ve incelemeyi sen paylaşabilirsin.
          </p>
        </div>
      ) : (
        <div>
          {sortedReviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              currentUserId={userId}
              currentUserRole={currentUserRole}
              variant="movie"
              fallbackPosterPath={posterPath}
              fallbackReleaseYear={releaseYear}
              onToggleLike={handleToggleLike}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}