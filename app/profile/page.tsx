"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../utils/supabase/client";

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

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<"watchlist" | "comments">("watchlist");
  const [username, setUsername] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [comments, setComments] = useState<UserCommentItem[]>([]);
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

      setEmail(user.email || "");

      const [{ data: profileData }, { data: watchlistData }, { data: commentsData }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("username")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("watchlist")
            .select("id, movie_id, movie_title, poster_path, created_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("comments")
            .select("id, movie_id, movie_title, content, rating, created_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
        ]);

      setUsername(profileData?.username || user.email?.split("@")[0] || "kullanici");

      const loadedWatchlist = watchlistData || [];
      let loadedComments = commentsData || [];

      const missingIds = Array.from(
        new Set(
          loadedComments
            .filter((c) => !c.movie_title)
            .map((c) => c.movie_id)
        )
      );

      if (missingIds.length > 0) {
        const resolvedTitles: Record<number, string> = {};

        for (const id of missingIds) {
          const fromWatchlist = loadedWatchlist.find(
            (w) => w.movie_id === id
          )?.movie_title;
          if (fromWatchlist) {
            resolvedTitles[id] = fromWatchlist;
          }
        }

        const stillMissing = missingIds.filter((id) => !resolvedTitles[id]);
        if (stillMissing.length > 0) {
          try {
            const res = await fetch(
              `/api/movies/titles?ids=${stillMissing.join(",")}`
            );
            if (res.ok) {
              const json = await res.json();
              if (json?.titles) {
                Object.assign(resolvedTitles, json.titles);
              }
            }
          } catch {
            // Hata durumunda yedek başlık gösterilir
          }
        }

        if (Object.keys(resolvedTitles).length > 0) {
          loadedComments = loadedComments.map((c) =>
            !c.movie_title && resolvedTitles[c.movie_id]
              ? { ...c, movie_title: resolvedTitles[c.movie_id] }
              : c
          );

          Promise.all(
            Object.entries(resolvedTitles).map(([mId, title]) =>
              supabase
                .from("comments")
                .update({ movie_title: title })
                .eq("user_id", user.id)
                .eq("movie_id", Number(mId))
                .is("movie_title", null)
            )
          ).catch(() => {});
        }
      }

      setWatchlist(loadedWatchlist);
      setComments(loadedComments);
      setLoading(false);
    }

    loadProfileData();
  }, []);

  const handleRemoveWatchlist = async (id: string) => {
    const { error } = await supabase.from("watchlist").delete().eq("id", id);
    if (!error) {
      setWatchlist((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleDeleteComment = async (id: string) => {
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (!error) {
      setComments((prev) => prev.filter((item) => item.id !== id));
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white p-8 max-w-6xl mx-auto">
        <p className="text-neutral-400">Profil bilgilerin yükleniyor...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-6 md:p-10 max-w-6xl mx-auto">
      {/* Profil Üst Kartı */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6 md:p-8 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-center text-2xl font-bold uppercase shrink-0">
            {username.charAt(0)}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">@{username}</h1>
            <p className="text-sm text-zinc-400 mt-0.5">{email}</p>
          </div>
        </div>

        <div className="flex items-center gap-6 border-t sm:border-t-0 pt-4 sm:pt-0 border-zinc-800">
          <div className="text-center">
            <p className="text-2xl font-bold text-amber-400">{watchlist.length}</p>
            <p className="text-xs text-zinc-400">İzleme Listesi</p>
          </div>
          <div className="h-8 w-px bg-zinc-800" />
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{comments.length}</p>
            <p className="text-xs text-zinc-400">Yorum</p>
          </div>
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
          İzleme Listem ({watchlist.length})
        </button>
        <button
          onClick={() => setActiveTab("comments")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
            activeTab === "comments"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Yorumlarım ({comments.length})
        </button>
      </div>

      {/* Sekme 1: İzleme Listesi */}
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

                  <button
                    onClick={() => handleRemoveWatchlist(item.id)}
                    className="w-full py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 border border-zinc-800 hover:border-red-500/30 transition cursor-pointer"
                  >
                    Listeden Çıkar
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Sekme 2: Yorumlarım */}
      {activeTab === "comments" && (
        <>
          {comments.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <p className="text-neutral-300 text-lg mb-2">
                Henüz hiç yorum yapmamışsın.
              </p>
              <p className="text-neutral-500 text-sm">
                İzlediğin filmlerin detay sayfasına girip puan verebilir ve yorum yazabilirsin.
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

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-zinc-500">
                        {new Date(comment.created_at).toLocaleDateString("tr-TR")}
                      </span>
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="text-xs text-red-400 hover:underline cursor-pointer"
                      >
                        Sil
                      </button>
                    </div>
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