import { getTrendingMovies } from "@/lib/tmdb";
import Image from "next/image";
import Link from "next/link";
import HomeActivityFeed from "@/components/HomeActivityFeed";

export const dynamic = "force-dynamic";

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

  const res = await fetch(
    `${baseUrl}/search/movie?api_key=${apiKey}&language=tr-TR&query=${encodeURIComponent(query)}&include_adult=false`,
    { cache: "no-store" }
  );

  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

async function getMoviesByGenre(genreId: string) {
  const apiKey = process.env.TMDB_API_KEY;
  const baseUrl = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";

  const res = await fetch(
    `${baseUrl}/discover/movie?api_key=${apiKey}&language=tr-TR&sort_by=popularity.desc&with_genres=${encodeURIComponent(genreId)}&include_adult=false`,
    { cache: "no-store" }
  );

  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; genre?: string }>;
}) {
  const resolvedParams = await searchParams;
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

      <section className={showActivityFeed ? "mt-12 pt-8 border-t border-zinc-800/80" : ""}>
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
                      <span className="text-yellow-500">★</span>
                      <span>
                        {movie.vote_average ? (movie.vote_average / 2).toFixed(1) : "0.0"}/5
                      </span>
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



