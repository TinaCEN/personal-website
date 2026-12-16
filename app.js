import { about, contents, en, filters, intro, profile, projects, ui } from "./data.js?v=53";
import { signPaths } from "./signature-draw.js?v=1";

const root = document.getElementById("root");
const TALK_PHRASES = ["Builder", "Designer", "Creator", "Developer", "Thinking", "Let’s Talk"];
const TALK_POOL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const TALK_SLOTS = Math.max(...TALK_PHRASES.map((phrase) => phrase.length));
const LANG_KEY = "cen-lang";
const THEME_KEY = "cen-theme";

let lang = "zh";
let theme = "dark";
try {
  lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "zh";
  theme = localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
} catch {
  lang = "zh";
  theme = "dark";
}

let filter = "all";
let unlockedSlug = "";
let talkTimer = 0;
let phraseTimer = 0;
let talkRaf = 0;
let talkAlignObserver = null;
let tocRaf = 0;
let tocFlash = 0;
let phraseIndex = 0;
let visionIdle = 0;
let visionBound = false;
let visionSettleTimers = [];
const CV_POOL = "01ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#%$<>/\\|[]{}";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function route() {
  const hash = location.hash.replace(/^#/, "") || "/";
  const work = hash.match(/^\/work\/([a-z0-9-]+)/i);
  if (work) return { name: "project", slug: work[1] };
  return { name: "home", hash };
}

function isEn() {
  return lang === "en";
}

function t() {
  return ui[lang] || ui.zh;
}

function setLang(next) {
  lang = next === "en" ? "en" : "zh";
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = isEn() ? "en" : "zh-CN";
}

function setTheme(next) {
  theme = next === "light" ? "light" : "dark";
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
  document.documentElement.dataset.theme = theme;
}

function localized(item) {
  const extra = isEn() ? en.projects[item.slug] : null;
  const heading = extra?.title || (isEn() ? item.titleEn : item.title);
  const sub = isEn() ? (item.title !== heading ? item.title : item.titleEn) : item.titleEn;
  const same = heading.trim().toLowerCase() === String(sub || "").trim().toLowerCase();
  return {
    ...item,
    heading,
    sub: same ? "" : sub,
    excerpt: extra?.excerpt || item.excerpt,
    description: extra?.description || item.description,
    tags: extra?.tags || item.tags,
    client: extra?.client || item.client,
  };
}

function aboutCopy() {
  return isEn() ? en.about : about;
}

const ABOUT_MARKS = [
  "视觉传达背景×交互体验设计",
  "普通话、粤语和英语",
  "阿里巴巴淘宝闪购",
  "APPLE「好点子」",
  "腾讯微信支付",
  "国民品牌欧诗漫",
  "香港理工大学",
  "中国美术学院",
  "香港科学院",
  "亿级产品",
  "中美",
];

const ABOUT_LOGOS = {
  中国美术学院: { src: "/schools/caa.png?v=2", crop: "caa" },
  香港理工大学: { src: "/schools/polyu.png?v=1", crop: "polyu" },
  阿里巴巴淘宝闪购: { src: "/brands/taobao.png?v=1", brand: "taobao" },
  腾讯微信支付: { src: "/brands/wechat-pay.png?v=1" },
  国民品牌欧诗漫: { src: "/brands/osm.png?v=1", brand: "osm" },
  香港科学院: { src: "/brands/hkstp.png?v=1", crop: "hkstp" },
  "APPLE「好点子」": { src: "/brands/apple.png?v=1" },
};

function markAbout(text) {
  const ranges = [];
  ABOUT_MARKS.forEach((phrase) => {
    let from = 0;
    while (from < text.length) {
      const at = text.indexOf(phrase, from);
      if (at < 0) break;
      const end = at + phrase.length;
      if (!ranges.some((range) => at < range.end && end > range.start)) ranges.push({ start: at, end, phrase });
      from = end;
    }
  });
  ranges.sort((a, b) => a.start - b.start);
  let html = "";
  let cursor = 0;
  ranges.forEach((range) => {
    html += escapeHtml(text.slice(cursor, range.start));
    const logo = ABOUT_LOGOS[range.phrase];
    const card = logo
      ? `<span class="about-school-card"${logo.crop ? ` data-school="${logo.crop}"` : ` data-logo="brand"${logo.brand ? ` data-brand="${logo.brand}"` : ""}`}>${
          logo.crop
            ? `<span class="logo-crop"><img src="${logo.src}" alt="" /></span>`
            : `<img src="${logo.src}" alt="" />`
        }</span>`
      : "";
    html += `<span class="about-mark${logo ? " about-school" : ""}" style="--d:${markAbout.n * 50}ms">${escapeHtml(range.phrase)}${card}</span>`;
    markAbout.n += 1;
    cursor = range.end;
  });
  return html + escapeHtml(text.slice(cursor));
}

function introCopy() {
  return isEn() ? en.intro : intro;
}

function navMarkup(solid) {
  const copy = t();
  return `
    <header class="nav ${solid ? "is-solid" : ""}">
      <a href="#/" class="nav-logo" aria-label="CEN Sitian home">
        <span class="nav-blob" aria-hidden="true">
          <img src="/nav-blob.gif?v=1" alt="" />
        </span>
        <span class="nav-wordmark">CEN Sitian</span>
      </a>
      <nav class="nav-links" aria-label="Primary">
        <div>
          <a href="#/work">${copy.work}</a>
          <a href="#/services">${copy.contents}</a>
        </div>
        <div>
          <a href="#/about">${copy.about}</a>
          <a href="#/contact">${copy.contact}</a>
        </div>
      </nav>
      <div class="nav-tools">
        <div class="nav-lang" role="group" aria-label="${copy.lang}">
          <button type="button" data-lang="zh" class="${isEn() ? "" : "is-on"}" aria-pressed="${isEn() ? "false" : "true"}">中</button>
          <span aria-hidden="true">/</span>
          <button type="button" data-lang="en" class="${isEn() ? "is-on" : ""}" aria-pressed="${isEn() ? "true" : "false"}">EN</button>
        </div>
        <div class="nav-theme" role="group" aria-label="${copy.theme}">
          <button type="button" data-theme="light" class="${theme === "light" ? "is-on" : ""}" aria-pressed="${theme === "light" ? "true" : "false"}" aria-label="${copy.themeLight}">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="1.5" />
              <path d="M12 2.6v2.3M12 19.1v2.3M2.6 12h2.3M19.1 12h2.3M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
          </button>
          <button type="button" data-theme="dark" class="${theme === "dark" ? "is-on" : ""}" aria-pressed="${theme === "dark" ? "true" : "false"}" aria-label="${copy.themeDark}">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.6 3.2a7.6 7.6 0 1 0 5.2 13.2A6.4 6.4 0 0 1 15.6 3.2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  `;
}

function reveal(html, delay, extraClass = "") {
  return `<span class="footer-line${extraClass ? ` ${extraClass}` : ""}" style="--d:${delay}ms"><span class="footer-line-inner">${html}</span></span>`;
}

function footerMarkup() {
  return `
    <footer class="footer" id="contact">
      ${reveal("Let’s talk ☕️ ☕️ ☕️", 0, "footer-kicker")}
      <a class="footer-mail" href="mailto:${profile.email}">${reveal(profile.email, 70)}</a>
      <div class="footer-row">
        <div>
          ${reveal(profile.nameEn, 140)}
          ${reveal(profile.role, 180)}
        </div>
        <div>
          ${reveal(`<a href="tel:${profile.phone.replaceAll(" ", "")}">${profile.phone}</a>`, 180)}
          ${reveal(`Wechat：${profile.wechat}`, 220)}
        </div>
        <div>
          ${reveal(
            `<div class="footer-actions">
            <a href="mailto:${profile.email}">Email</a>
            <div class="footer-socials">
              <a
                class="footer-icon"
                href="${profile.xhs}"
                target="_blank"
                rel="noreferrer"
                aria-label="${t().xhs} ${profile.xhsId}"
                title="${t().xhs} ${profile.xhsId}"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7.15 3h9.7A4.15 4.15 0 0 1 21 7.15v9.7A4.15 4.15 0 0 1 16.85 21h-9.7A4.15 4.15 0 0 1 3 16.85v-9.7A4.15 4.15 0 0 1 7.15 3Zm4.85 4.35c-2.9 1.28-4.85 3.72-4.85 6.4a4.85 4.85 0 1 0 9.7 0c0-2.68-1.95-5.12-4.85-6.4Zm0 4.05a2.35 2.35 0 1 1 0 4.7 2.35 2.35 0 0 1 0-4.7Z" />
                </svg>
              </a>
              <a
                class="footer-icon"
                href="${profile.linkedin}"
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                title="LinkedIn"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM6.87 20.45H3.56V9h3.31v11.45z" />
                </svg>
              </a>
              <a
                class="footer-icon"
                href="${profile.github}"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub TinaCEN"
                title="GitHub"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 .5A11.5 11.5 0 0 0 8.34 22.87c.58.1.79-.25.79-.56v-2.17c-3.22.7-3.9-1.55-3.9-1.55-.53-1.34-1.3-1.7-1.3-1.7-1.06-.73.08-.72.08-.72 1.17.08 1.79 1.2 1.79 1.2 1.04 1.78 2.73 1.27 3.4.97.1-.75.41-1.27.74-1.56-2.57-.29-5.27-1.29-5.27-5.73 0-1.27.45-2.3 1.2-3.12-.12-.3-.52-1.48.11-3.08 0 0 .97-.31 3.18 1.19a11.1 11.1 0 0 1 5.8 0c2.2-1.5 3.17-1.19 3.17-1.19.64 1.6.24 2.78.12 3.08.75.82 1.2 1.85 1.2 3.12 0 4.45-2.7 5.43-5.28 5.72.42.36.79 1.08.79 2.18v3.24c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
                </svg>
              </a>
            </div>
          </div>`,
            280
          )}
        </div>
      </div>
      <p class="footer-giant">${reveal(`<canvas class="tech-text" data-text="CEN Sitian" role="img" aria-label="CEN Sitian"></canvas>`, 360)}</p>
    </footer>
  `;
}

function arcsMarkup(side) {
  return `
    <svg class="talk-arcs talk-arcs--${side}" viewBox="0 0 140 220" aria-hidden="true">
      <path d="M104 20 A 90 90 0 0 0 104 200" />
      <path d="M98 40 A 70 70 0 0 0 98 180" />
      <path d="M92 58 A 52 52 0 0 0 92 162" />
      <path d="M88 76 A 34 34 0 0 0 88 144" />
    </svg>
  `;
}

function markNames(text, names) {
  let html = escapeHtml(text);
  const marks = isEn()
    ? {
        "Taobao Flash Buy": { className: "is-flashbuy", href: "#/work/taobao-flashbuy" },
        "Weixin Pay": { className: "is-weixin", href: "#/work/weixin-treat" },
        OSM: { className: "is-osmu" },
      }
    : {
        淘宝闪购: { className: "is-flashbuy", href: "#/work/taobao-flashbuy" },
        微信支付: { className: "is-weixin", href: "#/work/weixin-treat" },
        欧诗漫: { className: "is-osmu" },
      };
  names.forEach((name) => {
    const mark = marks[name];
    const label = escapeHtml(name);
    if (!mark) return;
    html = html.replaceAll(
      label,
      mark.href
        ? `<a class="hero-mark ${mark.className}" href="${mark.href}">${label}</a>`
        : `<em class="${mark.className}">${label}</em>`
    );
  });
  return html;
}

function signatureMarkup() {
  const pen = signPaths.map((d) => `<path pathLength="1" d="${d}" />`).join("");
  return `
    <svg class="polaroid-sign" viewBox="0 0 781 168" role="img" aria-label="${escapeHtml(intro.caption)}">
      <defs>
        <mask id="tina-sign-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="781" height="168">
          <g class="sign-pen">${pen}</g>
        </mask>
      </defs>
      <image href="/signature.png" width="781" height="168" mask="url(#tina-sign-mask)" />
    </svg>
  `;
}

function homeMarkup() {
  const list = filter === "all" ? projects : projects.filter((item) => item.category === filter);
  const hero = introCopy();
  const story = aboutCopy();
  return `
    ${navMarkup(false)}
    <main>
      <section class="hero" aria-label="Intro">
        <div class="hero-layout">
          <figure class="polaroid">
            <div class="polaroid-window">
              <img class="polaroid-shot" src="${intro.portrait}" alt="${escapeHtml(profile.name)}" />
            </div>
            <img class="polaroid-frame" src="${intro.frame}" alt="" />
            ${signatureMarkup()}
          </figure>
          <div class="hero-copy">
            <h1>${hero.lead.map((line) => escapeHtml(line)).join("<br>")}</h1>
            <p>${markNames(hero.experience, hero.marks)}</p>
          </div>
        </div>
      </section>

      <section class="talk" id="contact-cta">
        ${arcsMarkup("left")}
        ${arcsMarkup("right")}
        <div class="talk-core">
          <p class="talk-kicker">Who am I?</p>
          <p class="talk-word" aria-label="Who am I">
            ${Array.from(
              { length: TALK_SLOTS },
              () => `<span class="talk-slot is-empty" aria-hidden="true"><span class="talk-reel"><i>&nbsp;</i></span></span>`
            ).join("")}
          </p>
        </div>
        <a class="talk-start" href="#/about">
          <span>START</span>
          <i aria-hidden="true">+</i>
        </a>
      </section>

      <section class="toc" id="services">
        <div class="section-kicker"><span>Contents</span><span>(04)</span></div>
        <div class="toc-stage">
          ${contents
            .map(
              (item) => `
            <a class="toc-row" href="#/work" data-filter="${item.filter}" data-imgs="${(item.previews || [item.cover]).join("|")}">
              <span class="toc-bar"></span>
              <span class="toc-word">${item.keyword}</span>
              <span class="toc-no">(${item.no})</span>
              <h2>${item.title}</h2>
            </a>`
            )
            .join("")}
        </div>
        <div class="toc-preview" aria-hidden="true"><img alt="" /></div>
      </section>

      <section class="cases" id="work">
        <div class="cases-head">
          <h2>Selected Cases</h2>
          <ul class="filters">
            ${filters
              .map((f) => {
                const count =
                  f.id === "all" ? projects.length : projects.filter((item) => item.category === f.id).length;
                return `<li><button type="button" data-filter="${f.id}" class="${
                  filter === f.id ? "is-on" : ""
                }">${f.label} (${count})</button></li>`;
              })
              .join("")}
          </ul>
        </div>
        <div class="case-grid">
          ${list
            .map((item, i) => {
              const view = localized(item);
              const feature = i === 0;
              const lock = item.locked
                ? `<span class="case-lock" aria-hidden="true"><span>🔑</span>Lock</span>`
                : "";
              const media = `
              <div class="case-media">
                <div class="case-media-grow">
                  <img src="${item.cover}" alt="${escapeHtml(view.heading)}" />
                  ${lock}
                </div>
              </div>`;
              const copy = `
              <div class="case-copy">
                ${
                  feature
                    ? ""
                    : `<div class="case-meta"><span>${view.client}</span><span>${item.year}</span></div>`
                }
                <h3>${view.heading}${view.sub ? `<em>${view.sub}</em>` : ""}</h3>
                <p>${view.excerpt}</p>
                <ul class="tags">${view.tags.map((tag) => `<li>${tag}</li>`).join("")}</ul>
              </div>`;
              return `
            <a class="case-card ${feature ? "is-feature" : ""} ${item.locked ? "is-locked" : ""}" href="#/work/${item.slug}">
              ${feature ? `${copy}${media}<span class="case-year">${item.year}</span>` : `${media}${copy}`}
            </a>`;
            })
            .join("")}
        </div>
      </section>

      <section class="about" id="about">
        <div class="about-title">
          <h2 aria-label="Core Vision">
            <span class="cv-letter" data-char="C">C</span><span class="cv-loader" aria-hidden="true"><i></i></span><span class="cv-letter" data-char="r">r</span><span class="cv-letter" data-char="e">e</span><span class="cv-gap"></span><span class="cv-letter" data-char="V">V</span><span class="cv-letter is-light" data-char="i">i</span><span class="cv-letter" data-char="s">s</span><span class="cv-letter" data-char="i">i</span><span class="cv-letter" data-char="o">o</span><span class="cv-letter" data-char="n">n</span>
          </h2>
        </div>
        <p class="about-lead">${story.lead}</p>
        <div class="about-grid">${(markAbout.n = 0, story.body
          .map(
            (col) =>
              `<div>${col.map((p) => `<p>${isEn() ? p : markAbout(p)}</p>`).join("")}</div>`
          )
          .join(""))}</div>
        <div class="about-cols">
          <div>
            <h3>Education</h3>
            ${story.education
              .map(
                (e) =>
                  `<article><strong>${e.school}</strong><span>${e.detail}</span><em>${e.time}</em></article>`
              )
              .join("")}
          </div>
          <div>
            <h3>Experience</h3>
            ${story.experience
              .map(
                (e) =>
                  `<article><strong>${e.company}</strong><span>${e.detail}</span><em>${e.time}</em></article>`
              )
              .join("")}
          </div>
        </div>
      </section>
      ${footerMarkup()}
    </main>
  `;
}

function isUnlocked(slug) {
  return unlockedSlug === slug;
}

function gateMarkup(project) {
  const view = localized(project);
  const copy = t();
  return `
    ${navMarkup(true)}
    <main class="project-gate">
      <form class="gate-form" data-slug="${project.slug}">
        <p class="gate-kicker">${escapeHtml(view.client)} · ${escapeHtml(project.year)}</p>
        <h1>${escapeHtml(view.heading)}${view.sub ? `<em>${escapeHtml(view.sub)}</em>` : ""}</h1>
        <p class="gate-note">${copy.gateNote}</p>
        <label class="gate-field">
          <span class="sr-only">${copy.gatePassword}</span>
          <input type="password" name="code" inputmode="numeric" maxlength="16" autocomplete="off" placeholder="${copy.gatePlaceholder}" />
        </label>
        <button type="submit">${copy.gateEnter}</button>
        <p class="gate-error" hidden>${copy.gateError}</p>
      </form>
    </main>
  `;
}

function protoMarkup(project) {
  if (!project.demo) return "";
  const copy = t();
  const view = localized(project);
  return `
      <section class="proto" aria-label="${copy.protoLabel}">
        <div class="proto-head">
          <p>${copy.protoKicker}</p>
          <h2>${copy.protoLabel}</h2>
          <span>${copy.protoHint}</span>
        </div>
        <div class="phone-stage">
          <div class="phone">
            <span class="phone-btn phone-btn-silent" aria-hidden="true"></span>
            <span class="phone-btn phone-btn-vol-up" aria-hidden="true"></span>
            <span class="phone-btn phone-btn-vol-down" aria-hidden="true"></span>
            <span class="phone-btn phone-btn-power" aria-hidden="true"></span>
            <div class="phone-bezel">
              <span class="phone-island" aria-hidden="true"></span>
              <iframe
                class="phone-screen"
                src="${escapeHtml(project.demo)}"
                title="${escapeHtml(view.heading)} ${copy.protoTitle}"
                loading="lazy"
                allow="autoplay; clipboard-write"
              ></iframe>
              <span class="phone-home" aria-hidden="true"></span>
            </div>
          </div>
        </div>
      </section>
  `;
}

function pageSrc(n) {
  return typeof n === "string" ? n : `/work/${String(n).padStart(2, "0")}.jpg`;
}

function zoomShot(src, alt, extra = "") {
  return `<button type="button" class="zoom-shot${extra}" data-zoom="${src}" aria-label="${t().zoom}">
        <img src="${src}" alt="${escapeHtml(alt)}" />
      </button>`;
}

function projectMarkup(slug) {
  const index = projects.findIndex((item) => item.slug === slug);
  const project = projects[index];
  if (!project) return homeMarkup();
  if (project.locked && !isUnlocked(project.slug)) return gateMarkup(project);
  const view = localized(project);
  const next = localized(projects[(index + 1) % projects.length]);
  return `
    ${navMarkup(true)}
    <main class="project-page">
      <section class="project-hero">
        ${zoomShot(project.cover, view.heading, " is-hero")}
        <div class="project-hero-shade"></div>
        <div class="project-hero-copy">
          <p>${view.client} · ${project.year}</p>
          <h1>${view.heading}${view.sub ? `<em>${view.sub}</em>` : ""}</h1>
        </div>
      </section>
      <section class="project-intro">
        <ul class="tags">${view.tags.map((tag) => `<li>${tag}</li>`).join("")}</ul>
        <p>${view.description}</p>
      </section>
      <section class="project-pages">
        ${project.pages.map((n, i) => zoomShot(pageSrc(n), `${view.heading} ${i + 1}`)).join("")}
      </section>
      ${protoMarkup(project)}
      <a class="next-case" href="#/work/${next.slug}">
        <span>${t().nextCase}</span>
        <strong>${next.heading}${next.sub ? `<em>${next.sub}</em>` : ""}</strong>
      </a>
      ${footerMarkup()}
    </main>
  `;
}

function bindTalk() {
  const slots = [...document.querySelectorAll(".talk-slot")];
  const section = document.querySelector(".talk");
  const core = document.querySelector(".talk-core");
  const pill = document.querySelector(".talk-start");
  if (!slots.length || !section || !core || !pill) return;

  window.clearTimeout(talkTimer);
  window.clearInterval(talkTimer);
  window.clearTimeout(phraseTimer);
  window.clearInterval(phraseTimer);
  window.cancelAnimationFrame(talkRaf);
  phraseIndex = 0;

  const charsFor = (text) => {
    const extra = TALK_SLOTS - text.length;
    const left = Math.max(0, Math.floor(extra / 2));
    return Array.from({ length: TALK_SLOTS }, (_, i) => {
      const idx = i - left;
      return idx >= 0 && idx < text.length ? text[idx] : "";
    });
  };

  const randomGlyph = () => TALK_POOL[(Math.random() * TALK_POOL.length) | 0];

  const paint = (text, spin) => {
    const chars = charsFor(text);
    slots.forEach((slot, i) => {
      const target = chars[i];
      const reel = slot.querySelector(".talk-reel");
      if (!reel) return;
      const unused = !target;
      slot.classList.toggle("is-gap", target === " ");
      slot.classList.toggle("is-empty", unused);
      const display = unused || target === " " ? "&nbsp;" : escapeHtml(target);

      if (!spin || unused) {
        reel.style.transition = "none";
        reel.style.transform = "translateY(0)";
        reel.innerHTML = `<i>${display}</i>`;
        return;
      }

      const steps = target === " " ? 3 + ((Math.random() * 3) | 0) : 7 + ((Math.random() * 6) | 0);
      const items = [];
      for (let step = 0; step < steps; step += 1) {
        const glyph = randomGlyph();
        const dim = Math.random() > 0.42;
        items.push(`<i class="${dim ? "is-dim" : ""}">${glyph}</i>`);
      }
      items.push(`<i>${display}</i>`);
      reel.style.transition = "none";
      reel.style.transform = "translateY(0)";
      reel.innerHTML = items.join("");
      void reel.offsetHeight;
      const delay = 30 + i * 28 + Math.random() * 90;
      const duration = 480 + Math.random() * 320;
      reel.style.transition = `transform ${duration}ms cubic-bezier(0.12, 0.72, 0.18, 1) ${delay}ms`;
      reel.style.transform = `translateY(calc(${steps} * -1 * var(--slot-h)))`;
    });
  };

  const tick = () => {
    let next = phraseIndex;
    while (next === phraseIndex) next = (Math.random() * TALK_PHRASES.length) | 0;
    phraseIndex = next;
    paint(TALK_PHRASES[phraseIndex], true);
    talkTimer = window.setTimeout(tick, 2100 + Math.random() * 700);
  };

  paint(TALK_PHRASES[0], false);
  talkTimer = window.setTimeout(tick, 1100);

  const word = core.querySelector(".talk-word");
  const arcs = [...section.querySelectorAll(".talk-arcs")];
  const alignArcs = () => {
    if (!word || !arcs.length) return;
    const sectionBox = section.getBoundingClientRect();
    const wordBox = word.getBoundingClientRect();
    const mid = wordBox.top - sectionBox.top + wordBox.height / 2;
    arcs.forEach((arc) => {
      arc.style.top = `${mid}px`;
    });
  };
  alignArcs();
  document.fonts?.ready?.then(alignArcs);
  talkAlignObserver?.disconnect();
  talkAlignObserver = new ResizeObserver(alignArcs);
  talkAlignObserver.observe(section);
  talkAlignObserver.observe(word);

  const arcLayers = [
    { start: 0.58, opacity: 0.28, width: 2.4 },
    { start: 0.16, opacity: 0.62, width: 2.8 },
    { start: 0, opacity: 1, width: 3.4, rest: 0.92, restWidth: 2.8 },
    { start: 0.34, opacity: 0.42, width: 2.4 },
  ];
  const smooth = (edge0, edge1, value) => {
    const span = edge1 - edge0 || 1;
    const t = Math.min(1, Math.max(0, (value - edge0) / span));
    return t * t * (3 - 2 * t);
  };
  const paintArcs = (svg, strength) => {
    svg.querySelectorAll("path").forEach((path, index) => {
      const layer = arcLayers[index];
      const amount = smooth(layer.start, Math.min(0.98, layer.start + 0.5), strength);
      const rest = layer.rest || 0;
      const restWidth = layer.restWidth || layer.width;
      path.style.opacity = String(rest + (layer.opacity - rest) * amount);
      path.style.strokeWidth = String(restWidth + (layer.width - restWidth) * amount);
    });
  };
  const arcReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let inside = false;
  let mx = 0;
  let my = 0;
  let px = 0;
  let py = 0;
  let wx = 0;
  let txWord = 0;
  let leftTarget = 0;
  let rightTarget = 0;
  let leftMix = 0;
  let rightMix = 0;
  section.addEventListener("mousemove", (e) => {
    inside = true;
    const box = section.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    mx = e.clientX - (box.left + box.width * 0.62);
    my = e.clientY - (box.top + box.height * 0.58);
    txWord = (x - 0.5) * 28;
    const core =
      smooth(0.2, 0.4, x) * smooth(0.8, 0.6, x) * smooth(0.08, 0.28, y) * smooth(0.92, 0.72, y);
    leftTarget = Math.max(smooth(0.64, 0.2, x), core);
    rightTarget = Math.max(smooth(0.36, 0.8, x), core);
  });
  section.addEventListener("mouseleave", () => {
    inside = false;
    txWord = 0;
    leftTarget = 0;
    rightTarget = 0;
  });
  section.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) return;
    if (location.hash === "#/about") {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById("about")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      return;
    }
    location.hash = "#/about";
  });
  const magnet = () => {
    const tx = inside ? mx : 0;
    const ty = inside ? my : 0;
    px += (tx - px) * 0.14;
    py += (ty - py) * 0.14;
    wx += (txWord - wx) * 0.08;
    pill.style.transform = `translate(${px}px, ${py}px)`;
    core.style.transform = `translateX(${wx}px)`;
    if (!arcReduce) {
      leftMix += (leftTarget - leftMix) * 0.055;
      rightMix += (rightTarget - rightMix) * 0.055;
      if (arcs[0]) paintArcs(arcs[0], leftMix);
      if (arcs[1]) paintArcs(arcs[1], rightMix);
    }
    talkRaf = requestAnimationFrame(magnet);
  };
  talkRaf = requestAnimationFrame(magnet);
}

function bindToc() {
  const rows = [...document.querySelectorAll(".toc-row")];
  const preview = document.querySelector(".toc-preview");
  const img = preview?.querySelector("img");
  if (!rows.length || !preview || !img) return;

  window.cancelAnimationFrame(tocRaf);
  window.clearInterval(tocFlash);
  let px = window.innerWidth / 2;
  let py = window.innerHeight / 2;
  let tx = px;
  let ty = py;
  let visible = false;
  let frames = [];
  let frame = 0;

  contents.forEach((item) => {
    (item.previews || [item.cover]).forEach((src) => {
      const preload = new Image();
      preload.src = src;
    });
  });

  const showFrame = () => {
    if (!frames.length) return;
    img.src = frames[frame % frames.length];
  };

  const startFlash = (list) => {
    window.clearInterval(tocFlash);
    frames = list;
    frame = 0;
    showFrame();
    if (frames.length < 2) return;
    tocFlash = window.setInterval(() => {
      frame = (frame + 1) % frames.length;
      showFrame();
    }, 108);
  };

  const loop = () => {
    px += (tx - px) * 0.16;
    py += (ty - py) * 0.16;
    preview.style.transform = `translate(${px}px, ${py}px) translate(-18%, -42%) rotate(-6deg)`;
    tocRaf = requestAnimationFrame(loop);
  };
  tocRaf = requestAnimationFrame(loop);

  rows.forEach((row) => {
    row.addEventListener("mouseenter", () => {
      rows.forEach((item) => item.classList.remove("is-on"));
      row.classList.add("is-on");
      startFlash((row.dataset.imgs || "").split("|").filter(Boolean));
      preview.classList.add("is-on");
      visible = true;
    });
    row.addEventListener("mousemove", (e) => {
      tx = e.clientX + 36;
      ty = e.clientY + 8;
    });
    row.addEventListener("mouseleave", () => {
      row.classList.remove("is-on");
      visible = false;
      window.clearInterval(tocFlash);
      window.setTimeout(() => {
        if (!visible) preview.classList.remove("is-on");
      }, 80);
    });
    row.addEventListener("click", (e) => {
      e.preventDefault();
      filter = row.dataset.filter || "all";
      if (location.hash === "#/work") render();
      else location.hash = "#/work";
    });
  });
}

let polaroidBound = false;

function playSignature(card) {
  if (card.classList.contains("is-signing")) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.matchMedia("(hover: none)").matches) return;
  const svg = card.querySelector(".polaroid-sign");
  const paths = [...(svg?.querySelectorAll(".sign-pen path") || [])];
  if (!svg || !paths.length) return;

  if (!svg.dataset.measured) {
    const meta = paths.map((path) => {
      const len = path.getTotalLength();
      const box = path.getBBox();
      return { path, len, x: box.x, right: box.x + box.width };
    });
    if (meta.some((item) => !item.len)) return;
    const minX = Math.min(...meta.map((item) => item.x));
    const maxX = Math.max(...meta.map((item) => item.right));
    const span = Math.max(1, maxX - minX);
    meta.forEach((item) => {
      const dur = Math.max(180, Math.min(1280, item.len * 0.92));
      const delay = ((item.x - minX) / span) * 980;
      item.path.style.setProperty("--dur", `${Math.round(dur)}ms`);
      item.path.style.setProperty("--delay", `${Math.round(delay)}ms`);
    });
    svg.dataset.measured = "1";
  }

  card.classList.add("is-signing");
}

function bindTechText() {
  const canvas = document.querySelector(".footer-giant .tech-text");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const host = canvas.closest(".footer-giant");
  const text = canvas.dataset.text || "CEN SITIAN";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let dpr = 1;
  let glyphs = [];
  let cssW = 1;
  let cssH = 1;
  let pointer = { x: -9999, y: -9999, on: false };
  let frame = { x: 0, y: 0, w: 0, h: 0, a: 0, label: "", size: "" };
  let drag = -1;
  let grab = { x: 0, y: 0 };
  let moved = false;
  let raf = 0;
  let running = false;
  const reach = 150;

  const fontOf = (size) => {
    const cs = getComputedStyle(host);
    return `${cs.fontWeight || 600} ${size}px ${cs.fontFamily}`;
  };

  const applyFont = (c, size) => {
    c.font = fontOf(size);
    c.letterSpacing = `${-0.05 * size}px`;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
  };

  const sprite = (char, x, baseline, size, stroke) => {
    const probe = ctx;
    applyFont(probe, size);
    const own = probe.measureText(char);
    const pad = 10;
    const left = x - (own.actualBoundingBoxLeft || 0) - pad;
    const top = baseline - (own.actualBoundingBoxAscent || size) - pad;
    const w = (own.actualBoundingBoxLeft || 0) + (own.actualBoundingBoxRight || own.width) + pad * 2;
    const h = (own.actualBoundingBoxAscent || size) + (own.actualBoundingBoxDescent || size * 0.2) + pad * 2;
    const image = document.createElement("canvas");
    image.width = Math.max(1, Math.ceil(w * dpr));
    image.height = Math.max(1, Math.ceil(h * dpr));
    const c = image.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
    applyFont(c, size);
    const light = document.documentElement.dataset.theme === "light";
    const color = light ? 17 : 255;
    if (stroke) {
      c.lineJoin = "round";
      c.lineCap = "butt";
      c.lineWidth = 3.2;
      c.strokeStyle = light ? "#111" : "#fff";
      c.setLineDash([5, 3.5]);
      c.strokeText(char, x, baseline);
      c.setLineDash([]);
      c.globalCompositeOperation = "destination-out";
      c.fillStyle = "#000";
      c.fillText(char, x, baseline);
      c.globalCompositeOperation = "source-over";
      const pixels = c.getImageData(0, 0, image.width, image.height);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = color;
        data[i + 1] = color;
        data[i + 2] = color;
        data[i + 3] = data[i + 3] > 48 ? 255 : 0;
      }
      c.putImageData(pixels, 0, 0);
    } else {
      c.fillStyle = light ? "#111" : "#fff";
      c.fillText(char, x, baseline);
    }
    return { image, left, top };
  };

  const layout = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = Math.max(1, rect.width || host.clientWidth);
    const footer = host.closest(".footer");
    const gutter = footer ? parseFloat(getComputedStyle(footer).paddingLeft) || 0 : 0;
    const edge = Math.max(8, 92 - gutter);
    const probeSize = 100;
    applyFont(ctx, probeSize);
    const probe = ctx.measureText(text);
    const probeInk = (probe.actualBoundingBoxLeft || 0) + (probe.actualBoundingBoxRight || probe.width);
    const avail = Math.max(1, cssW - gutter - edge);
    const drawSize = (probeSize * avail) / Math.max(probeInk, 1);
    applyFont(ctx, drawSize);
    const full = ctx.measureText(text);
    const ascent = full.actualBoundingBoxAscent || drawSize * 0.78;
    const descent = full.actualBoundingBoxDescent || drawSize * 0.18;
    const head = 40;
    const foot = 24;
    cssH = head + ascent + descent + foot;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    applyFont(ctx, drawSize);
    const shift = (full.actualBoundingBoxLeft || 0) + gutter;
    const baseline = head + ascent;
    const prev = glyphs;
    glyphs = [];
    let prefix = "";
    for (const char of text) {
      prefix += char;
      if (!char.trim()) continue;
      const own = ctx.measureText(char);
      const gx = ctx.measureText(prefix).width - own.width + shift;
      const box = {
        x1: gx - (own.actualBoundingBoxLeft || 0),
        y1: baseline - (own.actualBoundingBoxAscent || drawSize * 0.72),
        x2: gx + (own.actualBoundingBoxRight || own.width),
        y2: baseline + (own.actualBoundingBoxDescent || 0),
      };
      const kept = prev.find((item) => item.char === char && Math.abs(item.x - gx) < 2);
      glyphs.push({
        char,
        x: gx,
        box,
        offset: kept ? kept.offset : { x: 0, y: 0 },
        velocity: kept ? kept.velocity : { x: 0, y: 0 },
        outline: kept ? kept.outline : 0,
        fill: sprite(char, gx, baseline, drawSize, false),
        dash: sprite(char, gx, baseline, drawSize, true),
      });
    }
  };

  const blit = (art, ox, oy) => {
    ctx.drawImage(art.image, art.left + ox, art.top + oy, art.image.width / dpr, art.image.height / dpr);
  };

  const nearest = () => {
    let best = -1;
    let bestD = Infinity;
    glyphs.forEach((glyph, i) => {
      const x1 = glyph.box.x1 + glyph.offset.x;
      const x2 = glyph.box.x2 + glyph.offset.x;
      const y1 = glyph.box.y1 + glyph.offset.y;
      const y2 = glyph.box.y2 + glyph.offset.y;
      const dx = pointer.x < x1 ? x1 - pointer.x : pointer.x > x2 ? pointer.x - x2 : 0;
      const dy = pointer.y < y1 ? y1 - pointer.y : pointer.y > y2 ? pointer.y - y2 : 0;
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return bestD < 36 ? best : -1;
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const hot = pointer.on ? nearest() : -1;
    glyphs.forEach((glyph, i) => {
      const aim = !reduce && i === hot ? 1 : 0;
      glyph.outline += (aim - glyph.outline) * (reduce ? 1 : 0.22);
      if (!reduce && drag !== i) {
        glyph.velocity.x += (0 - glyph.offset.x) * 0.16;
        glyph.velocity.y += (0 - glyph.offset.y) * 0.16;
        glyph.velocity.x *= 0.72;
        glyph.velocity.y *= 0.72;
        glyph.offset.x += glyph.velocity.x;
        glyph.offset.y += glyph.velocity.y;
      }
      ctx.globalAlpha = 1 - glyph.outline;
      blit(glyph.fill, glyph.offset.x, glyph.offset.y);
      if (glyph.outline > 0.01) {
        ctx.globalAlpha = glyph.outline;
        blit(glyph.dash, glyph.offset.x, glyph.offset.y);
      }
    });
    ctx.globalAlpha = 1;

    const active = drag >= 0 ? drag : hot;
    if (active >= 0 && !reduce) {
      const glyph = glyphs[active];
      const pad = 10;
      const tx = glyph.box.x1 + glyph.offset.x - pad;
      const ty = glyph.box.y1 + glyph.offset.y - pad;
      const tw = glyph.box.x2 - glyph.box.x1 + pad * 2;
      const th = glyph.box.y2 - glyph.box.y1 + pad * 2;
      frame.x += (tx - frame.x) * (frame.a < 0.05 ? 1 : 0.28);
      frame.y += (ty - frame.y) * (frame.a < 0.05 ? 1 : 0.28);
      frame.w += (tw - frame.w) * (frame.a < 0.05 ? 1 : 0.28);
      frame.h += (th - frame.h) * (frame.a < 0.05 ? 1 : 0.28);
      frame.a += (1 - frame.a) * 0.2;
      frame.label = glyph.char;
      frame.size = `${Math.round(glyph.box.x2 - glyph.box.x1)} × ${Math.round(glyph.box.y2 - glyph.box.y1)}`;
    } else {
      frame.a += (0 - frame.a) * 0.18;
    }

    if (frame.a > 0.03) {
      const frameInk = document.documentElement.dataset.theme === "light" ? "#111" : "#fff";
      ctx.save();
      ctx.globalAlpha = frame.a;
      ctx.strokeStyle = frameInk;
      ctx.fillStyle = frameInk;
      ctx.lineWidth = 1;
      ctx.strokeRect(frame.x + 0.5, frame.y + 0.5, frame.w, frame.h);
      const handle = 4;
      const marks = [
        [frame.x, frame.y],
        [frame.x + frame.w, frame.y],
        [frame.x, frame.y + frame.h],
        [frame.x + frame.w, frame.y + frame.h],
        [frame.x + frame.w / 2, frame.y],
        [frame.x + frame.w / 2, frame.y + frame.h],
        [frame.x, frame.y + frame.h / 2],
        [frame.x + frame.w, frame.y + frame.h / 2],
      ];
      marks.forEach(([x, y]) => {
        ctx.fillRect(x - handle / 2, y - handle / 2, handle, handle);
      });
      ctx.font = "12px ui-monospace, SFMono-Regular, monospace";
      ctx.letterSpacing = "0.04em";
      ctx.fillStyle = frameInk;
      ctx.textBaseline = "bottom";
      ctx.fillText(frame.label, frame.x, frame.y - 8);
      const letterW = ctx.measureText(frame.label).width;
      ctx.globalAlpha = frame.a * 0.72;
      ctx.fillText(frame.size || "", frame.x + letterW + 14, frame.y - 8);
      const now = performance.now() / 1000;
      ctx.fillStyle = frameInk;
      for (let k = 0; k < 8; k++) {
        const life = (now * 0.7 + k * 0.17) % 1;
        if (life > 0.72) continue;
        const edge = k % 4;
        const along = (k * 0.37) % 1;
        let sx = frame.x;
        let sy = frame.y;
        if (edge === 0) {
          sx += frame.w * along;
          sy -= 8 + (k % 3) * 4;
        } else if (edge === 1) {
          sx += frame.w + 8 + (k % 3) * 4;
          sy += frame.h * along;
        } else if (edge === 2) {
          sx += frame.w * (1 - along);
          sy += frame.h + 8;
        } else {
          sx -= 8 + (k % 3) * 4;
          sy += frame.h * (1 - along);
        }
        const s = k % 3 === 0 ? 3 : 2;
        ctx.globalAlpha = frame.a * (life < 0.08 ? 0.4 : 0.9);
        ctx.fillRect(sx, sy, s, s);
      }
      ctx.restore();
    }
  };

  const bodies = [];
  let bodyTime = performance.now();
  let gust = { x: -9999, y: -9999, t: 0, segs: [] };

  const placeBody = (body) => {
    body.el.style.left = `${body.x}px`;
    body.el.style.top = `${body.y}px`;
    body.el.style.transform = `translate(-50%, -50%) rotate(${body.rot}deg)`;
  };

  const stepBodies = (now) => {
    const dt = Math.min(0.032, (now - bodyTime) / 1000);
    bodyTime = now;
    if (!bodies.length || dt <= 0) return;
    const ground = host.clientHeight - 8;
    const width = host.clientWidth;
    const footer = host.closest(".footer");
    const inset = footer ? parseFloat(getComputedStyle(footer).paddingLeft) || 20 : 20;
    const segs = gust.segs.splice(0, gust.segs.length);
    bodies.forEach((body) => {
      if (!reduce) {
        segs.forEach((seg) => {
          const speed = Math.hypot(seg.vx, seg.vy);
          if (speed < 140) return;
          const sx = seg.x1 - seg.x0;
          const sy = seg.y1 - seg.y0;
          const len2 = sx * sx + sy * sy || 1;
          let t = ((body.x - seg.x0) * sx + (body.y - seg.y0) * sy) / len2;
          t = Math.max(0, Math.min(1, t));
          const dist = Math.hypot(body.x - (seg.x0 + sx * t), body.y - (seg.y0 + sy * t));
          const reach = Math.max(body.w, body.h) * 0.9 + 48;
          if (dist >= reach) return;
          const influence = (1 - dist / reach) ** 1.2;
          body.vx += seg.vx * 1.15 * influence;
          body.vy += seg.vy * 0.85 * influence - 420 * influence;
          body.vr += seg.vx * 0.5 * influence;
          body.rest = false;
        });
      }
      if (body.rest) return;
      body.vy += 2100 * dt;
      body.vx *= Math.exp(-0.35 * dt);
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.rot += body.vr * dt;
      body.vr *= Math.exp(-0.7 * dt);
      const halfW = body.w / 2;
      const halfH = body.h / 2;
      if (body.x < inset + halfW) {
        body.x = inset + halfW;
        body.vx = Math.abs(body.vx) * 0.4;
      } else if (body.x > width - halfW - 8) {
        body.x = width - halfW - 8;
        body.vx = -Math.abs(body.vx) * 0.4;
      }
      if (body.y + halfH >= ground) {
        body.y = ground - halfH;
        if (Math.abs(body.vy) < 90) {
          body.vy = 0;
          body.vx *= 0.62;
          body.vr *= 0.45;
          if (Math.abs(body.vx) < 16 && Math.abs(body.vr) < 18) {
            body.vx = 0;
            body.vr = 0;
            body.rest = true;
          }
        } else {
          body.vy = -body.vy * 0.34;
          body.vx *= 0.74;
          body.vr += body.vx * 0.35;
        }
      }
      placeBody(body);
    });
  };

  const alive = () =>
    pointer.on ||
    drag >= 0 ||
    frame.a > 0.02 ||
    bodies.some((body) => !body.rest) ||
    glyphs.some(
      (glyph) =>
        glyph.outline > 0.02 ||
        Math.hypot(glyph.offset.x, glyph.offset.y) > 0.4 ||
        Math.hypot(glyph.velocity.x, glyph.velocity.y) > 0.05
    );

  const loop = () => {
    if (!canvas.isConnected) {
      running = false;
      return;
    }
    const now = performance.now();
    stepBodies(now);
    draw();
    if (alive()) raf = requestAnimationFrame(loop);
    else running = false;
  };

  const wake = () => {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(loop);
  };

  const burst = (glyph) => {
    let layer = host.querySelector(".star-burst");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "star-burst";
      host.appendChild(layer);
    }
    host.style.overflow = "visible";
    const pops = [
      { color: "#e4ef55", text: "  |\n /|\\\n< + >\n \\|/\n  |" },
      { color: "#ff4d8d", text: "  /\\\n /  \\\n/ .. \\\n\\ -- /\n \\  /" },
      { color: "#7ecbff", text: "   .\n  /|\\\n-< * >\n .'\n'" },
      { color: "#ff8a3d", text: "vvvvv\n\\   /\n \\_/\n  |\n /|\\" },
      { color: "#f7f7f7", text: "_(v)_\n((@))\n(_^_)\n  |\n /|\\" },
      { color: "#c084fc", text: "* \\ | / *\n -- + --\n* / | \\ *" },
      { color: "#5eead4", text: ".-^-.\n'| |'\n  |\n  '" },
      { color: "#f5c542", text: "~ * /\n* \\ ~\n. ! .\n \\ /" },
      { color: "#fb7185", text: ".-.\n(@)\n'-'\n |\n/ \\" },
    ];
    const index = Math.max(0, glyphs.indexOf(glyph));
    const pop = pops[index % pops.length];
    const hostBox = host.getBoundingClientRect();
    const canvasBox = canvas.getBoundingClientRect();
    const star = document.createElement("pre");
    star.textContent = pop.text;
    star.style.color = pop.color;
    layer.appendChild(star);
    const body = {
      el: star,
      x: canvasBox.left - hostBox.left + (glyph.box.x1 + glyph.box.x2) / 2 + glyph.offset.x + (Math.random() - 0.5) * 18,
      y: canvasBox.top - hostBox.top + (glyph.box.y1 + glyph.box.y2) / 2 + glyph.offset.y,
      w: star.offsetWidth || 48,
      h: star.offsetHeight || 56,
      vx: 0,
      vy: 0,
      rot: (Math.random() - 0.5) * 18,
      vr: (Math.random() - 0.5) * 200,
      rest: false,
    };
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.15;
    const speed = 500 + Math.random() * 280;
    body.vx = Math.cos(angle) * speed;
    body.vy = Math.sin(angle) * speed;
    if (reduce) {
      body.vx = 0;
      body.vy = 0;
      body.vr = 0;
      body.rot = 0;
      body.y = host.clientHeight - 8 - body.h / 2;
      body.rest = true;
    }
    bodies.push(body);
    placeBody(body);
    wake();
  };

  host.addEventListener("pointermove", (event) => {
    const box = host.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const now = performance.now();
    const dt = Math.max(0.008, (now - (gust.t || now)) / 1000);
    if (gust.t) {
      const vx = (x - gust.x) / dt;
      const vy = (y - gust.y) / dt;
      gust.segs.push({ x0: gust.x, y0: gust.y, x1: x, y1: y, vx, vy });
    }
    gust.x = x;
    gust.y = y;
    gust.t = now;
    if (bodies.length) wake();
  });

  const localPoint = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  };

  canvas.addEventListener("pointerenter", (event) => {
    pointer.on = true;
    localPoint(event);
    wake();
  });
  canvas.addEventListener("pointermove", (event) => {
    pointer.on = true;
    localPoint(event);
    if (drag >= 0) {
      const glyph = glyphs[drag];
      const nx = pointer.x - grab.x;
      const ny = pointer.y - grab.y;
      if (Math.hypot(nx - glyph.offset.x, ny - glyph.offset.y) > 2) moved = true;
      glyph.offset.x = nx;
      glyph.offset.y = ny;
      glyph.velocity.x = 0;
      glyph.velocity.y = 0;
      canvas.classList.add("is-drag");
    }
    wake();
  });
  canvas.addEventListener("pointerleave", () => {
    pointer.on = false;
    wake();
  });
  canvas.addEventListener("pointerdown", (event) => {
    pointer.on = true;
    localPoint(event);
    const hit = nearest();
    if (hit < 0) return;
    if (reduce) {
      burst(glyphs[hit]);
      return;
    }
    drag = hit;
    moved = false;
    grab.x = pointer.x - glyphs[hit].offset.x;
    grab.y = pointer.y - glyphs[hit].offset.y;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic clicks have no pointer capture */
    }
    wake();
  });
  const release = () => {
    if (drag >= 0 && !moved && !reduce) {
      glyphs[drag].velocity.y = -9;
      if (glyphs[drag - 1]) glyphs[drag - 1].velocity.y = -4;
      if (glyphs[drag + 1]) glyphs[drag + 1].velocity.y = -4;
      burst(glyphs[drag]);
    }
    drag = -1;
    canvas.classList.remove("is-drag");
    wake();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  const start = () => {
    layout();
    draw();
  };
  if (document.fonts?.ready) document.fonts.ready.then(start);
  else start();
  let lastW = 0;
  const observer = new ResizeObserver(() => {
    const w = host.clientWidth;
    if (Math.abs(w - lastW) < 1) return;
    lastW = w;
    layout();
    draw();
  });
  observer.observe(host);
}

function bindPolaroid() {
  const card = document.querySelector(".polaroid");
  if (card) {
    card.addEventListener("mouseenter", () => {
      card.classList.remove("is-nudge");
      void card.offsetWidth;
      card.classList.add("is-nudge");
      playSignature(card);
    });
    card.addEventListener("animationend", (event) => {
      if (event.animationName === "polaroid-nudge") card.classList.remove("is-nudge");
    });
  }
  if (polaroidBound) return;
  polaroidBound = true;
  window.addEventListener(
    "mousemove",
    (e) => {
      const el = document.querySelector(".polaroid");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = Math.max(r.left - e.clientX, e.clientX - r.right, 0);
      const dy = Math.max(r.top - e.clientY, e.clientY - r.bottom, 0);
      el.classList.toggle("is-develop", Math.hypot(dx, dy) < 80);
    },
    { passive: true }
  );
}

function bindGate() {
  const form = document.querySelector(".gate-form");
  if (!form) return;
  const project = projects.find((item) => item.slug === form.dataset.slug);
  const input = form.querySelector("input");
  const error = form.querySelector(".gate-error");
  input?.focus();
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = String(new FormData(form).get("code") || "").trim();
    if (project && value === String(project.password)) {
      unlockedSlug = project.slug;
      render();
      return;
    }
    if (error) error.hidden = false;
    form.classList.remove("is-wrong");
    void form.offsetWidth;
    form.classList.add("is-wrong");
    if (input) {
      input.value = "";
      input.focus();
    }
  });
}

let caseGrowRaf = 0;
let caseGrowBound = false;

function bindAboutMarks() {
  const marks = [...document.querySelectorAll(".about-mark")];
  if (!marks.length) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) marks.forEach((el) => el.classList.add("is-on"));
  else {
    const seen = new Set();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || seen.has(entry.target)) return;
          seen.add(entry.target);
          entry.target.classList.add("is-on");
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.7, rootMargin: "0px 0px -6% 0px" }
    );
    marks.forEach((el) => io.observe(el));
  }

  const placeSchoolCards = () => {
    document.querySelectorAll(".about-school").forEach((mark) => {
      const card = mark.querySelector(".about-school-card");
      if (!card) return;
      card.style.left = "0px";
      const rects = [...mark.getClientRects()];
      if (!rects.length) return;
      const origin = rects[0];
      card.style.top = `${Math.round(origin.bottom - origin.top + 8)}px`;
      const width = card.offsetWidth || 188;
      const overflow = origin.left + width - (window.innerWidth - 16);
      card.style.left = overflow > 0 ? `${Math.round(-overflow)}px` : "0px";
    });
  };
  if (bindAboutMarks.place) window.removeEventListener("resize", bindAboutMarks.place);
  bindAboutMarks.place = placeSchoolCards;
  window.addEventListener("resize", placeSchoolCards);
  document.querySelectorAll(".about-school-card img").forEach((img) => {
    if (!img.complete) img.addEventListener("load", placeSchoolCards, { once: true });
  });
  placeSchoolCards();
}

function bindVision() {
  const title = document.querySelector(".about-title h2");
  const loader = document.querySelector(".cv-loader");
  if (!title || !loader) return;

  const letters = () => [...document.querySelectorAll(".cv-letter")];
  const inView = () => {
    const box = document.querySelector(".about-title h2");
    if (!box) return false;
    const rect = box.getBoundingClientRect();
    return rect.bottom > 64 && rect.top < window.innerHeight - 48;
  };
  const settle = () => {
    visionSettleTimers.forEach((id) => window.clearTimeout(id));
    visionSettleTimers = [];
    letters().forEach((el, i) => {
      visionSettleTimers.push(
        window.setTimeout(() => {
          el.textContent = el.dataset.char || "";
          el.classList.remove("is-code");
        }, i * 16)
      );
    });
    document.querySelector(".cv-loader")?.classList.remove("is-spin");
    document.querySelector(".about-title h2")?.classList.remove("is-loading");
  };
  const scramble = () => {
    const h2 = document.querySelector(".about-title h2");
    const mark = document.querySelector(".cv-loader");
    if (!h2 || !mark || !inView()) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    visionSettleTimers.forEach((id) => window.clearTimeout(id));
    visionSettleTimers = [];
    h2.classList.add("is-loading");
    mark.classList.add("is-spin");
    letters().forEach((el) => {
      el.classList.add("is-code");
      el.textContent = CV_POOL[(Math.random() * CV_POOL.length) | 0];
    });
    window.clearTimeout(visionIdle);
    visionIdle = window.setTimeout(settle, 140);
  };

  if (!visionBound) {
    visionBound = true;
    let last = 0;
    const onScroll = () => {
      if (!inView()) {
        if (document.querySelector(".cv-loader.is-spin") || document.querySelector(".cv-letter.is-code")) {
          settle();
        }
        return;
      }
      const now = performance.now();
      if (now - last < 28) {
        if (inView()) {
          window.clearTimeout(visionIdle);
          visionIdle = window.setTimeout(settle, 140);
        }
        return;
      }
      last = now;
      scramble();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
  }
}

function bindCaseGrow() {
  const update = () => {
    const cards = [...document.querySelectorAll(".case-card")];
    if (!cards.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cards.forEach((card) => card.style.setProperty("--case-scale", "1"));
      return;
    }
    const vh = window.innerHeight || 1;
    cards.forEach((card, i) => {
      const rect = card.getBoundingClientRect();
      const start = vh * 0.96;
      const end = vh * 0.22;
      const delay = i > 0 && i % 2 === 0 ? 0.1 : 0;
      let t = (start - rect.top) / (start - end) - delay;
      t = Math.max(0, Math.min(1, t));
      t = 1 - (1 - t) * (1 - t);
      if (card.classList.contains("is-feature")) {
        card.style.setProperty("--case-scale", (0.35 + 0.65 * t).toFixed(4));
      } else {
        card.style.setProperty("--case-scale", (0.38 + 0.62 * t).toFixed(4));
      }
    });
  };

  if (!caseGrowBound) {
    caseGrowBound = true;
    const onScroll = () => {
      if (caseGrowRaf) return;
      caseGrowRaf = window.requestAnimationFrame(() => {
        caseGrowRaf = 0;
        update();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
  }
  update();
}

let footerObserver = null;

function bindFooter() {
  footerObserver?.disconnect();
  const footer = document.querySelector(".footer");
  if (!footer) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    footer.classList.add("is-in");
    return;
  }
  footerObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        footer.classList.add("is-in");
        footerObserver?.disconnect();
      });
    },
    { threshold: 0.18, rootMargin: "0px 0px -10% 0px" }
  );
  footerObserver.observe(footer);
}

function bindHome() {
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    if (btn.classList.contains("toc-row")) return;
    btn.addEventListener("click", () => {
      filter = btn.getAttribute("data-filter") || "all";
      render({ keepScroll: true });
    });
  });

  bindTalk();
  bindToc();
  bindPolaroid();
  bindTechText();
  bindVision();
  bindAboutMarks();
  bindCaseGrow();
}

let scrollBound = false;
let cursorBound = false;

function bindNav() {
  if (scrollBound) {
    document.querySelector(".nav") &&
      document.querySelector(".nav").classList.toggle(
        "is-solid",
        route().name !== "home" || window.scrollY > window.innerHeight * 1.72
      );
    return;
  }
  scrollBound = true;
  const onScroll = () => {
    const nav = document.querySelector(".nav");
    if (!nav) return;
    if (route().name !== "home") {
      nav.classList.add("is-solid");
      return;
    }
    nav.classList.toggle("is-solid", window.scrollY > window.innerHeight * 1.72);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function bindLang() {
  document.querySelectorAll("[data-lang]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-lang");
      if (!next || next === lang) return;
      setLang(next);
      render({ keepScroll: true });
    });
  });
}

function bindTheme() {
  document.querySelectorAll(".nav-theme [data-theme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-theme");
      if (!next || next === theme) return;
      setTheme(next);
      render({ keepScroll: true });
    });
  });
}

function syncChrome() {
  const copy = t();
  const top = document.querySelector(".to-top");
  if (top) top.setAttribute("aria-label", copy.top);
  const box = document.querySelector(".lightbox");
  if (!box) return;
  const close = box.querySelector(".lightbox-close");
  if (close) {
    close.setAttribute("aria-label", copy.close);
    close.textContent = copy.close;
  }
  box.querySelector(".lightbox-prev")?.setAttribute("aria-label", copy.prev);
  box.querySelector(".lightbox-next")?.setAttribute("aria-label", copy.next);
}

let toTopBound = false;

function toTopButton() {
  let btn = document.querySelector(".to-top");
  if (btn) return btn;
  btn = document.createElement("button");
  btn.type = "button";
  btn.className = "to-top";
  btn.setAttribute("aria-label", t().top);
  btn.innerHTML = `
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M9 3.6v10.8M4.4 8.2 9 3.6l4.6 4.6" />
    </svg>
  `;
  document.body.appendChild(btn);
  return btn;
}

function syncToTop() {
  const btn = toTopButton();
  const threshold = Math.min(window.innerHeight * 0.55, 520);
  btn.classList.toggle("is-on", window.scrollY > threshold);
}

function bindToTop() {
  const btn = toTopButton();
  if (!toTopBound) {
    toTopBound = true;
    btn.addEventListener("click", () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    window.addEventListener("scroll", syncToTop, { passive: true });
    window.addEventListener("resize", syncToTop);
  }
  syncToTop();
}

function bindCursor() {
  if (window.matchMedia("(pointer: coarse)").matches) {
    document.querySelectorAll(".cursor").forEach((el) => {
      el.style.display = "none";
    });
    return;
  }
  if (cursorBound) return;
  cursorBound = true;
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  let dx = x;
  let dy = y;
  let rx = x;
  let ry = y;
  let hovering = false;
  let talk = false;
  let pillMix = 0;
  window.addEventListener("mousemove", (e) => {
    x = e.clientX;
    y = e.clientY;
    hovering = Boolean(e.target?.closest?.("a, button, .case-card, .toc-row, .polaroid, .zoom-shot"));
    talk = Boolean(e.target?.closest?.(".talk"));
  });
  window.addEventListener("mouseout", (e) => {
    if (!e.relatedTarget) talk = false;
  });
  const loop = () => {
    const dot = document.querySelector(".cursor-dot");
    const ring = document.querySelector(".cursor-ring");
    const pill = document.querySelector(".cursor-pill");
    dx += (x - dx) * 0.42;
    dy += (y - dy) * 0.42;
    rx += (x - rx) * 0.15;
    ry += (y - ry) * 0.15;
    const under = document.elementFromPoint(x, y);
    talk = Boolean(under?.closest?.(".talk"));
    pillMix += ((talk ? 1 : 0) - pillMix) * 0.22;
    const mix = pillMix < 0.02 ? 0 : pillMix > 0.98 ? 1 : pillMix;
    if (dot) {
      dot.style.opacity = String(1 - mix);
      dot.style.transform = `translate(${dx}px, ${dy}px) translate(-50%, -50%)`;
    }
    if (ring) {
      ring.style.opacity = String(1 - mix);
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      ring.classList.toggle("is-hover", hovering && mix < 0.5);
    }
    if (pill) {
      pill.style.opacity = String(mix);
      pill.style.transform = `translate(${dx}px, ${dy}px) translate(-50%, -50%) scale(${0.45 + mix * 0.55})`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

let lightboxBound = false;
let lightboxShots = [];
let lightboxIndex = 0;

function lightboxBox() {
  let box = document.querySelector(".lightbox");
  if (box) return box;
  box = document.createElement("div");
  box.className = "lightbox";
  box.hidden = true;
  box.innerHTML = `
    <button type="button" class="lightbox-close" aria-label="${t().close}">${t().close}</button>
    <button type="button" class="lightbox-prev" aria-label="${t().prev}"></button>
    <figure class="lightbox-stage">
      <img alt="" />
    </figure>
    <button type="button" class="lightbox-next" aria-label="${t().next}"></button>
    <p class="lightbox-count"></p>
  `;
  document.body.appendChild(box);
  return box;
}

function paintLightbox(index) {
  if (!lightboxShots.length) return;
  const box = lightboxBox();
  lightboxIndex = (index + lightboxShots.length) % lightboxShots.length;
  const src = lightboxShots[lightboxIndex].dataset.zoom;
  const img = box.querySelector("img");
  const count = box.querySelector(".lightbox-count");
  if (img) {
    img.src = src;
    img.alt = lightboxShots[lightboxIndex].querySelector("img")?.alt || "";
  }
  if (count) {
    count.textContent = `${String(lightboxIndex + 1).padStart(2, "0")} / ${String(lightboxShots.length).padStart(2, "0")}`;
  }
  box.classList.toggle("is-single", lightboxShots.length < 2);
}

function openLightbox(index) {
  const box = lightboxBox();
  paintLightbox(index);
  box.hidden = false;
  document.body.classList.add("is-lightbox");
  requestAnimationFrame(() => box.classList.add("is-on"));
}

function closeLightbox() {
  const box = document.querySelector(".lightbox");
  if (!box || box.hidden) return;
  box.classList.remove("is-on");
  document.body.classList.remove("is-lightbox");
  window.setTimeout(() => {
    if (!box.classList.contains("is-on")) box.hidden = true;
  }, 280);
}

function bindLightbox() {
  lightboxShots = [...document.querySelectorAll("[data-zoom]")];
  lightboxShots.forEach((el, i) => {
    el.addEventListener("click", () => openLightbox(i));
  });
  if (lightboxBound) return;
  lightboxBound = true;
  const box = lightboxBox();
  box.addEventListener("click", (event) => {
    if (event.target.closest(".lightbox-prev")) {
      paintLightbox(lightboxIndex - 1);
      return;
    }
    if (event.target.closest(".lightbox-next")) {
      paintLightbox(lightboxIndex + 1);
      return;
    }
    closeLightbox();
  });
  window.addEventListener("keydown", (event) => {
    const open = document.querySelector(".lightbox:not([hidden])");
    if (!open) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") paintLightbox(lightboxIndex - 1);
    if (event.key === "ArrowRight") paintLightbox(lightboxIndex + 1);
  });
}

function scrollToHash() {
  const current = route();
  if (current.name !== "home") {
    window.scrollTo(0, 0);
    return;
  }
  const id = location.hash.replace("#/", "").replace("/", "");
  if (["work", "services", "about", "contact"].includes(id)) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    return;
  }
  window.scrollTo(0, 0);
}

function render(options = {}) {
  window.cancelAnimationFrame(talkRaf);
  talkAlignObserver?.disconnect();
  window.cancelAnimationFrame(tocRaf);
  window.clearInterval(tocFlash);
  window.clearTimeout(talkTimer);
  window.clearInterval(talkTimer);
  window.clearTimeout(phraseTimer);
  window.clearInterval(phraseTimer);
  window.clearTimeout(visionIdle);
  visionSettleTimers.forEach((id) => window.clearTimeout(id));
  visionSettleTimers = [];
  footerObserver?.disconnect();
  closeLightbox();
  const y = options.keepScroll ? window.scrollY : 0;
  const current = route();
  root.innerHTML =
    `<div class="cursor cursor-dot"></div><div class="cursor cursor-ring"></div><div class="cursor cursor-pill" aria-hidden="true"><span>START</span><i>+</i></div>` +
    (current.name === "project" ? projectMarkup(current.slug) : homeMarkup());
  setLang(lang);
  setTheme(theme);
  bindCursor();
  bindNav();
  bindLang();
  bindTheme();
  bindToTop();
  bindGate();
  bindFooter();
  syncChrome();
  if (current.name === "project") bindLightbox();
  if (current.name === "home") bindHome();
  if (!options.keepScroll) scrollToHash();
  else window.scrollTo(0, y);
}

window.addEventListener("hashchange", () => {
  unlockedSlug = "";
  render();
});
render();
