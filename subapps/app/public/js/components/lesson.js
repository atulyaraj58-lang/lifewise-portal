/**
 * LIFEWISE INDIA — Editorial Lesson Reader (Quick / Deep / Practical + Procedure Cards + Book Briefs + Quiz)
 */

import { api } from "../api.js";
import { esc, formatLabel, icon, renderSafeRichText, showToast, state } from "../state.js";
import { renderAppShell } from "./shell.js";

export async function renderLesson(slug) {
  const main = renderAppShell(
    "explore",
    `<div class="card"><p style="margin:0;color:var(--text-muted);">Loading lesson...</p></div>`,
    { narrow: true }
  );

  try {
    const data = await api.get(`/app/api/lessons/${encodeURIComponent(slug)}`);
    const l = data.lesson;
    const proc = l.procedure_steps || {};
    const book = l.book_meta || {};
    const hasProc = Object.keys(proc).length > 0;
    const hasBook = Object.keys(book).length > 0;
    const quiz = l.quiz_questions || [];
    let isBookmarked = Boolean(l.bookmarked);
    let isCompleted = l.user_status === "completed";

    main.innerHTML = `
      <article class="lesson-article">
        <div class="flex-between" style="margin-bottom:18px;">
          <a href="#/pillar/${esc(l.pillar_slug)}" class="muted-link flex-gap" style="display:inline-flex;">
            ${icon("arrowLeft", 15)} Pillar ${esc(l.pillar_number)} · ${esc(l.pillar_title)}
          </a>
          <div class="flex-gap">
            <button class="btn btn-sm" id="lesson-bookmark-btn" type="button">
              ${icon("bookmark", 15, isBookmarked)} <span>${isBookmarked ? "Saved" : "Save"}</span>
            </button>
            <button class="btn btn-sm btn-ghost" id="lesson-report-btn" type="button">Report Issue</button>
          </div>
        </div>

        <div class="flex-gap" style="margin-bottom:12px;">
          <span class="badge badge-navy">${esc(formatLabel(l.format))}</span>
          <span class="badge">${esc(l.difficulty)}</span>
          <span class="badge">${l.read_minutes} min read</span>
          ${isCompleted ? `<span class="badge badge-accent" id="lesson-done-badge">${icon("check", 12)} Completed</span>` : `<span id="lesson-done-badge"></span>`}
        </div>

        <h1 class="serif-title" style="font-size:clamp(26px, 3.5vw, 34px);line-height:1.18;margin-bottom:10px;">${esc(l.title)}</h1>
        <p style="font-size:17px;color:var(--text-secondary);margin:0 0 16px;">${esc(l.subtitle)}</p>

        <div style="font-size:12.5px;color:var(--text-muted);padding-bottom:18px;border-bottom:1px solid var(--border);display:flex;gap:16px;flex-wrap:wrap;">
          <span>Source: ${esc(l.author_name)}</span>
          <span>Verified: ${esc(l.verified_date)}</span>
          <span>Educational guidance only</span>
        </div>

        <div class="callout-box" style="margin-top:20px;">
          <div class="page-eyebrow">In Short</div>
          <p style="margin:0;font-weight:500;">${esc(l.summary)}</p>
        </div>

        <div class="lesson-section lesson-body">
          <h2>Explanation From Zero</h2>
          ${renderSafeRichText(l.explanation)}
        </div>

        ${
          l.why_it_matters
            ? `<div class="lesson-section lesson-body">
                <h2>Why This Matters</h2>
                ${renderSafeRichText(l.why_it_matters)}
              </div>`
            : ""
        }

        ${
          l.indian_example
            ? `<div class="lesson-section">
                <h2>Real Indian Example</h2>
                <div class="callout-box example">${renderSafeRichText(l.indian_example)}</div>
              </div>`
            : ""
        }

        ${
          (l.key_points || []).length
            ? `<div class="lesson-section">
                <h2>Important Points to Remember</h2>
                <ul class="clean-list">
                  ${(l.key_points || []).map((pt) => `<li>${renderSafeRichText(pt)}</li>`).join("")}
                </ul>
              </div>`
            : ""
        }

        ${
          (l.common_mistakes || []).length
            ? `<div class="lesson-section">
                <h2>Common Mistakes to Avoid</h2>
                <div class="callout-box caution">
                  <ul class="clean-list" style="margin:0;">
                    ${(l.common_mistakes || []).map((m) => `<li>${renderSafeRichText(m)}</li>`).join("")}
                  </ul>
                </div>
              </div>`
            : ""
        }

        ${
          hasProc
            ? `<div class="lesson-section">
                <h2>10-Point Indian Procedure Reference</h2>
                <div class="proc-grid">
                  <div class="proc-row"><div class="proc-label">1. What It Is</div><div>${esc(proc.what_it_is)}</div></div>
                  <div class="proc-row"><div class="proc-label">2. Why It Exists</div><div>${esc(proc.why_it_exists)}</div></div>
                  <div class="proc-row"><div class="proc-label">3. Who Needs It</div><div>${esc(proc.who_needs_it)}</div></div>
                  <div class="proc-row"><div class="proc-label">4. Required Documents</div><ul class="clean-list">${(proc.required_documents || []).map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>
                  <div class="proc-row"><div class="proc-label">5. Where to Apply</div><div>${esc(proc.where_to_apply)}</div></div>
                  <div class="proc-row"><div class="proc-label">6. Application Process</div><div>${esc(proc.application_process)}</div></div>
                  <div class="proc-row"><div class="proc-label">7. Fees</div><div>${esc(proc.fees)}</div></div>
                  <div class="proc-row"><div class="proc-label">8. Common Procedure Mistakes</div><ul class="clean-list">${(proc.common_mistakes || []).map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>
                  <div class="proc-row"><div class="proc-label">9. Official Government Website</div><div style="word-break:break-word;">${esc(proc.official_website)}</div></div>
                  <div class="proc-row"><div class="proc-label">10. How to Avoid Fraud</div><div>${esc(proc.avoid_fraud)}</div></div>
                </div>
              </div>`
            : ""
        }

        ${
          hasBook
            ? `<div class="lesson-section">
                <h2>Structured Book Brief</h2>
                <div class="proc-grid">
                  <div class="proc-row"><div class="proc-label">Book & Author</div><div><strong>${esc(book.book_title)}</strong> by ${esc(book.author)}</div></div>
                  <div class="proc-row"><div class="proc-label">Subject & Difficulty</div><div>${esc(book.subject)} · ${esc(book.difficulty_level)} · ${esc(book.reading_time_estimate)}</div></div>
                  <div class="proc-row"><div class="proc-label">What Readers Learn</div><div>${esc(book.what_you_learn)}</div></div>
                  <div class="proc-row"><div class="proc-label">Important Concepts</div><ul class="clean-list">${(book.important_concepts || []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>
                  <div class="proc-row"><div class="proc-label">Practical Applications</div><div>${esc(book.practical_applications)}</div></div>
                  <div class="proc-row"><div class="proc-label">Recommended Audience</div><div>${esc(book.recommended_audience)}</div></div>
                </div>
              </div>`
            : ""
        }

        ${
          l.practical_application
            ? `<div class="lesson-section">
                <h2>Practical Step You Can Take Today</h2>
                <div class="card" style="border-left:3px solid var(--navy);">
                  <p style="margin:0;">${esc(l.practical_application)}</p>
                </div>
              </div>`
            : ""
        }

        ${
          (l.references || []).length
            ? `<div class="lesson-section">
                <h2>Official References & Verification Sources</h2>
                <ul class="clean-list">
                  ${(l.references || [])
                    .map((ref) =>
                      ref.url
                        ? `<li><a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer" class="muted-link">${esc(ref.label)} ↗</a></li>`
                        : `<li>${esc(ref.label)}</li>`
                    )
                    .join("")}
                </ul>
              </div>`
            : ""
        }

        ${
          quiz.length
            ? `<div class="lesson-section" id="knowledge-check-box">
                <h2>Knowledge Check</h2>
                <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 14px;">Quick check to confirm understanding—not a graded exam.</p>
                <div id="quiz-questions-container">
                  ${quiz
                    .map(
                      (q, qIdx) => `
                    <div class="card" style="margin-bottom:12px;" data-qidx="${qIdx}">
                      <div style="font-weight:600;margin-bottom:6px;">${qIdx + 1}. ${esc(q.question)}</div>
                      ${(q.options || [])
                        .map(
                          (opt, oIdx) => `
                        <button type="button" class="quiz-option" data-qidx="${qIdx}" data-oidx="${oIdx}">${esc(opt)}</button>`
                        )
                        .join("")}
                      <div class="quiz-feedback" id="quiz-fb-${qIdx}" style="margin-top:10px;font-size:13.5px;"></div>
                    </div>`
                    )
                    .join("")}
                </div>
                <button class="btn btn-primary" id="submit-quiz-btn" type="button">Check Understanding & Complete Lesson</button>
              </div>`
            : ""
        }

        <div class="lesson-section flex-between">
          <div class="flex-gap">
            <button class="btn ${isCompleted ? "" : "btn-primary"}" id="mark-complete-btn" type="button">
              ${icon("check", 16)} <span>${isCompleted ? "Lesson Completed" : "Mark Lesson Completed"}</span>
            </button>
            <button class="btn" id="lesson-ask-mentor-btn" type="button">
              ${icon("sparkles", 16)} <span>Ask LIFE MENTOR</span>
            </button>
          </div>
          ${!state.authenticated ? `<a href="#/" class="muted-link">Sign in to save progress →</a>` : ""}
        </div>

        ${
          (l.related_lessons || []).length
            ? `<div class="lesson-section">
                <h2>Related Lessons</h2>
                <div class="grid-3">
                  ${(l.related_lessons || [])
                    .map(
                      (rel) => `
                    <a href="#/lesson/${esc(rel.slug)}" class="card card-clickable" style="padding:14px;">
                      <div class="badge" style="margin-bottom:8px;">${esc(formatLabel(rel.format))}</div>
                      <div style="font-weight:600;font-size:14.5px;margin-bottom:4px;">${esc(rel.title)}</div>
                      <div style="font-size:12px;color:var(--text-muted);">${esc(rel.pillar_title)} · ${rel.read_minutes} min</div>
                    </a>`
                    )
                    .join("")}
                </div>
              </div>`
            : ""
        }
      </article>
    `;

    // Bookmark handler
    document.getElementById("lesson-bookmark-btn")?.addEventListener("click", async () => {
      if (!state.authenticated) {
        showToast("Sign in to bookmark lessons.");
        window.location.hash = "#/";
        return;
      }
      const res = await api.post("/app/api/bookmarks/toggle", { item_type: "lesson", item_id: l.id });
      isBookmarked = res.bookmarked;
      const btn = document.getElementById("lesson-bookmark-btn");
      btn.innerHTML = `${icon("bookmark", 15, isBookmarked)} <span>${isBookmarked ? "Saved" : "Save"}</span>`;
      showToast(isBookmarked ? "Saved to bookmarks." : "Removed from bookmarks.");
    });

    // Quiz interaction
    const selectedAnswers = {};
    document.querySelectorAll(".quiz-option").forEach((optBtn) => {
      optBtn.addEventListener("click", () => {
        const qIdx = Number(optBtn.dataset.qidx);
        const oIdx = Number(optBtn.dataset.oidx);
        selectedAnswers[qIdx] = oIdx;
        document.querySelectorAll(`.quiz-option[data-qidx="${qIdx}"]`).forEach((b) => {
          b.classList.remove("selected", "correct", "wrong");
        });
        optBtn.classList.add("selected");
      });
    });

    const markDone = async (quizScore = null, quizTotal = null) => {
      if (!state.authenticated) {
        showToast("Sign in to save your completion progress.");
        return;
      }
      await api.post(`/app/api/lessons/${encodeURIComponent(l.slug)}/complete`, {
        quiz_score: quizScore,
        quiz_total: quizTotal,
      });
      isCompleted = true;
      document.getElementById("lesson-done-badge").className = "badge badge-accent";
      document.getElementById("lesson-done-badge").innerHTML = `${icon("check", 12)} Completed`;
      const btn = document.getElementById("mark-complete-btn");
      btn.className = "btn";
      btn.innerHTML = `${icon("check", 16)} <span>Lesson Completed</span>`;
      showToast("Lesson marked completed.");
    };

    document.getElementById("submit-quiz-btn")?.addEventListener("click", async () => {
      let score = 0;
      quiz.forEach((q, qIdx) => {
        const picked = selectedAnswers[qIdx];
        const fb = document.getElementById(`quiz-fb-${qIdx}`);
        document.querySelectorAll(`.quiz-option[data-qidx="${qIdx}"]`).forEach((b) => {
          const idx = Number(b.dataset.oidx);
          b.classList.remove("selected");
          if (idx === q.answer_index) b.classList.add("correct");
          else if (idx === picked && picked !== q.answer_index) b.classList.add("wrong");
        });
        if (picked === q.answer_index) {
          score += 1;
          fb.innerHTML = `<span style="color:var(--accent-text);font-weight:600;">Correct.</span> ${esc(q.explanation)}`;
        } else {
          fb.innerHTML = `<span style="color:var(--danger);font-weight:600;">Review:</span> ${esc(q.explanation)}`;
        }
      });
      await markDone(score, quiz.length);
    });

    document.getElementById("mark-complete-btn")?.addEventListener("click", () => markDone());

    document.getElementById("lesson-ask-mentor-btn")?.addEventListener("click", () => {
      state.mentorDraftPrompt = `I just read "${l.title}". Can you give me another practical Indian example or answer a follow-up question?`;
      window.location.hash = "#/mentor";
    });

    document.getElementById("lesson-report-btn")?.addEventListener("click", () => openReportModal("lesson", l.id, l.title));
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}

export function openReportModal(itemType, itemId, itemTitle) {
  if (!state.authenticated) {
    showToast("Please sign in to submit an accuracy report.");
    return;
  }
  const modalRoot = document.getElementById("modal-root");
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="report-backdrop" role="dialog" aria-modal="true">
      <div class="modal-panel" style="max-width:480px;">
        <div class="modal-body">
          <div class="flex-between" style="margin-bottom:12px;">
            <h3 style="font-size:17px;">Report Outdated or Unclear Info</h3>
            <button class="btn btn-sm btn-ghost" id="close-report-btn" type="button">Close</button>
          </div>
          <p style="font-size:13.5px;color:var(--text-secondary);margin:0 0 14px;">Item: <strong>${esc(itemTitle)}</strong></p>
          <form id="report-form">
            <div class="field">
              <label for="rep-reason">What needs attention?</label>
              <select class="select" id="rep-reason" required>
                <option value="Outdated government procedure / fee">Outdated government procedure or fee</option>
                <option value="Broken official link">Broken or changed official link</option>
                <option value="Confusing explanation">Explanation unclear for beginners</option>
                <option value="Factual correction needed">Factual correction needed</option>
              </select>
            </div>
            <div class="field">
              <label for="rep-details">Details (optional)</label>
              <textarea class="textarea" id="rep-details" placeholder="Share what changed or what was confusing..."></textarea>
            </div>
            <div class="flex-between">
              <span style="font-size:12px;color:var(--text-muted);">Reviewed by Editorial Admin</span>
              <button class="btn btn-primary btn-sm" type="submit">Submit Report</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    modalRoot.innerHTML = "";
  };
  document.getElementById("close-report-btn")?.addEventListener("click", close);
  document.getElementById("report-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "report-backdrop") close();
  });
  document.getElementById("report-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/app/api/reports", {
        item_type: itemType,
        item_id: itemId,
        item_title: itemTitle,
        reason: document.getElementById("rep-reason").value,
        details: document.getElementById("rep-details").value.trim(),
      });
      close();
      showToast(res.message);
    } catch (err) {
      showToast(err.message);
    }
  });
}
