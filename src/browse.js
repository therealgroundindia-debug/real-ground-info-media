import { applyLanguage, getCurrentLanguage, translate } from "./translations.js";
import { isSupabaseConfigured, supabase } from "./supabase.js";
import { renderArticleCards } from "./news-cards.js";

const form = document.querySelector("#browse-form");
const results = document.querySelector("#browse-results");
const status = document.querySelector("#browse-status");
const pagination = document.querySelector("#browse-pagination");
const categorySelect = document.querySelector("#browse-category");
const pageSize = 12;
const params = new URLSearchParams(window.location.search);
let currentLanguage = getCurrentLanguage();
let currentPage = 0;

function setFormFromUrl() {
  document.querySelector("#browse-query").value = params.get("q") || "";
  document.querySelector("#browse-category").value = params.get("category") || "";
  document.querySelector("#browse-state").value = params.get("state") || "";
  document.querySelector("#browse-district").value = params.get("district") || "";
  document.querySelector("#browse-from").value = params.get("from") || "";
  document.querySelector("#browse-to").value = params.get("to") || "";
}

function searchOptions(offset) {
  const values = new FormData(form);
  return {
    p_query: values.get("q")?.trim() || null,
    p_category: values.get("category") || null,
    p_state: values.get("state") || null,
    p_district: values.get("district")?.trim() || null,
    p_tag: params.get("tag") || null,
    p_author: params.get("author") || null,
    p_from: values.get("from") || null,
    p_to: values.get("to") || null,
    p_featured: params.get("sort") === "featured",
    p_limit: pageSize + 1,
    p_offset: offset
  };
}

async function loadCategories() {
  if (!isSupabaseConfigured) return;
  const { data, error } = await supabase
    .from("categories")
    .select("slug, name_en, name_te")
    .eq("is_active", true)
    .order("sort_order");

  if (error) {
    console.error("Could not load categories:", error.message);
    return;
  }
  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = translate("portal.allCategories");
  categorySelect.replaceChildren(allOption);
  data.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.slug;
    option.textContent = currentLanguage === "te" ? category.name_te : category.name_en;
    categorySelect.append(option);
  });
  categorySelect.value = params.get("category") || "";
}

function updatePagination(hasNextPage) {
  pagination.replaceChildren();
  if (currentPage > 0) {
    const previous = document.createElement("button");
    previous.type = "button";
    previous.className = "button button-outline";
    previous.textContent = translate("portal.previous");
    previous.addEventListener("click", () => {
      currentPage -= 1;
      loadStories();
    });
    pagination.append(previous);
  }
  if (hasNextPage) {
    const next = document.createElement("button");
    next.type = "button";
    next.className = "button button-outline";
    next.textContent = translate("portal.next");
    next.addEventListener("click", () => {
      currentPage += 1;
      loadStories();
    });
    pagination.append(next);
  }
}

async function loadStories() {
  if (!isSupabaseConfigured) {
    renderArticleCards(results, [], currentLanguage, translate("story.notConfigured"));
    status.textContent = "";
    updatePagination(false);
    return;
  }

  const from = document.querySelector("#browse-from").value;
  const to = document.querySelector("#browse-to").value;
  if (from && to && from > to) {
    status.textContent = currentLanguage === "te" ? "ప్రారంభ తేదీ ముగింపు తేదీ తర్వాత ఉండకూడదు." : "The start date must be on or before the end date.";
    renderArticleCards(results, [], currentLanguage, status.textContent);
    updatePagination(false);
    return;
  }

  status.textContent = currentLanguage === "te" ? "వార్తల కోసం వెతుకుతున్నాం…" : "Searching stories…";
  const { data, error } = await supabase.rpc("search_public_articles", searchOptions(currentPage * pageSize));
  if (error) {
    console.error("Could not search public stories:", error.message);
    status.textContent = translate("portal.loadingStories");
    renderArticleCards(results, [], currentLanguage, status.textContent);
    updatePagination(false);
    return;
  }

  const hasNextPage = data.length > pageSize;
  const visibleData = data.slice(0, pageSize);
  const label = currentLanguage === "te" ? "కథనాలు" : "stories";
  status.textContent = hasNextPage ? `${pageSize}+ ${label}` : `${visibleData.length} ${label}`;
  renderArticleCards(results, visibleData, currentLanguage, translate("portal.noResults"));
  updatePagination(hasNextPage);
  document.title = `${translate("portal.browseTitle")} — The Real Ground`;
}

async function setLanguage(language) {
  currentLanguage = language === "te" ? "te" : "en";
  applyLanguage(currentLanguage);
  document.title = `${translate("portal.browseTitle")} — The Real Ground`;
  await loadCategories();
  await loadStories();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  currentPage = 0;
  const nextParams = new URLSearchParams();
  const values = new FormData(form);
  for (const [key, value] of values.entries()) {
    if (typeof value === "string" && value.trim()) nextParams.set(key, value.trim());
  }
  for (const key of ["tag", "author", "sort"]) {
    if (params.has(key)) nextParams.set(key, params.get(key));
  }
  window.history.replaceState(null, "", `${window.location.pathname}?${nextParams.toString()}`);
  loadStories();
});

document.querySelector("#language-toggle").addEventListener("click", () => {
  setLanguage(currentLanguage === "en" ? "te" : "en");
});
document.querySelector("#copyright-year").textContent = String(new Date().getFullYear());
applyLanguage(currentLanguage);
document.title = `${translate("portal.browseTitle")} — The Real Ground`;
setFormFromUrl();
Promise.all([loadCategories(), loadStories()]);
