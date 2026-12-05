/** 검색어의 앞뒤 공백을 제거하고 영문은 소문자로 맞춘다. */
export function normalizeQuery(value) {
  return String(value ?? "").trim().toLowerCase();
}

/** 제목 또는 영문 제목에 검색어가 포함되면 일치로 본다. 빈 검색어는 전체를 통과시킨다. */
export function matchTitle(movie, query) {
  const normalized = normalizeQuery(query);
  if (!normalized) return true;

  const title = String(movie?.title ?? "").toLowerCase();
  const titleEn = String(movie?.titleEn ?? "").toLowerCase();
  return title.includes(normalized) || titleEn.includes(normalized);
}

/** 카탈로그에서 제목이 맞는 영화만 남긴다. */
export function searchMovies(movies, query) {
  return movies.filter((movie) => matchTitle(movie, query));
}
