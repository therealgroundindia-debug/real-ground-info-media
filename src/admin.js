import { isSupabaseConfigured, supabase } from "./supabase.js";
import { normalizeYoutubeVideoUrl } from "./youtube.js";

const configNotice = document.querySelector("#config-notice");
const loginPanel = document.querySelector("#login-panel");
const cmsPanel = document.querySelector("#cms-panel");
const loginForm = document.querySelector("#login-form");
const loginStatus = document.querySelector("#login-status");
const cmsStatus = document.querySelector("#cms-status");
const contentList = document.querySelector("#content-list");
const articleForm = document.querySelector("#article-form");
const videoForm = document.querySelector("#video-form");
const articleTab = document.querySelector("#article-tab");
const videoTab = document.querySelector("#video-tab");
let activeContentType = "article";
let currentRecords = { articles: [], videos: [] };

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

function showLogin() {
  loginPanel.hidden = false;
  cmsPanel.hidden = true;
}

function showCms(user) {
  loginPanel.hidden = true;
  cmsPanel.hidden = false;
  document.querySelector("#editor-email").textContent = user.email || "Newsroom editor";
  loadContent();
}

async function verifyEditor(user) {
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not verify editor access: ${error.message}`);
  }
  if (!data || !["editor", "admin"].includes(data.role)) {
    await supabase.auth.signOut();
    throw new Error("This account does not have newsroom editor access.");
  }
  return true;
}

async function loadContent() {
  setStatus(cmsStatus, "Loading newsroom content…");
  contentList.replaceChildren();
  const [articlesResult, videosResult] = await Promise.all([
    supabase.from("articles").select("*").order("updated_at", { ascending: false }),
    supabase.from("videos").select("*").order("updated_at", { ascending: false })
  ]);

  if (articlesResult.error || videosResult.error) {
    const error = articlesResult.error || videosResult.error;
    setStatus(cmsStatus, `Could not load newsroom content: ${error.message}`, true);
    return;
  }

  currentRecords = {
    articles: articlesResult.data || [],
    videos: videosResult.data || []
  };
  renderContentList();
  setStatus(cmsStatus, `${currentRecords.articles.length} stories · ${currentRecords.videos.length} videos`);
}

function createContentItem(type, record) {
  const item = document.createElement("article");
  item.className = "content-item";
  const title = document.createElement("span");
  title.className = "content-item-title";
  title.textContent = record.title_en || record.youtube_url;
  const meta = document.createElement("span");
  meta.className = "content-item-meta";
  meta.textContent = `${type === "articles" ? "NEWS" : "VIDEO"} · ${record.status} · ${record.title_te || ""}`;
  const actions = document.createElement("div");
  actions.className = "content-item-actions";

  const edit = document.createElement("button");
  edit.type = "button";
  edit.textContent = "Edit";
  edit.addEventListener("click", () => loadRecordIntoEditor(type, record));

  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => deleteRecord(type, record.id));
  actions.append(edit, remove);
  item.append(title, meta, actions);
  return item;
}

function renderContentList() {
  const fragment = document.createDocumentFragment();
  const orderedTypes = activeContentType === "article" ? ["articles", "videos"] : ["videos", "articles"];
  orderedTypes.forEach((type) => {
    const heading = document.createElement("h3");
    heading.className = "content-list-subheading";
    heading.textContent = type === "articles" ? "News stories" : "YouTube videos";
    fragment.append(heading);
    if (!currentRecords[type].length) {
      const empty = document.createElement("p");
      empty.className = "content-list-empty";
      empty.textContent = type === "articles" ? "No stories yet." : "No videos yet.";
      fragment.append(empty);
      return;
    }
    currentRecords[type].forEach((record) => fragment.append(createContentItem(type, record)));
  });
  contentList.replaceChildren(fragment);
}

function resetForm(form) {
  form.reset();
  form.elements.id.value = "";
  const deleteButton = form.querySelector("[data-delete-current]");
  deleteButton.hidden = true;
}

function loadRecordIntoEditor(type, record) {
  switchContentType(type === "articles" ? "article" : "video");
  const form = type === "articles" ? articleForm : videoForm;
  Object.entries(record).forEach(([key, value]) => {
    const field = form.elements[key];
    if (!field) return;
    if (field.type === "checkbox") field.checked = Boolean(value);
    else if (key === "gallery_urls" && Array.isArray(value)) field.value = value.join("\n");
    else if (key === "tags" && Array.isArray(value)) field.value = value.join(", ");
    else field.value = value ?? "";
  });
  form.querySelector("[data-delete-current]").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteRecord(type, id) {
  if (!window.confirm("Delete this content permanently?")) return;
  const { error } = await supabase.from(type).delete().eq("id", id);
  if (error) {
    setStatus(cmsStatus, `Delete failed: ${error.message}`, true);
    return;
  }
  if (articleForm.elements.id.value === id) resetForm(articleForm);
  if (videoForm.elements.id.value === id) resetForm(videoForm);
  setStatus(cmsStatus, "Content deleted.");
  await loadContent();
}

function switchContentType(type) {
  activeContentType = type;
  const isArticle = type === "article";
  articleForm.hidden = !isArticle;
  videoForm.hidden = isArticle;
  articleTab.setAttribute("aria-selected", String(isArticle));
  videoTab.setAttribute("aria-selected", String(!isArticle));
  renderContentList();
}

function getValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function validateHttpsUrl(value, fieldName) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") throw new Error("Use an HTTPS URL.");
    return url.href;
  } catch (error) {
    throw new Error(`${fieldName}: ${error.message}`);
  }
}

async function saveArticle(event) {
  event.preventDefault();
  const values = getValues(articleForm);
  const slug = slugify(values.slug);
  if (!slug) {
    setStatus(cmsStatus, "Enter a URL slug using English letters and numbers.", true);
    return;
  }

  if (!values.title_en.trim() && !values.title_te.trim()) {
    setStatus(cmsStatus, "Enter a headline in English, Telugu, or both.", true);
    return;
  }
  if (!values.body_en.trim() && !values.body_te.trim()) {
    setStatus(cmsStatus, "Enter story text in English, Telugu, or both.", true);
    return;
  }
  const priority = Number(values.priority);
  if (!Number.isInteger(priority) || priority < 0 || priority > 10000) {
    setStatus(cmsStatus, "Priority must be a whole number between 0 and 10000.", true);
    return;
  }

  let featuredImageUrl;
  let videoUrl;
  let galleryUrls;
  try {
    featuredImageUrl = validateHttpsUrl(values.featured_image_url.trim(), "Featured image URL");
    const enteredVideoUrl = values.video_url.trim();
    if (/^\/videos\/[^?#]+\.(?:mp4|webm|ogg)$/i.test(enteredVideoUrl)) {
      videoUrl = enteredVideoUrl;
    } else {
      videoUrl = enteredVideoUrl ? normalizeYoutubeVideoUrl(enteredVideoUrl) : "";
      if (enteredVideoUrl && !videoUrl) throw new Error("Enter a valid HTTPS YouTube URL or a /videos/ local video path.");
    }
    galleryUrls = values.gallery_urls
      .split(/\r?\n/)
      .map((url) => url.trim())
      .filter(Boolean)
      .map((url) => validateHttpsUrl(url, "Gallery image URL"));
  } catch (error) {
    setStatus(cmsStatus, error.message, true);
    return;
  }

  const categoryOption = articleForm.elements.category_slug.selectedOptions[0];
  const [categoryEn, categoryTe] = categoryOption.textContent.split("/").map((part) => part.trim());
  const authorNameEn = values.author_name_en.trim() || "The Real Ground";
  const authorNameTe = values.author_name_te.trim() || "ది రియల్ గ్రౌండ్";
  const existingArticle = currentRecords.articles.find((article) => article.id === values.id);
  const record = {
    slug,
    category_slug: values.category_slug,
    category_en: categoryEn,
    category_te: categoryTe,
    title_en: values.title_en.trim(),
    title_te: values.title_te.trim(),
    subheadline_en: values.subheadline_en.trim(),
    subheadline_te: values.subheadline_te.trim(),
    excerpt_en: values.excerpt_en.trim(),
    excerpt_te: values.excerpt_te.trim(),
    body_en: values.body_en.trim(),
    body_te: values.body_te.trim(),
    author_name_en: authorNameEn,
    author_name_te: authorNameTe,
    author_slug: slugify(authorNameEn) || "real-ground-newsroom",
    district_en: values.district_en.trim(),
    district_te: values.district_te.trim(),
    state_code: values.state_code,
    featured_image_url: featuredImageUrl,
    video_url: videoUrl,
    gallery_urls: galleryUrls,
    tags: [...new Set(values.tags.split(",").map((tag) => tag.trim()).filter(Boolean))],
    is_breaking: values.is_breaking === "on",
    is_featured: values.is_featured === "on",
    priority,
    seo_title_en: values.seo_title_en.trim(),
    seo_title_te: values.seo_title_te.trim(),
    seo_description_en: values.seo_description_en.trim(),
    seo_description_te: values.seo_description_te.trim(),
    status: values.status,
    published_at: values.status === "published" ? existingArticle?.published_at || new Date().toISOString() : null,
    updated_at: new Date().toISOString()
  };

  const result = values.id
    ? await supabase.from("articles").update(record).eq("id", values.id)
    : await supabase.from("articles").insert(record);
  if (result.error) {
    setStatus(cmsStatus, `Could not save story: ${result.error.message}`, true);
    return;
  }
  resetForm(articleForm);
  setStatus(cmsStatus, values.status === "published" ? "Story published." : "Draft saved.");
  await loadContent();
}

async function saveVideo(event) {
  event.preventDefault();
  const values = getValues(videoForm);
  const youtubeUrl = normalizeYoutubeVideoUrl(values.youtube_url);
  if (!youtubeUrl) {
    setStatus(cmsStatus, "Enter a valid HTTPS YouTube watch, Shorts or youtu.be video URL.", true);
    return;
  }

  const record = {
    youtube_url: youtubeUrl,
    title_en: values.title_en.trim(),
    title_te: values.title_te.trim(),
    description_en: values.description_en.trim(),
    description_te: values.description_te.trim(),
    status: values.status,
    published_at: values.status === "published" ? new Date().toISOString() : null,
    updated_at: new Date().toISOString()
  };
  const result = values.id
    ? await supabase.from("videos").update(record).eq("id", values.id)
    : await supabase.from("videos").insert(record);
  if (result.error) {
    setStatus(cmsStatus, `Could not save video: ${result.error.message}`, true);
    return;
  }
  resetForm(videoForm);
  setStatus(cmsStatus, values.status === "published" ? "Video published." : "Draft saved.");
  await loadContent();
}

async function signIn(event) {
  event.preventDefault();
  setStatus(loginStatus, "Signing in…");
  const values = getValues(loginForm);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: values.email,
    password: values.password
  });
  if (error) {
    setStatus(loginStatus, `Sign-in failed: ${error.message}`, true);
    return;
  }

  try {
    await verifyEditor(data.user);
    setStatus(loginStatus, "");
    showCms(data.user);
  } catch (accessError) {
    setStatus(loginStatus, accessError.message, true);
  }
}

async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    setStatus(cmsStatus, `Sign-out failed: ${error.message}`, true);
    return;
  }
  showLogin();
  loginForm.reset();
  setStatus(loginStatus, "You have signed out.");
}

function setupCms() {
  if (!isSupabaseConfigured) {
    configNotice.hidden = false;
    configNotice.textContent = "Supabase is not configured. Copy .env.example to .env, add the project URL and publishable/anon key, then restart the development server.";
    loginForm.querySelector('button[type="submit"]').disabled = true;
    loginForm.querySelectorAll("input").forEach((input) => { input.disabled = true; });
    return;
  }

  loginForm.addEventListener("submit", signIn);
  articleForm.addEventListener("submit", saveArticle);
  videoForm.addEventListener("submit", saveVideo);
  document.querySelector("#sign-out").addEventListener("click", signOut);
  document.querySelector("#refresh-content").addEventListener("click", loadContent);
  articleTab.addEventListener("click", () => switchContentType("article"));
  videoTab.addEventListener("click", () => switchContentType("video"));

  document.querySelectorAll("[data-reset-form]").forEach((button) => {
    button.addEventListener("click", () => resetForm(button.closest("form")));
  });
  articleForm.querySelector("[data-delete-current]").addEventListener("click", () => {
    if (articleForm.elements.id.value) deleteRecord("articles", articleForm.elements.id.value);
  });
  videoForm.querySelector("[data-delete-current]").addEventListener("click", () => {
    if (videoForm.elements.id.value) deleteRecord("videos", videoForm.elements.id.value);
  });

  let slugWasEdited = false;
  articleForm.addEventListener("reset", () => { slugWasEdited = false; });
  articleForm.elements.slug.addEventListener("input", () => { slugWasEdited = true; });
  articleForm.elements.title_en.addEventListener("input", () => {
    if (!articleForm.elements.id.value && !slugWasEdited) {
      articleForm.elements.slug.value = slugify(articleForm.elements.title_en.value);
    }
  });

  supabase.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      setStatus(loginStatus, `Could not restore sign-in: ${error.message}`, true);
      return;
    }
    if (!data.session) return;
    try {
      await verifyEditor(data.session.user);
      showCms(data.session.user);
    } catch (accessError) {
      setStatus(loginStatus, accessError.message, true);
    }
  });
}

setupCms();
