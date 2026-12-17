import { getCurrentLanguage, applyLanguage, translate } from "./src/translations.js";
import { isSupabaseConfigured, supabase } from "./src/supabase.js";
import { getYoutubeVideoId, normalizeYoutubeVideoUrl } from "./src/youtube.js";
import { renderArticleCards } from "./src/news-cards.js";
import { initWeather } from "./src/weather.js";
import colorLogoUrl from "./assets/brand/RealGround_logo_color.svg";

const editionPages = {
  en: [
    {
      kicker: "A NOTE FROM THE NEWSROOM · SAMPLE EDITION",
      headline: "The people behind the headlines.",
      deck: "A sample front page for The Real Ground. This design preview shows how reporting, context and community voices can come together in a daily digital edition.",
      leftTitle: "A place for local stories",
      leftText: "The Real Ground is being built around a simple idea: people deserve journalism that takes their everyday concerns seriously. Our newsroom listens, checks what can be established and explains what remains unknown.",
      rightTitle: "Read with context",
      rightText: "This sample issue contains editorial layout copy only. It is not a report of current events and should be replaced with newsroom-reviewed stories before publication.",
      note: "FOR THE UNREPRESENTED. Journalism rooted in the communities it serves."
    },
    {
      kicker: "COMMUNITY · SAMPLE PAGE",
      headline: "Start by listening.",
      deck: "Local reporting begins with the people who live with an issue every day. Their experience helps shape the questions a newsroom asks next.",
      leftTitle: "Make room for more voices",
      leftText: "Community reporting is a conversation, not a shortcut. Contributors can help identify questions and share first-hand observations; editors independently verify information before publication.",
      rightTitle: "What makes a useful tip?",
      rightText: "A clear location, an approximate time and a description of what you personally saw can help a reporter understand where to begin. Never put yourself at risk to collect information.",
      note: "A submission is a starting point for reporting, not proof on its own."
    },
    {
      kicker: "THE NEWSROOM · SAMPLE PAGE",
      headline: "Check the details. Then check again.",
      deck: "Accuracy is a process. Our verification framework asks what can be confirmed, who can speak to it and what context readers need.",
      leftTitle: "Source and place",
      leftText: "We consider where information came from and whether the location can be independently established. When possible, reporters consult primary records and people with direct knowledge.",
      rightTitle: "Time and context",
      rightText: "Images, documents and claims need context. We seek corroboration, distinguish fact from allegation and describe the limits of what a check can establish.",
      note: "A transparent correction is part of responsible journalism."
    },
    {
      kicker: "EDITOR'S NOTE · SAMPLE PAGE",
      headline: "Trust is built in the open.",
      deck: "Readers should be able to understand how a story was reported, what evidence supports it and how to tell us when something needs a second look.",
      leftTitle: "Our commitment",
      leftText: "We aim to report fairly, explain our methods and make corrections clearly when we get something wrong. Our standards apply to every story, including those submitted by the public.",
      rightTitle: "A note about this edition",
      rightText: "This four-page e-paper is a working product preview. It contains no live news, subscriber service, publication archive or newsroom submission backend.",
      note: "Thank you for exploring The Real Ground."
    }
  ],
  te: [
    {
      kicker: "న్యూస్‌రూమ్ గమనిక · నమూనా సంచిక",
      headline: "వార్తల వెనుక ఉన్న మనుషులు.",
      deck: "ది రియల్ గ్రౌండ్ నమూనా ముఖచిత్రం. వార్తా సేకరణ, సందర్భం, స్థానిక ప్రజల గొంతుకలు రోజువారీ డిజిటల్ సంచికలో ఎలా కలుస్తాయో ఈ నమూనా చూపిస్తుంది.",
      leftTitle: "స్థానిక కథనాలకు ఒక వేదిక",
      leftText: "ప్రజల రోజువారీ సమస్యలను తీవ్రంగా పరిగణించే జర్నలిజం అవసరమనే ఆలోచనతో ది రియల్ గ్రౌండ్ రూపుదిద్దుకుంటోంది. మా న్యూస్‌రూమ్ ప్రజల మాట వింటుంది, నిర్ధారించగల అంశాలను పరిశీలిస్తుంది, ఇంకా స్పష్టంకాని విషయాలను వివరిస్తుంది.",
      rightTitle: "సందర్భంతో చదవండి",
      rightText: "ఈ నమూనా సంచికలో రూపకల్పన కోసం రాసిన విషయాలే ఉన్నాయి. ఇవి ప్రస్తుత సంఘటనలపై వార్తలు కావు. ప్రచురణకు ముందు న్యూస్‌రూమ్ సమీక్షించిన కథనాలతో వీటిని భర్తీ చేయాలి.",
      note: "ప్రతి గొంతుకకూ వేదిక. ప్రజల మధ్య నుంచి వెలువడే జర్నలిజం."
    },
    {
      kicker: "సమాజం · నమూనా పేజీ",
      headline: "ముందుగా వినండి.",
      deck: "ఒక సమస్యను ప్రతిరోజూ ఎదుర్కొనే ప్రజలతోనే స్థానిక వార్తా సేకరణ మొదలవుతుంది. వారి అనుభవం న్యూస్‌రూమ్ తదుపరి అడగాల్సిన ప్రశ్నలకు దారి చూపుతుంది.",
      leftTitle: "మరిన్ని గొంతుకలకు చోటివ్వండి",
      leftText: "ప్రజలతో కలిసి వార్తలు సేకరించడం అంటే వారితో సంభాషించడం; అది తొందరపాటు మార్గం కాదు. స్థానిక సహకారులు ప్రశ్నలను గుర్తించడంలో, తాము ప్రత్యక్షంగా చూసిన విషయాలను పంచుకోవడంలో తోడ్పడవచ్చు. ప్రచురణకు ముందు ఎడిటర్లు ప్రతి సమాచారాన్నీ స్వతంత్రంగా నిర్ధారిస్తారు.",
      rightTitle: "వార్తా సూచనలో ఏమి ఉండాలి?",
      rightText: "ప్రదేశం, సుమారు సమయం, మీరు స్వయంగా చూసిన దాని వివరణ ఉంటే రిపోర్టర్ ఎక్కడి నుంచి మొదలుపెట్టాలో తెలుసుకోగలరు. సమాచారం సేకరించేందుకు మీ భద్రతను ప్రమాదంలో పెట్టకండి.",
      note: "ప్రజలు పంపే సమాచారం వార్తా సేకరణకు ఆరంభం మాత్రమే; ఒక్కటే సాక్ష్యం కాదు."
    },
    {
      kicker: "న్యూస్‌రూమ్ · నమూనా పేజీ",
      headline: "వివరాలు చూడండి. మళ్లీ నిర్ధారించండి.",
      deck: "ఖచ్చితత్వం ఒక్కసారి చేసే పని కాదు. ఏమి నిర్ధారించగలం, ఎవరిని అడగాలి, పాఠకులకు ఏ సందర్భం తెలియాలి — వీటిని మా నిజ నిర్ధారణ ప్రక్రియ పరిశీలిస్తుంది.",
      leftTitle: "మూలం, స్థలం",
      leftText: "సమాచారం ఎక్కడి నుంచి వచ్చిందో, ఆ ప్రదేశాన్ని స్వతంత్రంగా నిర్ధారించగలమో చూస్తాం. సాధ్యమైనప్పుడు అసలు రికార్డులను పరిశీలించి, విషయం ప్రత్యక్షంగా తెలిసిన వారితో మాట్లాడతాం.",
      rightTitle: "సమయం, సందర్భం",
      rightText: "చిత్రాలు, పత్రాలు, వాదనలను సందర్భంతోనే అర్థం చేసుకోవాలి. ఇతర ఆధారాలతో పోల్చి చూస్తాం; వాస్తవాలను ఆరోపణల నుంచి వేరు చేసి, ఎంతవరకు నిర్ధారించగలిగామో స్పష్టంగా చెబుతాం.",
      note: "పారదర్శకంగా సవరణలు చేయడం బాధ్యతాయుత జర్నలిజంలో భాగం."
    },
    {
      kicker: "సంపాదకుడి గమనిక · నమూనా పేజీ",
      headline: "నమ్మకం పారదర్శకతతో పెరుగుతుంది.",
      deck: "కథనాన్ని ఎలా సేకరించాం, దానికి ఆధారాలేమిటి, ఏదైనా అంశాన్ని మళ్లీ పరిశీలించాల్సి వస్తే మమ్మల్ని ఎలా సంప్రదించాలి — ఇవి పాఠకులకు స్పష్టంగా తెలియాలి.",
      leftTitle: "మా నిబద్ధత",
      leftText: "న్యాయంగా వార్తలు అందించడం, మా విధానాలను వివరించడం, తప్పు జరిగితే స్పష్టంగా సరిదిద్దడం మా నిబద్ధత. ప్రజలు పంపిన సమాచారంతో వచ్చిన కథనాలకూ ఇవే ప్రమాణాలు వర్తిస్తాయి.",
      rightTitle: "ఈ ఎడిషన్ గురించి",
      rightText: "ఈ నాలుగు పేజీల ఈ-పేపర్ ఒక నమూనా మాత్రమే. ఇందులో ప్రత్యక్ష వార్తలు, చందా సేవ, పాత సంచికల భాండాగారం లేదా వార్తలు పంపే వ్యవస్థ లేవు.",
      note: "ది రియల్ గ్రౌండ్ నమూనాను పరిశీలించినందుకు ధన్యవాదాలు."
    }
  ]
};

const liveStoryGrid = document.querySelector("#live-story-grid");
const featuredStoryGrid = document.querySelector("#featured-story-grid");
const trendingStoryGrid = document.querySelector("#trending-story-grid");
const videoGrid = document.querySelector("#video-grid");
const categoryLinks = document.querySelector("#category-links");
const categoryFilter = document.querySelector("#category-filter");
const breakingStrip = document.querySelector("#breaking-strip");
const breakingNewsList = document.querySelector("#breaking-news-list");
const editionContent = document.querySelector("#edition-content");
const pageCounter = document.querySelector("#page-counter");
const pageNumber = document.querySelector("#paper-page-number");
const pageDots = document.querySelector("#page-dots");
const previousButton = document.querySelector("#previous-page");
const nextButton = document.querySelector("#next-page");
const printEditionPages = document.querySelector("#print-editions");
let currentPage = 0;
let currentLanguage = getCurrentLanguage();

function renderStatus(container, message, isError = false) {
  const status = document.createElement("p");
  status.className = "content-status";
  status.textContent = message;
  if (isError) status.dataset.error = "true";
  container.replaceChildren(status);
}

function renderEditionPage(pageIndex) {
  const pages = editionPages[currentLanguage];
  const page = pages[pageIndex];
  const pageLabel = String(pageIndex + 1).padStart(2, "0");
  document.querySelector("#edition-paper .edition-masthead span").textContent =
    currentLanguage === "te" ? "సంచిక 01 · 12 డిసెంబర్ 2026" : "ISSUE 01 · 12 DECEMBER 2026";

  editionContent.innerHTML = `
    <p class="edition-kicker">${page.kicker}</p>
    <h3>${page.headline}</h3>
    <p class="edition-deck">${page.deck}</p>
    <div class="edition-rule"></div>
    <div class="edition-columns">
      <div><h4>${page.leftTitle}</h4><p>${page.leftText}</p></div>
      <div><h4>${page.rightTitle}</h4><p>${page.rightText}</p></div>
    </div>
    <div class="edition-rule"></div>
    <p class="edition-note">${page.note}</p>`;

  pageCounter.textContent = `${translate("ui.page").toLocaleUpperCase()} ${pageIndex + 1} ${currentLanguage === "te" ? "/" : "OF"} ${pages.length}`;
  pageNumber.textContent = pageLabel;
  previousButton.disabled = pageIndex === 0;
  nextButton.disabled = pageIndex === pages.length - 1;
  previousButton.setAttribute("aria-label", translate("epaper.previous"));
  nextButton.setAttribute("aria-label", translate("epaper.next"));
  pageDots.querySelectorAll("button").forEach((button, index) => {
    button.setAttribute("aria-label", `${translate("ui.page")} ${index + 1}`);
    if (index === pageIndex) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

function buildPrintEdition(language) {
  printEditionPages.replaceChildren();
  const issueLabel = language === "te" ? "సంచిక 01 · 12 డిసెంబర్ 2026" : "ISSUE 01 · 12 DECEMBER 2026";
  editionPages[language].forEach((page, index) => {
    const printPage = document.createElement("article");
    printPage.className = "print-edition-page";
    printPage.innerHTML = `
      <div class="edition-masthead">
        <img src="${colorLogoUrl}" alt="">
        <span>${issueLabel}</span>
      </div>
      <div class="edition-content">
        <p class="edition-kicker">${page.kicker}</p>
        <h3>${page.headline}</h3>
        <p class="edition-deck">${page.deck}</p>
        <div class="edition-rule"></div>
        <div class="edition-columns">
          <div><h4>${page.leftTitle}</h4><p>${page.leftText}</p></div>
          <div><h4>${page.rightTitle}</h4><p>${page.rightText}</p></div>
        </div>
        <div class="edition-rule"></div>
        <p class="edition-note">${page.note}</p>
      </div>
      <div class="edition-footer"><span>FOR THE UNREPRESENTED.</span><span>${String(index + 1).padStart(2, "0")}</span></div>`;
    printEditionPages.append(printPage);
  });
}

const ARTICLE_CARD_FIELDS = "slug, category_slug, category_en, category_te, title_en, title_te, excerpt_en, excerpt_te, published_at, featured_image_url, district_en, district_te, tags, is_breaking, view_count";

async function loadCategories() {
  if (!isSupabaseConfigured) {
    renderStatus(categoryLinks, translate("news.notConfigured"));
    return;
  }

  const { data, error } = await supabase
    .from("categories")
    .select("slug, name_en, name_te")
    .eq("is_active", true)
    .order("sort_order");

  if (error) {
    console.error("Could not load news categories:", error.message);
    renderStatus(categoryLinks, translate("portal.loadingCategories"), true);
    return;
  }

  const categoryFragment = document.createDocumentFragment();
  const filterFragment = document.createDocumentFragment();
  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = translate("portal.allCategories");
  filterFragment.append(allOption);
  data.forEach((category) => {
    const link = document.createElement("a");
    link.className = "category-chip";
    link.href = `browse.html?category=${encodeURIComponent(category.slug)}`;
    link.textContent = currentLanguage === "te" ? category.name_te : category.name_en;
    categoryFragment.append(link);

    const option = document.createElement("option");
    option.value = category.slug;
    option.textContent = currentLanguage === "te" ? category.name_te : category.name_en;
    filterFragment.append(option);
  });
  categoryLinks.replaceChildren(categoryFragment);
  categoryFilter.replaceChildren(filterFragment);
}

async function loadBreakingStories() {
  if (!isSupabaseConfigured) return;
  const { data, error } = await supabase
    .from("articles")
    .select("slug, title_en, title_te")
    .eq("status", "published")
    .eq("is_breaking", true)
    .order("priority", { ascending: true })
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(5);

  if (error) {
    console.error("Could not load breaking stories:", error.message);
    return;
  }
  if (!data.length) {
    breakingStrip.hidden = true;
    return;
  }

  const fragment = document.createDocumentFragment();
  data.forEach((story) => {
    const link = document.createElement("a");
    link.href = `story.html?slug=${encodeURIComponent(story.slug)}`;
    link.textContent = (currentLanguage === "te" ? story.title_te : story.title_en) || story.title_en || story.title_te;
    fragment.append(link);
  });
  breakingNewsList.replaceChildren(fragment);
  breakingStrip.hidden = false;
}

function createPoliticalChessboardCard() {
  const card = document.createElement("article");
  card.className = "live-story-card";
  card.innerHTML =
    '<p class="story-category">INTERACTIVE FEATURE · ANDHRA PRADESH</p>' +
    '<h3><a href="political-chessboard.html">The Political Chessboard: Andhra Pradesh 2029</a></h3>' +
    '<p>Explore the political leaders, parties and public rivalries shaping the road to 2029 on an interactive 3D board.</p>' +
    '<p class="article-card-meta">December 2026 · Editorial feature</p>' +
    '<a class="read-link" href="political-chessboard.html">Open the interactive board →</a>';
  return card;
}

async function loadArticleCollection(container, { featured = false, trending = false } = {}) {
  let query = supabase
    .from("articles")
    .select(ARTICLE_CARD_FIELDS)
    .eq("status", "published");

  if (featured) query = query.eq("is_featured", true);
  if (trending) query = query.order("view_count", { ascending: false });
  query = query.order("priority", { ascending: true }).order("published_at", { ascending: false, nullsFirst: false }).limit(6);

  const { data, error } = await query;
  if (error) {
    console.error("Could not load published stories:", error.message);
    if (featured) container.replaceChildren(createPoliticalChessboardCard());
    else renderStatus(container, translate("portal.loadingStories"), true);
    return;
  }
  renderArticleCards(container, data, currentLanguage, translate("news.none"));
  if (featured) container.prepend(createPoliticalChessboardCard());
}

async function loadPublishedStories() {
  if (!isSupabaseConfigured) {
    renderStatus(liveStoryGrid, translate("news.notConfigured"));
    featuredStoryGrid.replaceChildren(createPoliticalChessboardCard());
    renderStatus(trendingStoryGrid, translate("news.notConfigured"));
    return;
  }
  await Promise.all([
    loadArticleCollection(liveStoryGrid),
    loadArticleCollection(featuredStoryGrid, { featured: true }),
    loadArticleCollection(trendingStoryGrid, { trending: true }),
    loadCategories(),
    loadBreakingStories()
  ]);
}

async function loadPublishedVideos() {
  if (!isSupabaseConfigured) {
    renderStatus(videoGrid, translate("video.notConfigured"));
    return;
  }

  const { data, error } = await supabase
    .from("videos")
    .select("id, youtube_url, title_en, title_te, description_en, description_te, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(6);

  if (error) {
    console.error("Could not load published videos:", error.message);
    renderStatus(
      videoGrid,
      currentLanguage === "te" ? "వీడియోలు లోడ్ కాలేదు. కొద్దిసేపటి తర్వాత మళ్లీ ప్రయత్నించండి." : "Published videos could not be loaded. Please try again later.",
      true
    );
    return;
  }

  if (!data.length) {
    renderStatus(videoGrid, translate("video.none"));
    return;
  }

  const fragment = document.createDocumentFragment();
  data.forEach((video) => {
    const href = normalizeYoutubeVideoUrl(video.youtube_url);
    const videoId = getYoutubeVideoId(video.youtube_url);
    if (!href || !videoId) {
      console.error(`Skipped video ${video.id}: its YouTube URL is invalid.`);
      return;
    }

    const card = document.createElement("article");
    card.className = "video-card";
    const thumbnailLink = document.createElement("a");
    thumbnailLink.className = "video-thumbnail";
    thumbnailLink.href = href;
    thumbnailLink.target = "_blank";
    thumbnailLink.rel = "noopener noreferrer";
    thumbnailLink.setAttribute("aria-label", translate("video.open"));
    const thumbnail = document.createElement("img");
    thumbnail.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    thumbnail.alt = "";
    thumbnail.loading = "lazy";
    thumbnail.referrerPolicy = "no-referrer";
    thumbnail.addEventListener("error", () => thumbnail.remove(), { once: true });
    const play = document.createElement("span");
    play.className = "video-play";
    play.setAttribute("aria-hidden", "true");
    play.textContent = "▶";
    thumbnailLink.append(thumbnail, play);

    const copy = document.createElement("div");
    copy.className = "video-copy";
    const title = document.createElement("h3");
    const titleLink = document.createElement("a");
    titleLink.href = href;
    titleLink.target = "_blank";
    titleLink.rel = "noopener noreferrer";
    titleLink.textContent = currentLanguage === "te" ? video.title_te : video.title_en;
    title.append(titleLink);
    const description = document.createElement("p");
    description.textContent = currentLanguage === "te" ? video.description_te : video.description_en;
    const watch = document.createElement("a");
    watch.className = "read-link";
    watch.href = href;
    watch.target = "_blank";
    watch.rel = "noopener noreferrer";
    watch.append(document.createTextNode(translate("video.open")), document.createTextNode(" ↗"));
    copy.append(title, description, watch);
    card.append(thumbnailLink, copy);
    fragment.append(card);
  });

  if (!fragment.childElementCount) {
    renderStatus(
      videoGrid,
      currentLanguage === "te" ? "ప్రచురిత వీడియోల లింకులు చెల్లుబాటు కావడం లేదు. ఎడిటర్‌ను సంప్రదించండి." : "Published video links are invalid. Please contact an editor.",
      true
    );
    return;
  }
  videoGrid.replaceChildren(fragment);
}

function renderPublishedContent() {
  loadPublishedStories();
  loadPublishedVideos();
}

function setLanguage(language) {
  currentLanguage = language === "te" ? "te" : "en";
  applyLanguage(currentLanguage);
  window.dispatchEvent(new Event("real-ground-language-change"));
  updateDate();
  renderEditionPage(currentPage);
  buildPrintEdition(currentLanguage);
  updateArchiveButton(archiveButton.getAttribute("aria-expanded") === "true");
  if (isSupabaseConfigured) renderPublishedContent();
  else {
    renderStatus(liveStoryGrid, translate("news.notConfigured"));
    renderStatus(featuredStoryGrid, translate("news.notConfigured"));
    renderStatus(trendingStoryGrid, translate("news.notConfigured"));
    renderStatus(categoryLinks, translate("news.notConfigured"));
    renderStatus(videoGrid, translate("video.notConfigured"));
  }
}

const menuToggle = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector("#primary-nav");
menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  primaryNav.classList.toggle("is-open", !isExpanded);
});

primaryNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle.setAttribute("aria-expanded", "false");
    primaryNav.classList.remove("is-open");
  });
});

document.querySelector("#language-toggle").addEventListener("click", () => {
  setLanguage(currentLanguage === "en" ? "te" : "en");
});

document.querySelector("#print-edition").addEventListener("click", () => window.print());

const archiveButton = document.querySelector("#show-archive");
const archivePanel = document.querySelector("#edition-archive");
function updateArchiveButton(isExpanded) {
  archiveButton.innerHTML =
    `<span data-i18n="epaper.archive">${translate("epaper.archive")}</span> <span aria-hidden="true">${isExpanded ? "−" : "＋"}</span>`;
}
archiveButton.addEventListener("click", () => {
  const isExpanded = archiveButton.getAttribute("aria-expanded") === "true";
  archiveButton.setAttribute("aria-expanded", String(!isExpanded));
  archivePanel.hidden = isExpanded;
  updateArchiveButton(!isExpanded);
});

const reportDialog = document.querySelector("#report-dialog");
document.querySelectorAll("[data-open-report]").forEach((button) => {
  button.addEventListener("click", () => reportDialog.showModal());
});

document.querySelector("#report-form").addEventListener("submit", (event) => {
  event.preventDefault();
  document.querySelector("#form-status").textContent = translate("report.sent");
});

pageDots.replaceChildren();
editionPages.en.forEach((page, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", `${translate("ui.page")} ${index + 1}`);
  button.addEventListener("click", () => {
    currentPage = index;
    renderEditionPage(currentPage);
  });
  pageDots.append(button);
});

previousButton.addEventListener("click", () => {
  if (currentPage > 0) {
    currentPage -= 1;
    renderEditionPage(currentPage);
  }
});

nextButton.addEventListener("click", () => {
  if (currentPage < editionPages.en.length - 1) {
    currentPage += 1;
    renderEditionPage(currentPage);
  }
});

function updateDate() {
  const today = new Date();
  const locale = currentLanguage === "te" ? "te-IN" : "en-IN";
  document.querySelector("#edition-date").textContent =
    `${today.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${currentLanguage === "te" ? "భారత ఎడిషన్" : "INDIA EDITION"}`.toLocaleUpperCase(locale);
  document.querySelector("#copyright-year").textContent = String(today.getFullYear());
}

applyLanguage(currentLanguage);
initWeather();
updateDate();
renderEditionPage(currentPage);
buildPrintEdition(currentLanguage);
if (isSupabaseConfigured) renderPublishedContent();
else {
  renderStatus(liveStoryGrid, translate("news.notConfigured"));
  renderStatus(featuredStoryGrid, translate("news.notConfigured"));
  renderStatus(trendingStoryGrid, translate("news.notConfigured"));
  renderStatus(categoryLinks, translate("news.notConfigured"));
  renderStatus(videoGrid, translate("video.notConfigured"));
}
