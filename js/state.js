import { loadFavorites } from "./favorites.js";
import { cloneFilters, createDefaultFilters } from "./filter.js";

const listeners = new Set();

const initialFilters = createDefaultFilters();

let state = {
  query: "",
  category: "movie",
  sort: "rating-desc",
  view: "search",
  nav: "search",
  applied: initialFilters,
  draft: cloneFilters(initialFilters),
  filterOpen: false,
  favorites: loadFavorites(),
};

/** 현재 화면 상태를 반환한다. 호출하는 쪽에서 필터 객체는 직접 고치지 않는다. */
export function getState() {
  return state;
}

/** 일부 필드만 갈아끼우고 구독자에게 다시 그리기를 알린다. */
export function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener(state));
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
