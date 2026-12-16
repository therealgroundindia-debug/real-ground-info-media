import { getCurrentLanguage, applyLanguage, translate } from "./translations.js";
import { isSupabaseConfigured, supabase } from "./supabase.js";
import { normalizeYoutubeVideoUrl } from "./youtube.js";
import { renderArticleCards } from "./news-cards.js";

const storyArticle = document.querySelector("#story-article");
let currentLanguage = getCurrentLanguage();
let currentStory = null;
let currentMessageKey = null;
let currentMessageIsError = false;
let storyRenderId = 0;

function localized(en, te) {
  const preferred = currentLanguage === "te" ? te : en;
  return preferred || en || te || "";
}

function safeWebUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function renderMessage(key, isError = false) {
  currentMessageKey = key;
  currentMessageIsError = isError;
  const status = document.createElement("p");
  status.className = "content-status";
  status.textContent = translate(key);
  if (isError) status.dataset.error = "true";
  storyArticle.replaceChildren(status);
}

function createShareLink(label, url) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = label;
  return link;
}

function renderStory() {
  if (!currentStory) return;
  const renderId = ++storyRenderId;
  currentMessageKey = null;
  const story = currentStory;
  const title = localized(story.title_en, story.title_te);
  const excerpt = localized(story.excerpt_en, story.excerpt_te);
  const body = localized(story.body_en, story.body_te);
  const categoryName = localized(story.category_en, story.category_te);
  const authorName = localized(story.author_name_en, story.author_name_te);
  const district = localized(story.district_en, story.district_te);
  document.title = `${title} — The Real Ground`;
  document.querySelector('meta[name="description"]').content =
    localized(story.seo_description_en, story.seo_description_te) || excerpt;
  document.querySelector('meta[property="og:title"]').content =
    localized(story.seo_title_en, story.seo_title_te) || title;
  document.querySelector('meta[property="og:description"]').content = excerpt;
  document.querySelector('meta[property="og:url"]').content = window.location.href;

  const category = document.createElement("a");
  category.className = "story-category";
  category.href = `browse.html?category=${encodeURIComponent(story.category_slug)}`;
  category.textContent = categoryName;
  const headline = document.createElement("h1");
  headline.textContent = title;

  const subheadlineText = localized(story.subheadline_en, story.subheadline_te);
  const subheadline = document.createElement("p");
  subheadline.className = "story-subheadline";
  subheadline.textContent = subheadlineText;
  subheadline.hidden = !subheadlineText;

  const standfirst = document.createElement("p");
  standfirst.className = "story-excerpt";
  standfirst.textContent = excerpt;

  const date = story.published_at
    ? new Date(story.published_at).toLocaleDateString(currentLanguage === "te" ? "te-IN" : "en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
      })
    : "";
  const byline = document.createElement("div");
  byline.className = "story-byline";
  const authorPrefix = document.createElement("span");
  authorPrefix.textContent = `${translate("story.author")} `;
  const authorLink = document.createElement("a");
  authorLink.href = `browse.html?author=${encodeURIComponent(story.author_slug)}`;
  authorLink.textContent = authorName;
  byline.append(authorPrefix, authorLink);
  if (date) {
    const dateText = document.createElement("span");
    dateText.textContent = ` · ${date}`;
    byline.append(dateText);
  }
  if (district) {
    const districtLink = document.createElement("a");
    districtLink.href = `browse.html?state=${encodeURIComponent(story.state_code)}&district=${encodeURIComponent(story.district_en)}`;
    districtLink.textContent = ` · ${translate("story.location")}: ${district}`;
    byline.append(districtLink);
  }

  const media = [];
  const imageUrl = safeWebUrl(story.featured_image_url);
  if (imageUrl) {
    const figure = document.createElement("figure");
    figure.className = "story-feature-image";
    const imagePath = new URL(imageUrl).pathname.toLowerCase();
    if (imagePath.endsWith(".svg") || /(?:infographic|illustration|poster)\.(?:png|webp|jpe?g)$/.test(imagePath)) {
      figure.classList.add("story-feature-image--graphic");
    }
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = title;
    image.fetchPriority = "high";
    figure.append(image);
    media.push(figure);
  }

  const storyVideoUrl = (story.video_url || "").trim();
  const localVideoUrl = /^\/videos\/[^?#]+\.(?:mp4|webm|ogg)$/i.test(storyVideoUrl);
  if (localVideoUrl) {
    const video = document.createElement("video");
    video.className = "story-native-video";
    video.src = storyVideoUrl;
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;
    video.setAttribute("aria-label", title);
    media.push(video);
  } else {
    const videoUrl = normalizeYoutubeVideoUrl(storyVideoUrl);
    if (videoUrl) {
      const videoLink = document.createElement("a");
      videoLink.className = "button button-dark story-video-link";
      videoLink.href = videoUrl;
      videoLink.target = "_blank";
      videoLink.rel = "noopener noreferrer";
      videoLink.textContent = `${translate("story.video")} ↗`;
      media.push(videoLink);
    }
  }

  const galleryUrls = Array.isArray(story.gallery_urls)
    ? story.gallery_urls.map(safeWebUrl).filter(Boolean)
    : [];
  if (galleryUrls.length) {
    const gallery = document.createElement("div");
    gallery.className = "story-gallery";
    galleryUrls.forEach((url, index) => {
      const image = document.createElement("img");
      image.src = url;
      image.alt = `${title} — ${index + 1}`;
      image.loading = "lazy";
      gallery.append(image);
    });
    media.push(gallery);
  }

  const bodyContainer = document.createElement("div");
  bodyContainer.className = "story-body";
  body.split(/\n{2,}/).filter(Boolean).forEach((paragraphText) => {
    const paragraph = document.createElement("p");
    paragraph.textContent = paragraphText;
    bodyContainer.append(paragraph);
  });

  const share = document.createElement("section");
  share.className = "story-share";
  const shareHeading = document.createElement("h2");
  shareHeading.textContent = translate("story.share");
  const shareLinks = document.createElement("div");
  shareLinks.className = "story-share-links";
  const storyUrl = window.location.href;
  shareLinks.append(
    createShareLink("WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${title} ${storyUrl}`)}`),
    createShareLink("Facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(storyUrl)}`),
    createShareLink("X", `https://twitter.com/intent/tweet?url=${encodeURIComponent(storyUrl)}&text=${encodeURIComponent(title)}`)
  );
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.className = "text-button";
  copyButton.textContent = translate("story.copyLink");
  const copyStatus = document.createElement("span");
  copyStatus.setAttribute("role", "status");
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(storyUrl);
      copyStatus.textContent = translate("story.copySuccess");
    } catch (error) {
      console.error("Could not copy story link:", error);
      copyStatus.textContent = storyUrl;
    }
  });
  shareLinks.append(copyButton, copyStatus);
  share.append(shareHeading, shareLinks);

  const tags = document.createElement("nav");
  tags.className = "story-tags";
  tags.setAttribute("aria-label", "Story tags");
  (story.tags || []).forEach((tag) => {
    const tagLink = document.createElement("a");
    tagLink.href = `browse.html?tag=${encodeURIComponent(tag)}`;
    tagLink.textContent = `#${tag}`;
    tags.append(tagLink);
  });

  const back = document.createElement("a");
  back.className = "story-back";
  back.href = "index.html#latest";
  back.textContent = `← ${translate("story.back")}`;
  storyArticle.replaceChildren(category, headline, subheadline, standfirst, byline, ...media, bodyContainer, tags, share, back);
  loadRelatedStories(story, renderId).catch((error) => console.error("Could not load related stories:", error));
}

async function loadRelatedStories(story, renderId) {
  const { data, error } = await supabase
    .from("articles")
    .select("slug, category_slug, category_en, category_te, title_en, title_te, excerpt_en, excerpt_te, published_at, featured_image_url, district_en, district_te, tags, is_breaking, view_count")
    .eq("status", "published")
    .eq("category_slug", story.category_slug)
    .neq("slug", story.slug)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(3);

  if (error) {
    console.error("Could not load related stories:", error.message);
    return;
  }
  if (!data.length || renderId !== storyRenderId) return;
  const section = document.createElement("section");
  section.className = "related-stories";
  const heading = document.createElement("h2");
  heading.textContent = translate("story.related");
  const grid = document.createElement("div");
  grid.className = "live-story-grid";
  section.append(heading, grid);
  renderArticleCards(grid, data, currentLanguage, "");
  storyArticle.append(section);
}

async function recordView(slug) {
  const storageKey = `real-ground-view:${slug}`;
  if (sessionStorage.getItem(storageKey)) return;
  const { error } = await supabase.rpc("record_article_view", { p_slug: slug });
  if (error) {
    console.error("Could not record story view:", error.message);
    return;
  }
  sessionStorage.setItem(storageKey, "1");
}

async function loadStory() {
  const slug = new URLSearchParams(window.location.search).get("slug");
  if (!slug) {
    renderMessage("story.missing", true);
    return;
  }
  if (!isSupabaseConfigured) {
    renderMessage("story.notConfigured", true);
    return;
  }

  const { data, error } = await supabase
    .from("articles")
    .select("slug, category_slug, category_en, category_te, title_en, title_te, subheadline_en, subheadline_te, excerpt_en, excerpt_te, body_en, body_te, author_name_en, author_name_te, author_slug, district_en, district_te, state_code, featured_image_url, video_url, gallery_urls, tags, published_at, seo_title_en, seo_title_te, seo_description_en, seo_description_te")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    console.error("Could not load story:", error.message);
    renderMessage("story.loadFailed", true);
    return;
  }
  if (!data) {
    renderMessage("story.missing");
    return;
  }
  currentStory = data;
  renderStory();
  recordView(data.slug).catch((viewError) => console.error("Could not record story view:", viewError));
}

document.querySelector("#language-toggle").addEventListener("click", () => {
  currentLanguage = currentLanguage === "en" ? "te" : "en";
  applyLanguage(currentLanguage);
  if (currentStory) renderStory();
  else if (currentMessageKey) renderMessage(currentMessageKey, currentMessageIsError);
});

document.querySelector("#copyright-year").textContent = String(new Date().getFullYear());
applyLanguage(currentLanguage);
loadStory();
