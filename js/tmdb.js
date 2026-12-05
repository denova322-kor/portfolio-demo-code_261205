/**
 * TMDB에서 포스터와 히어로 배너 이미지를 가져온다.
 * 제목·평점·장르 같은 화면 데이터는 바꾸지 않는다.
 */

const API_KEY = "c42d740aef907bf7afc350b00d2fffa3";
const API_BASE = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p";

/** 포스터 파일 경로를 TMDB 이미지 주소로 바꾼다. */
export function tmdbImage(path, size) {
  if (!path || typeof path !== "string" || !path.startsWith("/")) return null;
  return `${IMAGE_BASE}/${size}${path}`;
}

/** 제목 비교용으로 기호와 공백을 정리한다. */
function normalizeTitle(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9가-힣]+/gi, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function releaseYear(result) {
  const year = Number(String(result?.release_date ?? "").slice(0, 4));
  return Number.isFinite(year) && year > 0 ? year : null;
}

/** 인터스텔라 변형 카드는 같은 본편 포스터를 쓴다. */
function searchQuery(movie) {
  if (String(movie?.id ?? "").startsWith("interstellar")) return "Interstellar";
  return movie?.titleEn || movie?.title || "";
}

function scoreResult(movie, result) {
  const query = normalizeTitle(searchQuery(movie));
  const names = [result?.title, result?.original_title].map(normalizeTitle);
  const exact = names.some((name) => name === query);
  const yearMatch = releaseYear(result) === Number(movie?.releaseYear);
  let score = 0;
  if (exact) score += 10;
  if (yearMatch) score += 6;
  if (result?.poster_path) score += 2;
  if (names.some((name) => name.startsWith(query) || query.startsWith(name))) score += 1;
  score += Math.min(Number(result?.popularity) || 0, 40) / 40;
  return { result, score, exact, yearMatch };
}

/** 검색 결과에서 제목과 개봉연도가 맞는 작품을 고른다. */
function pickResult(movie, results) {
  const ranked = (results ?? [])
    .map((result) => scoreResult(movie, result))
    .sort((left, right) => right.score - left.score);
  return (
    ranked.find((item) => item.exact && item.yearMatch && item.result.poster_path)?.result ??
    ranked.find((item) => item.exact && item.yearMatch)?.result ??
    ranked.find((item) => item.yearMatch && item.result.poster_path)?.result ??
    null
  );
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (response.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const retry = await fetch(url);
    if (!retry.ok) throw new Error(`TMDB ${retry.status}`);
    return retry.json();
  }
  if (!response.ok) throw new Error(`TMDB ${response.status}`);
  return response.json();
}

async function searchMovies(query, year) {
  const params = new URLSearchParams({
    api_key: API_KEY,
    query,
    language: "en-US",
    include_adult: "false",
  });
  if (year) params.set("year", String(year));
  const data = await fetchJson(`${API_BASE}/search/movie?${params}`);
  return data.results ?? [];
}

/** 카탈로그 영화의 poster 필드에 포스터 주소를 채운다. */
export async function loadPosters(movies) {
  const cache = new Map();
  const queue = [...movies];
  const workers = Array.from({ length: Math.min(5, queue.length) }, async () => {
    while (queue.length > 0) {
      const movie = queue.shift();
      if (!movie || movie.poster) continue;
      const key = `${searchQuery(movie)}|${movie.releaseYear}`;
      if (!cache.has(key)) {
        try {
          const results = await searchMovies(searchQuery(movie), movie.releaseYear);
          const match = pickResult(movie, results);
          cache.set(key, tmdbImage(match?.poster_path, "w500"));
        } catch {
          cache.set(key, null);
        }
      }
      const poster = cache.get(key);
      if (poster) movie.poster = poster;
    }
  });
  await Promise.all(workers);
}

/** 히어로에 쓰는 오디세이(2026) 배너 이미지를 찾는다. */
export async function loadHeroImage() {
  const results = await searchMovies("The Odyssey", 2026);
  const match = results.find((result) => {
    const title = normalizeTitle(result.title);
    const original = normalizeTitle(result.original_title);
    return releaseYear(result) === 2026 && (title === "the odyssey" || original === "the odyssey") && result.backdrop_path;
  });
  if (!match) return null;
  return {
    image: tmdbImage(match.backdrop_path, "w1280"),
    title: match.title || "The Odyssey",
  };
}
