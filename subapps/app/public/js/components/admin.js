/**
 * LIFEWISE INDIA — Administrator Content & Governance Dashboard (Section 16)
 */

import { api } from "../api.js";
import { esc, formatLabel, showToast, state } from "../state.js";
import { renderAppShell } from "./shell.js";

export async function renderAdmin() {
  if (!state.authenticated || state.user?.role !== "admin") {
    const main = renderAppShell("profile", "");
    main.innerHTML = `
      <div class="alert alert-error">Administrator credentials are required to access this workspace.</div>
      <a href="#/home" class="btn">Return to Home</a>
    `;
    return;
  }

  const main = renderAppShell("admin", `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading Admin CMS...</p></div>`);
  let activeTab = "overview";

  const draw = async () => {
    try {
      const [ov, pillarsRes, lessonsRes, dailyRes, reportsRes, usersRes] = await Promise.all([
        api.get("/app/api/admin/overview"),
        api.get("/app/api/admin/pillars"),
        api.get("/app/api/admin/lessons"),
        api.get("/app/api/admin/daily-insights"),
        api.get("/app/api/admin/reports"),
        api.get("/app/api/admin/users"),
      ]);

      const st = ov.stats || {};
      const pillars = pillarsRes.pillars || [];
      const lessons = lessonsRes.lessons || [];
      const dailyList = dailyRes.daily_insights || [];
      const reports = reportsRes.reports || [];
      const users = usersRes.users || [];

      main.innerHTML = `
        <div class="page-header flex-between">
          <div>
            <div class="page-eyebrow">Backend Content Management System</div>
            <h1 class="page-title">LIFEWISE INDIA Admin</h1>
            <p class="page-subtitle">Manage all 17 pillars, verified lessons, daily learning, accuracy reports, and users without touching code.</p>
          </div>
          <button class="btn btn-primary btn-sm" id="admin-new-lesson-btn" type="button">+ New Lesson</button>
        </div>

        <div class="chip-group" style="margin-bottom:20px;" id="admin-tabs">
          <button class="chip ${activeTab === "overview" ? "selected" : ""}" data-tab="overview">Analytics</button>
          <button class="chip ${activeTab === "lessons" ? "selected" : ""}" data-tab="lessons">Lessons (${lessons.length})</button>
          <button class="chip ${activeTab === "pillars" ? "selected" : ""}" data-tab="pillars">Categories (${pillars.length})</button>
          <button class="chip ${activeTab === "daily" ? "selected" : ""}" data-tab="daily">Daily Learning (${dailyList.length})</button>
          <button class="chip ${activeTab === "reports" ? "selected" : ""}" data-tab="reports">Reports (${st.open_reports_count || 0} open)</button>
          <button class="chip ${activeTab === "users" ? "selected" : ""}" data-tab="users">Users (${users.length})</button>
        </div>

        <div id="admin-tab-body"></div>
      `;

      const body = document.getElementById("admin-tab-body");

      if (activeTab === "overview") {
        body.innerHTML = `
          <div class="grid-3" style="margin-bottom:20px;">
            <div class="card"><div class="page-eyebrow">Learners & Admins</div><div style="font-size:28px;font-weight:700;">${st.users_count}</div></div>
            <div class="card"><div class="page-eyebrow">Published Lessons</div><div style="font-size:28px;font-weight:700;">${st.published_lessons}</div><div style="font-size:12px;color:var(--text-muted);">${st.draft_lessons} drafts</div></div>
            <div class="card"><div class="page-eyebrow">Lesson Completions</div><div style="font-size:28px;font-weight:700;">${st.completions_count}</div><div style="font-size:12px;color:var(--text-muted);">${st.bookmarks_count} bookmarks · ${st.mentor_messages_count} mentor msgs</div></div>
          </div>

          <div class="grid-2" style="margin-bottom:20px;">
            <div class="card">
              <h3 style="font-size:15.5px;margin-bottom:8px;">AI Mentor Engine</h3>
              <p style="font-size:13.5px;color:var(--text-secondary);margin:0;">Mode: <strong>${esc(ov.mentor?.label || "")}</strong></p>
            </div>
            <div class="card">
              <h3 style="font-size:15.5px;margin-bottom:8px;">Billing / Subscriptions Status</h3>
              <p style="font-size:13.5px;color:var(--text-secondary);margin:0;">${esc(ov.billing?.message || "")}</p>
            </div>
          </div>

          <div class="card">
            <h3 style="font-size:16px;margin-bottom:12px;">Most Viewed Lessons</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Lesson</th><th>Pillar</th><th>Views</th></tr></thead>
                <tbody>
                  ${(ov.top_lessons || [])
                    .map(
                      (tl) => `<tr><td><a href="#/lesson/${esc(tl.slug)}" class="muted-link">${esc(tl.title)}</a></td><td>${esc(tl.pillar_title)}</td><td>${tl.view_count}</td></tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else if (activeTab === "lessons") {
        body.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Title</th><th>Pillar</th><th>Format</th><th>Verified</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${lessons
                  .map(
                    (l) => `
                  <tr>
                    <td><strong>${esc(l.title)}</strong></td>
                    <td>${esc(l.pillar_number)} · ${esc(l.pillar_title)}</td>
                    <td>${esc(formatLabel(l.format))}</td>
                    <td>${esc(l.verified_date)}</td>
                    <td><span class="badge ${l.is_published ? "badge-accent" : ""}">${l.is_published ? "Published" : "Draft"}</span></td>
                    <td>
                      <div class="flex-gap">
                        <button class="btn btn-sm edit-lesson-btn" data-id="${l.id}" type="button">Edit</button>
                        <button class="btn btn-sm btn-danger del-lesson-btn" data-id="${l.id}" type="button">Delete</button>
                      </div>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `;
      } else if (activeTab === "pillars") {
        body.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>No.</th><th>Title</th><th>Tagline</th><th>Active</th><th>Actions</th></tr></thead>
              <tbody>
                ${pillars
                  .map(
                    (p) => `
                  <tr>
                    <td>${esc(p.number)}</td>
                    <td><strong>${esc(p.title)}</strong></td>
                    <td>${esc(p.tagline)}</td>
                    <td>${p.is_active ? "Yes" : "No"}</td>
                    <td><button class="btn btn-sm edit-pillar-btn" data-id="${p.id}" type="button">Edit</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `;
      } else if (activeTab === "daily") {
        body.innerHTML = `
          <div class="card" style="margin-bottom:18px;">
            <h3 style="font-size:16px;margin-bottom:12px;">Add Daily Insight ("One Thing You Should Know Today")</h3>
            <form id="admin-add-daily-form">
              <div class="grid-2">
                <div class="field"><label>Title</label><input class="input" id="ad-title" required placeholder="e.g. What is an Emergency Fund?" /></div>
                <div class="field"><label>Linked Lesson Slug</label><input class="input" id="ad-slug" required placeholder="e.g. inflation-compound-interest-emergency-fund" /></div>
              </div>
              <div class="field"><label>Concept Summary</label><textarea class="textarea" id="ad-summary" required style="min-height:68px;"></textarea></div>
              <div class="field"><label>Quick Takeaway</label><input class="input" id="ad-takeaway" required /></div>
              <button class="btn btn-primary btn-sm" type="submit">Save Daily Insight</button>
            </form>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Day</th><th>Title</th><th>Linked Lesson</th><th>Action</th></tr></thead>
              <tbody>
                ${dailyList
                  .map(
                    (d) => `<tr><td>Day ${d.day_number}</td><td><strong>${esc(d.title)}</strong></td><td>${esc(d.lesson_slug)}</td><td><button class="btn btn-sm btn-danger del-daily-btn" data-id="${d.id}" type="button">Delete</button></td></tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `;
      } else if (activeTab === "reports") {
        body.innerHTML = reports.length
          ? `<div class="table-wrap">
              <table>
                <thead><tr><th>Item</th><th>Reason</th><th>Details</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${reports
                    .map(
                      (r) => `
                    <tr>
                      <td><strong>${esc(r.item_title)}</strong><div style="font-size:11.5px;color:var(--text-muted);">${esc(r.item_type)} #${r.item_id}</div></td>
                      <td>${esc(r.reason)}</td>
                      <td>${esc(r.details || "-")}</td>
                      <td><span class="badge ${r.status === "open" ? "badge-warn" : "badge-accent"}">${esc(r.status)}</span></td>
                      <td>
                        <div class="flex-gap">
                          <button class="btn btn-sm resolve-rep-btn" data-id="${r.id}" data-status="resolved" type="button">Resolve</button>
                          <button class="btn btn-sm btn-ghost resolve-rep-btn" data-id="${r.id}" data-status="dismissed" type="button">Dismiss</button>
                        </div>
                      </td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<div class="empty-state">No content accuracy reports submitted yet.</div>`;
      } else if (activeTab === "users") {
        body.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Streak</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${users
                  .map(
                    (u) => `
                  <tr>
                    <td>${esc(u.full_name)}</td>
                    <td>${esc(u.email)}</td>
                    <td><span class="badge">${esc(u.role)}</span></td>
                    <td>${u.streak_days}d</td>
                    <td>${u.is_active ? "Active" : "Disabled"}</td>
                    <td>
                      <button class="btn btn-sm toggle-user-active-btn" data-id="${u.id}" data-active="${u.is_active ? 1 : 0}" type="button">
                        ${u.is_active ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `;
      }

      document.querySelectorAll("#admin-tabs .chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeTab = btn.dataset.tab;
          draw();
        });
      });

      document.getElementById("admin-new-lesson-btn")?.addEventListener("click", () => openLessonEditorModal(null, pillars, draw));

      document.querySelectorAll(".edit-lesson-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const lesson = lessons.find((x) => x.id === Number(btn.dataset.id));
          if (lesson) openLessonEditorModal(lesson, pillars, draw);
        });
      });

      document.querySelectorAll(".del-lesson-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await api.del(`/app/api/admin/lessons/${btn.dataset.id}`);
          showToast("Lesson deleted.");
          draw();
        });
      });

      document.querySelectorAll(".edit-pillar-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = pillars.find((x) => x.id === Number(btn.dataset.id));
          if (p) openPillarEditorModal(p, draw);
        });
      });

      document.getElementById("admin-add-daily-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        await api.post("/app/api/admin/daily-insights", {
          title: document.getElementById("ad-title").value.trim(),
          lesson_slug: document.getElementById("ad-slug").value.trim(),
          concept_summary: document.getElementById("ad-summary").value.trim(),
          quick_takeaway: document.getElementById("ad-takeaway").value.trim(),
          why_today: "Selected by editorial desk.",
        });
        showToast("Daily insight added.");
        draw();
      });

      document.querySelectorAll(".del-daily-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await api.del(`/app/api/admin/daily-insights/${btn.dataset.id}`);
          draw();
        });
      });

      document.querySelectorAll(".resolve-rep-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await api.patch(`/app/api/admin/reports/${btn.dataset.id}`, { status: btn.dataset.status });
          showToast(`Report marked ${btn.dataset.status}.`);
          draw();
        });
      });

      document.querySelectorAll(".toggle-user-active-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const active = btn.dataset.active === "1";
          await api.patch(`/app/api/admin/users/${btn.dataset.id}`, { is_active: !active });
          draw();
        });
      });
    } catch (err) {
      main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  };

  draw();
}

function openLessonEditorModal(lesson, pillars, onSaved) {
  const modalRoot = document.getElementById("modal-root");
  const isEdit = Boolean(lesson);
  const refsText = (lesson?.references || []).map((r) => `${r.label}|${r.url || ""}`).join("\n");

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="cms-lesson-bg">
      <div class="modal-panel" style="max-width:720px;">
        <div class="modal-body">
          <div class="flex-between" style="margin-bottom:14px;">
            <h3 style="font-size:18px;">${isEdit ? "Edit Lesson" : "Create New Lesson"}</h3>
            <button class="btn btn-sm btn-ghost" id="close-cms-lesson" type="button">Close</button>
          </div>
          <form id="cms-lesson-form">
            <div class="grid-2">
              <div class="field">
                <label>Title</label>
                <input class="input" id="cms-l-title" value="${esc(lesson?.title || "")}" required />
              </div>
              <div class="field">
                <label>Pillar</label>
                <select class="select" id="cms-l-pillar">
                  ${pillars.map((p) => `<option value="${p.id}" ${lesson?.pillar_id === p.id ? "selected" : ""}>${esc(p.number)} · ${esc(p.title)}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="field"><label>Subtitle</label><input class="input" id="cms-l-subtitle" value="${esc(lesson?.subtitle || "")}" /></div>
            <div class="grid-3">
              <div class="field">
                <label>Format</label>
                <select class="select" id="cms-l-fmt">
                  <option value="quick_knowledge" ${lesson?.format === "quick_knowledge" ? "selected" : ""}>Quick Knowledge</option>
                  <option value="deep_learning" ${lesson?.format === "deep_learning" ? "selected" : ""}>Deep Learning</option>
                  <option value="practical_guide" ${lesson?.format === "practical_guide" ? "selected" : ""}>Practical Guide</option>
                </select>
              </div>
              <div class="field">
                <label>Difficulty</label>
                <select class="select" id="cms-l-diff">
                  <option value="Beginner" ${lesson?.difficulty === "Beginner" ? "selected" : ""}>Beginner</option>
                  <option value="Intermediate" ${lesson?.difficulty === "Intermediate" ? "selected" : ""}>Intermediate</option>
                  <option value="Applied" ${lesson?.difficulty === "Applied" ? "selected" : ""}>Applied</option>
                </select>
              </div>
              <div class="field">
                <label>Verified Date (YYYY-MM-DD)</label>
                <input class="input" id="cms-l-ver" value="${esc(lesson?.verified_date || "2026-12-20")}" />
              </div>
            </div>
            <div class="field"><label>Summary</label><textarea class="textarea" id="cms-l-summary" style="min-height:64px;" required>${esc(lesson?.summary || "")}</textarea></div>
            <div class="field"><label>Explanation</label><textarea class="textarea" id="cms-l-exp" style="min-height:110px;" required>${esc(lesson?.explanation || "")}</textarea></div>
            <div class="field"><label>Why It Matters</label><textarea class="textarea" id="cms-l-why" style="min-height:64px;">${esc(lesson?.why_it_matters || "")}</textarea></div>
            <div class="field"><label>Indian Example (₹)</label><textarea class="textarea" id="cms-l-ex" style="min-height:64px;">${esc(lesson?.indian_example || "")}</textarea></div>
            <div class="field"><label>References (one per line: Label|URL)</label><textarea class="textarea" id="cms-l-refs" style="min-height:58px;">${esc(refsText)}</textarea></div>
            <label style="display:flex;align-items:center;gap:8px;margin-bottom:16px;font-size:14px;">
              <input type="checkbox" id="cms-l-pub" ${lesson ? (lesson.is_published ? "checked" : "") : "checked"} style="accent-color:var(--accent);" />
              <span>Published and searchable immediately</span>
            </label>
            <div class="flex-between">
              <button class="btn" id="cancel-cms-lesson" type="button">Cancel</button>
              <button class="btn btn-primary" type="submit">${isEdit ? "Update Lesson" : "Publish Lesson"}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  const close = () => (modalRoot.innerHTML = "");
  document.getElementById("close-cms-lesson")?.addEventListener("click", close);
  document.getElementById("cancel-cms-lesson")?.addEventListener("click", close);
  document.getElementById("cms-lesson-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const refs = document
      .getElementById("cms-l-refs")
      .value.split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, url] = line.split("|");
        return { label: (label || "").trim(), url: (url || "").trim() };
      });
    const payload = {
      title: document.getElementById("cms-l-title").value.trim(),
      pillar_id: Number(document.getElementById("cms-l-pillar").value),
      subtitle: document.getElementById("cms-l-subtitle").value.trim(),
      format: document.getElementById("cms-l-fmt").value,
      difficulty: document.getElementById("cms-l-diff").value,
      verified_date: document.getElementById("cms-l-ver").value.trim(),
      summary: document.getElementById("cms-l-summary").value.trim(),
      explanation: document.getElementById("cms-l-exp").value.trim(),
      why_it_matters: document.getElementById("cms-l-why").value.trim(),
      indian_example: document.getElementById("cms-l-ex").value.trim(),
      references: refs,
      is_published: document.getElementById("cms-l-pub").checked,
    };
    if (isEdit) await api.put(`/app/api/admin/lessons/${lesson.id}`, payload);
    else await api.post("/app/api/admin/lessons", payload);
    close();
    showToast(isEdit ? "Lesson updated." : "Lesson created.");
    onSaved();
  });
}

function openPillarEditorModal(pillar, onSaved) {
  const modalRoot = document.getElementById("modal-root");
  modalRoot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-panel" style="max-width:480px;">
        <div class="modal-body">
          <h3 style="font-size:17px;margin-bottom:12px;">Edit Pillar ${esc(pillar.number)}</h3>
          <form id="cms-pillar-form">
            <div class="field"><label>Title</label><input class="input" id="cms-p-title" value="${esc(pillar.title)}" required /></div>
            <div class="field"><label>Tagline</label><input class="input" id="cms-p-tagline" value="${esc(pillar.tagline)}" required /></div>
            <div class="field"><label>Description</label><textarea class="textarea" id="cms-p-desc" required>${esc(pillar.description)}</textarea></div>
            <div class="flex-between">
              <button class="btn" id="cancel-cms-pillar" type="button">Cancel</button>
              <button class="btn btn-primary" type="submit">Save Pillar</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;
  const close = () => (modalRoot.innerHTML = "");
  document.getElementById("cancel-cms-pillar")?.addEventListener("click", close);
  document.getElementById("cms-pillar-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await api.put(`/app/api/admin/pillars/${pillar.id}`, {
      title: document.getElementById("cms-p-title").value.trim(),
      tagline: document.getElementById("cms-p-tagline").value.trim(),
      description: document.getElementById("cms-p-desc").value.trim(),
    });
    close();
    showToast("Pillar updated.");
    onSaved();
  });
}
