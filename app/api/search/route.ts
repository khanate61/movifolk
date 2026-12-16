import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() || "";

  if (q.length < 2) {
    return NextResponse.json(
      { movies: [], people: [], users: [] },
      { headers: CACHE_HEADERS }
    );
  }

  const apiKey = process.env.TMDB_API_KEY;
  const baseUrl = process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3";

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const cleanUserQuery = q.replace(/[%_]/g, "");

  const [moviesRes, peopleRes, usersRes] = await Promise.all([
    apiKey
      ? fetch(
          `${baseUrl}/search/movie?api_key=${apiKey}&language=tr-TR&query=${encodeURIComponent(q)}&page=1`,
          { next: { revalidate: 300 } }
        ).catch(() => null)
      : Promise.resolve(null),
    apiKey
      ? fetch(
          `${baseUrl}/search/person?api_key=${apiKey}&language=tr-TR&query=${encodeURIComponent(q)}&page=1`,
          { next: { revalidate: 300 } }
        ).catch(() => null)
      : Promise.resolve(null),
    cleanUserQuery && supabaseUrl && supabaseAnonKey
      ? createClient(supabaseUrl, supabaseAnonKey)
          .from("profiles")
          .select("id, username")
          .not("username", "is", null)
          .ilike("username", `%${cleanUserQuery}%`)
          .limit(8)
      : Promise.resolve({ data: [] }),
  ]);

  let movies: any[] = [];
  if (moviesRes && moviesRes.ok) {
    const movieData = await moviesRes.json();
    movies = (movieData.results || []).slice(0, 10);
  }

  let people: any[] = [];
  if (peopleRes && peopleRes.ok) {
    const peopleData = await peopleRes.json();
    people = (peopleData.results || [])
      .sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 8);
  }

  const users = usersRes?.data || [];

  return NextResponse.json(
    { movies, people, users },
    { headers: CACHE_HEADERS }
  );
}