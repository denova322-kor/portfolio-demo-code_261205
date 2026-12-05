import { GENRE_LABELS } from "./data.js";

export const GENRE_OPTIONS = [
  { id: "all", label: "전체" },
  { id: "action", label: "액션" },
  { id: "drama", label: "드라마" },
  { id: "comedy", label: "코미디" },
  { id: "sf", label: "SF" },
  { id: "thriller", label: "스릴러" },
  { id: "romance", label: "로맨스" },
  { id: "fantasy", label: "판타지" },
];

export const YEAR_OPTIONS = [
  { id: "all", label: "전체" },
  { id: "since-2020", label: "2020년 이후" },
  { id: "2010s", label: "2010년대" },
];

export const RATING_OPTIONS = [
  { id: "all", label: "전체", min: 0 },
  { id: "4.5", label: "4.5 이상", min: 4.5 },
  { id: "4.0", label: "4.0 이상", min: 4.0 },
  { id: "3.5", label: "3.5 이상", min: 3.5 },
];

const YEAR_LABELS = Object.fromEntries(YEAR_OPTIONS.map((item) => [item.id, item.label]));
const RATING_LABELS = Object.fromEntries(RATING_OPTIONS.map((item) => [item.id, item.label]));

/** 아무 조건도 없는 필터. 장르 빈 배열은 전체를 뜻한다. */
export function createDefaultFilters() {
  return { genres: [], year: "all", rating: "all" };
}

/** 임시 선택과 적용 상태가 서로를 바꾸지 않도록 복사한다. */
export function cloneFilters(filters) {
  return {
    genres: [...(filters?.genres ?? [])],
    year: filters?.year ?? "all",
    rating: filters?.rating ?? "all",
  };
}

/** 장르 순서가 달라도 같은 조건이면 참으로 본다. */
export function filtersEqual(left, right) {
  if (!left || !right) return false;
  if (left.year !== right.year || left.rating !== right.rating) return false;
  if (left.genres.length !== right.genres.length) return false;
  const a = [...left.genres].sort();
  const b = [...right.genres].sort();
  return a.every((genre, index) => genre === b[index]);
}

/** 장르는 복수 선택이다. 전체는 선택을 비운다. */
export function toggleGenre(filters, genreId) {
  const next = cloneFilters(filters);
  if (genreId === "all") {
    next.genres = [];
    return next;
  }
  next.genres = next.genres.includes(genreId)
    ? next.genres.filter((genre) => genre !== genreId)
    : [...next.genres, genreId];
  return next;
}

/** 개봉연도와 평점은 그룹 안에서 하나만 선택된다. */
export function setSingleFilter(filters, key, value) {
  const next = cloneFilters(filters);
  if (key === "year" || key === "rating") next[key] = value;
  return next;
}

/** 칩 하나를 적용된 조건에서 뺀다. */
export function removeChip(filters, filter, value) {
  const next = cloneFilters(filters);
  if (filter === "genre") {
    next.genres = next.genres.filter((genre) => genre !== value);
  } else if (filter === "year") {
    next.year = "all";
  } else if (filter === "rating") {
    next.rating = "all";
  }
  return next;
}

/**
 * 장르가 여러 개면 하나라도 맞으면 통과(OR)한다.
 * 장르, 연도, 평점은 모두 맞아야 통과(AND)한다.
 */
export function applyFilters(movies, filters) {
  const active = filters ?? createDefaultFilters();
  const ratingRule = RATING_OPTIONS.find((item) => item.id === active.rating);
  const minRating = ratingRule ? ratingRule.min : 0;

  return movies.filter((movie) => {
    const genres = Array.isArray(movie?.genres) ? movie.genres : [];
    if (active.genres.length > 0 && !genres.some((genre) => active.genres.includes(genre))) {
      return false;
    }

    const year = Number(movie?.releaseYear);
    if (active.year === "since-2020" && !(year >= 2020)) return false;
    if (active.year === "2010s" && !(year >= 2010 && year <= 2019)) return false;

    const rating = Number(movie?.rating);
    if (active.rating !== "all" && !(rating >= minRating)) return false;
    return true;
  });
}

/** 결과 위에 보여줄 적용 칩 목록. 전체 상태는 칩으로 만들지 않는다. */
export function activeChips(filters) {
  const chips = (filters?.genres ?? []).map((genre) => ({
    filter: "genre",
    value: genre,
    label: GENRE_LABELS[genre] ?? genre,
  }));

  if (filters?.year && filters.year !== "all") {
    chips.push({ filter: "year", value: filters.year, label: YEAR_LABELS[filters.year] ?? filters.year });
  }
  if (filters?.rating && filters.rating !== "all") {
    chips.push({
      filter: "rating",
      value: filters.rating,
      label: RATING_LABELS[filters.rating] ?? filters.rating,
    });
  }
  return chips;
}

export function isGenreSelected(filters, genreId) {
  if (genreId === "all") return (filters?.genres ?? []).length === 0;
  return (filters?.genres ?? []).includes(genreId);
}
