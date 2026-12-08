"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "../utils/supabase/client";
import ReviewCard, {
  ReviewItem,
  ReviewLikeUser,
  StarRatingInput,
} from "./ReviewCard";

interface MovieCommentsProps {
  movieId: number;
  movieTitle: string;
  posterPath?: string | null;
  releaseYear?: string | null;
}

export default function MovieComments({
  movieId,
  movieTitle,
  posterPath = null,
  releaseYear = null,
}: MovieCommentsProps) {
  const todayStr = new Date().toISOString().split("T")[0];

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [content, setContent] = useState("");
  const [rating, setRating] = useState<number>(8);
  const [watchedDate, setWatchedDate] = useState<string>(todayStr);
  const [userId, setUserId] = useState<string | null>(null);
  const [currentUsername, setCurrentUsername] = useState<string>("kullanici");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<
    "newest" | "popular" | "highest" | "lowest"
  >("newest");

  const supabase = createClient();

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
        watched_date: c.watched_date || null,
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
          .select("username")
          .eq("id", uid)
          .maybeSingle();
        if (prof?.username) setCurrentUsername(prof.username);
      }
    });
    fetchCommentsAndLikes();
  }, [movieId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !content.trim()) return;

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.from("comments").insert({
      user_id: userId,
      movie_id: movieId,
      movie_title: movieTitle,
      poster_path: posterPath,
      release_year: releaseYear,
      watched_date: watchedDate || null,
      content: content.trim(),
      rating,
    });

    if (error) {
      setErrorMsg("Yorum gönderilemedi: " + error.message);
    } else {
      setContent("");
      setWatchedDate(todayStr);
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
      {/* Üst Başlık ve Movifolk Puan Kartı */}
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

      {/* Yorum Yazma Alanı */}
      {userId ? (
        <form
          onSubmit={handleSubmit}
          className="bg-zinc-900/70 p-6 rounded-2xl border border-zinc-800/90 shadow-lg mb-10"
        >
          <div className