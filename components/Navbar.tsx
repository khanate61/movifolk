"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../utils/supabase/client";
import type { User } from "@supabase/supabase-js";

type UserRole = "user" | "moderator" | "admin";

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

export default function Navbar() {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>("user");
  const [isBanned, setIsBanned] = useState<boolean>(false);
  const [query, setQuery] = useState("");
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
  const [, startTransition] = useTransition();

  const searchRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const supabase = createClient();

  const loadUserRole = async (currentUser: User | null) => {
    if (!currentUser) {
      setRole("user");
      setIsBanned(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_banned")
      .eq("id", currentUser.id)
      .maybeSingle();

    setRole((profile?.role as UserRole) || "user");
    setIsBanned(Boolean(profile?.is_banned));
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      loadUserRole(data.user);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      loadUserRole(nextUser);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setResults({
            movies: data.movies || [],
            people: data.people || [],
            users: data.users || [],
          });
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setIsDropdownOpen(false);
    startTransition(() => {
      router.push(trimmed ? `/?q=${encodeURIComponent(trimmed)}` : "/");
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setRole("user");
    setIsBanned(false);
    router.push("/");
    router.refresh();
  };

  const canAccessModeration =
    Boolean(user) && !isBanned && (role === "admin" || role === "moderator");

  const totalCount =
    results.movies.length + results.people.length + results.users.length;

  return (
    <header className="sticky top-0 z-50 bg-zinc-950/90 backdrop-blur border-b border-zinc-800">
      <div className="max-w-7xl mx-auto px-4 min-h-16 py-2 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <img
            src="/icon.webp"
            alt="Movifolk"
            className="w-8 h-8 rounded-lg object-cover"
          />
          <span className="text-xl font-bold tracking-tight text-white">
            Movifolk
          </span>
        </Link>

        <div className="flex items-center gap-3 flex-1 sm:flex-initial justify-end">
          <div ref={searchRef} className="relative w-44 sm:w-60">
            <form onSubmit={handleSearchSubmit} className="relative">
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
                placeholder="Ara..."
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-amber-500 rounded-lg pl-3 pr-7 py-1.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none transition-colors"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setResults({ movies: [], people: [], users: [] });
                    setIsDropdownOpen(false);
                  }}
                  aria-label="Aramayı temizle"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              ) : (
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs pointer-events-none">
                  🔍
                </span>
              )}
            </form>

            {isDropdownOpen && query.trim().length >= 2 && (
              <div className="absolute right-0 left-0 sm:left-auto sm:w-96 mt-2 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden max-h-[75vh] flex flex-col z-50">
                <div className="flex items-center gap-1 px-2.5 py-2 border-b border-zinc-800 bg-zinc-900/60 overflow-x-auto">
                  {[
                    { id: "all", label: `Tümü (${totalCount})` },
                    { id: "movies", label: `Filmler (${results.movies.length})` },
                    {
                      id: "people",
                      label: `Oyuncular (${results.people.length})`,
                    },
                    {
                      id: "users",
                      label: `Kullanıcılar (${results.users.length})`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setActiveCategory(
                          tab.id as "all" | "movies" | "people" | "users"
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                        activeCategory === tab.id
                          ? "bg-amber-500 text-zinc-950 font-semibold"
                          : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="overflow-y-auto p-2.5 space-y-4">
                  {isSearching && totalCount === 0 ? (
                    <p className="text-center text-xs text-zinc-400 py-5">
                      Aranıyor...
                    </p>
                  ) : totalCount === 0 ? (
                    <p className="text-center text-xs text-zinc-400 py-6">
                      &ldquo;{query.trim()}&rdquo; için sonuç bulunamadı.
                    </p>
                  ) : (
                    <>
                      {(activeCategory === "all" || activeCategory === "users") &&
                        results.users.length > 0 && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold px-2 mb-1.5">
                              Kullanıcılar
                            </p>
                            <div className="space-y-1">
                              {results.users.map((u) => (
                                <Link
                                  key={u.id}
                                  href={`/user/${encodeURIComponent(u.username)}`}
                                  onClick={() => setIsDropdownOpen(false)}
                                  className="flex items-center justify-between p-2 rounded-xl hover:bg-zinc-900 transition-colors group"
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-amber-500 text-zinc-950 flex items-center justify-center text-xs font-bold uppercase shrink-0">
                                      {u.username.charAt(0)}
                                    </div>
                                    <span className="text-xs font-semibold text-zinc-100 group-hover:text-amber-400">
                                      @{u.username}
                                    </span>
                                  </div>
                                  <span className="text-[11px] text-zinc-500 group-hover:text-amber-400">
                                    Profil →
                                  </span>
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}

                      {(activeCategory === "all" ||
                        activeCategory === "people") &&
                        results.people.length > 0 && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold px-2 mb-1.5">
                              Oyuncular ve Yönetmenler
                            </p>
                            <div className="space-y-1">
                              {(activeCategory === "all"
                                ? results.people.slice(0, 3)
                                : results.people
                              ).map((person) => {
                                const knownTitles = (person.known_for || [])
                                  .map((k) => k.title || k.name)
                                  .filter(Boolean)
                                  .slice(0, 2)
                                  .join(", ");

                                return (
                                  <Link
                                    key={person.id}
                                    href={`/person/${person.id}`}
                                    onClick={() => setIsDropdownOpen(false)}
                                    className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-zinc-900 transition-colors group"
                                  >
                                    {person.profile_path ? (
                                      <img
                                        src={`https://image.tmdb.org/t/p/w185${person.profile_path}`}
                                        alt={person.name}
                                        className="w-8 h-8 rounded-full object-cover border border-zinc-800 shrink-0"
                                      />
                                    ) : (
                                      <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-400 shrink-0">
                                        {person.name.charAt(0)}
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-semibold text-zinc-100 truncate group-hover:text-amber-400">
                                        {person.name}
                                      </p>
                                      <p className="text-[11px] text-zinc-500 truncate">
                                        {knownTitles || "Sanatçı"}
                                      </p>
                                    </div>
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        )}

                      {(activeCategory === "all" ||
                        activeCategory === "movies") &&
                        results.movies.length > 0 && (
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold px-2 mb-1.5">
                              Filmler
                            </p>
                            <div className="space-y-1">
                              {(activeCategory === "all"
                                ? results.movies.slice(0, 4)
                                : results.movies
                              ).map((movie) => (
                                <Link
                                  key={movie.id}
                                  href={`/movie/${movie.id}`}
                                  onClick={() => setIsDropdownOpen(false)}
                                  className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-zinc-900 transition-colors group"
                                >
                                  {movie.poster_path ? (
                                    <img
                                      src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                                      alt={movie.title}
                                      className="w-8 h-11 rounded-md object-cover border border-zinc-800 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-8 h-11 rounded-md bg-zinc-800 flex items-center justify-center text-[10px] text-zinc-500 shrink-0">
                                      Yok
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold text-zinc-100 truncate group-hover:text-amber-400">
                                      {movie.title}
                                    </p>
                                    <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-0.5">
                                      {movie.release_date && (
                                        <span>
                                          {movie.release_date.split("-")[0]}
                                        </span>
                                      )}
                                      {movie.vote_average &&
                                      movie.vote_average > 0 ? (
                                        <span className="text-amber-400">
                                          ★ {movie.vote_average.toFixed(1)}
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {user ? (
            <>
              {canAccessModeration && (
                <Link
                  href="/admin/reports"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 transition shrink-0"
                >
                  Moderasyon
                </Link>
              )}
              <Link
                href="/profile"
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-amber-400 transition shrink-0"
              >
                <span>@{user.email?.split("@")[0]}</span>
                <span className="text-zinc-500 text-xs hidden sm:inline">
- Profilim
                </span>
              </Link>
              <button
                onClick={handleLogout}
                className="px-3.5 py-1.5 rounded-lg text-sm font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer shrink-0"
              >
                Çıkış Yap
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition shrink-0"
            >
              Giriş Yap
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}