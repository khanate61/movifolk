import { getTrendingMovies } from "@/lib/tmdb";
import Image from "next/image";
import Link from "next/link";
import HomeActivityFeed from "@/components/HomeActivityFeed";
import { redirect } from "next/navigation";

export const revalidate = 3600;

const GENRE_NAMES: Record<string, string> = {
  "28": "Aksiyon",
  "12": "Macera",
  "16": "Animasyon",
  "35": "Komedi",
  "80": "Suç",
  "18": "Dram",
  "14": "Fantastik",
  "27": "Korku",
  "10749": "Romantik",
  "878": "Bilim Kurgu",
  "53": "Gerilim",
};

async function searchMovies(query: string) {
  const apiKey = process.env.TMDB_API_KEY;
  const baseUrl = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";

  if (!apiKey) return [];

  const res = await fetch(
    `${baseUrl}/search/movie?api_key=${apiKey}&language=tr-TR&query=${encodeURIComponent(query)}&include_adult=false`,
    { next: { revalidate: 3600 } }
  );

  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

async function getMoviesByGenre(genreId: string) {
  const apiKey = process.env.TMDB_API_KEY;
  const baseUrl = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";

  if (!apiKey) return [];

  const res = await fetch(
    `${baseUrl}/discover/movie?api_key=${apiKey}&language=tr-TR&sort_by=popularity.desc&with_genres=${encodeURIComponent(genreId)}&include_adult=false`,
    { next: { revalidate: 3600 } }
  );

  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

function StarRatingDisplay({ voteAverage }: { voteAverage?: number | null }) {
  const rawFive =
    typeof voteAverage === "number" && !Number.isNaN(voteAverage)
      ? Math.max(0, Math.min(5, voteAverage / 2))
      : 0;
  const roundedHalf = Math.round(rawFive * 2) / 2;
  const fullStars = Math.floor(roundedHalf);
  const hasHalf = roundedHalf - fullStars >= 0.5;

  return (
    <span
      className="inline-flex items-center gap-0.5 text-emerald-400"
      title={`${roundedHalf.toFixed(1)}/5`}
    >
      {Array.from({ length: fullStars }).map((_, idx) => (
        <svg
          key={idx}
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-3.5 h-3.5"
        >
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ))}
      {hasHalf && (
        <span className="text-xs font-extrabold leading-none px-0.5">½</span>
      )}
      {fullStars === 0 && !hasHalf && (
        <span className="text-xs text-neutral-600">—</span>
      )}
    </span>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; genre?: string; code?: string }>;
}) {
  const resolvedParams = await searchParams;
  const code = resolvedParams?.code?.trim();
  if (code) {
    redirect(`/auth/callback?code=${encodeURIComponent(code)}`);
  }

  const query = resolvedParams?.q?.trim() || "";
  const genre = resolvedParams?.genre?.trim() || "";

  let movies: any[] = [];
  let trendingHeading = "Gündemdeki Filmler";

  if (query) {
    movies = await searchMovies(query);
    trendingHeading = `"${query}" için arama sonuçları`;
  } else if (genre) {
    movies = await getMoviesByGenre(genre);
    trendingHeading = `${GENRE_NAMES[genre] || "Kategori"} Filmleri`;
  } else {
    movies = await getTrendingMovies();
  }

  const showActivityFeed = !query && !genre;

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-6 md:p-8 max-w-7xl mx-auto">
      {showActivityFeed && <HomeActivityFeed />}

      <section
        className={
          showActivityFeed ? "mt-12 pt-8 border-t border-zinc-800/80" : ""
        }
      >
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <h1 className="text-2xl md:text-3xl font-bold text-neutral-100">
            {trendingHeading}
          </h1>

          {(query || genre) && (
            <Link
              href="/"
              className="text-xs font-medium text-amber-400 hover:underline"
            >
              Ana sayfaya dön →
            </Link>
          )}
        </div>

        {movies.length === 0 ? (
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-12 text-center">
            <p className="text-neutral-300 text-lg mb-2">
              Aradığın kriterlere uygun film bulunamadı.
            </p>
            <p className="text-neutral-500 text-sm">
              Farklı bir film adı deneyerek tekrar arayabilirsin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {movies.map((movie: any) => (
              <Link href={`/movie/${movie.id}`} key={movie.id}>
                <div className="flex flex-col gap-3 group cursor-pointer">
                  <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800">
                    {movie.poster_path ? (
                      <Image
                        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                        alt={movie.title}
                        fill
                        sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-neutral-600 text-sm p-4 text-center">
                        Afiş Yok
                      </div>
                    )}
                  </div>
                  <div>
                    <h2 className="font-semibold text-neutral-200 truncate group-hover:text-amber-400 transition-colors">
                      {movie.title}
                    </h2>
                    <div className="flex items-center gap-2 text-sm text-neutral-500 mt-1">
                      <StarRatingDisplay voteAverage={movie.vote_average} />
                      {movie.release_date && (
                        <span>• {movie.release_date.split("-")[0]}</span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}