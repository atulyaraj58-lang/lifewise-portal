/**
 * LIFEWISE INDIA — Personalisation Onboarding Flow (Section 13)
 */

import { api } from "../api.js";
import { esc, showToast, state } from "../state.js";

const FOCUS_OPTIONS = [
  { slug: "financial-intelligence", label: "Money, Banking & Taxes" },
  { slug: "government-indian-systems", label: "Govt Systems & Documents" },
  { slug: "career-professional-life", label: "Careers, Resumes & Salaries" },
  { slug: "education-college-life", label: "College Survival & Exams" },
  { slug: "daily-life-independent-living", label: "Renting & Living Alone" },
  { slug: "communication-social-intelligence", label: "Communication & Confidence" },
  { slug: "physical-health", label: "Physical Health & First Aid" },
  { slug: "mental-health-emotional-intelligence", label: "Mental Health & Resilience" },
  { slug: "travel-independent-mobility", label: "Travel & Solo Safety" },
  { slug: "relationships-and-partnerships", label: "Relationships & Marriage" },
  { slug: "technology-digital-intelligence", label: "Digital Safety & AI" },
  { slug: "business-and-entrepreneurship", label: "Business & Startups" },
];

export function renderOnboarding() {
  const root = document.getElementById("app");
  const profile = (state.user && state.user.profile) || {};
  const selectedFocus = new Set(profile.focus_areas || ["financial-intelligence", "career-professional-life"]);

  root.innerHTML = `
    <div style="min-height:100vh;padding:36px 16px 64px;max-width:720px;margin:0 auto;">
      <div class="flex-between" style="margin-bottom:24px;">
        <div class="flex-gap">
          <span class="brand-mark">LW</span>
          <span style="font-weight:700;letter-spacing:0.05em;font-size:14px;">LIFEWISE INDIA</span>
        </div>
        <button class="btn btn-sm btn-ghost" id="skip-onboarding-btn" type="button">Skip for now</button>
      </div>

      <div class="card" style="padding:28px;">
        <div class="page-eyebrow">Personalise Your Library</div>
        <h1 class="serif-title" style="font-size:28px;margin-bottom:8px;">Tailor LIFEWISE INDIA to your current stage</h1>
        <p style="color:var(--text-secondary);margin:0 0 22px;font-size:14.5px;">
          Every field is optional and editable anytime in your Profile. We only use this to prioritise relevant guides—never sold or shared.
        </p>

        <div id="onboarding-err"></div>

        <form id="onboarding-form">
          <div class="grid-2">
            <div class="field">
              <label for="ob-age">Age Group</label>
              <select class="select" id="ob-age">
                <option value="">Prefer not to say</option>
                ${["Under 18", "18-21", "22-25", "26-30", "31+"]
                  .map((v) => `<option value="${v}" ${profile.age_group === v ? "selected" : ""}>${v}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label for="ob-edu">Education Level</label>
              <select class="select" id="ob-edu">
                <option value="">Prefer not to say</option>
                ${["School", "Undergraduate / College", "Postgraduate", "Working / Self-taught"]
                  .map((v) => `<option value="${v}" ${profile.education_level === v ? "selected" : ""}>${v}</option>`)
                  .join("")}
              </select>
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label for="ob-occ">Current Occupation</label>
              <select class="select" id="ob-occ">
                <option value="">Prefer not to say</option>
                ${["Student", "Job Seeker", "Salaried Professional", "Freelancer / Business", "Other"]
                  .map((v) => `<option value="${v}" ${profile.occupation === v ? "selected" : ""}>${v}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label for="ob-stage">Current Life Stage</label>
              <select class="select" id="ob-stage">
                ${[
                  "Turning 18 / Finishing School",
                  "Entering College",
                  "Starting First Job",
                  "Living Independently",
                  "Planning Finances / Family",
                ]
                  .map((v) => `<option value="${v}" ${profile.life_stage === v ? "selected" : ""}>${v}</option>`)
                  .join("")}
              </select>
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label for="ob-state">State / UT (Optional)</label>
              <input class="input" id="ob-state" type="text" placeholder="e.g. Maharashtra, Odisha, Karnataka" value="${esc(profile.location_state || "")}" />
            </div>
            <div class="field">
              <label for="ob-city">City / Town (Optional)</label>
              <input class="input" id="ob-city" type="text" placeholder="e.g. Pune, Jaipur, Bhubaneswar" value="${esc(profile.location_city || "")}" />
            </div>
          </div>

          <div class="field">
            <label>Preferred Learning Format</label>
            <select class="select" id="ob-style">
              <option value="balanced" ${profile.learning_style === "balanced" ? "selected" : ""}>Balanced mix (Quick + Deep + Guides)</option>
              <option value="quick" ${profile.learning_style === "quick" ? "selected" : ""}>Quick Knowledge (2–5 minute reads)</option>
              <option value="deep" ${profile.learning_style === "deep" ? "selected" : ""}>Deep Learning (Full explanations)</option>
              <option value="practical" ${profile.learning_style === "practical" ? "selected" : ""}>Practical Step-by-Step Guides</option>
            </select>
          </div>

          <div class="field">
            <label>Areas You Want to Learn First</label>
            <div class="chip-group" id="focus-chips">
              ${FOCUS_OPTIONS.map(
                (opt) => `
                <button type="button" class="chip ${selectedFocus.has(opt.slug) ? "selected" : ""}" data-slug="${opt.slug}">
                  ${esc(opt.label)}
                </button>`
              ).join("")}
            </div>
          </div>

          <div style="margin-top:24px;display:flex;justify-content:flex-end;gap:10px;">
            <button class="btn btn-primary" type="submit" id="save-ob-btn">Save & Open My Dashboard</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.querySelectorAll("#focus-chips .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const slug = chip.dataset.slug;
      if (selectedFocus.has(slug)) selectedFocus.delete(slug);
      else selectedFocus.add(slug);
      chip.classList.toggle("selected");
    });
  });

  const submitOnboarding = async (skip = false) => {
    const errBox = document.getElementById("onboarding-err");
    try {
      const payload = skip
        ? { focus_areas: Array.from(selectedFocus), learning_style: "balanced" }
        : {
            age_group: document.getElementById("ob-age").value,
            education_level: document.getElementById("ob-edu").value,
            occupation: document.getElementById("ob-occ").value,
            life_stage: document.getElementById("ob-stage").value,
            location_state: document.getElementById("ob-state").value.trim(),
            location_city: document.getElementById("ob-city").value.trim(),
            learning_style: document.getElementById("ob-style").value,
            focus_areas: Array.from(selectedFocus),
          };
      const res = await api.put("/app/api/profile/onboarding", payload);
      state.user = res.user;
      showToast("Learning path personalised.");
      window.location.hash = "#/home";
    } catch (err) {
      errBox.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  };

  document.getElementById("skip-onboarding-btn")?.addEventListener("click", () => submitOnboarding(true));
  document.getElementById("onboarding-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    submitOnboarding(false);
  });
}
