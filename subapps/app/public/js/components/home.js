/**
 * LIFEWISE INDIA — Personal Life Dashboard ("Home")
 */

import { api } from "../api.js";
import { esc, formatLabel, icon, showToast, state } from "../state.js";
import { renderAppShell } from "./shell.js";

export async function renderHome() {
  const main = renderAppShell("home", `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading your personal life dashboard...</p></div>`);
  try {
    const data = await api.get("/app/api/dashboard");
    const firstName = (state.user?.full_name || "Learner").split(" ")[0];
    const lifeStage = state.user?.profile?.life_stage || "Independent Adulthood";
    const s = data.summary || {};

    main.innerHTML = `
      <div class="page-header flex-between">
        <div>
          <div class="page-eyebrow">Personal Life Dashboard · ${esc(lifeStage)}</div>
          <h1 class="page-title">Welcome back, ${esc(firstName)}</h1>
          <p class="page-subtitle">Build steady, practical understanding across real-life decisions—one concept at a time.</p>
        </div>
        <div class="flex-gap">
          <span class="badge badge-accent">${s.streak_days || 0}-day learning streak</span>
          <span class="badge">${s.completed_lessons || 0} / ${s.total_lessons || 0} completed</span>
          <span class="badge">${s.saved_count || 0} saved</span>
        </div>
      </div>

      ${
        data.daily_insight
          ? `<div class="daily-card" style="margin-bottom:26px;">
              <div class="flex-between" style="margin-bottom:8px;">
                <span class="page-eyebrow" style="margin:0;">One Thing You Should Know Today</span>
                <span class="badge">Day ${data.daily_insight.day_number}</span>
              </div>
              <h2 class="serif-title" style="font-size:21px;margin-bottom:8px;">${esc(data.daily_insight.title)}</h2>
              <p style="margin:0 0 10px;color:var(--text-primary);">${esc(data.daily_insight.concept_summary)}</p>
              <p style="margin:0 0 14px;font-size:13.5px;color:var(--text-secondary);"><strong>Practical takeaway:</strong> ${esc(data.daily_insight.quick_takeaway)}</p>
              <div class="flex-gap">
                <a href="#/lesson/${esc(data.daily_insight.lesson_slug)}" class="btn btn-primary btn-sm">Read Full Lesson ${icon("arrowRight", 14)}</a>
                <a href="#/mentor" class="btn btn-sm">Ask AI Mentor About This</a>
              </div>
            </div>`
          : ""
      }

      <div class="split-2-1">
        <div>
          <div class="section-header" style="margin-top:0;">
            <h2 class="section-title">Recommended Next For You</h2>
            <a href="#/explore" class="muted-link">Browse all 17 pillars →</a>
          </div>
          <div class="grid-2">
            ${(data.recommended_lessons || [])
              .map(
                (l) => `
              <a href="#/lesson/${esc(l.slug)}" class="card card-clickable">
                <div class="flex-between" style="margin-bottom:8px;">
                  <span class="badge">${esc(formatLabel(l.format))}</span>
                  <span style="font-size:12px;color:var(--text-muted);">${l.read_minutes} min</span>
                </div>
                <h3 style="font-size:15.5px;margin-bottom:6px;">${esc(l.title)}</h3>
                <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 10px;">${esc(l.subtitle)}</p>
                <div style="font-size:12px;color:var(--accent-text);font-weight:500;">Pillar ${esc(l.pillar_number)} · ${esc(l.pillar_title)}</div>
              </a>`
              )
              .join("")}
          </div>

          <div class="section-header">
            <h2 class="section-title">Guided Learning Paths</h2>
          </div>
          <div class="grid-2">
            ${(data.learning_paths || [])
              .map((lp) => {
                const pct = lp.total_count ? Math.round((lp.completed_count / lp.total_count) * 100) : 0;
                const firstLesson = lp.lesson_slugs[0] || "";
                return `
                  <div class="card">
                    <div class="badge badge-navy" style="margin-bottom:8px;">${esc(lp.target_life_stage)}</div>
                    <h3 style="font-size:15.5px;margin-bottom:6px;">${esc(lp.title)}</h3>
                    <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 12px;">${esc(lp.description)}</p>
                    <div class="progress-track" style="margin-bottom:8px;">
                      <div class="progress-fill" style="width:${pct}%"></div>
                    </div>
                    <div class="flex-between">
                      <span style="font-size:12.5px;color:var(--text-muted);">${lp.completed_count} of ${lp.total_count} lessons done</span>
                      ${firstLesson ? `<a href="#/lesson/${esc(firstLesson)}" class="muted-link">Continue →</a>` : ""}
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <aside style="display:flex;flex-direction:column;gap:16px;">
          <div class="card">
            <div class="flex-between" style="margin-bottom:10px;">
              <h3 style="font-size:15.5px;">Personal Life Goals</h3>
            </div>
            <form id="add-goal-form" style="display:flex;gap:6px;margin-bottom:12px;">
              <input class="input" id="new-goal-input" type="text" placeholder="e.g. Open first savings account" required style="padding:7px 10px;font-size:13.5px;" />
              <button class="btn btn-primary btn-sm" type="submit" aria-label="Add goal">${icon("plus", 15)}</button>
            </form>
            <div id="goals-list">
              ${renderGoalsList(data.goals || [])}
            </div>
          </div>

          <div class="card">
            <div class="flex-between" style="margin-bottom:10px;">
              <h3 style="font-size:15.5px;">Saved Topics</h3>
              <a href="#/profile" class="muted-link">All saved</a>
            </div>
            ${
              (data.bookmarks || []).length
                ? (data.bookmarks || [])
                    .map(
                      (b) => `
                  <a href="#/${b.item_type === "guide" ? "guide" : "lesson"}/${esc(b.slug)}" style="display:block;padding:8px 0;border-bottom:1px solid var(--border);font-size:13.5px;">
                    <div style="font-weight:550;">${esc(b.title)}</div>
                    <div style="font-size:12px;color:var(--text-muted);">${b.item_type === "guide" ? "Life Guide" : esc(b.pillar_title || "")}</div>
                  </a>`
                    )
                    .join("")
                : `<p style="font-size:13.5px;color:var(--text-muted);margin:0;">Bookmark lessons or guides to keep quick references here.</p>`
            }
          </div>

          <div class="card">
            <h3 style="font-size:15.5px;margin-bottom:10px;">Recently Viewed</h3>
            ${
              (data.recently_viewed || []).length
                ? (data.recently_viewed || [])
                    .map(
                      (r) => `
                  <a href="#/lesson/${esc(r.slug)}" style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);font-size:13.5px;gap:8px;">
                    <span>${esc(r.title)}</span>
                    <span class="badge ${r.status === "completed" ? "badge-accent" : ""}">${r.status === "completed" ? "Done" : "Viewed"}</span>
                  </a>`
                    )
                    .join("")
                : `<p style="font-size:13.5px;color:var(--text-muted);margin:0;">Topics you read appear here automatically.</p>`
            }
          </div>
        </aside>
      </div>

      <div class="section-header" style="margin-top:34px;">
        <div>
          <h2 class="section-title">Your Life Knowledge (All 17 Pillars)</h2>
          <p style="margin:2px 0 0;font-size:13.5px;color:var(--text-secondary);">
            Explored ${s.explored_pillars || 0} of ${s.total_pillars || 17} pillars — calm awareness of where you're strong and what to explore next.
          </p>
        </div>
        <a href="#/explore" class="btn btn-sm">Open Full Library</a>
      </div>

      <div class="grid-pillars">
        ${(data.pillars || [])
          .map(
            (p) => `
          <a href="#/pillar/${esc(p.slug)}" class="card card-clickable" style="padding:16px;">
            <div class="flex-between" style="margin-bottom:6px;">
              <span class="pillar-num">PILLAR ${esc(p.number)}</span>
              <span style="font-size:12px;color:var(--text-muted);">${p.completed_lessons}/${p.total_lessons} done</span>
            </div>
            <div style="font-weight:600;font-size:14.5px;margin-bottom:10px;">${esc(p.title)}</div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${p.progress_percent}%"></div>
            </div>
          </a>`
          )
          .join("")}
      </div>
    `;

    bindGoalHandlers();
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}

function renderGoalsList(goals) {
  if (!goals.length) {
    return `<p style="font-size:13px;color:var(--text-muted);margin:0;">Add one practical goal—like checking your AIS or building a ₹50,000 starter buffer.</p>`;
  }
  return goals
    .map(
      (g) => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--border);">
      <label style="display:flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer;flex:1;">
        <input type="checkbox" class="goal-toggle" data-id="${g.id}" ${g.is_completed ? "checked" : ""} style="accent-color:var(--accent);" />
        <span style="${g.is_completed ? "text-decoration:line-through;color:var(--text-muted);" : ""}">${esc(g.title)}</span>
      </label>
      <button class="btn btn-sm btn-ghost goal-delete" data-id="${g.id}" type="button" aria-label="Delete goal" style="padding:3px 6px;">${icon("trash", 14)}</button>
    </div>`
    )
    .join("");
}

function bindGoalHandlers() {
  const refreshGoals = async () => {
    const res = await api.get("/app/api/goals");
    const list = document.getElementById("goals-list");
    if (list) {
      list.innerHTML = renderGoalsList(res.goals || []);
      attachGoalRowListeners();
    }
  };

  const attachGoalRowListeners = () => {
    document.querySelectorAll(".goal-toggle").forEach((cb) => {
      cb.addEventListener("change", async () => {
        await api.patch(`/app/api/goals/${cb.dataset.id}`, { is_completed: cb.checked });
        refreshGoals();
      });
    });
    document.querySelectorAll(".goal-delete").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await api.del(`/app/api/goals/${btn.dataset.id}`);
        refreshGoals();
      });
    });
  };

  document.getElementById("add-goal-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("new-goal-input");
    const title = input.value.trim();
    if (!title) return;
    try {
      await api.post("/app/api/goals", { title });
      input.value = "";
      refreshGoals();
    } catch (err) {
      showToast(err.message);
    }
  });

  attachGoalRowListeners();
}
