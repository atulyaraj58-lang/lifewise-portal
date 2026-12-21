/**
 * LIFEWISE Unified Portal — Landing, Install Wizard, Subscriptions & Owner Dashboard
 */

const state = {
  authenticated: false,
  user: null,
  csrfToken: "",
  membership: { plan_code: "free", plan_name: "Free Open Access", is_pro: false },
  orders: [],
  plans: [],
  gateway: { mode: "test_sandbox", note: "" },
  settings: {},
  activeDevice: "android",
  deferredPrompt: null,
};

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

let toastTimer = null;
function toast(msg) {
  const el = document.getElementById("portal-toast");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3400);
}

async function api(path, method = "GET", body = undefined) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && state.csrfToken) {
    headers["X-CSRF-Token"] = state.csrfToken;
  }
  const res = await fetch(path, {
    method,
    headers,
    credentials: "same-origin",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  if (data.csrf_token) state.csrfToken = data.csrf_token;
  return data;
}

const DEVICE_GUIDES = {
  android: {
    title: "Install on Android Phone (Free)",
    steps: [
      "Open either the App (/app/) or 3D Game (/game/) in Chrome on Android.",
      "Tap the 3-dot menu (⋮) in the top right and select 'Install App' or 'Add to Home Screen'.",
      "Both icons install cleanly onto your phone like native apps with ₹0 Google Play fee.",
    ],
  },
  ios: {
    title: "Install on iPhone / iPad (Free — No App Store Fee)",
    steps: [
      "Apple blocks direct app-file downloads outside the App Store ($99/yr), so use Safari PWA install instead.",
      "Open the App (/app/) or 3D Game (/game/) in Safari.",
      "Tap the Share button (square with upward arrow) and choose 'Add to Home Screen'.",
    ],
  },
  desktop: {
    title: "Install on Windows or Mac Computer (Free)",
    steps: [
      "Open the App (/app/) or 3D Game (/game/) in Google Chrome or Microsoft Edge.",
      "Click the Install icon on the right side of the address bar (or Menu → Save & Share → Install).",
      "Both open in their own standalone desktop windows from your Start Menu or Mac Dock.",
    ],
  },
};

function renderDevicePanel() {
  const box = document.getElementById("device-install-panel");
  if (!box) return;
  const g = DEVICE_GUIDES[state.activeDevice] || DEVICE_GUIDES.android;
  box.innerHTML = `
    <div class="flex-between" style="margin-bottom:10px;">
      <h3 style="margin:0;font-size:17px;">${esc(g.title)}</h3>
      <div class="flex-gap">
        <a href="/app/" class="btn btn-sm btn-primary">Open App to Install</a>
        <a href="/game/" class="btn btn-sm btn-dark">Open LIFE 3D</a>
        <a href="/arcade/" class="btn btn-sm btn-primary">BlockCity Multiplayer</a>
        <a href="/arcade/download" class="btn btn-sm">BlockCity APK</a>
      </div>
    </div>
    <ol style="margin:0 0 12px;padding-left:20px;font-size:14.5px;">
      ${g.steps.map((st) => `<li style="margin-bottom:6px;">${esc(st)}</li>`).join("")}
    </ol>
    ${
      state.deferredPrompt
        ? `<button class="btn btn-sm" id="install-portal-pwa-btn" type="button">Install LIFEWISE Portal Shortcut Now</button>`
        : ""
    }
  `;
  document.getElementById("install-portal-pwa-btn")?.addEventListener("click", async () => {
    if (!state.deferredPrompt) return;
    state.deferredPrompt.prompt();
    await state.deferredPrompt.userChoice;
    state.deferredPrompt = null;
    renderDevicePanel();
  });

  const ext = document.getElementById("external-downloads-box");
  const apk = state.settings?.android_apk_url;
  const zip = state.settings?.desktop_zip_url;
  if (ext && (apk || zip)) {
    ext.innerHTML = `
      <div class="card flex-between">
        <div>
          <strong>Direct Installer Files (Hosted Externally)</strong><br />
          <small style="color:var(--muted);">Optional downloadable builds linked by the creator</small>
        </div>
        <div class="flex-gap">
          ${apk ? `<a href="${esc(apk)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary">Download Android (.apk)</a>` : ""}
          ${zip ? `<a href="${esc(zip)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">Download Desktop Build</a>` : ""}
        </div>
      </div>
    `;
  } else if (ext) {
    ext.innerHTML = "";
  }
}

function renderPlans() {
  const badge = document.getElementById("gateway-mode-badge");
  if (badge) {
    badge.className = `badge ${state.gateway.mode === "live" ? "badge-green" : "badge-navy"}`;
    badge.textContent =
      state.gateway.mode === "live"
        ? "Live Bank Payouts Active"
        : "Sandbox Test Mode (₹0 Real Money)";
  }

  const grid = document.getElementById("plans-grid");
  if (!grid) return;

  grid.innerHTML = (state.plans || [])
    .map((p) => {
      const isCurrent = state.authenticated && state.membership?.plan_code === p.code;
      const isPopular = p.code === "pro_monthly";
      return `
      <article class="card plan-card ${isPopular ? "highlight" : ""}">
        <div>
          <div class="flex-between">
            <strong>${esc(p.name)}</strong>
            ${isCurrent ? `<span class="badge badge-green">Current Plan</span>` : isPopular ? `<span class="badge badge-navy">Popular</span>` : ""}
          </div>
          <div class="plan-price">₹${p.price_inr.toLocaleString("en-IN")} <small>/ ${esc(p.interval)}</small></div>
          <ul class="feat-list">
            ${(p.features || []).map((f) => `<li>${esc(f)}</li>`).join("")}
          </ul>
        </div>
        <div>
          ${
            p.code === "free"
              ? `<a href="/app/" class="btn" style="width:100%;">Start Free</a>`
              : isCurrent
              ? `<a href="#account" class="btn" style="width:100%;">Manage Subscription</a>`
              : `<button class="btn btn-primary subscribe-plan-btn" data-plan="${esc(p.code)}" style="width:100%;" type="button">
                  ${state.gateway.mode === "live" ? `Subscribe ₹${p.price_inr}` : `Subscribe (Test Mode ₹${p.price_inr})`}
                </button>`
          }
        </div>
      </article>`;
    })
    .join("");

  grid.querySelectorAll(".subscribe-plan-btn").forEach((btn) => {
    btn.addEventListener("click", () => handleSubscribeClick(btn.dataset.plan));
  });
}

async function handleSubscribeClick(planCode) {
  if (!state.authenticated) {
    openAuthModal("login", () => handleSubscribeClick(planCode));
    return;
  }

  try {
    const res = await api("/api/portal/billing/checkout", "POST", {
      plan_code: planCode,
      provider: state.gateway.stripe_ready && !state.gateway.razorpay_ready ? "stripe" : "razorpay",
    });

    if (res.mode === "live" && res.checkout_url) {
      window.location.href = res.checkout_url;
      return;
    }

    // Safe Sandbox Test Mode Checkout Modal
    openTestCheckoutModal(res);
  } catch (err) {
    toast(err.message);
  }
}

function openTestCheckoutModal(checkout) {
  const root = document.getElementById("portal-modal-root");
  root.innerHTML = `
    <div class="modal-backdrop" id="tc-bg">
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="flex-between" style="margin-bottom:10px;">
          <h3 style="margin:0;font-size:18px;">Sandbox Test Checkout (₹0 Charged)</h3>
          <button class="btn btn-sm" id="tc-close" type="button">Close</button>
        </div>
        <p style="font-size:13.5px;color:var(--muted);margin:0 0 12px;">
          Live Razorpay/Stripe keys are not configured yet, so no real money is charged. Simulate the signed webhook below to test your membership unlock end-to-end.
        </p>
        <div style="background:var(--subtle);padding:12px;border-radius:10px;font-size:13.5px;margin-bottom:14px;">
          <div>Plan: <strong>${esc(checkout.plan.name)}</strong></div>
          <div>Simulated Amount: <strong>₹${checkout.amount_inr}</strong></div>
          <div>Order Ref: <code>${esc(checkout.order_ref)}</code></div>
        </div>
        <div class="flex-between">
          <button class="btn btn-sm" id="tc-cancel" type="button">Cancel</button>
          <button class="btn btn-primary" id="tc-confirm" type="button">Simulate Paid Webhook & Unlock Pro</button>
        </div>
      </div>
    </div>
  `;
  const close = () => (root.innerHTML = "");
  document.getElementById("tc-close")?.addEventListener("click", close);
  document.getElementById("tc-cancel")?.addEventListener("click", close);
  document.getElementById("tc-confirm")?.addEventListener("click", async () => {
    try {
      const done = await api("/api/portal/billing/test-complete", "POST", { order_ref: checkout.order_ref });
      state.membership = done.membership;
      close();
      toast("Test subscription activated! Pro unlocked in App & Game.");
      await refreshSessionAndRender();
    } catch (err) {
      toast(err.message);
    }
  });
}

async function renderAccountPanel() {
  const panel = document.getElementById("account-panel");
  const authBtn = document.getElementById("portal-auth-btn");
  if (!panel) return;

  if (!state.authenticated) {
    if (authBtn) authBtn.textContent = "Sign In";
    panel.innerHTML = `
      <div class="card flex-between">
        <div>
          <h2 style="margin:0 0 6px;font-size:21px;">Your Unified LIFEWISE Account</h2>
          <p style="margin:0;color:var(--muted);font-size:14.5px;">Sign in once to sync your learning, 3D game cloud saves, and Pro membership across all devices.</p>
        </div>
        <div class="flex-gap">
          <button class="btn btn-primary" id="acct-signup-btn" type="button">Create Free Account</button>
          <button class="btn" id="acct-login-btn" type="button">Sign In</button>
          <button class="btn" id="acct-demo-btn" type="button">Try Demo Learner</button>
        </div>
      </div>
    `;
    document.getElementById("acct-signup-btn")?.addEventListener("click", () => openAuthModal("register"));
    document.getElementById("acct-login-btn")?.addEventListener("click", () => openAuthModal("login"));
    document.getElementById("acct-demo-btn")?.addEventListener("click", loginDemoLearner);
    return;
  }

  if (authBtn) authBtn.textContent = state.user.full_name.split(" ")[0];

  let ownerHtml = "";
  if (state.user.role === "admin") {
    try {
      const ov = await api("/api/portal/admin/overview");
      const rev = ov.revenue;
      const set = ov.settings;
      ownerHtml = `
        <div class="card" style="margin-top:20px;border-color:var(--navy);">
          <div class="flex-between" style="margin-bottom:12px;">
            <div>
              <span class="badge badge-navy">CREATOR / OWNER DASHBOARD</span>
              <h3 style="margin:6px 0 2px;font-size:19px;">Subscriptions, Revenue & Hosting Links</h3>
            </div>
            <span class="badge">${esc(ov.gateway.mode === "live" ? "Live Gateway" : "Sandbox Mode")}</span>
          </div>
          <p style="font-size:13.5px;color:var(--muted);margin:0 0 14px;">${esc(ov.gateway.note)}</p>
          <div class="grid-3" style="margin-bottom:16px;">
            <div style="background:var(--subtle);padding:12px;border-radius:10px;"><small>Total Accounts</small><div style="font-size:22px;font-weight:700;">${rev.total_users}</div></div>
            <div style="background:var(--subtle);padding:12px;border-radius:10px;"><small>Active Pro Members</small><div style="font-size:22px;font-weight:700;">${rev.active_pro_subscribers}</div></div>
            <div style="background:var(--subtle);padding:12px;border-radius:10px;"><small>Recorded Orders Total</small><div style="font-size:22px;font-weight:700;">₹${rev.gross_revenue_inr.toLocaleString("en-IN")}</div></div>
          </div>
          <form id="owner-settings-form">
            <div class="grid-2">
              <div class="field"><label>Published Site Base URL (for Google sitemap.xml)</label><input class="input" id="own-baseurl" value="${esc(set.site_base_url || "")}" /></div>
              <div class="field"><label>Optional Android .apk Release URL (GitHub Releases)</label><input class="input" id="own-apk" placeholder="https://github.com/.../app.apk" value="${esc(set.android_apk_url || "")}" /></div>
            </div>
            <div class="field"><label>Optional Desktop .zip/.exe Release URL</label><input class="input" id="own-zip" placeholder="https://github.com/.../game.zip" value="${esc(set.desktop_zip_url || "")}" /></div>
            <button class="btn btn-dark btn-sm" type="submit">Save Portal Links & SEO Base URL</button>
          </form>
        </div>
      `;
    } catch (e) {}
  }

  panel.innerHTML = `
    <div class="card">
      <div class="flex-between" style="margin-bottom:14px;">
        <div>
          <span class="badge ${state.membership.is_pro ? "badge-green" : ""}">${esc(state.membership.plan_name)}</span>
          <h2 style="margin:8px 0 2px;font-size:22px;">${esc(state.user.full_name)}</h2>
          <div style="font-size:13.5px;color:var(--muted);">${esc(state.user.email)} · ${state.membership.current_period_end ? `Renews/Ends ${esc(state.membership.current_period_end)}` : "Active"}</div>
        </div>
        <div class="flex-gap">
          <a href="/app/" class="btn btn-sm btn-primary">Open App</a>
          <a href="/game/" class="btn btn-sm btn-dark">Play 3D Game</a>
          ${state.membership.is_pro ? `<button class="btn btn-sm btn-danger" id="cancel-sub-btn" type="button">Cancel Pro</button>` : ""}
          <button class="btn btn-sm" id="portal-logout-btn" type="button">Sign Out</button>
        </div>
      </div>

      ${
        (state.orders || []).length
          ? `<div class="table-wrap">
              <table>
                <thead><tr><th>Order Ref</th><th>Plan</th><th>Amount</th><th>Provider</th><th>Status</th></tr></thead>
                <tbody>
                  ${state.orders
                    .map(
                      (o) => `<tr><td><code>${esc(o.order_ref)}</code></td><td>${esc(o.plan_code)}</td><td>₹${o.amount_inr}</td><td>${esc(o.provider)}</td><td>${esc(o.status)}</td></tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<p style="font-size:13.5px;color:var(--muted);margin:0;">No subscription transactions yet.</p>`
      }
    </div>
    ${ownerHtml}
  `;

  document.getElementById("portal-logout-btn")?.addEventListener("click", async () => {
    await api("/api/portal/auth/logout", "POST", {});
    state.csrfToken = "";
    toast("Signed out.");
    await refreshSessionAndRender();
  });

  document.getElementById("cancel-sub-btn")?.addEventListener("click", async () => {
    const res = await api("/api/portal/billing/cancel", "POST", {});
    toast(res.message);
    await refreshSessionAndRender();
  });

  document.getElementById("owner-settings-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await api("/api/portal/admin/settings", "PUT", {
      site_base_url: document.getElementById("own-baseurl").value.trim(),
      android_apk_url: document.getElementById("own-apk").value.trim(),
      desktop_zip_url: document.getElementById("own-zip").value.trim(),
    });
    state.settings = res.settings;
    toast("Portal SEO & Download URLs updated.");
    renderDevicePanel();
  });
}

async function loginDemoLearner() {
  try {
    await api("/api/portal/auth/login", "POST", {
      email: "learner@lifewiseindia.in",
      password: "LifewiseDemo#2026",
    });
    toast("Signed in as Demo Learner (Aarav Sharma).");
    await refreshSessionAndRender();
  } catch (err) {
    toast(err.message);
  }
}

function openAuthModal(initialMode = "login", onDone = null) {
  const root = document.getElementById("portal-modal-root");
  let mode = initialMode;

  const draw = () => {
    root.innerHTML = `
      <div class="modal-backdrop" id="auth-bg">
        <div class="modal-card" role="dialog" aria-modal="true">
          <div class="flex-between" style="margin-bottom:12px;">
            <h3 style="margin:0;font-size:18px;">${mode === "register" ? "Create Unified Account" : "Sign In to LIFEWISE"}</h3>
            <button class="btn btn-sm" id="auth-close" type="button">Close</button>
          </div>
          <div class="flex-gap" style="margin-bottom:12px;">
            <button class="chip ${mode === "login" ? "active" : ""}" id="m-tab-login" type="button">Sign In</button>
            <button class="chip ${mode === "register" ? "active" : ""}" id="m-tab-reg" type="button">Sign Up</button>
          </div>
          <div id="m-auth-err" style="color:var(--danger);font-size:13px;margin-bottom:8px;"></div>
          <form id="m-auth-form">
            ${
              mode === "register"
                ? `<div class="field"><label>Full Name</label><input class="input" id="m-name" required /></div>`
                : ""
            }
            <div class="field"><label>Email</label><input class="input" id="m-email" type="email" required /></div>
            <div class="field"><label>Password</label><input class="input" id="m-pw" type="password" required /></div>
            <button class="btn btn-primary" style="width:100%;" type="submit">${mode === "register" ? "Create Account" : "Sign In"}</button>
          </form>
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
            <small style="color:var(--muted);">Quick test:</small>
            <button class="btn btn-sm" id="m-demo-btn" type="button">Demo Learner</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById("auth-close")?.addEventListener("click", () => (root.innerHTML = ""));
    document.getElementById("m-tab-login")?.addEventListener("click", () => { mode = "login"; draw(); });
    document.getElementById("m-tab-reg")?.addEventListener("click", () => { mode = "register"; draw(); });
    document.getElementById("m-demo-btn")?.addEventListener("click", async () => {
      root.innerHTML = "";
      await loginDemoLearner();
      if (onDone) onDone();
    });
    document.getElementById("m-auth-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("m-auth-err");
      errEl.textContent = "";
      try {
        const email = document.getElementById("m-email").value.trim();
        const password = document.getElementById("m-pw").value;
        if (mode === "register") {
          await api("/api/portal/auth/register", "POST", {
            full_name: document.getElementById("m-name").value.trim(),
            email,
            password,
          });
        } else {
          await api("/api/portal/auth/login", "POST", { email, password });
        }
        root.innerHTML = "";
        await refreshSessionAndRender();
        if (onDone) onDone();
      } catch (err) {
        errEl.textContent = err.message;
      }
    });
  };

  draw();
}

async function refreshSessionAndRender() {
  try {
    const [ov, me] = await Promise.all([api("/api/portal/overview"), api("/api/portal/me")]);
    state.plans = ov.plans || [];
    state.gateway = ov.gateway || state.gateway;
    state.settings = ov.settings || {};
    state.authenticated = Boolean(me.authenticated);
    state.user = me.user || null;
    state.membership = me.membership || state.membership;
    state.orders = me.orders || [];

    const statsRow = document.getElementById("portal-stats-row");
    if (statsRow && ov.stats) {
      statsRow.innerHTML = `
        <span class="pill">${ov.stats.pillars} Life Pillars</span>
        <span class="pill">${ov.stats.lessons} Verified Lessons</span>
        <span class="pill">${ov.stats.guides} Situation Guides</span>
        <span class="pill">Playable 3D City</span>
      `;
    }
  } catch (e) {}

  renderDevicePanel();
  renderPlans();
  await renderAccountPanel();
}

function init() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    renderDevicePanel();
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  document.getElementById("portal-theme-btn")?.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("lifewise_theme", next); } catch (e) {}
  });

  document.getElementById("portal-auth-btn")?.addEventListener("click", () => {
    if (state.authenticated) document.getElementById("account")?.scrollIntoView();
    else openAuthModal("login");
  });

  document.querySelectorAll("#device-tabs .chip").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#device-tabs .chip").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      state.activeDevice = b.dataset.device;
      renderDevicePanel();
    });
  });

  document.querySelectorAll(".install-guide-trigger").forEach((b) => {
    b.addEventListener("click", () => {
      document.getElementById("install")?.scrollIntoView();
      toast(`Choose your device below to install ${b.dataset.target === "game" ? "LIFE — THE REAL WORLD" : "LIFEWISE INDIA"}.`);
    });
  });

  refreshSessionAndRender();
}

init();
