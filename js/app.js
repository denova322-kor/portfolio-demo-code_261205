import { MOVIES } from "./data.js";
import { toggleFavorite } from "./favorites.js";
import {
  cloneFilters,
  createDefaultFilters,
  removeChip,
  setSingleFilter,
  toggleGenre,
} from "./filter.js";
import { getState, setState, subscribe } from "./state.js";
import { loadHeroImage, loadPosters } from "./tmdb.js";
import { isDesktop, openDetail, render } from "./ui.js";

const blankFilters = () => cloneFilters(createDefaultFilters());

/** 이벤트를 연결하고 첫 화면을 그린다. */
function init() {
  subscribe(render);
  bindEvents();
  const heroImage = document.querySelector(".hero__image");
  heroImage?.addEventListener("error", () => {
    document.getElementById("hero")?.classList.add("is-fallback");
  });
  window.matchMedia("(min-width: 1024px)").addEventListener("change", () => render(getState()));
  render(getState());
  loadTmdbImages();
}

/** 카드 포스터와 히어로 배너를 TMDB 이미지로 바꾼다. 실패하면 기존 자리를 유지한다. */
function loadTmdbImages() {
  const heroImage = document.querySelector(".hero__image");
  loadHeroImage()
    .then((hero) => {
      if (!hero?.image || !heroImage) return;
      document.getElementById("hero")?.classList.remove("is-fallback");
      heroImage.alt = hero.title;
      heroImage.src = hero.image;
    })
    .catch(() => {});

  loadPosters(MOVIES)
    .then(() => {
      render(getState());
      const dialog = document.getElementById("detail-dialog");
      if (!dialog?.open) return;
      const id = dialog.querySelector("[data-action='toggle-favorite']")?.dataset.id;
      const movie = MOVIES.find((item) => item.id === id);
      if (movie) openDetail(movie, getState().favorites);
    })
    .catch(() => {});
}

function bindEvents() {
  document.getElementById("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    document.getElementById("results")?.scrollIntoView({ block: "start" });
  });

  document.getElementById("search-input").addEventListener("input", (event) => {
    const view = getState().view;
    setState({
      query: event.target.value,
      nav: view === "favorites" ? "saved" : "search",
    });
  });

  document.getElementById("category-tabs").addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(index + direction + tabs.length) % tabs.length];
    next.focus();
    next.click();
  });

  document.getElementById("sort-select").addEventListener("change", (event) => {
    setState({ sort: event.target.value });
  });

  document.getElementById("filter-overlay").addEventListener("keydown", trapFilterFocus);

  document.addEventListener("click", onClick);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !getState().filterOpen) return;
    if (document.activeElement === document.getElementById("sort-select")) return;
    event.preventDefault();
    closeFilter();
  });

  document.getElementById("detail-dialog").addEventListener("close", () => {
    document.getElementById("app").inert = getState().filterOpen && !isDesktop();
  });
}

function onClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "clear-search") {
    setState({ query: "" });
    document.getElementById("search-input").focus();
    return;
  }
  if (action === "category") {
    setState({ category: button.dataset.value });
    return;
  }
  if (action === "nav") {
    handleNav(button.dataset.value);
    return;
  }
  if (action === "open-filter") {
    toggleFilter();
    return;
  }
  if (action === "close-filter") {
    closeFilter();
    return;
  }
  if (action === "apply") {
    applyDraft();
    return;
  }
  if (action === "reset") {
    resetFilters();
    return;
  }
  if (action === "reset-all") {
    resetAll();
    return;
  }
  if (action === "remove-chip") {
    const applied = removeChip(getState().applied, button.dataset.filter, button.dataset.value);
    const draft = removeChip(getState().draft, button.dataset.filter, button.dataset.value);
    setState({ applied, draft });
    return;
  }
  if (button.dataset.filter) {
    updateDraft(button.dataset.filter, button.dataset.value);
    return;
  }
  if (action === "toggle-favorite") {
    setState({ favorites: toggleFavorite(getState().favorites, button.dataset.id) });
    return;
  }
  if (action === "open-detail") {
    const movie = MOVIES.find((item) => item.id === button.dataset.id);
    if (!movie) return;
    openDetail(movie, getState().favorites);
    return;
  }
  if (action === "close-detail") {
    document.getElementById("detail-dialog").close();
    return;
  }
  if (action === "open-account") {
    document.getElementById("account-dialog").showModal();
    return;
  }
  if (action === "close-account") {
    document.getElementById("account-dialog").close();
  }
}

function handleNav(value) {
  if (value === "home") {
    setState({
      query: "",
      category: "movie",
      view: "search",
      nav: "home",
      sort: "rating-desc",
      applied: blankFilters(),
      draft: blankFilters(),
      filterOpen: false,
    });
    window.scrollTo({ top: 0 });
    return;
  }
  if (value === "search") {
    setState({ view: "search", nav: "search" });
    document.getElementById("search-input").focus();
    return;
  }
  if (value === "explore") {
    setState({ view: "search", nav: "explore", category: "all", query: "" });
    document.getElementById("results").scrollIntoView({ block: "start" });
    return;
  }
  if (value === "saved") {
    setState({ view: "favorites", nav: "saved" });
    document.getElementById("results").scrollIntoView({ block: "start" });
    return;
  }
  if (value === "account") {
    document.getElementById("account-dialog").showModal();
  }
}

function toggleFilter() {
  if (getState().filterOpen) {
    closeFilter();
    return;
  }
  setState({ filterOpen: true, draft: cloneFilters(getState().applied) });
  if (!isDesktop()) {
    window.requestAnimationFrame(() => {
      document.querySelector("[data-action='close-filter']")?.focus();
    });
  }
}

/** 모바일에서 닫으면 적용하지 않은 임시 선택을 버린다. */
function closeFilter() {
  setState({ filterOpen: false, draft: cloneFilters(getState().applied) });
  document.getElementById("filter-toggle")?.focus();
}

function applyDraft() {
  const keepOpen = isDesktop() && getState().filterOpen;
  setState({
    applied: cloneFilters(getState().draft),
    filterOpen: keepOpen,
  });
  if (!keepOpen) document.getElementById("filter-toggle")?.focus();
}

/** 임시 선택과 적용된 조건을 함께 기본값으로 되돌린다. */
function resetFilters() {
  const keepOpen = isDesktop() && getState().filterOpen;
  const blank = blankFilters();
  setState({
    draft: blank,
    applied: cloneFilters(blank),
    filterOpen: keepOpen,
  });
  if (!keepOpen) document.getElementById("filter-toggle")?.focus();
}

function resetAll() {
  const blank = blankFilters();
  setState({
    query: "",
    category: "movie",
    view: "search",
    nav: "search",
    applied: blank,
    draft: cloneFilters(blank),
    filterOpen: false,
  });
}

function updateDraft(filter, value) {
  const draft = getState().draft;
  if (filter === "genre") setState({ draft: toggleGenre(draft, value) });
  if (filter === "year" || filter === "rating") setState({ draft: setSingleFilter(draft, filter, value) });
}

/** 필터 시트가 열려 있는 동안 Tab이 시트 밖으로 나가지 않게 한다. */
function trapFilterFocus(event) {
  if (event.key !== "Tab" || !getState().filterOpen || isDesktop()) return;
  const sheet = document.querySelector(".filter-sheet");
  const items = [...sheet.querySelectorAll("button, [href], input, select, textarea")].filter(
    (item) => !item.disabled && item.offsetParent !== null,
  );
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

init();
