"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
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

interface SearchMovie {
  id: number;
  title: string;
  poster_path: string | null;
  release_date?: string;
  vote_average?: number;
}

interface SearchPerson {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department?: string;
  known_for?: { title?: string; name?: string }[];
}

interface SearchUser {
  id: string;
  username: string;
}

interface SearchResults {
  movies: SearchMovie[];
  people: SearchPerson[];
  users: SearchUser[];
}

interface MovieFilterBarProps {
  initialQuery: string;
  initialGenre: string;
}

export default function MovieFilterBar({
  initialQuery,
  initialGenre,
}: MovieFilterBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResults>({
    movies: [],
    people: [],
    users: [],
  });
  const [activeCategory, setActiveCategory] = useState<
    "all" | "movies" | "people" | "users"
  >("all");
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Dışarı tıklandığında arama panelini kapat
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Canlı çoklu arama (Film + Oyuncu + Kullanıcı)
  useEffect(() => {
    const trimmed = query.trim();

    if (trimmed.length < 2) {
      setResults({ movies: [], people: [], users: [] });
      setIsDropdownOpen(false);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setIsDropdownOpen(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResults({
            movies: data.movies || [],
            people: data.people || [],
            users: data.users || [],
          });
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setResults({ movies: [], people: [], users: [] });
        }
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleGenreSelect = (genreId: string) => {
    setQuery("");
    setIsDropdownOpen(false);
    startTransition(() => {
      if (genreId) {
        router.push(`/?genre=${genreId}`);
      } else {
        router.push("/");
      }
    });
  };

  const handleClearSearch = () => {
    setQuery("");
    setResults({ movies: [], people: [], users: [] });
    setIsDropdownOpen(false);
    if (initialQuery) {
      startTransition(() => {
        router.push("/");
      });
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setIsDropdownOpen(false);
    startTransition(() => {
      if (trimmed) {
        router.push(`/?q=${encodeURIComponent(trimmed)}`);
      } else {
        router.push("/");
      }
    });
  };

  const totalCount =
    results.movies.length + results.people.length + results.users.length;

  return (
    <div className="mb-8 space-y-4">
      <div ref={containerRef} className="relative max-w-2xl z-30">
        <form onSubmit={handleFormSubmit} className="relative">
          <input
            type="text"
            value={query}
            onFocus={() => {
              if (query.trim().length >= 2) setIsDropdownOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveCategory("all");
            }}
            placeholder="Film, oyuncu veya @kullanıcı ara..."
            className="w-full bg-neutral-900 border border-neutral-800 focus:border-amber-500 rounded-xl pl-4 pr-24 py-3 text-sm text-white placeholder-neutral-500 focus:outline-none transition-colors"
          />

          {isSearching || isPending ? (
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
        </form>

        {/* Canlı Arama Sonuçları Paneli */}
        {isDropdownOpen && query.trim().length >= 2 && (
          <div className="absolute left-0 right-0 mt-2 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden max-h-[75vh] flex flex-col">
            {/* Kategori Sekmeleri */}
            <div className="flex items-center gap-1.5 px-3 py-2.5 border-b border-zinc-800 bg-zinc-900/60 overflow-x-auto">
              {[
                { id: "all", label: `Tümü (${totalCount})` },
                { id: "movies", label: `Filmler (${results.movies.length})` },
                { id: "people", label: `Oyuncular (${results.people.length})` },
                { id: "users", label: `Kullanıcılar (${results.users.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setActiveCategory(
                      tab.id as "all" | "movies" | "people" | "users"
                    )
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    activeCategory === tab.id
                      ? "bg-amber-500 text-zinc-950 font-semibold"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Sonuç İçeriği */}
            <div className="overflow-y-auto p-3 space-y-5">
              {isSearching && totalCount === 0 ? (
                <p className="text-center text-xs text-zinc-400 py-6">
                  Sonuçlar getiriliyor...
                </p>
              ) : totalCount === 0 ? (
                <p className="text-center text-sm text-zinc-400 py-8">
                  &ldquo;{query.trim()}&rdquo; için film, oyuncu veya kullanıcı bulunamadı.
                </p>
              ) : (
                <>
                  {/* Kullanıcı Sonuçları */}
                  {(activeCategory === "all" || activeCategory === "users") &&
                    results.users.length > 0 && (
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold px-2 mb-2">
                          Kullanıcılar
                        </p>
                        <div className="space-y-1">
                          {results.users.map((user) => (
                            <Link
                              key={user.id}
                              href={`/user/${encodeURIComponent(user.username)}`}
                              onClick={() => setIsDropdownOpen(false)}
                              className="flex items-center justify-between p-2 rounded-xl hover:bg-zinc-900 transition-colors group"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center text-sm font-bold uppercase shrink-0">
                                  {user.username.charAt(0)}
                                </div>
                                <div>
                                  <p className="text-sm font-semibold text-zinc-100 group-hover:text-amber-400 transition-colors">
                                    @{user.username}
                                  </p>
                                  <p className="text-xs text-zinc-500">
                                    Movifolk Üyesi
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs text-zinc-500 group-hover:text-amber-400 transition-colors">
                                Profili Gör →
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Oyuncu Sonuçları */}
                  {(activeCategory === "all" || activeCategory === "people") &&
                    results.people.length > 0 && (
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold px-2 mb-2">
                          Oyuncular ve Yönetmenler
                        </p>
                        <div className="space-y-1">
                          {(activeCategory === "all"
                            ? results.people.slice(0, 4)
                            : results.people
                          ).map((person) => {
                            const knownTitles = (person.known_for || [])
                              .map((k) => k.title || k.name)
                              .filter(Boolean)
                              .slice(0, 2)
                              .join(", ");