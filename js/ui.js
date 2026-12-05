import { GENRE_LABELS, MOVIES } from "./data.js";
import {
  GENRE_OPTIONS,
  RATING_OPTIONS,
  YEAR_OPTIONS,
  activeChips,
  applyFilters,
  filtersEqual,
  isGenreSelected,
} from "./filter.js";
import { isFavorite } from "./favorites.js";
import { matchTitle } from "./search.js";
import { sortMovies } from "./sort.js";

const CATEGORY_LABELS = {
  all: "전체",
  movie: "영화",
  person: "인물",
  collection: "컬렉션",
};

/** 포스터 이미지가 없을 때 카드마다 다른 남색 그라데이션을 만든다. */
export function posterBackground(id) {
  const key = String(id ?? "movie");
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hue = 200 + (hash % 36);
  const warm = 16 + (hash % 20);
  return `linear-gradient(165deg, hsl(${hue} 42% 34%) 0%, hsl(${warm} 62% 28%) 46%, #080f22 100%)`;
}

/** TMDB 포스터가 있으면 그라데이션 위에 덮고, 없으면 그라데이션만 남긴다. */
function posterBoxStyle(movie) {
  const fallback = posterBackground(movie.id);
  const poster = typeof movie.poster === "string" && movie.poster.startsWith("https://image.tmdb.org/")
    ? movie.poster
    : "";
  if (!poster) return `background:${fallback}`;
  return `background-image:url('${escapeHtml(poster)}'), ${fallback};background-size:cover;background-position:center;background-repeat:no-repeat`;
}

/** 화면 너비 1024px 이상을 데스크탑 레이아웃으로 본다. */
export function isDesktop() {
  return window.matchMedia("(min-width: 1024px)").matches;
}

/** 검색, 분류, 저장함, 필터, 정렬을 한 목록으로 합친다. */
export function selectMovies(state) {
  let list = MOVIES;
  if (state.view === "favorites") {
    list = list.filter((movie) => isFavorite(state.favorites, movie.id));
  }
  if (state.category === "person" || state.category === "collection") return [];
  list = list.filter((movie) => matchTitle(movie, state.query));
  list = applyFilters(list, state.applied);
  return sortMovies(list, state.sort);
}

/** 상태 변화에 맞춰 결과, 필터, 내비게이션을 다시 그린다. */
export function render(state) {
  renderResults(state);
  renderFilters(state);
  renderChrome(state);
  syncDetailFavorite(state);
}

function renderResults(state) {
  const list = selectMovies(state);
  const count = document.getElementById("result-count");
  const grid = document.getElementById("movie-grid");
  const empty = document.getElementById("empty-state");
  const emptyTitle = document.getElementById("empty-title");
  const emptyDesc = document.getElementById("empty-desc");
  const emptyReset = document.getElementById("empty-reset");
  const label = state.view === "favorites" ? "저장함" : CATEGORY_LABELS[state.category];
  count.textContent = `${label} (${list.length})`;

  const restore = captureCardFocus();
  if (list.length === 0) {
    grid.hidden = true;
    grid.innerHTML = "";
    empty.hidden = false;
    const message = emptyMessage(state);
    emptyTitle.textContent = message.title;
    emptyDesc.textContent = message.description;
    emptyReset.hidden = !message.showReset;
  } else {
    empty.hidden = true;
    grid.hidden = false;
    grid.innerHTML = list.map((movie) => movieCardHtml(movie, state)).join("");
    restoreCardFocus(restore);
  }

  renderChips(state);
  const sort = document.getElementById("sort-select");
  if (sort && sort.value !== state.sort) sort.value = state.sort;
  const input = document.getElementById("search-input");
  if (input && document.activeElement !== input && input.value !== state.query) {
    input.value = state.query;
  }
  const clear = document.getElementById("search-clear");
  if (clear) clear.hidden = state.query.length === 0;
}

function emptyMessage(state) {
  if (state.category === "person" || state.category === "collection") {
    return {
      title: "표시할 항목이 없습니다",
      description: "이 데모에는 영화 데이터만 있습니다. 인물과 컬렉션은 결과 유형을 구분하는 탭입니다.",
      showReset: false,
    };
  }
  if (state.view === "favorites" && state.favorites.size === 0) {
    return {
      title: "저장한 영화가 없습니다",
      description: "영화 카드의 북마크를 누르면 이 브라우저에 즐겨찾기가 남습니다.",
      showReset: false,
    };
  }
  return {
    title: "검색 결과가 없습니다",
    description: "검색어나 필터를 바꾸면 다른 영화를 볼 수 있습니다.",
    showReset: true,
  };
}

function renderChips(state) {
  const wrap = document.getElementById("applied");
  const mount = document.getElementById("applied-chips");
  const chips = activeChips(state.applied);
  wrap.hidden = chips.length === 0;
  mount.innerHTML = chips
    .map(
      (chip) => `
        <button type="button" class="applied-chip" data-action="remove-chip" data-filter="${escapeHtml(chip.filter)}" data-value="${escapeHtml(chip.value)}" aria-label="${escapeHtml(chip.label)} 필터 제거">
          <span aria-hidden="true">${escapeHtml(chip.label)}</span>
          <span class="applied-chip__x" aria-hidden="true">×</span>
        </button>
      `,
    )
    .join("");
}

let filterSignature = "";

function renderFilters(state) {
  const signature = JSON.stringify({ draft: state.draft, applied: state.applied });
  const html = filterFieldsHtml(state.draft, state.applied);
  if (signature !== filterSignature) {
    const restore = captureFilterFocus();
    document.querySelectorAll("[data-filter-mount]").forEach((mount) => {
      mount.innerHTML = html;
    });
    filterSignature = signature;
    restoreFilterFocus(restore);
  }
  const dirty = !filtersEqual(state.draft, state.applied);
  document.querySelectorAll('[data-action="apply"]').forEach((button) => {
    button.disabled = !dirty;
  });
}

function filterFieldsHtml(draft, applied) {
  const dirty = !filtersEqual(draft, applied);
  return `
    <p class="filter-status">${dirty ? "적용 전" : ""}</p>
    ${chipGroup("장르", "genre", GENRE_OPTIONS, (option) => isGenreSelected(draft, option.id))}
    ${chipGroup("개봉연도", "year", YEAR_OPTIONS, (option) => draft.year === option.id)}
    ${chipGroup("평점", "rating", RATING_OPTIONS, (option) => draft.rating === option.id)}
  `;
}

function chipGroup(legend, filter, options, isOn) {
  const chips = options
    .map((option) => {
      const selected = isOn(option);
      return `<button type="button" class="chip" data-filter="${filter}" data-value="${escapeHtml(option.id)}" aria-pressed="${selected ? "true" : "false"}">${escapeHtml(option.label)}</button>`;
    })
    .join("");
  return `<fieldset class="filter-group"><legend>${legend}</legend><div class="chip-row">${chips}</div></fieldset>`;
}

function renderChrome(state) {
  document.querySelectorAll('[data-action="nav"]').forEach((button) => {
    const current = button.dataset.value === state.nav;
    if (current) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  document.querySelectorAll('[data-action="category"]').forEach((button) => {
    const selected = button.dataset.value === state.category;
    button.setAttribute("aria-selected", selected ? "true" : "false");
    button.tabIndex = selected ? 0 : -1;
  });
  document.getElementById("results")?.setAttribute("aria-labelledby", `tab-${state.category}`);

  const desktopOpen = state.filterOpen && isDesktop();
  const mobileOpen = state.filterOpen && !isDesktop();
  document.getElementById("desktop-filter").hidden = !desktopOpen;
  document.getElementById("filter-overlay").hidden = !mobileOpen;
  document.querySelector(".workspace").classList.toggle("is-open", desktopOpen);
  document.documentElement.classList.toggle("scroll-lock", mobileOpen);
  document.getElementById("app").inert = mobileOpen;

  const toggle = document.getElementById("filter-toggle");
  const hasFilters = activeChips(state.applied).length > 0;
  toggle.setAttribute("aria-expanded", state.filterOpen ? "true" : "false");
  toggle.classList.toggle("is-active", state.filterOpen || hasFilters);
  toggle.setAttribute("aria-controls", mobileOpen ? "filter-overlay" : "desktop-filter");
}

function movieCardHtml(movie, state) {
  const saved = isFavorite(state.favorites, movie.id);
  const genre = GENRE_LABELS[movie.genres?.[0]] ?? "장르 미상";
  const year = Number.isFinite(Number(movie.releaseYear)) ? movie.releaseYear : "연도 미상";
  const runtime = Number.isFinite(Number(movie.runtime)) ? `${movie.runtime}분` : "시간 미상";
  const rating = Number.isFinite(Number(movie.rating)) ? Number(movie.rating).toFixed(1) : "—";
  const count = Number.isFinite(Number(movie.ratingCount))
    ? Number(movie.ratingCount).toLocaleString("ko-KR")
    : "0";
  const title = movie.title || "제목 없음";
  const demo = movie.catalog === "ui-demo" ? '<p class="movie-card__demo">UI 데모</p>' : "";
  const badge = movie.trending ? '<p class="movie-card__badge">지금 인기 상승 중</p>' : "";

  return `
    <article class="movie-card" data-id="${escapeHtml(movie.id)}" data-rating="${escapeHtml(rating)}" data-year="${escapeHtml(year)}" data-title="${escapeHtml(title)}">
      <div class="movie-card__poster" style="${posterBoxStyle(movie)}" role="img" aria-label="${escapeHtml(title)} ${movie.poster ? "포스터" : "포스터 대체 이미지"}"></div>
      <h3 class="movie-card__title">${escapeHtml(title)}</h3>
      ${demo}
      <div class="movie-card__top">
        <p class="movie-card__meta">${escapeHtml(year)} · ${escapeHtml(genre)} · ${escapeHtml(runtime)}</p>
        ${saveButton(movie, saved)}
      </div>
      <p class="movie-card__rating">
        ${starIcon()}
        <span class="movie-card__score">${escapeHtml(rating)}</span>
        <span class="movie-card__count">(${escapeHtml(count)})</span>
      </p>
      ${badge}
      <button type="button" class="movie-card__detail" data-action="open-detail" data-id="${escapeHtml(movie.id)}">
        상세 정보
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </article>
  `;
}

function saveButton(movie, saved) {
  const label = saved ? `${movie.title} 즐겨찾기 해제` : `${movie.title} 즐겨찾기`;
  return `
    <button type="button" class="movie-card__save" data-action="toggle-favorite" data-id="${escapeHtml(movie.id)}" aria-pressed="${saved ? "true" : "false"}" aria-label="${escapeHtml(label)}">
      ${bookmarkIcon(saved)}
    </button>
  `;
}

/** 상세 다이얼로그를 영화 정보로 채우고 연다. */
export function openDetail(movie, favorites) {
  const dialog = document.getElementById("detail-dialog");
  dialog.innerHTML = detailHtml(movie, isFavorite(favorites, movie.id));
  if (!dialog.open) dialog.showModal();
}

/** 목록의 북마크와 열린 상세의 저장 버튼을 같은 상태로 맞춘다. */
export function syncDetailFavorite(state) {
  const dialog = document.getElementById("detail-dialog");
  if (!dialog?.open) return;
  const button = dialog.querySelector("[data-action='toggle-favorite']");
  if (!button) return;
  const movie = MOVIES.find((item) => item.id === button.dataset.id);
  if (!movie) return;
  const saved = isFavorite(state.favorites, movie.id);
  button.setAttribute("aria-pressed", saved ? "true" : "false");
  button.setAttribute("aria-label", saved ? `${movie.title} 즐겨찾기 해제` : `${movie.title} 즐겨찾기`);
  const text = button.querySelector("span");
  if (text) text.textContent = saved ? "저장됨" : "즐겨찾기";
  const icon = button.querySelector("svg");
  if (icon) icon.outerHTML = bookmarkIcon(saved);
}

function detailHtml(movie, saved) {
  const genres = (movie.genres ?? []).map((genre) => GENRE_LABELS[genre] ?? genre).join(" · ") || "장르 미상";
  const rating = Number.isFinite(Number(movie.rating)) ? Number(movie.rating).toFixed(1) : "—";
  const count = Number.isFinite(Number(movie.ratingCount))
    ? Number(movie.ratingCount).toLocaleString("ko-KR")
    : "0";
  const notes = [
    "평점과 참여 수는 실시간 집계가 아니라 이 데모 화면의 5점 예시입니다.",
  ];
  if (movie.ratingSource === "reference-example" && movie.catalog === "public") {
    notes.push("이 카드의 점수와 참여 수는 TO-BE 참고 화면의 예시 숫자입니다. 제목, 연도, 장르, 상영시간은 공개된 작품 정보입니다.");
  }
  if (movie.catalog === "ui-demo") {
    notes.push("UI 검증용 데모입니다. 참고 화면의 변형 제목이며, 실제 별도 작품으로 확인하지 않았습니다.");
  }
  if (movie.trending) {
    notes.push("‘지금 인기 상승 중’은 화면 예시 배지이며 측정된 순위가 아닙니다.");
  }

  return `
    <article class="detail">
      <div class="detail__poster" style="${posterBoxStyle(movie)}">${movie.poster ? "" : escapeHtml(movie.title)}</div>
      <div>
        <div class="detail__head">
          <h2 id="detail-title" class="detail__title">${escapeHtml(movie.title || "제목 없음")}</h2>
          <button type="button" class="detail__close" data-action="close-detail" aria-label="상세 정보 닫기">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        </div>
        <p class="detail__meta">${escapeHtml(movie.releaseYear)} · ${escapeHtml(genres)} · ${escapeHtml(String(movie.runtime))}분</p>
        <p class="detail__rating">${starIcon()} <strong>${escapeHtml(rating)}</strong> <span class="movie-card__count">(${escapeHtml(count)})</span></p>
        <p class="detail__desc">${escapeHtml(movie.description || "줄거리 정보가 없습니다.")}</p>
        <div class="detail__notes">
          ${notes.map((note) => `<p class="detail__note">${escapeHtml(note)}</p>`).join("")}
        </div>
        <button type="button" class="detail__save" data-action="toggle-favorite" data-id="${escapeHtml(movie.id)}" aria-pressed="${saved ? "true" : "false"}" aria-label="${escapeHtml(saved ? `${movie.title} 즐겨찾기 해제` : `${movie.title} 즐겨찾기`)}">
          ${bookmarkIcon(saved)}
          <span>${saved ? "저장됨" : "즐겨찾기"}</span>
        </button>
      </div>
    </article>
  `;
}

function captureCardFocus() {
  const active = document.activeElement;
  if (!active?.closest?.("#movie-grid")) return null;
  if (active.dataset.action !== "toggle-favorite" && active.dataset.action !== "open-detail") return null;
  return { action: active.dataset.action, id: active.dataset.id };
}

function restoreCardFocus(restore) {
  if (!restore) return;
  document
    .querySelector(`#movie-grid [data-action="${restore.action}"][data-id="${CSS.escape(restore.id)}"]`)
    ?.focus();
}

function captureFilterFocus() {
  const active = document.activeElement;
  if (!active?.dataset?.filter || !active.dataset.value) return null;
  const mount = active.closest("[data-filter-mount]");
  if (!mount) return null;
  return { mount: mount.dataset.filterMount, filter: active.dataset.filter, value: active.dataset.value };
}

function restoreFilterFocus(restore) {
  if (!restore) return;
  document
    .querySelector(
      `[data-filter-mount="${restore.mount}"] [data-filter="${CSS.escape(restore.filter)}"][data-value="${CSS.escape(restore.value)}"]`,
    )
    ?.focus();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function starIcon() {
  return `<svg class="movie-card__star icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 3.2 2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 15.4 7.4 17.5l.9-5.2L4.5 8.7l5.2-.7L12 3.2Z"/></svg>`;
}

function bookmarkIcon(filled) {
  if (filled) {
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 3.5h10a1 1 0 0 1 1 1V21l-6-3.4L6 21V4.5a1 1 0 0 1 1-1Z"/></svg>`;
  }
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M7 3.8h10a.8.8 0 0 1 .8.8V20l-5.8-3.2L6.2 20V4.6a.8.8 0 0 1 .8-.8Z"/></svg>`;
}
