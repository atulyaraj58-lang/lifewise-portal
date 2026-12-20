/**
 * LIFEWISE INDIA — "LIFE MENTOR" AI Assistant (Section 6)
 */

import { api } from "../api.js";
import { esc, icon, renderSafeRichText, showToast, state } from "../state.js";
import { renderAppShell } from "./shell.js";

const STARTER_QUESTIONS = [
  "What is CIBIL score and why does it matter?",
  "How does a company work in India?",
  "What should I know before renting a house?",
  "How do I become financially independent?",
  "How does the Indian legal system & FIR work?",
  "What happens when I travel internationally?",
  "How do I speak confidently in interviews?",
  "What should I discuss before marriage?",
];

export async function renderMentor() {
  if (!state.authenticated) {
    const main = renderAppShell("mentor", "");
    main.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">Personal AI Mentor</div>
        <h1 class="page-title serif-title">LIFE MENTOR</h1>
        <p class="page-subtitle">Ask honest, beginner-level questions about money, careers, Indian laws, daily living, or relationships—without fear of judgment.</p>
      </div>
      <div class="card" style="max-width:600px;">
        <h2 style="font-size:18px;margin-bottom:8px;">Sign in to start a private mentor conversation</h2>
        <p style="color:var(--text-secondary);font-size:14.5px;margin:0 0 16px;">
          Your conversations are saved privately to your account so you can revisit advice or ask follow-up questions anytime.
        </p>
        <div class="flex-gap">
          <a href="#/" class="btn btn-primary">Sign In or Create Free Account</a>
          <a href="#/guides" class="btn">Browse Life Guides</a>
        </div>
      </div>
    `;
    return;
  }

  const main = renderAppShell("mentor", `<div class="card"><p style="margin:0;color:var(--text-muted);">Opening LIFE MENTOR...</p></div>`);

  try {
    const listRes = await api.get("/app/api/mentor/conversations");
    let conversations = listRes.conversations || [];
    if (listRes.mentor) state.mentorInfo = listRes.mentor;

    let activeConvoId = conversations.length ? conversations[0].id : null;
    if (state.mentorDraftPrompt) {
      const created = await api.post("/app/api/mentor/conversations", { title: "New Conversation" });
      conversations = [created.conversation, ...conversations];
      activeConvoId = created.conversation.id;
    }

    const loadConversation = async (cid) => {
      if (!cid) return { conversation: null, messages: [] };
      return api.get(`/app/api/mentor/conversations/${cid}`);
    };

    const drawWorkspace = async () => {
      const activeData = activeConvoId ? await loadConversation(activeConvoId) : { messages: [] };
      const messages = activeData.messages || [];

      main.innerHTML = `
        <div class="page-header flex-between" style="margin-bottom:16px;">
          <div>
            <div class="page-eyebrow">Personal AI Mentor</div>
            <h1 class="page-title" style="font-size:26px;">LIFE MENTOR</h1>
          </div>
          <span class="badge ${state.mentorInfo.mode === "gemini" ? "badge-accent" : "badge-navy"}">
            ${esc(state.mentorInfo.label)}
          </span>
        </div>

        <div class="mentor-layout">
          <aside class="mentor-threads">
            <button class="btn btn-primary btn-sm" id="new-mentor-chat-btn" type="button" style="width:100%;">
              ${icon("plus", 15)} New Conversation
            </button>
            <div style="font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);margin:8px 4px 2px;">
              Past Conversations
            </div>
            ${
              conversations.length
                ? conversations
                    .map(
                      (c) => `
                  <div style="display:flex;align-items:center;gap:4px;">
                    <button type="button" class="mentor-thread-btn ${c.id === activeConvoId ? "active" : ""}" data-cid="${c.id}">
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(c.title)}</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-ghost delete-thread-btn" data-cid="${c.id}" aria-label="Delete thread" style="padding:4px;">
                      ${icon("trash", 13)}
                    </button>
                  </div>`
                    )
                    .join("")
                : `<p style="font-size:13px;color:var(--text-muted);margin:6px;">No threads yet.</p>`
            }
          </aside>

          <section class="mentor-chat-box">
            <div class="mentor-messages" id="mentor-messages-box">
              ${
                messages.length
                  ? messages
                      .map(
                        (m) => `
                    <div class="msg-bubble ${m.role}">
                      ${m.role === "user" ? esc(m.content) : renderSafeRichText(m.content)}
                      ${
                        m.role === "assistant" && (m.citations || []).length
                          ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;gap:6px;">
                              ${m.citations
                                .map(
                                  (cit) =>
                                    `<a href="#/${cit.type === "guide" ? "guide" : "lesson"}/${esc(cit.slug)}" class="badge badge-accent">${esc(cit.title)} →</a>`
                                )
                                .join("")}
                            </div>`
                          : ""
                      }
                    </div>`
                      )
                      .join("")
                  : `<div>
                      <h2 style="font-size:18px;margin-bottom:6px;">Ask anything—no question is too basic.</h2>
                      <p style="font-size:14px;color:var(--text-secondary);margin:0 0 16px;">
                        I explain topics from zero using Indian examples (₹, RBI, SEBI, IRCTC, Indian offices & laws) and clearly note when you should consult a CA, doctor, or lawyer.
                      </p>
                      <div class="page-eyebrow">Beginner Questions to Try</div>
                      <div class="chip-group">
                        ${STARTER_QUESTIONS.map((q) => `<button type="button" class="chip starter-q-btn" data-q="${esc(q)}">${esc(q)}</button>`).join("")}
                      </div>
                    </div>`
              }
            </div>

            <form class="mentor-composer" id="mentor-form">
              <textarea class="textarea" id="mentor-input" rows="2" style="min-height:46px;max-height:140px;" placeholder="Ask a question or follow up (e.g. 'What happens if I miss a credit card payment?')" required>${esc(state.mentorDraftPrompt || "")}</textarea>
              <button class="btn btn-primary" type="submit" id="mentor-send-btn">Ask</button>
            </form>
          </section>
        </div>
      `;

      state.mentorDraftPrompt = "";
      const msgBox = document.getElementById("mentor-messages-box");
      if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

      document.getElementById("new-mentor-chat-btn")?.addEventListener("click", async () => {
        const res = await api.post("/app/api/mentor/conversations", { title: "New Conversation" });
        conversations = [res.conversation, ...conversations];
        activeConvoId = res.conversation.id;
        await drawWorkspace();
      });

      document.querySelectorAll(".mentor-thread-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          activeConvoId = Number(btn.dataset.cid);
          await drawWorkspace();
        });
      });

      document.querySelectorAll(".delete-thread-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const cid = Number(btn.dataset.cid);
          await api.del(`/app/api/mentor/conversations/${cid}`);
          conversations = conversations.filter((c) => c.id !== cid);
          if (activeConvoId === cid) activeConvoId = conversations[0]?.id || null;
          await drawWorkspace();
        });
      });

      document.querySelectorAll(".starter-q-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const input = document.getElementById("mentor-input");
          input.value = btn.dataset.q;
          document.getElementById("mentor-form").dispatchEvent(new Event("submit"));
        });
      });

      const inputEl = document.getElementById("mentor-input");
      inputEl?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          document.getElementById("mentor-form").dispatchEvent(new Event("submit"));
        }
      });

      document.getElementById("mentor-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = inputEl.value.trim();
        if (!text) return;
        const sendBtn = document.getElementById("mentor-send-btn");
        sendBtn.disabled = true;
        sendBtn.textContent = "Thinking...";

        try {
          if (!activeConvoId) {
            const created = await api.post("/app/api/mentor/conversations", { title: "New Conversation" });
            conversations = [created.conversation, ...conversations];
            activeConvoId = created.conversation.id;
          }
          await api.post(`/app/api/mentor/conversations/${activeConvoId}/messages`, { content: text });
          const refreshed = await api.get("/app/api/mentor/conversations");
          conversations = refreshed.conversations || conversations;
          await drawWorkspace();
        } catch (err) {
          showToast(err.message);
          sendBtn.disabled = false;
          sendBtn.textContent = "Ask";
        }
      });
    };

    await drawWorkspace();
  } catch (err) {
    main.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
  }
}
