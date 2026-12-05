const titleCollator = new Intl.Collator("ko", { sensitivity: "base", numeric: true });

export const SORT_OPTIONS = [
  { id: "rating-desc", label: "평점 높은 순" },
  { id: "rating-asc", label: "평점 낮은 순" },
  { id: "year-desc", label: "최신 개봉 순" },
  { id: "title-asc", label: "제목순" },
];

/** 현재 검색·필터 결과는 유지하고 순서만 바꾼다. */
export function sortMovies(movies, sortId) {
  const list = [...movies];
  list.sort((left, right) => compareMovies(left, right, sortId));
  return list;
}

function compareMovies(left, right, sortId) {
  const ratingDiff = Number(left?.rating ?? 0) - Number(right?.rating ?? 0);
  const yearDiff = Number(left?.releaseYear ?? 0) - Number(right?.releaseYear ?? 0);
  const titleDiff = titleCollator.compare(String(left?.title ?? ""), String(right?.title ?? ""));

  if (sortId === "rating-asc") return ratingDiff || titleDiff;
  if (sortId === "year-desc") return yearDiff * -1 || titleDiff;
  if (sortId === "title-asc") return titleDiff;
  return ratingDiff * -1 || titleDiff;
}
