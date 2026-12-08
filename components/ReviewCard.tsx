"use client";

import { useState } from "react";
import Link from "next/link";

export interface ReviewLikeUser {
  user_id: string;
  username: string;
}

export interface ReviewItem {
  id: string;
  movie_id: number;
  movie_title: string | null;
  poster_path?: string | null;
  release_year?: string | null;
  watched_date?: string | null;
  content: string;
  rating: number | null;
  created_at: string;
  user_id: string;
  username: string;
  likes: ReviewLikeUser[];
}

export const RATING_LABELS: Record<number, string> = {
  1: "Vakit Kaybı",
  2: "Çok Zayıf",
  3: "Zayıf",
  4: "Vasat Altı",
  5: "Ortalama",
  6: "İzlenir",
  7: "İyi",
  8: "Çok İyi",
  9: "Harika",
  10: "Başyapıt",
};

export function StarRatingInput({
  value,
  onChange,
  size = "md",
}: {
  value: number;
  onChange: (score: number) => void;
  size?: "sm" | "md";
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const activeScore = hovered ?? value;
  const starSize = size === "sm" ? "w-5 h-5" : "w-6 h-6";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        className="flex items-center gap-1"
        onMouseLeave={() => setHovered(null)}
      >
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => {
          const isFilled = star <= activeScore;
          return (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHovered(star)}
              onClick={() => onChange(star)}
              aria-label={`${star} puan`}
              className={`p-0.5 transition-transform duration-150 cursor-pointer ${
                isFilled
                  ? "text-emerald-400 scale-105"
                  : "text-neutral-700 hover:text-neutral-500"
              }`}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className={starSize}>
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span className="font-bold text-emerald-400">{activeScore}/10</span>
        <span className="text-neutral-500">•</span>
        <span className="text-neutral-300 font-medium">
          {RATING_LABELS[activeScore]}
        </span>
      </div>
    </div>
  );
}

function VisualFiveStars({ rating }: { rating: number }) {
  const fiveScale = rating / 2;
  const fullStars = Math.floor(fiveScale);
  const hasHalf = fiveScale - fullStars >= 0.5;

  return (
    <div
      className="inline-flex items-center gap-0.5 text-emerald-400"
      title={`${rating}/10`}
    >
      {[0, 1, 2, 3, 4].map((idx) => {
        if (idx < fullStars) {
          return (
            <svg
              key={idx}
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          );
        }
        if (idx === fullStars && hasHalf) {
          return (
            <span
              key={idx}
              className="text-xs font-extrabold leading-none px-0.5"
            >
              ½
            </span>
          );
        }
        return null;
      })}
    </div>
  );
}

function formatTurkishShortDate(dateStr: string) {
  const parts = dateStr.split("T")[0].split("-");
  if (parts.length === 3) {
    const d = new Date(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2])
    );
    return d.toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  return new Date(dateStr).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

interface ReviewCardProps {
  review: ReviewItem;
  currentUserId: string | null;
  variant?: "profile" | "movie";
  fallbackPosterPath?: string | null;
  fallbackReleaseYear?: string | null;
  showAuthor?: boolean;
  onToggleLike: (commentId: string) => void;
  onUpdate?: (
    commentId: string,
    updated: { content: string; rating: number; watched_date: string | null }
  ) => Promise<void>;
  onDelete?: (commentId: string) => Promise<void>;
}

export default function ReviewCard({
  review,
  currentUserId,
  variant = "profile",
  fallbackPosterPath,
  fallbackReleaseYear,
  showAuthor = true,
  onToggleLike,
  onUpdate,
  onDelete,
}: ReviewCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [showLikersModal, setShowLikersModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(review.content);
  const [editRating, setEditRating] = useState(review.rating || 8);
  const [editWatchedDate, setEditWatchedDate] = useState(
    review.watched_date || ""
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const poster = review.poster_path || fallbackPosterPath || null;
  const year = review.release_year || fallbackReleaseYear || null;
  const isOwner = Boolean(currentUserId && currentUserId === review.user_id);
  const isLikedByMe = Boolean(
    currentUserId && review.likes.some((l) => l.user_id === currentUserId)
  );

  const isLongText = review.content.length > 260;
  const displayedText =
    isLongText && !expanded
      ? review.content.slice(0, 260).trimEnd() + "..."
      : review.content;

  const handleSaveEdit = async () => {
    if (!onUpdate || !editContent.trim()) return;
    setSavingEdit(true);
    await onUpdate(review.id, {
      content: editContent.trim(),
      rating: editRating,
      watched_date: editWatchedDate || null,
    });
    setSavingEdit(false);
    setIsEditing(false);
  };

  const renderOwnerActions = () => {
    if (!isOwner || isEditing || (!onUpdate && !onDelete)) return null;

    return (
      <div className="flex items-center gap-3 shrink-0">
        {onUpdate && (
          <button
            type="button"
            onClick={() => {
              setEditContent(review.content);
              setEditRating(review.rating || 8);
              setEditWatchedDate(review.watched_date || "");
              setIsEditing(true);
              setConfirmDelete(false);
            }}
            className="text-xs text-zinc-400 hover:text-amber-400 transition cursor-pointer"
          >
            Düzenle
          </button>
        )}

        {onDelete &&
          (confirmDelete ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDelete(review.id)}
                className="text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
              >
                Onayla
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="text-xs text-zinc-400 hover:text-rose-400 transition cursor-pointer"
            >
              Sil
            </button>
          ))}
      </div>
    );
  };

  const renderEditForm = () => (
    <div className="mt-3 space-y-3 bg-zinc-900/90 p-4 rounded-xl border border-zinc-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <StarRatingInput
          value={editRating}
          onChange={setEditRating}
          size="sm"
        />
        <div className="flex items-center gap-2">
          <label className="text-xs text-zinc-400">İzleme Tarihi:</label>
          <input
            type="date"
            value={editWatchedDate}
            onChange={(e) => setEditWatchedDate(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      <textarea
        value={editContent}
        onChange={(e) => setEditContent(e.target.value.slice(0, 1000))}
        rows={3}
        className="w-full bg-zinc-950 p-3 rounded-lg text-sm text-white resize-none border border-zinc-800 focus:outline-none focus:border-amber-500/60"
      />

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setIsEditing(false)}
          className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white bg-zinc-800 cursor-pointer"
        >
          İptal
        </button>
        <button
          type="button"
          disabled={savingEdit || !editContent.trim()}
          onClick={handleSaveEdit}
          className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 cursor-pointer"
        >
          {savingEdit ? "Kaydediliyor..." : "Kaydet"}
        </button>
      </div>
    </div>
  );

  const renderLikeBar = () => (
    <div className="mt-3.5 flex items-center gap-2.5 text-xs">
      {currentUserId ? (
        <button
          type="button"
          onClick={() => onToggleLike(review.id)}
          className={`inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer ${
            isLikedByMe
              ? "text-amber-400"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className={`w-4 h-4 ${
              isLikedByMe ? "text-amber-400" : "text-zinc-500"
            }`}
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          <span>{isLikedByMe ? "Beğenildi" : "İncelemeyi beğen"}</span>
        </button>
      ) : (
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-4 h-4 text-zinc-500"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          <span>İncelemeyi beğen</span>
        </Link>
      )}

      {review.likes.length > 0 ? (
        <button
          type="button"
          onClick={() => setShowLikersModal(true)}
          className="text-zinc-500 hover:text-amber-400 hover:underline transition-colors cursor-pointer"
        >
          {review.likes.length} beğeni
        </button>
      ) : (
        <span className="text-zinc-600">Henüz beğeni yok</span>
      )}
    </div>
  );

  const renderLikersModal = () =>
    showLikersModal && (
      <div
        onClick={() => setShowLikersModal(false)}
        className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-2xl"
        >
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800">
            <h3 className="text-sm font-bold text-white">
              Beğenenler ({review.likes.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowLikersModal(false)}
              className="text-xs text-zinc-400 hover:text-white px-2 py-1 rounded-lg bg-zinc-800 cursor-pointer"
            >
              Kapat
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto space-y-2">
            {review.likes.map((liker) => (
              <Link
                key={liker.user_id}
                href={`/user/${encodeURIComponent(liker.username)}`}
                onClick={() => setShowLikersModal(false)}
                className="flex items-center justify-between p-2 rounded-xl hover:bg-zinc-800/80 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center text-xs font-bold uppercase">
                    {liker.username.charAt(0)}
                  </div>
                  <span className="text-sm font-medium text-zinc-200 group-hover:text-amber-400 transition-colors">
                    @{liker.username}
                  </span>
                </div>
                <span className="text-xs text-zinc-500 group-hover:text-amber-400">
                  Profil →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );

  if (variant === "movie") {
    return (
      <>
        <article className="py-5 border-b border-zinc-800/80 last:border-b-0 flex gap-4">
          <Link
            href={`/user/${encodeURIComponent(review.username)}`}
            className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 hover:border-amber-500 text-amber-400 flex items-center justify-center text-sm font-bold uppercase shrink-0 transition-colors"
          >
            {review.username.charAt(0)}
          </Link>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap text-sm">
                <span className="text-zinc-400">
                  İnceleme:{" "}
                  <Link
                    href={`/user/${encodeURIComponent(review.username)}`}
                    className="font-bold text-zinc-100 hover:text-amber-400 transition-colors"
                  >
                    @{review.username}
                  </Link>
                </span>

                {review.rating && <VisualFiveStars rating={review.rating} />}

                {review.watched_date && (
                  <span className="text-xs text-zinc-500 ml-0.5">
                    - İzlendi {formatTurkishShortDate(review.watched_date)}
                  </span>
                )}
              </div>

              {renderOwnerActions()}
            </div>

            {isEditing ? (
              renderEditForm()
            ) : (
              <>
                <p className="mt-2.5 text-neutral-200 text-sm sm:text-[15px] leading-relaxed whitespace-pre-line">
                  {displayedText}
                  {isLongText && (
                    <button
                      type="button"
                      onClick={() => setExpanded(!expanded)}
                      className="ml-1.5 text-zinc-400 hover:text-white font-semibold text-xs cursor-pointer"
                    >
                      {expanded ? "daha az göster" : "devamını oku"}
                    </button>
                  )}
                </p>
                {renderLikeBar()}
              </>
            )}
          </div>
        </article>

        {renderLikersModal()}
      </>
    );
  }

  return (
    <>
      <article className="py-6 border-b border-zinc-800/90 last:border-b-0 flex gap-4 sm:gap-5 group">
        <Link
          href={`/movie/${review.movie_id}`}
          className="w-16 sm:w-20 aspect-[2/3] rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 group-hover:border-amber-500/40 transition-colors shrink-0 self-start shadow-md"
        >
          {poster ? (
            <img
              src={`https://image.tmdb.org/t/p/w185${poster}`}
              alt={review.movie_title || "Film Afişi"}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-500 p-1.5 text-center">
              Afiş Yok
            </div>
          )}
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-baseline gap-2 flex-wrap">
              <Link
                href={`/movie/${review.movie_id}`}
                className="text-lg sm:text-xl font-bold text-neutral-100 hover:text-amber-400 transition-colors leading-tight"
              >
                {review.movie_title || `Film #${review.movie_id}`}
              </Link>
              {year && (
                <span className="text-sm sm:text-base font-normal text-zinc-500">
                  {year}
                </span>
              )}
            </div>

            {renderOwnerActions()}
          </div>

          {!isEditing && (
            <div className="flex items-center gap-2.5 flex-wrap mt-1.5 text-xs text-zinc-400">
              {review.rating && (
                <div className="inline-flex items-center gap-1.5">
                  <VisualFiveStars rating={review.rating} />
                  <span className="text-xs font-semibold text-emerald-400/90">
                    {review.rating}/10
                  </span>
                </div>
              )}

              {review.watched_date && (
                <span className="text-zinc-400">
                  İzlendi{" "}
                  <span className="text-zinc-300 font-medium">
                    {formatTurkishShortDate(review.watched_date)}
                  </span>
                </span>
              )}

              {showAuthor && (
                <Link
                  href={`/user/${encodeURIComponent(review.username)}`}
                  className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-amber-400 font-medium transition-colors"
                >
                  <span className="w-4 h-4 rounded-full bg-amber-500 text-zinc-950 inline-flex items-center justify-center text-[10px] font-bold uppercase">
                    {review.username.charAt(0)}
                  </span>
                  @{review.username}
                </Link>
              )}
            </div>
          )}

          {isEditing ? (
            renderEditForm()
          ) : (
            <>
              <div className="mt-3">
                <p className="text-neutral-300 text-sm sm:text-[15px] leading-relaxed whitespace-pre-line">
                  {displayedText}
                  {isLongText && (
                    <button
                      type="button"
                      onClick={() => setExpanded(!expanded)}
                      className="ml-1.5 text-zinc-400 hover:text-white font-semibold text-xs cursor-pointer"
                    >
                      {expanded ? "daha az göster" : "devamını oku"}
                    </button>
                  )}
                </p>
              </div>
              {renderLikeBar()}
            </>
          )}
        </div>
      </article>

      {renderLikersModal()}
    </>
  );
}