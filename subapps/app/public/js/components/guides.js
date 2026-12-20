/**
 * LIFEWISE INDIA — "WHAT SHOULD I DO?" Life Situation Guides (Section 4)
 */

import { api } from "../api.js";
import { esc, formatLabel, icon, showToast, state } from "../state.js";
import { openReportModal } from "./lesson.js";
import { renderAppShell } from "./shell.js";

export async function renderGuidesList() {
  const main = renderAppShell("guides", `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading situation guides...</p></div>`);

  try {
    const res = await api.get("/app/api/guides");
    const guides = res.guides || [];
    const cats = ["All", ...new Set(guides.map((g) => g.category_tag))];
    let activeCat = "All";

    const draw = () => {
      const filtered = activeCat === "All" ? guides : guides.filter((g) => g.category_tag === activeCat);
      main.innerHTML = `
        <div class="page-header">
          <div class="page-eyebrow">What Should I Do?</div>
          <h1 class="page-title serif-title">Real-Life Situation Guides</h1>
          <p class="page-subtitle">Step-by-step Indian playbooks for real moments—turning 18, renting a flat, getting your first job, travelling alone, or handling emergencies.</p>
        </div>

        <div class="chip-group" style="margin-bottom:22px;" id="guide-cat-chips">
          ${cats.map((c) => `<button type="button" class="chip ${activeCat === c ? "selected" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
        </div>

        <div class="grid-2">
          ${filtered
            .map((g) => {
              const totalSteps = (g.steps || []).length;
              const checkedCount = (g.progress?.checked_steps || []).length;
              return `
              <a href="#/guide/${esc(g.slug)}" class="card card-clickable">
                <div class="flex-between" style="margin-bottom:10px;">
                  <span class="badge badge-accent">${esc(g.category_tag)}</span>
                  ${
                    state.authenticated && totalSteps
                      ? `<span style="font-size:12px;color:var(--text-muted);">${checkedCount}/${totalSteps} steps</span>`
                      : ""
                  }
                </div>
                <h2 style="font-size:17px;margin-bottom:6px;">${esc(g.title)}</h2>
                <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 12px;">${esc(g.subtitle)}</p>
                <span class="muted-link">Open 9-part playbook →</span>
              </a>`;
            })
            .join("")}
        </div>
      `;

      document.querySelectorAll("#guide-cat-chips .chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCat = btn.dataset.cat;
          draw();
        });
      });
    };
    draw();
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}

export async function renderGuideDetail(slug) {
  const main = renderAppShell(
    "guides",
    `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading situation guide...</p></div>`,
    { narrow: true }
  );

  try {
    const res = await api.get(`/app/api/guides/${encodeURIComponent(slug)}`);
    const g = res.guide;
    const checkedSet = new Set(g.progress?.checked_steps || []);
    let isBookmarked = Boolean(g.bookmarked);

    main.innerHTML = `
      <article class="lesson-article">
        <div class="flex-between" style="margin-bottom:16px;">
          <a href="#/guides" class="muted-link flex-gap" style="display:inline-flex;">${icon("arrowLeft", 15)} All Situation Guides</a>
          <div class="flex-gap">
            <button class="btn btn-sm" id="guide-bookmark-btn" type="button">
              ${icon("bookmark", 15, isBookmarked)} <span>${isBookmarked ? "Saved" : "Save"}</span>
            </button>
            <button class="btn btn-sm btn-ghost" id="guide-report-btn" type="button">Report Issue</button>
          </div>
        </div>

        <span class="badge badge-accent" style="margin-bottom:10px;">What Should I Do? · ${esc(g.category_tag)}</span>
        <h1 class="serif-title" style="font-size:clamp(25px, 3.4vw, 33px);line-height:1.18;margin-bottom:10px;">${esc(g.title)}</h1>
        <p style="font-size:16.5px;color:var(--text-secondary);margin:0 0 14px;">${esc(g.subtitle)}</p>
        <div style="font-size:12.5px;color:var(--text-muted);padding-bottom:18px;border-bottom:1px solid var(--border);">
          Verified for India: ${esc(g.verified_date)}
        </div>

        <div class="lesson-section">
          <h2>1. What Is Happening?</h2>
          <p>${esc(g.what_is_happening)}</p>
        </div>

        <div class="lesson-section">
          <h2>2. What Should You Understand First?</h2>
          <div class="callout-box example"><p style="margin:0;">${esc(g.understand_first)}</p></div>
        </div>

        <div class="lesson-section">
          <h2>3. What Should You Do?</h2>
          <p>${esc(g.what_to_do)}</p>
        </div>

        <div class="lesson-section">
          <div class="flex-between" style="margin-bottom:12px;">
            <h2 style="margin:0;">4. Step-by-Step Instructions</h2>
            <span style="font-size:12.5px;color:var(--text-muted);" id="guide-step-counter">${checkedSet.size} / ${(g.steps || []).length} checked</span>
          </div>
          ${(g.steps || [])
            .map(
              (s, idx) => `
            <label class="step-item ${checkedSet.has(s.id) ? "checked" : ""}" data-step-wrap="${esc(s.id)}">
              <input type="checkbox" class="step-checkbox guide-step-cb" data-step="${esc(s.id)}" ${checkedSet.has(s.id) ? "checked" : ""} />
              <div>
                <div class="step-title" style="font-weight:600;margin-bottom:3px;">Step ${idx + 1}: ${esc(s.title)}</div>
                <div style="font-size:14px;color:var(--text-secondary);">${esc(s.detail)}</div>
              </div>
            </label>`
            )
            .join("")}
        </div>

        <div class="lesson-section">
          <h2>5. Required Documents or Resources</h2>
          <ul class="clean-list">
            ${(g.required_docs || []).map((d) => `<li>${esc(d)}</li>`).join("")}
          </ul>
        </div>

        <div class="lesson-section">
          <h2>6. Common Mistakes</h2>
          <div class="callout-box caution">
            <ul class="clean-list" style="margin:0;">
              ${(g.common_mistakes || []).map((m) => `<li>${esc(m)}</li>`).join("")}
            </ul>
          </div>
        </div>

        <div class="lesson-section">
          <h2>7. Risks & Precautions</h2>
          <ul class="clean-list">
            ${(g.risks_precautions || []).map((r) => `<li>${esc(r)}</li>`).join("")}
          </ul>
        </div>

        <div class="lesson-section">
          <h2>8. Useful Official Links</h2>
          ${
            (g.official_links || []).length
              ? `<ul class="clean-list">
                  ${(g.official_links || [])
                    .map(
                      (lk) =>
                        `<li><a href="${esc(lk.url)}" target="_blank" rel="noopener noreferrer" class="muted-link">${esc(lk.label)} ↗</a></li>`
                    )
                    .join("")}
                </ul>`
              : `<p style="color:var(--text-secondary);">No external portal required for this guide.</p>`
          }
        </div>

        <div class="lesson-section">
          <h2>9. What to Learn Next</h2>
          <div class="grid-2" style="margin-bottom:14px;">
            ${(g.next_lesson_cards || [])
              .map(
                (nl) => `
              <a href="#/lesson/${esc(nl.slug)}" class="card card-clickable" style="padding:14px;">
                <div class="badge" style="margin-bottom:6px;">${esc(formatLabel(nl.format))}</div>
                <div style="font-weight:600;font-size:14.5px;margin-bottom:4px;">${esc(nl.title)}</div>
                <div style="font-size:12px;color:var(--text-muted);">${esc(nl.pillar_title)} · ${nl.read_minutes} min</div>
              </a>`
              )
              .join("")}
          </div>
          <button class="btn" id="guide-ask-mentor-btn" type="button">${icon("sparkles", 15)} Ask LIFE MENTOR About This Situation</button>
        </div>
      </article>
    `;

    document.querySelectorAll(".guide-step-cb").forEach((cb) => {
      cb.addEventListener("change", async () => {
        const sid = cb.dataset.step;
        if (cb.checked) checkedSet.add(sid);
        else checkedSet.delete(sid);
        document
          .querySelector(`[data-step-wrap="${sid}"]`)
          ?.classList.toggle("checked", cb.checked);
        document.getElementById("guide-step-counter").textContent = `${checkedSet.size} / ${(g.steps || []).length} checked`;
        if (state.authenticated) {
          try {
            await api.put(`/app/api/guides/${encodeURIComponent(g.slug)}/progress`, {
              checked_steps: Array.from(checkedSet),
            });
          } catch (e) {}
        }
      });
    });

    document.getElementById("guide-bookmark-btn")?.addEventListener("click", async () => {
      if (!state.authenticated) {
        showToast("Sign in to bookmark guides.");
        window.location.hash = "#/";
        return;
      }
      const res = await api.post("/app/api/bookmarks/toggle", { item_type: "guide", item_id: g.id });
      isBookmarked = res.bookmarked;
      document.getElementById("guide-bookmark-btn").innerHTML = `${icon("bookmark", 15, isBookmarked)} <span>${isBookmarked ? "Saved" : "Save"}</span>`;
      showToast(isBookmarked ? "Saved guide." : "Removed bookmark.");
    });

    document.getElementById("guide-ask-mentor-btn")?.addEventListener("click", () => {
      state.mentorDraftPrompt = `Regarding "${g.title}", what is the most important precaution for my situation?`;
      window.location.hash = "#/mentor";
    });

    document.getElementById("guide-report-btn")?.addEventListener("click", () => openReportModal("guide", g.id, g.title));
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}
