/**
 * LIFEWISE INDIA — Explore Library (17 Life Pillars, Formats & Pillar Syllabus Map)
 */

import { api } from "../api.js";
import { esc, formatLabel, icon, state } from "../state.js";
import { openSearchModal, renderAppShell } from "./shell.js";

export async function renderExplore() {
  const main = renderAppShell("explore", `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading library...</p></div>`);

  try {
    const [{ pillars }, lessonsRes] = await Promise.all([
      api.get("/app/api/pillars"),
      api.get("/app/api/lessons"),
    ]);
    const allLessons = lessonsRes.lessons || [];
    let selectedFmt = "all";

    const draw = () => {
      const filteredLessons =
        selectedFmt === "all" ? [] : allLessons.filter((l) => l.format === selectedFmt);

      main.innerHTML = `
        <div class="page-header flex-between">
          <div>
            <div class="page-eyebrow">Knowledge Library</div>
            <h1 class="page-title">Explore All 17 Life Pillars</h1>
            <p class="page-subtitle">Practical Indian life education organised clearly—start from any topic or filter by learning depth.</p>
          </div>
          <button class="btn btn-primary" id="explore-search-trigger" type="button">
            ${icon("search", 16)} <span>Search Library</span>
          </button>
        </div>

        <div class="chip-group" style="margin-bottom:22px;" id="explore-fmt-filter">
          <button class="chip ${selectedFmt === "all" ? "selected" : ""}" data-fmt="all">All 17 Pillars</button>
          <button class="chip ${selectedFmt === "quick_knowledge" ? "selected" : ""}" data-fmt="quick_knowledge">Quick Knowledge (2–5 min)</button>
          <button class="chip ${selectedFmt === "deep_learning" ? "selected" : ""}" data-fmt="deep_learning">Deep Learning Modules</button>
          <button class="chip ${selectedFmt === "practical_guide" ? "selected" : ""}" data-fmt="practical_guide">Practical Step-by-Step Guides</button>
        </div>

        ${
          selectedFmt === "all"
            ? `<div class="grid-pillars">
                ${(pillars || [])
                  .map(
                    (p) => `
                  <a href="#/pillar/${esc(p.slug)}" class="card card-clickable pillar-card">
                    <div>
                      <div class="flex-between">
                        <span class="pillar-num">PILLAR ${esc(p.number)}</span>
                        <span style="font-size:12px;color:var(--text-muted);">${p.total_lessons} lessons</span>
                      </div>
                      <h2 style="font-size:16.5px;margin:6px 0;">${esc(p.title)}</h2>
                      <p style="font-size:13.5px;color:var(--text-secondary);margin:0;">${esc(p.tagline)}</p>
                    </div>
                    ${
                      state.authenticated
                        ? `<div style="margin-top:8px;">
                            <div class="progress-track"><div class="progress-fill" style="width:${p.progress_percent}%"></div></div>
                            <div style="font-size:12px;color:var(--text-muted);margin-top:5px;">${p.completed_lessons} of ${p.total_lessons} completed</div>
                          </div>`
                        : ""
                    }
                  </a>`
                  )
                  .join("")}
              </div>`
            : `<div>
                <div class="section-header" style="margin-top:0;">
                  <h2 class="section-title">${esc(formatLabel(selectedFmt))} (${filteredLessons.length})</h2>
                </div>
                <div class="grid-2">
                  ${filteredLessons
                    .map(
                      (l) => `
                    <a href="#/lesson/${esc(l.slug)}" class="card card-clickable">
                      <div class="flex-between" style="margin-bottom:8px;">
                        <span class="badge">${esc(l.difficulty)}</span>
                        <span style="font-size:12px;color:var(--text-muted);">${l.read_minutes} min read</span>
                      </div>
                      <h3 style="font-size:16px;margin-bottom:6px;">${esc(l.title)}</h3>
                      <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 10px;">${esc(l.subtitle)}</p>
                      <div class="flex-between" style="font-size:12px;">
                        <span style="color:var(--accent-text);font-weight:500;">Pillar ${esc(l.pillar_number)} · ${esc(l.pillar_title)}</span>
                        ${l.user_status === "completed" ? `<span class="badge badge-accent">Completed</span>` : ""}
                      </div>
                    </a>`
                    )
                    .join("")}
                </div>
              </div>`
        }
      `;

      document.getElementById("explore-search-trigger")?.addEventListener("click", () => openSearchModal(""));
      document.querySelectorAll("#explore-fmt-filter .chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedFmt = btn.dataset.fmt || "all";
          draw();
        });
      });
    };

    draw();
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}

export async function renderPillarDetail(slug) {
  const main = renderAppShell("explore", `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading pillar...</p></div>`);

  try {
    const data = await api.get(`/app/api/pillars/${encodeURIComponent(slug)}`);
    const p = data.pillar;
    const lessons = data.lessons || [];

    main.innerHTML = `
      <div style="margin-bottom:16px;">
        <a href="#/explore" class="muted-link flex-gap" style="display:inline-flex;">${icon("arrowLeft", 15)} Back to All 17 Pillars</a>
      </div>

      <div class="page-header">
        <div class="page-eyebrow">Pillar ${esc(p.number)}</div>
        <h1 class="page-title serif-title">${esc(p.title)}</h1>
        <p class="page-subtitle">${esc(p.description)}</p>
      </div>

      <div class="section-header" style="margin-top:0;">
        <h2 class="section-title">Verified Lessons & Practical Guides (${lessons.length})</h2>
      </div>

      <div class="grid-2" style="margin-bottom:32px;">
        ${lessons
          .map(
            (l) => `
          <a href="#/lesson/${esc(l.slug)}" class="card card-clickable">
            <div class="flex-between" style="margin-bottom:8px;">
              <div class="flex-gap">
                <span class="badge badge-navy">${esc(formatLabel(l.format))}</span>
                <span class="badge">${esc(l.difficulty)}</span>
              </div>
              <span style="font-size:12.5px;color:var(--text-muted);">${l.read_minutes} min</span>
            </div>
            <h3 style="font-size:16.5px;margin-bottom:6px;">${esc(l.title)}</h3>
            <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 10px;">${esc(l.summary)}</p>
            <div class="flex-between" style="font-size:12px;color:var(--text-muted);">
              <span>Verified ${esc(l.verified_date)}</span>
              ${l.user_status === "completed" ? `<span class="badge badge-accent">${icon("check", 12)} Completed</span>` : `<span style="color:var(--accent-text);font-weight:550;">Read lesson →</span>`}
            </div>
          </a>`
          )
          .join("")}
      </div>

      <div class="section-header">
        <div>
          <h2 class="section-title">Complete Pillar Syllabus Map</h2>
          <p style="margin:2px 0 0;font-size:13.5px;color:var(--text-secondary);">Click any topic below to search lessons or ask LIFE MENTOR for a zero-to-one explanation.</p>
        </div>
      </div>

      <div class="grid-2">
        ${(p.subcategories || [])
          .map(
            (sub) => `
          <div class="card">
            <h3 style="font-size:15.5px;margin-bottom:12px;">${esc(sub.name)}</h3>
            <div class="chip-group">
              ${(sub.topics || [])
                .map(
                  (t) => `<button type="button" class="chip topic-mentor-btn" data-topic="${esc(t)}" title="Ask LIFE MENTOR about ${esc(t)}">${esc(t)}</button>`
                )
                .join("")}
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;

    document.querySelectorAll(".topic-mentor-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topic = btn.dataset.topic;
        state.mentorDraftPrompt = `Explain "${topic}" (from ${p.title}) starting from zero in simple Indian context.`;
        window.location.hash = "#/mentor";
      });
    });
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}
