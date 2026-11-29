"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

const GENRES = [
  { id: "", name: "Tümü" },
  { id: "28", name: "Aksiyon" },
  { id: "12", name: "Macera" },
  { id: "16", name: "Animasyon" },
  { id: "35", name: "Komedi" },
  { id: "80", name: "Suç" },
  { id: "18", name: "Dram" },
  { id: "14", name: "Fantastik" },
  { id: "27", name: "Korku" },
  { id: "10749", name: "Romantik" },
  { id: "878", name: "Bilim Kurgu" },
  { id: "53", name: "Gerilim" },
];

interface MovieFilterBarProps {
  initialQuery: string;
  initialGenre: string;
}

export default function MovieFilterBar({
  initialQuery,
  initialGenre,
}: MovieFilterBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();
  const skipDebounceRef = useRef(false);
  const router = useRouter();

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (skipDebounceRef.current) {
      skipDebounceRef.current = false;
      return;
    }

    const trimmed = query.trim();
    if (trimmed === initialQuery) return;

    const timer = setTimeout(() => {
      startTransition(() => {
        if (trimmed) {
          router.push(`/?q=${encodeURIComponent(trimmed)}`);
        } else {
          router.push("/");
        }
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [query, initialQuery, router]);

  const handleGenreSelect = (genreId: string) => {
    if (query) {
      skipDebounceRef.current = true;
      setQuery("");
    }
    startTransition(() => {
      if (genreId) {
        router.push(`/?genre=${genreId}`);
      } else {
        router.push("/");
      }
    });
  };

  const handleClearSearch = () => {
    skipDebounceRef.current = true;
    setQuery("");
    startTransition(() => {
      router.push("/");
    });
  };

  return (
    <div className="mb-8 space-y-4">
      <div className="relative max-w-xl">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Film ara... (örn: Inception, Interstellar, Matrix)"
          className="w-full bg-neutral-900 border border-neutral-800 focus:border-amber-500 rounded-xl pl-4 pr-20 py-3 text-sm text-white placeholder-neutral-500 focus:outline-none transition-colors"
        />
        {isPending ? (
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-amber-400">
            Aranıyor...
          </span>
        ) : (
          query && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-400 hover:text-white bg-neutral-800 px-2.5 py-1 rounded-lg transition cursor-pointer"
            >
              Temizle
            </button>
          )
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {GENRES.map((genre) => {
          const isActive = !initialQuery && initialGenre === genre.id;
          return (
            <button
              key={genre.id || "all"}
              type="button"
              onClick={() => handleGenreSelect(genre.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                isActive
                  ? "bg-amber-500 text-zinc-950 font-semibold"
                  : "bg-neutral-900 text-neutral-300 hover:bg-neutral-800 border border-neutral-800"
              }`}
            >
              {genre.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}