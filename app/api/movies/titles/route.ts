import { NextRequest, NextResponse } from "next/server";

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400",
};

export async function GET(request: NextRequest) {
  const idsParam = request.nextUrl.searchParams.get("ids");
  if (!idsParam) {
    return NextResponse.json({ titles: {} }, { headers: CACHE_HEADERS });
  }

  const ids = Array.from(
    new Set(
      idsParam
        .split(",")
        .map((id) => Number(id.trim()))
        .filter((id) => Number.isInteger(id) && id > 0)
    )
  ).slice(0, 50);

  if (ids.length === 0) {
    return NextResponse.json({ titles: {} }, { headers: CACHE_HEADERS });
  }

  const apiKey = process.env.TMDB_API_KEY;
  const baseUrl = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";

  if (!apiKey) {
    return NextResponse.json({ titles: {} }, { headers: CACHE_HEADERS });
  }

  const titles: Record<number, string> = {};

  await Promise.all(
    ids.map(async (id) => {
      try {
        const res = await fetch(
          `${baseUrl}/movie/${id}?api_key=${apiKey}&language=tr-TR`,
          { next: { revalidate: 86400 } }
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.title) {
            titles[id] = data.title;
          }
        }
      } catch {
        // Hata durumunda ilgili film kimliği atlanır
      }
    })
  );

  return NextResponse.json({ titles }, { headers: CACHE_HEADERS });
}