import Link from "next/link";

export const dynamic = "force-dynamic";

async function getPersonDetails(id: string) {
  const apiKey = process.env.TMDB_API_KEY;
  const baseUrl = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";

  const res = await fetch(
    `${baseUrl}/person/${id}?api_key=${apiKey}&language=tr-TR&append_to_response=movie_credits`,
    { cache: "no-store" }
  );

  if (!res.ok) return null;
  const person = await res.json();

  // Türkçe biyografi boşsa İngilizce biyografiyi yedek olarak çek
  if (!person.biography) {
    try {
      const enRes = await fetch(
        `${baseUrl}/person/${id}?api_key=${apiKey}&language=en-US`,
        { cache: "no-store" }
      );
      if (enRes.ok) {
        const enData = await enRes.json();
        if (enData?.biography) {
          person.biography = enData.biography;
        }
      }
    } catch {
      // Hata durumunda boş bırakılır
    }
  }

  return person;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const person = await getPersonDetails(id);

  if (!person) {
    return { title: "Oyuncu Bulunamadı | Movifolk" };
  }

  return {
    title: `${person.name} | Movifolk`,
    description: person.biography?.slice(0, 160) || `${person.name} filmleri ve biyografisi`,
  };
}

function calculateAge(birthday: string, deathday?: string | null) {
  const birthDate = new Date(birthday);
  const endDate = deathday ? new Date(deathday) : new Date();
  let age = endDate.getFullYear() - birthDate.getFullYear();
  const monthDiff = endDate.getMonth() - birthDate.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && endDate.getDate() < birthDate.getDate())
  ) {
    age--;
  }
  return age;
}

export default async function PersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const person = await getPersonDetails(id);

  if (!person) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white p-8 flex flex-col items-center justify-center text-center">
        <h1 className="text-2xl font-bold mb-3">Oyuncu bulunamadı.</h1>
        <Link href="/" className="text-amber-400 hover:underline text-sm">
          Ana Sayfaya Dön
        </Link>
      </main>
    );
  }

  // Aynı filmde birden fazla rol varsa tekilleştir ve popülerliğe göre sırala
  const uniqueMoviesMap = new Map<number, any>();
  const rawCast = person.movie_credits?.cast || [];

  for (const movie of rawCast) {
    if (!movie?.id || !movie?.title) continue;
    if (!uniqueMoviesMap.has(movie.id)) {
      uniqueMoviesMap.set(movie.id, movie);
    }
  }

  const movies = Array.from(uniqueMoviesMap.values()).sort(
    (a, b) => (b.popularity || 0) - (a.popularity || 0)
  );

  const age = person.birthday
    ? calculateAge(person.birthday, person.deathday)
    : null;

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-6 md:p-12 max-w-6xl mx-auto">
      <Link
        href="/"
        className="text-sm text-neutral-400 hover:text-white mb-8 inline-block transition-colors"
      >
        ← Ana Sayfaya Dön
      </Link>

      {/* Üst Bilgi ve Biyografi */}
      <div className="flex flex-col md:flex-row gap-8 lg:gap-12 mb-14">
        <div className="w-full sm:w-64 md:w-72 shrink-0">
          {person.profile_path ? (
            <img
              src={`https://image.tmdb.org/t/p/w500${person.profile_path}`}
              alt={person.name}
              className="w-full rounded-2xl shadow-2xl object-cover border border-neutral-800"
            />
          ) : (
            <div className="w-full aspect-[2/3] rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-500 text-sm">
              Fotoğraf Yok
            </div>
          )}
        </div>

        <div className="flex-1">
          <h1 className="text-4xl md:text-5xl font-bold text-neutral-100 mb-4">
            {person.name}
          </h1>

          {/* Kişisel Bilgiler */}
          <div className="flex flex-wrap gap-3 mb-8">
            {person.birthday && (
              <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-sm">
                <span className="text-zinc-400">Doğum: </span>
                <span className="text-zinc-100 font-medium">
                  {new Date(person.birthday).toLocaleDateString("tr-TR")}
                  {age !== null && !person.deathday ? ` (${age} yaşında)` : ""}
                </span>
              </div>
            )}

            {person.deathday && (
              <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-sm">
                <span className="text-zinc-400">Vefat: </span>
                <span className="text-zinc-100 font-medium">
                  {new Date(person.deathday).toLocaleDateString("tr-TR")}
                  {age !== null ? ` (${age} yaşında)` : ""}
                </span>
              </div>
            )}

            {person.place_of_birth && (
              <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-sm">
                <span className="text-zinc-400">Doğum Yeri: </span>
                <span className="text-zinc-100 font-medium">
                  {person.place_of_birth}
                </span>
              </div>
            )}

            <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-sm">
              <span className="text-zinc-400">Film Sayısı: </span>
              <span className="text-amber-400 font-semibold">
                {movies.length}
              </span>
            </div>
          </div>

          <h2 className="text-xl font-semibold text-neutral-200 mb-3">
            Biyografi
          </h2>
          <p className="text-neutral-300 leading-relaxed whitespace-pre-line text-base">
            {person.biography || "Bu sanatçı için henüz biyografi eklenmemiş."}
          </p>
        </div>
      </div>

      {/* Oynadığı Filmler */}
      <section className="border-t border-neutral-800 pt-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-neutral-100">
            Rol Aldığı Filmler ({movies.length})
          </h2>
        </div>

        {movies.length === 0 ? (
          <p className="text-neutral-500 text-sm">
            Kayıtlı film bilgisi bulunamadı.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {movies.map((movie: any) => (
              <Link
                href={`/movie/${movie.id}`}
                key={movie.id}
                className="flex flex-col gap-2.5 group"
              >
                <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800 group-hover:border-amber-500/50 transition-colors">
                  {movie.poster_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                      alt={movie.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-600 text-xs p-4 text-center">
                      Afiş Yok
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="font-semibold text-sm text-neutral-200 truncate group-hover:text-amber-400 transition-colors">
                    {movie.title}
                  </h3>
                  {movie.character && (
                    <p className="text-xs text-neutral-400 truncate mt-0.5">
                      {movie.character}
                    </p>
                  )}
                  <div className="flex items-center gap-2 text-xs text-neutral-500 mt-1">
                    {movie.vote_average > 0 && (
                      <span className="text-amber-400">
                        ★ {movie.vote_average.toFixed(1)}
                      </span>
                    )}
                    {movie.release_date && (
                      <span>• {movie.release_date.split("-")[0]}</span>
                    )}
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