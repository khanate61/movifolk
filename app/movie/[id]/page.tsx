import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import WatchlistButton from "../../../components/WatchlistButton";
import MovieComments from "../../../components/MovieComments";

export const revalidate = 86400;

async function getMovieDetails(id: string) {
  const apiKey = process.env.TMDB_API_KEY;
  const baseUrl = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";

  if (!apiKey) return null;

  const res = await fetch(
    `${baseUrl}/movie/${id}?api_key=${apiKey}&language=tr-TR&append_to_response=credits,videos`,
    { next: { revalidate: 86400 } }
  );

  if (!res.ok) return null;
  return res.json();
}

async function getMovifolkRating(movieId: string) {
  const numericId = Number(movieId);
  if (Number.isNaN(numericId)) {
    return { average: null, count: 0 };
  }

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data, error } = await supabase
      .from("comments")
      .select("rating")
      .eq("movie_id", numericId)
      .not("rating", "is", null);

    if (error || !data || data.length === 0) {
      return { average: null, count: 0 };
    }

    const validRatings = data
      .map((item) => item.rating)
      .filter((r): r is number => typeof r === "number");

    if (validRatings.length === 0) {
      return { average: null, count: 0 };
    }

    const sum = validRatings.reduce((acc, val) => acc + val, 0);
    return {
      average: (sum / validRatings.length).toFixed(1),
      count: validRatings.length,
    };
  } catch {
    return { average: null, count: 0 };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movie = await getMovieDetails(id);

  if (!movie) {
    return { title: "Film Bulunamadı" };
  }

  return {
    title: movie.title,
    description: movie.overview?.slice(0, 160),
  };
}

export default async function MoviePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [movie, movifolkRating] = await Promise.all([
    getMovieDetails(id),
    getMovifolkRating(id),
  ]);

  if (!movie) {
    return (
      <div className="min-h-screen bg-neutral-950 text-white p-8 text-center flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold">Film bulunamadı.</h1>
        <Link href="/" className="text-blue-500 hover:underline mt-4">
          Ana Sayfaya Dön
        </Link>
      </div>
    );
  }

  const trailer = movie.videos?.results?.find(
    (v: any) =>
      v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-6 md:p-12 max-w-6xl mx-auto">
      <Link
        href="/"
        className="text-sm text-neutral-400 hover:text-white mb-8 inline-block transition-colors"
      >
        ← Ana Sayfaya Dön
      </Link>

      <div className="flex flex-col md:flex-row gap-8 lg:gap-12">
        {movie.poster_path && (
          <img
            src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
            alt={movie.title}
            className="w-full md:w-72 rounded-xl shadow-2xl object-cover self-start border border-neutral-800"
          />
        )}
        <div className="flex-1">
          <h1 className="text-4xl md:text-5xl font-bold mb-3 text-neutral-100">
            {movie.title}
          </h1>

          <p className="text-neutral-400 mb-4 text-sm md:text-base">
            {movie.release_date?.split("-")[0]} •{" "}
            {movie.runtime ? `${movie.runtime} dakika` : "Süre belirtilmedi"}
          </p>

          {/* TMDB ve Movifolk Puan Rozetleri */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3.5 py-2 rounded-xl">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/20">
                TMDB
              </span>
              <span className="text-sm font-bold text-neutral-100">
                ★ {movie.vote_average ? movie.vote_average.toFixed(1) : "-"}
                <span className="text-xs font-normal text-neutral-500">
                  /10
                </span>
              </span>
            </div>

            <a
              href="#comments"
              className="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800/80 border border-amber-500/30 px-3.5 py-2 rounded-xl transition-colors"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/25">
                Movifolk
              </span>
              {movifolkRating.average ? (
                <span className="text-sm font-bold text-amber-400">
                  ★ {movifolkRating.average}
                  <span className="text-xs font-normal text-neutral-500">
                    /10
                  </span>{" "}
                  <span className="text-xs font-normal text-neutral-400">
                    ({movifolkRating.count} oy)
                  </span>
                </span>
              ) : (
                <span className="text-xs font-medium text-neutral-400">
                  Henüz puanlanmadı
                </span>
              )}
            </a>
          </div>

          <div className="mb-8">
            <WatchlistButton
              movieId={movie.id}
              movieTitle={movie.title}
              posterPath={movie.poster_path}
            />
          </div>

          <h2 className="text-xl font-semibold mb-3 text-neutral-200">Özet</h2>
          <p className="text-neutral-300 leading-relaxed mb-8 text-lg">
            {movie.overview || "Bu film için Türkçe özet henüz eklenmedi."}
          </p>

          {movie.credits?.cast?.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold mb-4 text-neutral-200">
                Öne Çıkan Oyuncular
              </h2>
              <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
                {movie.credits.cast.slice(0, 6).map((actor: any) => (
                  <Link
                    href={`/person/${actor.id}`}
                    key={actor.id}
                    className="flex-shrink-0 w-24 text-center group"
                  >
                    {actor.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w185${actor.profile_path}`}
                        alt={actor.name}
                        className="w-24 h-24 rounded-full object-cover mb-2 border border-neutral-800 group-hover:border-amber-500 transition-colors"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-neutral-800 mb-2 border border-neutral-700 group-hover:border-amber-500 transition-colors flex items-center justify-center text-neutral-500 text-xs">
                        Fotoğraf Yok
                      </div>
                    )}
                    <p className="text-sm font-medium text-neutral-200 truncate group-hover:text-amber-400 transition-colors">
                      {actor.name}
                    </p>
                    <p className="text-xs text-neutral-500 truncate">
                      {actor.character}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {trailer && (
        <div className="mt-16 border-t border-neutral-800 pt-10">
          <h2 className="text-2xl font-bold mb-6 text-neutral-200">Fragman</h2>
          <div className="aspect-video w-full max-w-4xl mx-auto rounded-xl overflow-hidden shadow-2xl border border-neutral-800">
            <iframe
              className="w-full h-full"
              src={`https://www.youtube.com/embed/${trailer.key}`}
              title="Film Fragmanı"
              allowFullScreen
            ></iframe>
          </div>
        </div>
      )}

      <div id="comments">
        <MovieComments
          movieId={movie.id}
          movieTitle={movie.title}
          posterPath={movie.poster_path}
          releaseYear={movie.release_date?.split("-")[0] || null}
        />
      </div>
    </main>
  );
}