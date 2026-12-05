const STORAGE_KEY = "moviepick.favorites";
const SEED_ID = "interstellar";

/** 저장된 즐겨찾기를 읽는다. 처음 방문이면 참고 화면과 같이 인터스텔라만 담는다. */
export function loadFavorites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seed = [SEED_ID];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return new Set(seed);
    }
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set([SEED_ID]);
  }
}

/** 즐겨찾기 집합을 브라우저에 남긴다. 저장에 실패해도 메모리 상태는 유지된다. */
export function saveFavorites(favorites) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites]));
    return true;
  } catch {
    return false;
  }
}

/** 한 작품의 저장 여부를 뒤집고 바뀐 집합을 반환한다. */
export function toggleFavorite(favorites, movieId) {
  const next = new Set(favorites);
  if (next.has(movieId)) next.delete(movieId);
  else next.add(movieId);
  saveFavorites(next);
  return next;
}

export function isFavorite(favorites, movieId) {
  return favorites?.has(movieId) ?? false;
}
