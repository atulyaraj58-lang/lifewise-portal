/**
 * LIFEWISE INDIA — App Shell (5 Primary Nav Destinations) + Global Search Modal
 */

import { api } from "../api.js";
import { applyTheme, esc, formatLabel, getCurrentTheme, icon, showToast, state } from "../state.js";

const NAV_ITEMS = [
  { key: "home", label: "Home", hash: "#/home", icon: "home" },
  { key: "explore", label: "Explore", hash: "#/explore", icon: "compass" },
  { key: "guides", label: "Life Guides", hash: "#/guides", icon: "book" },
  { key: "mentor", label: "AI Mentor", hash: "#/mentor", icon: "sparkles" },
  { key: "profile", label: "Profile", hash: "#/profile", icon: "user" },
];

export function renderAppShell(activeNav, contentHtml, options = {}) {
  const root = document.getElementById("app");
  const isDark = getCurrentTheme() === "dark";
  const narrow = options.narrow ? "narrow" : "";

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" aria-label="Main navigation">
        <a href="#/home" class="brand-lockup">
          <span class="brand-mark">LW</span>
          <span>
            <div class="brand-name">LIFEWISE INDIA</div>
            <div class="brand-sub">Life Education System</div>
          </span>
        </a>

        <button class="sidebar-search-btn" id="open-global-search" type="button" aria-label="Search library">
          <span class="flex-gap">${icon("search", 15)} <span>Search anything...</span></span>
          <span class="kbd-hint">⌘K</span>
        </button>

        <nav class="nav-list">
          ${NAV_ITEMS.map(
            (n) => `
            <a href="${n.hash}" class="nav-item ${activeNav === n.key ? "active" : ""}" ${
              activeNav === n.key ? 'aria-current="page"' : ""
            }>
              ${icon(n.icon, 18)}
              <span>${n.label}</span>
            </a>`
          ).join("")}
        </nav>

        <div class="sidebar-footer">
          <button class="nav-item" id="sidebar-theme-btn" type="button">
            ${icon(isDark ? "sun" : "moon", 17)}
            <span>${isDark ? "Light Mode" : "Dark Mode"}</span>
          </button>
          ${
            state.user && state.user.role === "admin"
              ? `<a href="#/admin" class="nav-item ${activeNav === "admin" ? "active" : ""}">${icon("settings", 17)}<span>Admin CMS</span></a>`
              : ""
          }
          <a href="/" class="nav-item">${icon("arrowLeft", 17)}<span>Back to Portal</span></a>
          <a href="/game/" class="nav-item">${icon("compass", 17)}<span>Play 3D Game</span></a>
        </div>
      </aside>

      <div class="main-area">
        <header class="mobile-topbar">
          <a href="#/home" class="flex-gap" style="font-weight:700;font-size:14px;letter-spacing:0.04em;">
            <span class="brand-mark" style="width:26px;height:26px;font-size:11px;">LW</span>
            <span>LIFEWISE INDIA</span>
          </a>
          <div class="flex-gap">
            <button class="btn btn-sm btn-ghost" id="mobile-search-btn" type="button" aria-label="Search">${icon("search", 18)}</button>
            <button class="btn btn-sm btn-ghost" id="mobile-theme-btn" type="button" aria-label="Toggle theme">${icon(isDark ? "sun" : "moon", 18)}</button>
          </div>
        </header>

        <main id="main-content" class="page-container ${narrow}" tabindex="-1">
          ${contentHtml}
        </main>
      </div>

      <nav class="bottom-nav" aria-label="Mobile navigation">
        ${NAV_ITEMS.map(
          (n) => `
          <a href="${n.hash}" class="bottom-nav-item ${activeNav === n.key ? "active" : ""}" ${
            activeNav === n.key ? 'aria-current="page"' : ""
          }>
            ${icon(n.icon, 19)}
            <span>${n.label === "Life Guides" ? "Guides" : n.label === "AI Mentor" ? "Mentor" : n.label}</span>
          </a>`
        ).join("")}
      </nav>
    </div>
  `;

  const toggleTheme = async () => {
    const next = getCurrentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    if (state.authenticated) {
      try {
        await api.put("/app/api/profile/settings", {
          full_name: state.user.full_name,
          theme_preference: next,
        });
        state.user.theme_preference = next;
      } catch (e) {}
    }
    renderAppShell(activeNav, document.getElementById("main-content").innerHTML, options);
    if (options.onThemeRedraw) options.onThemeRedraw();
  };

  document.getElementById("sidebar-theme-btn")?.addEventListener("click", toggleTheme);
  document.getElementById("mobile-theme-btn")?.addEventListener("click", toggleTheme);
  document.getElementById("open-global-search")?.addEventListener("click", openSearchModal);
  document.getElementById("mobile-search-btn")?.addEventListener("click", openSearchModal);

  return document.getElementById("main-content");
}

let searchDebounce = null;
export async function openSearchModal(initialQuery = "") {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="search-modal-backdrop" role="dialog" aria-modal="true" aria-label="Global Search">
      <div class="modal-panel">
        <div style="padding:14px 18px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px;">
          ${icon("search", 18)}
          <input id="global-search-input" class="input" style="border:none;padding:4px 0;background:transparent;" placeholder="Search anything — CIBIL, PAN card, rent agreement, resignation, inflation..." value="${esc(initialQuery)}" autocomplete="off" />
          <button class="btn btn-sm btn-ghost" id="close-search-modal" type="button">Esc</button>
        </div>
        <div style="padding:10px 18px;border-bottom:1px solid var(--border);display:flex;gap:8px;flex-wrap:wrap;" id="search-format-tabs">
          <button class="chip selected" data-fmt="">All Formats</button>
          <button class="chip" data-fmt="quick_knowledge">Quick Knowledge</button>
          <button class="chip" data-fmt="deep_learning">Deep Learning</button>
          <button class="chip" data-fmt="practical_guide">Practical Guides</button>
        </div>
        <div class="modal-body" id="global-search-results">
          <p style="color:var(--text-muted);font-size:14px;">Loading search suggestions...</p>
        </div>
      </div>
    </div>
  `;

  const input = document.getElementById("global-search-input");
  const resultsBox = document.getElementById("global-search-results");
  let activeFmt = "";

  const closeModal = () => {
    modalRoot.innerHTML = "";
  };
  document.getElementById("close-search-modal")?.addEventListener("click", closeModal);
  document.getElementById("search-modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "search-modal-backdrop") closeModal();
  });

  const runSearch = async (queryText) => {
    try {
      const data = await api.get(
        `/app/api/search?q=${encodeURIComponent(queryText)}&format=${encodeURIComponent(activeFmt)}`
      );
      if (!queryText.trim()) {
        const hist = data.history || [];
        const suggested = data.suggested_searches || [];
        resultsBox.innerHTML = `
          ${
            hist.length
              ? `<div style="margin-bottom:16px;">
                  <div class="page-eyebrow">Recent Searches</div>
                  <div class="chip-group">
                    ${hist.map((h) => `<button class="chip search-suggestion" data-q="${esc(h)}">${esc(h)}</button>`).join("")}
                  </div>
                </div>`
              : ""
          }
          <div>
            <div class="page-eyebrow">Beginner-Friendly Questions</div>
            <div class="chip-group">
              ${suggested.map((s) => `<button class="chip search-suggestion" data-q="${esc(s)}">${esc(s)}</button>`).join("")}
            </div>
          </div>
        `;
      } else {
        const { lessons = [], guides = [], topics = [] } = data.results || {};
        if (!lessons.length && !guides.length && !topics.length) {
          resultsBox.innerHTML = `
            <div class="empty-state">
              <p style="margin:0 0 10px;">No exact library match for "${esc(queryText)}".</p>
              <button class="btn btn-primary btn-sm" id="ask-mentor-from-search" type="button">Ask LIFE MENTOR Instead</button>
            </div>
          `;
          document.getElementById("ask-mentor-from-search")?.addEventListener("click", () => {
            state.mentorDraftPrompt = queryText;
            closeModal();
            window.location.hash = "#/mentor";
          });
          return;
        }
        resultsBox.innerHTML = `
          ${
            guides.length
              ? `<div style="margin-bottom:18px;">
                  <div class="page-eyebrow">What Should I Do? — Life Guides</div>
                  ${guides
                    .map(
                      (g) => `
                    <a href="#/guide/${esc(g.slug)}" class="card card-clickable search-nav-link" style="display:block;padding:12px 14px;margin-bottom:8px;">
                      <div style="font-weight:600;font-size:14.5px;">${esc(g.title)}</div>
                      <div style="font-size:13px;color:var(--text-secondary);">${esc(g.subtitle)}</div>
                    </a>`
                    )
                    .join("")}
                </div>`
              : ""
          }
          ${
            lessons.length
              ? `<div style="margin-bottom:18px;">
                  <div class="page-eyebrow">Lessons & Practical Guides</div>
                  ${lessons
                    .map(
                      (l) => `
                    <a href="#/lesson/${esc(l.slug)}" class="card card-clickable search-nav-link" style="display:block;padding:12px 14px;margin-bottom:8px;">
                      <div class="flex-between">
                        <span style="font-weight:600;font-size:14.5px;">${esc(l.title)}</span>
                        <span class="badge">${esc(formatLabel(l.format))}</span>
                      </div>
                      <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">Pillar ${esc(l.pillar_number)} · ${esc(l.pillar_title)} · ${l.read_minutes} min</div>
                    </a>`
                    )
                    .join("")}
                </div>`
              : ""
          }
          ${
            topics.length
              ? `<div>
                  <div class="page-eyebrow">Syllabus Topics Across 17 Pillars</div>
                  <div class="chip-group">
                    ${topics
                      .map(
                        (t) =>
                          `<a href="#/pillar/${esc(t.pillar_slug)}" class="chip search-nav-link">${esc(t.topic)} <span style="color:var(--text-muted);">· ${esc(t.pillar_number)}</span></a>`
                      )
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        `;
      }

      resultsBox.querySelectorAll(".search-suggestion").forEach((btn) => {
        btn.addEventListener("click", () => {
          input.value = btn.dataset.q;
          runSearch(btn.dataset.q);
        });
      });
      resultsBox.querySelectorAll(".search-nav-link").forEach((el) => {
        el.addEventListener("click", closeModal);
      });
    } catch (err) {
      resultsBox.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  };

  document.getElementById("search-format-tabs")?.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#search-format-tabs .chip").forEach((c) => c.classList.remove("selected"));
      btn.classList.add("selected");
      activeFmt = btn.dataset.fmt || "";
      runSearch(input.value);
    });
  });

  input?.addEventListener("input", () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => runSearch(input.value), 180);
  });

  input?.focus();
  runSearch(initialQuery);
}
