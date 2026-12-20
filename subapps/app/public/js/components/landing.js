/**
 * LIFEWISE INDIA — Editorial Landing Page & Authentication View
 */

import { api } from "../api.js";
import { applyTheme, esc, formatLabel, getCurrentTheme, icon, showToast, state } from "../state.js";
import { openSearchModal } from "./shell.js";

export async function renderLanding(initialMode = "register") {
  const root = document.getElementById("app");
  const isDark = getCurrentTheme() === "dark";

  root.innerHTML = `
    <div>
      <header class="landing-nav">
        <div class="landing-nav-inner">
          <a href="#/" class="flex-gap" style="font-weight:700;font-size:14.5px;letter-spacing:0.05em;">
            <span class="brand-mark">LW</span>
            <span>LIFEWISE INDIA</span>
          </a>
          <div class="flex-gap">
            <button class="btn btn-sm btn-ghost" id="landing-search-btn" type="button">${icon("search", 15)} <span>Preview Search</span></button>
            <button class="btn btn-sm btn-ghost" id="landing-theme-btn" type="button" aria-label="Toggle theme">${icon(isDark ? "sun" : "moon", 16)}</button>
            <a href="#auth-card" class="btn btn-sm btn-primary" id="landing-signin-jump">Sign In</a>
          </div>
        </div>
      </header>

      <section class="landing-hero">
        <div>
          <div class="page-eyebrow">India-Focused Life Education System</div>
          <h1 class="serif-title" style="font-size:clamp(30px, 4.4vw, 44px);line-height:1.14;margin-bottom:14px;">
            Everything you should know about life, but nobody taught you.
          </h1>
          <p style="font-size:16.5px;color:var(--text-secondary);max-width:54ch;margin:0 0 22px;">
            Clear, practical guidance on Indian banking, taxes, CIBIL, government procedures, college survival,
            careers, renting flats, health, communication, and real-world rights — explained from zero without jargon or hype.
          </p>
          <div class="flex-gap" style="margin-bottom:24px;">
            <span class="badge badge-accent" id="stat-pillars">17 Life Pillars</span>
            <span class="badge" id="stat-lessons">50+ Verified Modules</span>
            <span class="badge" id="stat-guides">Situation Playbooks</span>
            <span class="badge">AI Life Mentor</span>
          </div>
          <div class="callout-box example" style="max-width:54ch;">
            <div style="font-size:12px;font-weight:650;text-transform:uppercase;letter-spacing:0.06em;color:var(--accent-text);margin-bottom:4px;">
              Built for Real Independence
            </div>
            <div style="font-size:14px;color:var(--text-secondary);">
              No motivational quotes. No noisy streaks or leaderboards. Verified Indian portals (<code>.gov.in</code>, RBI, SEBI, IRDAI, NPCI) with clear dates and plain-English examples in ₹ Rupees.
            </div>
          </div>
        </div>

        <div class="card" id="auth-card" style="padding:24px;">
          <div class="flex-between" style="margin-bottom:16px;">
            <h2 style="font-size:19px;" id="auth-heading">${
              initialMode === "login" ? "Welcome back" : "Create your free account"
            }</h2>
            <div class="flex-gap">
              <button class="chip ${initialMode === "register" ? "selected" : ""}" id="tab-register" type="button">Sign Up</button>
              <button class="chip ${initialMode === "login" ? "selected" : ""}" id="tab-login" type="button">Sign In</button>
            </div>
          </div>

          <div id="auth-error"></div>

          <form id="auth-form">
            <div class="field" id="name-field" style="${initialMode === "login" ? "display:none;" : ""}">
              <label for="auth-name">Full Name</label>
              <input class="input" id="auth-name" type="text" placeholder="e.g. Aarav Sharma" autocomplete="name" />
            </div>
            <div class="field">
              <label for="auth-email">Email Address</label>
              <input class="input" id="auth-email" type="email" placeholder="you@example.com" required autocomplete="email" />
            </div>
            <div class="field">
              <label for="auth-password">Password</label>
              <input class="input" id="auth-password" type="password" placeholder="At least 8 characters with a number/symbol" required autocomplete="current-password" />
            </div>
            <button class="btn btn-primary" style="width:100%;margin-top:4px;" type="submit" id="auth-submit-btn">
              ${initialMode === "login" ? "Sign In to LIFEWISE INDIA" : "Start Learning Free"}
            </button>
          </form>

          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
            <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">Want to preview right away?</div>
            <div class="flex-gap">
              <button class="btn btn-sm" id="demo-learner-btn" type="button" style="flex:1;">Try Demo Learner</button>
              <a href="#/explore" class="btn btn-sm" style="flex:1;">Browse Public Preview</a>
            </div>
          </div>
        </div>
      </section>

      <section style="max-width:var(--content-max);margin:0 auto;padding:12px 24px 64px;">
        <div id="landing-preview-area">
          <p style="color:var(--text-muted);font-size:14px;">Loading curriculum preview...</p>
        </div>
      </section>
    </div>
  `;

  let mode = initialMode;
  const setMode = (next) => {
    mode = next;
    document.getElementById("tab-register").classList.toggle("selected", mode === "register");
    document.getElementById("tab-login").classList.toggle("selected", mode === "login");
    document.getElementById("name-field").style.display = mode === "register" ? "block" : "none";
    document.getElementById("auth-heading").textContent =
      mode === "login" ? "Welcome back" : "Create your free account";
    document.getElementById("auth-submit-btn").textContent =
      mode === "login" ? "Sign In to LIFEWISE INDIA" : "Start Learning Free";
    document.getElementById("auth-error").innerHTML = "";
  };

  document.getElementById("tab-register")?.addEventListener("click", () => setMode("register"));
  document.getElementById("tab-login")?.addEventListener("click", () => setMode("login"));
  document.getElementById("landing-search-btn")?.addEventListener("click", () => openSearchModal(""));
  document.getElementById("landing-theme-btn")?.addEventListener("click", () => {
    const next = getCurrentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    renderLanding(mode);
  });

  document.getElementById("auth-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = document.getElementById("auth-error");
    const btn = document.getElementById("auth-submit-btn");
    errBox.innerHTML = "";
    btn.disabled = true;
    try {
      const email = document.getElementById("auth-email").value.trim();
      const password = document.getElementById("auth-password").value;
      let res;
      if (mode === "register") {
        const full_name = document.getElementById("auth-name").value.trim();
        res = await api.post("/app/api/auth/register", { full_name, email, password });
      } else {
        res = await api.post("/app/api/auth/login", { email, password });
      }
      state.authenticated = true;
      state.user = res.user;
      if (res.mentor) state.mentorInfo = res.mentor;
      applyTheme(state.user.theme_preference || getCurrentTheme());
      showToast(`Welcome, ${state.user.full_name}`);
      window.location.hash = state.user.onboarding_completed ? "#/home" : "#/onboarding";
    } catch (err) {
      errBox.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("demo-learner-btn")?.addEventListener("click", async () => {
    try {
      const res = await api.post("/app/api/auth/login", {
        email: "learner@lifewiseindia.in",
        password: "LifewiseDemo#2026",
      });
      state.authenticated = true;
      state.user = res.user;
      if (res.mentor) state.mentorInfo = res.mentor;
      showToast("Signed in as Demo Learner (Aarav Sharma)");
      window.location.hash = "#/home";
    } catch (err) {
      showToast(err.message);
    }
  });

  try {
    const overview = await api.get("/app/api/public/overview");
    document.getElementById("stat-pillars").textContent = `${overview.stats.pillars} Life Pillars`;
    document.getElementById("stat-lessons").textContent = `${overview.stats.lessons} Verified Lessons`;
    document.getElementById("stat-guides").textContent = `${overview.stats.guides} Situation Guides`;

    const preview = document.getElementById("landing-preview-area");
    preview.innerHTML = `
      ${
        overview.daily_insight
          ? `<div class="daily-card" style="margin-bottom:28px;">
              <div class="page-eyebrow">One Thing You Should Know Today</div>
              <h3 style="font-size:19px;margin-bottom:6px;">${esc(overview.daily_insight.title)}</h3>
              <p style="margin:0 0 10px;color:var(--text-secondary);">${esc(overview.daily_insight.concept_summary)}</p>
              <a href="#/lesson/${esc(overview.daily_insight.lesson_slug)}" class="muted-link">Read full lesson →</a>
            </div>`
          : ""
      }

      <div class="section-header">
        <h2 class="section-title">What Should I Do? — Real-Life Situation Guides</h2>
        <a href="#/guides" class="muted-link">Explore all guides →</a>
      </div>
      <div class="grid-3" style="margin-bottom:32px;">
        ${(overview.sample_guides || [])
          .map(
            (g) => `
          <a href="#/guide/${esc(g.slug)}" class="card card-clickable">
            <span class="badge badge-accent" style="margin-bottom:10px;">${esc(g.category_tag)}</span>
            <h3 style="font-size:15.5px;margin-bottom:6px;">${esc(g.title)}</h3>
            <p style="font-size:13.5px;color:var(--text-secondary);margin:0;">${esc(g.subtitle)}</p>
          </a>`
          )
          .join("")}
      </div>

      <div class="section-header">
        <h2 class="section-title">All 17 Pillars of Practical Life Education</h2>
        <a href="#/explore" class="muted-link">Open full library →</a>
      </div>
      <div class="grid-pillars">
        ${(overview.pillars || [])
          .map(
            (p) => `
          <a href="#/pillar/${esc(p.slug)}" class="card card-clickable pillar-card">
            <div>
              <div class="pillar-num">PILLAR ${esc(p.number)}</div>
              <h3 style="font-size:16px;margin:4px 0 6px;">${esc(p.title)}</h3>
              <p style="font-size:13.5px;color:var(--text-secondary);margin:0;">${esc(p.tagline)}</p>
            </div>
          </a>`
          )
          .join("")}
      </div>
    `;
  } catch (e) {}
}
