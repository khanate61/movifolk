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

  const handleToggleLike = async (commentId: string)