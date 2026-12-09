"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "../utils/supabase/client";

type UserRole = "user" | "moderator" | "admin";

interface ActivityEntry {
  id: string;
  user_id: string;
  username: string;
  role: UserRole;
  avatar_url: string | null;
  movie_id: number;
  movie_title: string;
  poster_path: string | null;
  rating: number | null;
  has_review: boolean;
  created_at: string;
}

function RoleBadge({ role }: { role: UserRole }) {
  if (role === "admin") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
        Admin
      </span>
    );
  }
  return null;
}

function MiniFiveStars({ rating }: { rating: number }) {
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
              className="w-3 h-3"
            >
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          );
        }
        if (idx === fullStars && hasHalf) {
          return (
            <span
              key={idx}
              className="text-[11px] font-extrabold leading-none px-0.5"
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

function ActivityStrip({
  title,
  items,
  expanded,
  onToggleExpand,
  emptyText,
}: {
  title: string;
  items: ActivityEntry[];
  expanded: boolean;
  onToggleExpand: () => void;
  emptyText: string;
}) {
  const visibleItems = expanded ? items : items.slice(0, 6);

  return (
    <section className="mb-10">
      <div className="flex items-center justify-between pb-2.5 mb-4 border-b border-zinc-800/90">
        <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-zinc-300">
          {title}
        </h2>

        {items.length > 6 && (
          <button
            type="button"
            onClick={onToggleExpand}
            className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <span>⚡</span>
            <span>
              {expanded ? "Daralt" : `Tüm Aktiviteler (${items.length})`}
            </span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-zinc-900/40 border border-dashed border-zinc-800 rounded-xl p-6 text-center text-sm text-zinc-400">
          {emptyText}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
          {visibleItems.map((act) => (
            <div key={act.id} className="group flex flex-col">
              <Link
                href={`/movie/${act.movie_id}`}
                className="relative aspect-[2/3] w-full rounded-md overflow-hidden bg-zinc-900 border border-zinc-800 group-hover:border-amber-400/80 transition-all shadow-md"
              >
                {act.poster_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w342${act.poster_path}`}
                    alt={act.movie_title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-2 text-center text-xs text-zinc-500">
                    {act.movie_title}
                  </div>
                )}

                <div className="absolute bottom-2 left-2 w-6 h-6 rounded-full ring-2 ring-zinc-950 bg-amber-500 text-zinc-950 flex items-center justify-center text-[10px] font-extrabold uppercase overflow-hidden shadow">
                  {act.avatar_url ? (
                    <img
                      src={act.avatar_url}
                      alt={act.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    act.username.charAt(0)
                  )}
                </div>
              </Link>

              <div className="mt-2 flex items-center gap-1.5 min-w-0">
                <Link
                  href={`/user/${encodeURIComponent(act.username)}`}
                  className="text-xs font-medium text-zinc-300 hover:text-amber-400 truncate transition-colors"
                >
                  {act.username}
                </Link>
                <RoleBadge role={act.role} />
              </div>

              <div className="mt-1 flex items-center justify-between gap-1.5 min-h-[16px]">
                <div className="flex items-center gap-1">
                  {typeof act.rating === "number" ? (
                    <MiniFiveStars rating={act.rating} />
                  ) : (
                    <span className="text-[11px] text-zinc-600">Puansız</span>
                  )}
                </div>

                {act.has_review && (
                  <Link
                    href={`/movie/${act.movie_id}`}
                    title="İnceleme yazıldı"
                    className="text-zinc-400 hover:text-amber-400 transition-colors"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="w-3.5 h-3.5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 6h16M4 12h16M4 18h10"
                      />
                    </svg>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function HomeActivityFeed() {
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState<string | null>(null);
  const [allActivities, setAllActivities] = useState<ActivityEntry[]>([]);
  const [friendActivities, setFriendActivities] = useState<ActivityEntry[]>([]);
  const [expandFriends, setExpandFriends] = useState(false);
  const [expandAll, setExpandAll] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadFeed = async () => {
      setLoading(true);

      const { data: authData } = await supabase.auth.getUser();
      const currentUid = authData.user?.id ?? null;
      if (!active) return;
      setUserId(currentUid);

      const friendIds = new Set<string>();

      if (currentUid) {
        const { data: friendshipRows } = await supabase
          .from("friendships")
          .select("requester_id, receiver_id, status")
          .or(`requester_id.eq.${currentUid},receiver_id.eq.${currentUid}`);

        for (const row of friendshipRows || []) {
          if (row.status && row.status !== "accepted") continue;
          const otherId: string =
            row.requester_id === currentUid ? row.receiver_id : row.requester_id;
          if (otherId && otherId !== currentUid) {
            friendIds.add(otherId);
          }
        }
      }

      const { data: commentsRows } = await supabase
        .from("comments")
        .select(
          "id, user_id, movie_id, movie_title, poster_path, rating, content, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(36);

      const rawComments = commentsRows || [];
      const authorIds = Array.from(
        new Set(rawComments.map((c: any) => c.user_id).filter(Boolean))
      );

      const profileMap: Record<
        string,
        { username: string; avatar_url: string | null; role: UserRole }
      > = {};

      if (authorIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, username, avatar_url, role")
          .in("id", authorIds);

        for (const p of profilesData || []) {
          profileMap[p.id] = {
            username: p.username || "kullanici",
            avatar_url: p.avatar_url || null,
            role: (p.role as UserRole) || "user",
          };
        }
      }

      const mapped: ActivityEntry[] = rawComments.map((c: any) => {
        const prof = profileMap[c.user_id];
        return {
          id: c.id,
          user_id: c.user_id,
          username: prof?.username || "kullanici",
          role: prof?.role || "user",
          avatar_url: prof?.avatar_url || null,
          movie_id: c.movie_id,
          movie_title: c.movie_title || `Film #${c.movie_id}`,
          poster_path: c.poster_path || null,
          rating: typeof c.rating === "number" ? c.rating : null,
          has_review: Boolean(c.content && c.content.trim().length > 0),
          created_at: c.created_at,
        };
      });

      if (!active) return;
      setAllActivities(mapped);
      setFriendActivities(
        currentUid ? mapped.filter((item) => friendIds.has(item.user_id)) : []
      );
      setLoading(false);
    };

    loadFeed();
    return () => {
      active = false;
    };
  }, [supabase]);

  if (loading) {
    return (
      <div className="space-y-8 my-8">
        <div className="h-52 rounded-xl bg-zinc-900/50 border border-zinc-800/70 animate-pulse" />
        <div className="h-52 rounded-xl bg-zinc-900/50 border border-zinc-800/70 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="my-8">
      {userId && (
        <ActivityStrip
          title="Arkadaşlarından Son Aktiviteler"
          items={friendActivities}
          expanded={expandFriends}
          onToggleExpand={() => setExpandFriends((prev) => !prev)}
          emptyText="Henüz arkadaşlarından son aktivite görünmüyor. Arkadaş ekledikçe burada listelenecek."
        />
      )}

      <ActivityStrip
        title="Movifolk'ta Son Aktiviteler"
        items={allActivities}
        expanded={expandAll}
        onToggleExpand={() => setExpandAll((prev) => !prev)}
        emptyText="Henüz paylaşılmış bir aktivite bulunmuyor."
      />
    </div>
  );
}