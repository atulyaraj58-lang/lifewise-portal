/**
 * LIFEWISE INDIA — Application Bootstrap & Client Router
 */

import { api } from "./api.js";
import { renderAdmin } from "./components/admin.js";
import { renderExplore, renderPillarDetail } from "./components/explore.js";
import { renderGuideDetail, renderGuidesList } from "./components/guides.js";
import { renderHome } from "./components/home.js";
import { renderLanding } from "./components/landing.js";
import { renderLesson } from "./components/lesson.js";
import { renderMentor } from "./components/mentor.js";
import { renderOnboarding } from "./components/onboarding.js";
import { renderProfile } from "./components/profile.js";
import { openSearchModal } from "./components/shell.js";
import { applyTheme, state } from "./state.js";

function route() {
  const hash = window.location.hash || "#/";
  const path = hash.replace(/^#/, "");
  state.activeRoute = path;
  window.scrollTo(0, 0);

  if (path === "/" || path === "") {
    if (state.authenticated) {
      window.location.hash = state.user?.onboarding_completed ? "#/home" : "#/onboarding";
      return;
    }
    renderLanding("register");
    return;
  }

  if (path === "/login") {
    if (state.authenticated) {
      window.location.hash = "#/home";
      return;
    }
    renderLanding("login");
    return;
  }

  if (path === "/onboarding") {
    if (!state.authenticated) {
      window.location.hash = "#/";
      return;
    }
    renderOnboarding();
    return;
  }

  if (path === "/home") {
    if (!state.authenticated) {
      window.location.hash = "#/";
      return;
    }
    renderHome();
    return;
  }

  if (path === "/explore") {
    renderExplore();
    return;
  }

  if (path.startsWith("/pillar/")) {
    renderPillarDetail(decodeURIComponent(path.slice("/pillar/".length)));
    return;
  }

  if (path.startsWith("/lesson/")) {
    renderLesson(decodeURIComponent(path.slice("/lesson/".length)));
    return;
  }

  if (path === "/guides") {
    renderGuidesList();
    return;
  }

  if (path.startsWith("/guide/")) {
    renderGuideDetail(decodeURIComponent(path.slice("/guide/".length)));
    return;
  }

  if (path === "/mentor") {
    renderMentor();
    return;
  }

  if (path === "/profile") {
    renderProfile();
    return;
  }

  if (path === "/admin") {
    renderAdmin();
    return;
  }

  window.location.hash = state.authenticated ? "#/home" : "#/";
}

async function init() {
  // Capture PWA install prompt
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
  });

  // Register Service Worker for PWA installability
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/app/sw.js").catch(() => {});
  }

  // Global Cmd+K / Ctrl+K Search shortcut and Esc modal close
  window.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openSearchModal("");
    } else if (e.key === "Escape") {
      const modalRoot = document.getElementById("modal-root");
      if (modalRoot && modalRoot.innerHTML) modalRoot.innerHTML = "";
    }
  });

  try {
    const session = await api.get("/app/api/auth/me");
    state.authenticated = Boolean(session.authenticated);
    state.user = session.user || null;
    if (session.mentor) state.mentorInfo = session.mentor;
    if (session.billing) state.billingInfo = session.billing;
    if (state.user?.theme_preference) {
      applyTheme(state.user.theme_preference);
    }
  } catch (e) {
    state.authenticated = false;
    state.user = null;
  }

  window.addEventListener("hashchange", route);
  route();
}

init();
