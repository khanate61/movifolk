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

export default function WatchlistPage() {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function loadWatchlist() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      const { data } = await supabase
        .from("watchlist")
        .select("id, movie_id, movie_title, poster_path, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (data) {
        setItems(data);
      }
      setLoading(false);
    }

    loadWatchlist();
  }, []);

  const handleRemove = async (id: string) => {
    const { error } = await supabase.from("watchlist").delete().eq("id", id);
    if (!error) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white p-8 max-w-7xl mx-auto">
        <p className="text-neutral-400">İzleme listen yükleniyor...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-100">
            İzleme Listem
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Kaydettiğin {items.length} film bulunuyor
          </p>
        </div>
        <Link
          href="/"
          className="text-sm text-neutral-400 hover:text-white transition-colors"
        >
          ← Filmleri Keşfet
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-12 text-center">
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
            Trend Filmlere Göz At
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {items.map((item) => (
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
                onClick={() => handleRemove(item.id)}
                className="w-full py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 border border-zinc-800 hover:border-red-500/30 transition cursor-pointer"
              >
                Listeden Çıkar
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}