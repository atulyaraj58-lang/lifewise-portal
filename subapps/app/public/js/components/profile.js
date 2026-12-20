/**
 * LIFEWISE INDIA — Profile, Bookmarks, App Installation (PWA) & Privacy Controls (Section 15)
 */

import { api, setCsrfToken } from "../api.js";
import { applyTheme, esc, getCurrentTheme, icon, showToast, state } from "../state.js";
import { renderAppShell } from "./shell.js";

export async function renderProfile() {
  if (!state.authenticated) {
    const main = renderAppShell("profile", "");
    main.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">Profile & Privacy</div>
        <h1 class="page-title">Your Personal Space</h1>
      </div>
      <div class="card" style="max-width:560px;">
        <p style="color:var(--text-secondary);margin:0 0 16px;">Sign in or create a free account to save bookmarks, personal goals, progress across the 17 pillars, and private AI Mentor history.</p>
        <a href="#/" class="btn btn-primary">Sign In / Sign Up</a>
      </div>
    `;
    return;
  }

  const main = renderAppShell("profile", `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading profile...</p></div>`);

  try {
    const [bmRes, histRes, portalRes] = await Promise.all([
      api.get("/app/api/bookmarks"),
      api.get("/app/api/search/history"),
      api.get("/api/portal/me").catch(() => ({ membership: { plan_name: "Open Access Plan", is_pro: false } })),
    ]);
    const membership = portalRes?.membership || { plan_name: "Open Access Plan", is_pro: false };
    const u = state.user;
    const p = u.profile || {};
    const bookmarks = bmRes.bookmarks || [];
    const history = histRes.history || [];

    main.innerHTML = `
      <div class="page-header flex-between">
        <div>
          <div class="page-eyebrow">Account & Settings</div>
          <h1 class="page-title">${esc(u.full_name)}</h1>
          <p class="page-subtitle">${esc(u.email)} · ${u.role === "admin" ? "Administrator" : "Learner Account"}</p>
        </div>
        <div class="flex-gap">
          ${u.role === "admin" ? `<a href="#/admin" class="btn btn-primary btn-sm">${icon("settings", 15)} Open Admin CMS</a>` : ""}
          <button class="btn btn-sm" id="logout-btn" type="button">Sign Out</button>
        </div>
      </div>

      <div class="split-2-1">
        <div style="display:flex;flex-direction:column;gap:20px;">
          <!-- Personalisation Preferences -->
          <div class="card">
            <h2 style="font-size:17px;margin-bottom:6px;">Personalisation & Learning Profile</h2>
            <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 16px;">Update your life stage or preferences anytime—recommendations on Home adjust immediately.</p>
            <form id="profile-settings-form">
              <div class="grid-2">
                <div class="field">
                  <label for="prof-name">Full Name</label>
                  <input class="input" id="prof-name" type="text" value="${esc(u.full_name)}" required />
                </div>
                <div class="field">
                  <label for="prof-stage">Life Stage</label>
                  <select class="select" id="prof-stage">
                    ${[
                      "Turning 18 / Finishing School",
                      "Entering College",
                      "Starting First Job",
                      "Living Independently",
                      "Planning Finances / Family",
                    ]
                      .map((v) => `<option value="${v}" ${p.life_stage === v ? "selected" : ""}>${v}</option>`)
                      .join("")}
                  </select>
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label for="prof-age">Age Group</label>
                  <select class="select" id="prof-age">
                    <option value="">Prefer not to say</option>
                    ${["Under 18", "18-21", "22-25", "26-30", "31+"]
                      .map((v) => `<option value="${v}" ${p.age_group === v ? "selected" : ""}>${v}</option>`)
                      .join("")}
                  </select>
                </div>
                <div class="field">
                  <label for="prof-style">Learning Style</label>
                  <select class="select" id="prof-style">
                    <option value="balanced" ${p.learning_style === "balanced" ? "selected" : ""}>Balanced Mix</option>
                    <option value="quick" ${p.learning_style === "quick" ? "selected" : ""}>Quick 2–5 Min Reads</option>
                    <option value="deep" ${p.learning_style === "deep" ? "selected" : ""}>Deep Explanations</option>
                    <option value="practical" ${p.learning_style === "practical" ? "selected" : ""}>Practical Guides</option>
                  </select>
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label for="prof-state">State / UT (Optional)</label>
                  <input class="input" id="prof-state" type="text" value="${esc(p.location_state || "")}" />
                </div>
                <div class="field">
                  <label for="prof-city">City (Optional)</label>
                  <input class="input" id="prof-city" type="text" value="${esc(p.location_city || "")}" />
                </div>
              </div>

              <div style="border-top:1px solid var(--border);margin:14px 0;padding-top:14px;display:flex;flex-direction:column;gap:10px;">
                <label style="display:flex;align-items:center;gap:10px;font-size:14px;cursor:pointer;">
                  <input type="checkbox" id="prof-save-hist" ${u.save_search_history ? "checked" : ""} style="accent-color:var(--accent);" />
                  <span>Save my search history for quick re-access</span>
                </label>
                <label style="display:flex;align-items:center;gap:10px;font-size:14px;cursor:pointer;">
                  <input type="checkbox" id="prof-share-loc" ${u.share_location_context ? "checked" : ""} style="accent-color:var(--accent);" />
                  <span>Allow optional city/state context in LIFE MENTOR</span>
                </label>
              </div>

              <button class="btn btn-primary" type="submit">Save Preferences</button>
            </form>
          </div>

          <!-- Saved Bookmarks -->
          <div class="card">
            <h2 style="font-size:17px;margin-bottom:12px;">Saved Bookmarks (${bookmarks.length})</h2>
            ${
              bookmarks.length
                ? bookmarks
                    .map(
                      (b) => `
                  <div class="flex-between" style="padding:10px 0;border-bottom:1px solid var(--border);">
                    <a href="#/${b.item_type === "guide" ? "guide" : "lesson"}/${esc(b.slug)}" style="flex:1;">
                      <div style="font-weight:600;font-size:14.5px;">${esc(b.title)}</div>
                      <div style="font-size:12.5px;color:var(--text-muted);">${b.item_type === "guide" ? "Life Situation Guide" : esc(b.pillar_title || "")}</div>
                    </a>
                    <button class="btn btn-sm btn-ghost remove-bm-btn" data-type="${esc(b.item_type)}" data-id="${b.id}" type="button">Remove</button>
                  </div>`
                    )
                    .join("")
                : `<p style="font-size:14px;color:var(--text-muted);margin:0;">No saved items yet. Tap Save inside any lesson or Life Guide.</p>`
            }
          </div>

          <!-- Privacy, Security & Data Deletion (Section 15) -->
          <div class="card">
            <div class="flex-gap" style="margin-bottom:8px;">
              ${icon("shield", 18)}
              <h2 style="font-size:17px;">Privacy, Security & Your Data</h2>
            </div>
            <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 16px;">
              LIFEWISE INDIA stores only your account, learning progress, bookmarks, goals, and mentor threads so the app works across devices. We never sell personal data or run invasive trackers.
            </p>

            <div class="flex-gap" style="margin-bottom:20px;">
              <button class="btn btn-sm" id="export-data-btn" type="button">${icon("download", 14)} Export My Data (JSON)</button>
              <button class="btn btn-sm" id="clear-history-btn" type="button">Clear Search History (${history.length})</button>
              <button class="btn btn-sm" id="revoke-sessions-btn" type="button">Sign Out Other Devices</button>
            </div>

            <form id="change-password-form" style="padding-top:14px;border-top:1px solid var(--border);margin-bottom:18px;">
              <h3 style="font-size:14.5px;margin-bottom:10px;">Change Password</h3>
              <div class="grid-2">
                <div class="field">
                  <label for="cur-pw">Current Password</label>
                  <input class="input" id="cur-pw" type="password" required />
                </div>
                <div class="field">
                  <label for="new-pw">New Strong Password (8+ chars)</label>
                  <input class="input" id="new-pw" type="password" required />
                </div>
              </div>
              <button class="btn btn-sm" type="submit">Update Password</button>
            </form>

            <div style="padding-top:14px;border-top:1px solid var(--border);">
              <h3 style="font-size:14.5px;color:var(--danger);margin-bottom:6px;">Delete Account & All Data</h3>
              <p style="font-size:13px;color:var(--text-secondary);margin:0 0 10px;">Permanently removes your profile, progress, bookmarks, goals, and mentor history.</p>
              <button class="btn btn-sm btn-danger" id="open-delete-acct-btn" type="button">Delete My Account</button>
            </div>
          </div>
        </div>

        <aside style="display:flex;flex-direction:column;gap:16px;">
          <div class="card">
            <h3 style="font-size:15.5px;margin-bottom:10px;">Appearance</h3>
            <div class="chip-group">
              <button class="chip ${getCurrentTheme() === "light" ? "selected" : ""}" id="theme-pick-light" type="button">${icon("sun", 14)} Light</button>
              <button class="chip ${getCurrentTheme() === "dark" ? "selected" : ""}" id="theme-pick-dark" type="button">${icon("moon", 14)} Dark</button>
            </div>
          </div>

          <div class="card">
            <h3 style="font-size:15.5px;margin-bottom:8px;">Install App on Device (PWA)</h3>
            <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 12px;">
              Install LIFEWISE INDIA onto your Android, iPhone, Windows, or Mac home screen with \$0 app-store cost.
            </p>
            ${
              state.deferredInstallPrompt
                ? `<button class="btn btn-primary btn-sm" id="pwa-install-btn" type="button" style="width:100%;">Install LIFEWISE INDIA App</button>`
                : `<div style="font-size:12.5px;color:var(--text-muted);line-height:1.55;">
                    <strong>Android / Desktop Chrome:</strong> Click the browser menu → <em>Install LIFEWISE INDIA</em>.<br/>
                    <strong>iPhone / iPad Safari:</strong> Tap <em>Share</em> → <em>Add to Home Screen</em>.
                  </div>`
            }
          </div>

          <div class="card-subtle">
            <div class="page-eyebrow">Portal Membership</div>
            <div style="font-weight:600;font-size:14.5px;margin-bottom:4px;">${esc(membership.plan_name || "Free Open Access")}</div>
            <p style="font-size:13px;color:var(--text-secondary);margin:0 0 10px;">
              ${membership.is_pro ? "LIFEWISE Pro is active across both App & 3D Game." : "Core learning is free. Upgrade on the Portal for Priority AI Mentor & Cloud Game Saves."}
            </p>
            <a href="/#pricing" class="btn btn-sm ${membership.is_pro ? "" : "btn-primary"}" style="width:100%;">
              ${membership.is_pro ? "Manage Subscription on Portal" : "Upgrade / Manage Membership"}
            </a>
          </div>
        </aside>
      </div>
    `;

    document.getElementById("logout-btn")?.addEventListener("click", async () => {
      await api.post("/app/api/auth/logout", {});
      setCsrfToken("");
      state.authenticated = false;
      state.user = null;
      showToast("Signed out.");
      window.location.hash = "#/";
    });

    document.getElementById("profile-settings-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await api.put("/app/api/profile/settings", {
          full_name: document.getElementById("prof-name").value.trim(),
          theme_preference: getCurrentTheme(),
          save_search_history: document.getElementById("prof-save-hist").checked,
          share_location_context: document.getElementById("prof-share-loc").checked,
          profile: {
            ...p,
            age_group: document.getElementById("prof-age").value,
            life_stage: document.getElementById("prof-stage").value,
            learning_style: document.getElementById("prof-style").value,
            location_state: document.getElementById("prof-state").value.trim(),
            location_city: document.getElementById("prof-city").value.trim(),
          },
        });
        state.user = res.user;
        showToast("Preferences saved.");
      } catch (err) {
        showToast(err.message);
      }
    });

    document.querySelectorAll(".remove-bm-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await api.post("/app/api/bookmarks/toggle", {
          item_type: btn.dataset.type,
          item_id: Number(btn.dataset.id),
        });
        renderProfile();
      });
    });

    document.getElementById("export-data-btn")?.addEventListener("click", async () => {
      const payload = await api.get("/app/api/profile/export");
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "lifewise-india-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("Exported your data.");
    });

    document.getElementById("clear-history-btn")?.addEventListener("click", async () => {
      const res = await api.del("/app/api/search/history");
      showToast(res.message);
      renderProfile();
    });

    document.getElementById("revoke-sessions-btn")?.addEventListener("click", async () => {
      const res = await api.post("/app/api/profile/revoke-sessions", {});
      showToast(res.message);
    });

    document.getElementById("change-password-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await api.post("/app/api/profile/password", {
          current_password: document.getElementById("cur-pw").value,
          new_password: document.getElementById("new-pw").value,
        });
        document.getElementById("change-password-form").reset();
        showToast(res.message);
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById("theme-pick-light")?.addEventListener("click", async () => {
      applyTheme("light");
      await api.put("/app/api/profile/settings", { full_name: state.user.full_name, theme_preference: "light" });
      renderProfile();
    });
    document.getElementById("theme-pick-dark")?.addEventListener("click", async () => {
      applyTheme("dark");
      await api.put("/app/api/profile/settings", { full_name: state.user.full_name, theme_preference: "dark" });
      renderProfile();
    });

    document.getElementById("pwa-install-btn")?.addEventListener("click", async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      renderProfile();
    });

    document.getElementById("open-delete-acct-btn")?.addEventListener("click", () => {
      const modalRoot = document.getElementById("modal-root");
      modalRoot.innerHTML = `
        <div class="modal-backdrop" id="del-acct-bg">
          <div class="modal-panel" style="max-width:440px;">
            <div class="modal-body">
              <h3 style="font-size:17px;color:var(--danger);margin-bottom:8px;">Confirm Account Deletion</h3>
              <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 14px;">Enter your password to permanently delete your LIFEWISE INDIA account.</p>
              <form id="confirm-del-acct-form">
                <div class="field">
                  <label for="del-acct-pw">Password</label>
                  <input class="input" id="del-acct-pw" type="password" required />
                </div>
                <div class="flex-between">
                  <button class="btn btn-sm" id="cancel-del-acct" type="button">Cancel</button>
                  <button class="btn btn-sm btn-danger" type="submit">Delete Permanently</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      `;
      document.getElementById("cancel-del-acct")?.addEventListener("click", () => (modalRoot.innerHTML = ""));
      document.getElementById("confirm-del-acct-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await api.del("/app/api/profile/account", { password: document.getElementById("del-acct-pw").value });
          modalRoot.innerHTML = "";
          setCsrfToken("");
          state.authenticated = false;
          state.user = null;
          showToast("Account deleted.");
          window.location.hash = "#/";
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}
