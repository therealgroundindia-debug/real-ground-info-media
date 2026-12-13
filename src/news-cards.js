function safeImageUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function localized(en, te, language) {
  const preferred = language === "te" ? te : en;
  return preferred || en || te || "";
}

export function createArticleCard(article, language) {
  const titleText = localized(article.title_en, article.title_te, language);
  const excerptText = localized(article.excerpt_en, article.excerpt_te, language);
  const categoryText = localized(article.category_en, article.category_te, language);
  const districtText = localized(article.district_en, article.district_te, language);
  const card = document.createElement("article");
  card.className = "live-story-card";
  card.dataset.search = [
    article.title_en,
    article.title_te,
    article.excerpt_en,
    article.excerpt_te,
    article.body_en,
    article.body_te,
    article.category_en,
    article.category_te,
    article.district_en,
    article.district_te,
    ...(article.tags || [])
  ].join(" ").toLocaleLowerCase();

  const imageUrl = safeImageUrl(article.featured_image_url);
  if (imageUrl) {
    const imageLink = document.createElement("a");
    imageLink.className = "article-card-image";
    imageLink.href = `story.html?slug=${encodeURIComponent(article.slug)}`;
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = titleText;
    image.loading = "lazy";
    imageLink.append(image);
    card.append(imageLink);
  }

  const category = document.createElement("p");
  category.className = "story-category";
  category.textContent = categoryText || (language === "te" ? "వార్తలు" : "News");
  if (article.is_breaking) {
    const breaking = document.createElement("span");
    breaking.className = "breaking-label";
    breaking.textContent = language === "te" ? "బ్రేకింగ్" : "BREAKING";
    category.prepend(breaking, document.createTextNode(" "));
  }

  const title = document.createElement("h3");
  const titleLink = document.createElement("a");
  titleLink.href = `story.html?slug=${encodeURIComponent(article.slug)}`;
  titleLink.textContent = titleText;
  title.append(titleLink);

  const excerpt = document.createElement("p");
  excerpt.textContent = excerptText;
  const meta = document.createElement("p");
  meta.className = "article-card-meta";
  const date = article.published_at
    ? new Date(article.published_at).toLocaleDateString(language === "te" ? "te-IN" : "en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
      })
    : "";
  meta.textContent = [districtText, date].filter(Boolean).join(" · ");

  const readLink = document.createElement("a");
  readLink.className = "read-link";
  readLink.href = titleLink.href;
  readLink.textContent = language === "te" ? "కథనం చదవండి →" : "Read story →";
  card.append(category, title, excerpt, meta, readLink);
  return card;
}

export function renderArticleCards(container, articles, language, emptyMessage) {
  if (!articles.length) {
    const status = document.createElement("p");
    status.className = "content-status";
    status.textContent = emptyMessage;
    container.replaceChildren(status);
    return;
  }

  const fragment = document.createDocumentFragment();
  articles.forEach((article) => fragment.append(createArticleCard(article, language)));
  container.replaceChildren(fragment);
}
