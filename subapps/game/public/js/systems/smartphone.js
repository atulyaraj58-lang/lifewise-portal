/**
 * Module 16 — Player Smartphone (All 14 Modern Apps)
 * 1. Banking 2. Messages 3. Contacts 4. Maps 5. Travel 6. Jobs 7. Calendar
 * 8. Expenses 9. Invest 10. Education 11. News 12. Social 13. Property 14. Settings
 */

const APPS = [
  { id: "banking", label: "Bank", badge: "₹" },
  { id: "messages", label: "Messages", badge: "MSG" },
  { id: "contacts", label: "Contacts", badge: "CNT" },
  { id: "maps", label: "Maps", badge: "MAP" },
  { id: "travel", label: "Travel", badge: "TRV" },
  { id: "jobs", label: "Jobs", badge: "JOB" },
  { id: "calendar", label: "Calendar", badge: "CAL" },
  { id: "expenses", label: "Expenses", badge: "EXP" },
  { id: "invest", label: "Invest", badge: "INV" },
  { id: "education", label: "Edu", badge: "EDU" },
  { id: "news", label: "News", badge: "NWS" },
  { id: "social", label: "Social", badge: "SOC" },
  { id: "property", label: "Property", badge: "HOM" },
  { id: "settings", label: "Settings", badge: "SET" },
];

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function createSmartphoneSystem(ctx) {
  let isOpen = false;
  let activeApp = null; // null = Home grid of 14 apps
  const messages = [
    { from: "Ramesh Sharma (Landlord)", time: "Day 1 · 08:30 AM", text: "Welcome to Shanti Residency! Rent + utilities auto-debit every 5th day cycle." },
    { from: "National Bank Alert", time: "Day 1 · 09:00 AM", text: "Savings Account active. Bal: ₹18,500. CIBIL Score: 725. Never share UPI PIN." },
    { from: "Priya Verma", time: "Day 1 · 09:05 AM", text: "Hey! Catch me at Apex Tech during work hours or Filter Kaapi Co. after 5 PM." },
  ];

  function pushMessage(from, text) {
    messages.unshift({ from, time: `Day ${ctx.weather.state.day} · ${ctx.weather.formatClock()}`, text });
    if (messages.length > 25) messages.length = 25;
    ctx.audio.playPhoneChime();
  }

  function open(appId = null) {
    isOpen = true;
    activeApp = appId;
    ctx.playerCtrl.player.usingPhone = true;
    ctx.playerCtrl.setModalLock(true);
    render();
  }

  function close() {
    isOpen = false;
    ctx.playerCtrl.player.usingPhone = false;
    ctx.playerCtrl.setModalLock(false);
    const root = document.getElementById("phone-overlay");
    if (root) root.innerHTML = "";
  }

  function toggle() {
    if (isOpen) close();
    else open(null);
  }

  function render() {
    const root = document.getElementById("phone-overlay");
    if (!root || !isOpen) return;

    const appTitle = activeApp ? APPS.find((a) => a.id === activeApp)?.label || "App" : "LIFE OS";
    root.innerHTML = `
      <div class="phone-backdrop" id="phone-bg">
        <div class="phone-frame" role="dialog" aria-label="In-Game Smartphone">
          <div class="phone-status">
            <span>${esc(ctx.weather.formatClock())}</span>
            <span>Naya Nagar 5G · ${esc(ctx.weather.state.weather)}</span>
          </div>
          <div class="phone-topbar">
            ${activeApp ? `<button class="btn-mini" id="phone-back-btn" type="button">← Home</button>` : `<span></span>`}
            <strong>${esc(appTitle)}</strong>
            <button class="btn-mini" id="phone-close-btn" type="button">Close</button>
          </div>
          <div class="phone-body" id="phone-body"></div>
        </div>
      </div>
    `;

    document.getElementById("phone-bg")?.addEventListener("click", (e) => {
      if (e.target.id === "phone-bg") close();
    });
    document.getElementById("phone-close-btn")?.addEventListener("click", close);
    document.getElementById("phone-back-btn")?.addEventListener("click", () => {
      activeApp = null;
      render();
    });

    const body = document.getElementById("phone-body");
    if (!activeApp) {
      body.innerHTML = `
        <div class="phone-summary">
          <div><small>Bank Bal</small><strong>₹${ctx.finance.state.bankBalance.toLocaleString("en-IN")}</strong></div>
          <div><small>Cash</small><strong>₹${ctx.finance.state.cash.toLocaleString("en-IN")}</strong></div>
          <div><small>CIBIL</small><strong>${ctx.finance.state.cibil}</strong></div>
        </div>
        <div class="phone-grid">
          ${APPS.map(
            (a) => `
            <button class="phone-app-tile" data-app="${a.id}" type="button">
              <span class="tile-badge">${a.badge}</span>
              <span>${a.label}</span>
            </button>`
          ).join("")}
        </div>
      `;
      body.querySelectorAll(".phone-app-tile").forEach((b) => {
        b.addEventListener("click", () => {
          activeApp = b.dataset.app;
          render();
        });
      });
      return;
    }

    renderAppContent(activeApp, body);
  }

  function renderAppContent(id, body) {
    const f = ctx.finance.state;
    const day = ctx.weather.state.day;

    if (id === "banking") {
      body.innerHTML = `
        <div class="p-card">
          <div>Savings Balance: <strong>₹${f.bankBalance.toLocaleString("en-IN")}</strong></div>
          <div>Cash Wallet: <strong>₹${f.cash.toLocaleString("en-IN")}</strong></div>
          <div>CIBIL Score: <strong>${f.cibil} / 900</strong></div>
          <div>Fixed Deposit: <strong>₹${f.fdPrincipal.toLocaleString("en-IN")}</strong></div>
          <div>Credit Card Bill: <strong>₹${f.creditCardBill.toLocaleString("en-IN")} / ₹${f.creditCardLimit.toLocaleString("en-IN")}</strong></div>
          <div>Active Loan: <strong>₹${f.loanPrincipal.toLocaleString("en-IN")}</strong></div>
        </div>
        <div class="p-card">
          <div class="p-label">Credit Card Settlement</div>
          <div class="p-row">
            <button class="btn-mini primary" id="cc-full" type="button">Pay Full Due</button>
            <button class="btn-mini" id="cc-min" type="button">Pay Min Due (5%)</button>
          </div>
        </div>
        <div class="p-card">
          <div class="p-label">Open Fixed Deposit (7.1% p.a.)</div>
          <div class="p-row">
            <button class="btn-mini" id="fd-5k" type="button">₹5,000 FD</button>
            <button class="btn-mini" id="fd-20k" type="button">₹20,000 FD</button>
            <button class="btn-mini" id="fd-break" type="button">Break FD</button>
          </div>
        </div>
        <div class="p-card">
          <div class="p-label">Insurance Protection</div>
          <button class="btn-mini ${f.healthInsuranceActive ? "" : "primary"}" id="toggle-health-ins" type="button">
            ${f.healthInsuranceActive ? "Health Insurance Active (₹450/cycle)" : "Activate Health Insurance (₹450/cycle)"}
          </button>
        </div>
      `;
      body.querySelector("#cc-full")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.settleCreditCard(day, true)));
      body.querySelector("#cc-min")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.settleCreditCard(day, false)));
      body.querySelector("#fd-5k")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.openFD(day, 5000)));
      body.querySelector("#fd-20k")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.openFD(day, 20000)));
      body.querySelector("#fd-break")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.breakFD(day)));
      body.querySelector("#toggle-health-ins")?.addEventListener("click", () => {
        f.healthInsuranceActive = !f.healthInsuranceActive;
        ctx.ui.toast(f.healthInsuranceActive ? "Health Insurance activated!" : "Health Insurance paused.");
        render();
      });
    } else if (id === "messages") {
      body.innerHTML = messages
        .map(
          (m) => `
        <div class="p-card">
          <div class="p-label">${esc(m.from)} <span style="float:right;opacity:.6;">${esc(m.time)}</span></div>
          <div>${esc(m.text)}</div>
        </div>`
        )
        .join("");
    } else if (id === "contacts" || id === "social") {
      const entries = Object.entries(ctx.relationships.state.contacts);
      body.innerHTML = entries
        .map(
          ([cid, c]) => `
        <div class="p-card">
          <div class="p-label">${esc(c.name)} · ${esc(c.status)} (${c.affinity}/100)</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">${esc(c.category)}</div>
          <div class="p-row">
            <button class="btn-mini soc-act" data-id="${cid}" data-act="chat" type="button">Message</button>
            <button class="btn-mini soc-act" data-id="${cid}" data-act="coffee" type="button">Coffee ₹280</button>
            ${cid === "priya" && !ctx.relationships.state.partnerId ? `<button class="btn-mini primary soc-act" data-id="${cid}" data-act="date" type="button">Date ₹1200</button>` : ""}
            ${ctx.relationships.state.partnerId === cid && !ctx.relationships.state.marriedTo ? `<button class="btn-mini primary soc-act" data-id="${cid}" data-act="marry" type="button">Marry</button>` : ""}
          </div>
        </div>`
        )
        .join("");
      body.querySelectorAll(".soc-act").forEach((b) => {
        b.addEventListener("click", () => {
          notifyAndRedraw(ctx.relationships.interactSocial(b.dataset.id, b.dataset.act, day, ctx.finance, ctx.health));
        });
      });
    } else if (id === "maps") {
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Naya Nagar District Map</div>
          <canvas id="phone-map-canvas" width="290" height="240" style="width:100%;border-radius:8px;background:#1c2528;display:block;"></canvas>
          <div style="font-size:11.5px;margin-top:6px;color:var(--muted);">Green dot: You · Click any location below to set GPS marker</div>
        </div>
        ${ctx.world.landmarks
          .map(
            (lm) => `
          <div class="p-card" style="display:flex;justify-content:space-between;align-items:center;">
            <span>${esc(lm.name)}</span>
            <button class="btn-mini gps-btn" data-x="${lm.x}" data-z="${lm.z}" data-n="${esc(lm.name)}" type="button">Pin</button>
          </div>`
          )
          .join("")}
      `;
      drawMinimap(body.querySelector("#phone-map-canvas"));
      body.querySelectorAll(".gps-btn").forEach((b) => {
        b.addEventListener("click", () => {
          ctx.ui.setWaypoint({ x: Number(b.dataset.x), z: Number(b.dataset.z), name: b.dataset.n });
          ctx.ui.toast(`GPS pinned: ${b.dataset.n}`);
          close();
        });
      });
    } else if (id === "travel") {
      const ab = ctx.travel.state.activeBooking;
      body.innerHTML = `
        ${
          ab
            ? `<div class="p-card" style="border-color:#56a887;">
                <div class="p-label">Active Ticket: ${esc(ab.mode)} → ${esc(ab.dest)}</div>
                <div>Check-in: ${ab.checkedIn ? "Done" : "Pending at Terminal"}</div>
                <div>Security: ${ab.securityCleared ? "Done" : "Pending"}</div>
                <div style="font-size:12px;margin-top:4px;">Walk to <strong>Naya Nagar Terminal</strong> (SE) to board!</div>
              </div>`
            : ""
        }
        <div class="p-card">
          <div class="p-label">Book Trip (Playable Terminal Flow)</div>
          ${ctx.travel.trips
            .map(
              (t) => `
            <div style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.08);">
              <div><strong>${esc(t.mode)} → ${esc(t.dest)}</strong></div>
              <div style="font-size:12px;color:var(--muted);">Fare ₹${t.fare} · Hotel +₹${t.hotel} ${t.requiresPassport ? "· Needs Passport" : ""}</div>
              <div class="p-row" style="margin-top:4px;">
                <button class="btn-mini primary book-trip-btn" data-id="${t.id}" data-hotel="0" type="button">Ticket ₹${t.fare}</button>
                <button class="btn-mini book-trip-btn" data-id="${t.id}" data-hotel="1" type="button">+Hotel ₹${t.fare + t.hotel}</button>
              </div>
            </div>`
            )
            .join("")}
        </div>
        <div class="p-card">
          <div class="p-label">Forex Card ($${ctx.travel.state.forexBalanceUSD} USD)</div>
          <button class="btn-mini" id="buy-forex-btn" type="button">Load $100 USD (₹8,500)</button>
        </div>
      `;
      body.querySelectorAll(".book-trip-btn").forEach((b) => {
        b.addEventListener("click", () => {
          notifyAndRedraw(ctx.travel.bookTrip(b.dataset.id, b.dataset.hotel === "1", day, ctx.finance, ctx.inventory));
        });
      });
      body.querySelector("#buy-forex-btn")?.addEventListener("click", () => notifyAndRedraw(ctx.travel.exchangeForex(100, day, ctx.finance)));
    } else if (id === "jobs") {
      const c = ctx.career.state;
      const openings = ctx.career.getOpenings(ctx.education.state.skillLevel);
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Career Status (Skill Lv.${ctx.education.state.skillLevel} · Resume ${c.resumeStrength}%)</div>
          ${
            c.currentJob
              ? `<div><strong>${esc(c.currentJob.title)}</strong> at ${esc(c.currentJob.company)}<br/>CTC: ₹${c.currentJob.ctc.toLocaleString("en-IN")} · Shift Pay: ₹${c.currentJob.shiftPay}</div>
                 <button class="btn-mini" id="resign-job-btn" style="margin-top:6px;" type="button">Resign Gracefully</button>`
              : `<div>Currently Job Seeking. Apply & pass an interview below, then work shifts at Apex Tech Park!</div>`
          }
        </div>
        ${
          c.pendingOffer
            ? `<div class="p-card" style="border-color:#56a887;">
                <div class="p-label">Job Offer: ${esc(c.pendingOffer.title)}</div>
                <div>Offered CTC: <strong>₹${c.pendingOffer.offeredCTC.toLocaleString("en-IN")}</strong></div>
                <div class="p-row" style="margin-top:6px;">
                  <button class="btn-mini primary" id="accept-offer-btn" type="button">Accept Offer</button>
                  <button class="btn-mini" id="neg-offer-btn" type="button" ${c.pendingOffer.negotiated ? "disabled" : ""}>Negotiate Pay</button>
                </div>
              </div>`
            : ""
        }
        ${openings
          .map(
            (job) => `
          <div class="p-card">
            <div class="p-label">${esc(job.title)} · ${esc(job.company)}</div>
            <div style="font-size:12px;color:var(--muted);">CTC ₹${job.baseCTC.toLocaleString("en-IN")} · Req Skill ${job.reqSkill}</div>
            <div style="font-size:12px;margin:6px 0;"><em>Q: ${esc(job.question)}</em></div>
            ${job.options
              .map(
                (opt, oi) =>
                  `<button class="btn-mini interview-ans" data-job="${job.id}" data-opt="${oi}" style="display:block;width:100%;text-align:left;margin-top:4px;" type="button">${esc(opt)}</button>`
              )
              .join("")}
          </div>`
          )
          .join("")}
      `;
      body.querySelector("#resign-job-btn")?.addEventListener("click", () => notifyAndRedraw(ctx.career.resign()));
      body.querySelector("#accept-offer-btn")?.addEventListener("click", () => notifyAndRedraw(ctx.career.acceptOffer()));
      body.querySelector("#neg-offer-btn")?.addEventListener("click", () => notifyAndRedraw(ctx.career.negotiateOffer()));
      body.querySelectorAll(".interview-ans").forEach((b) => {
        b.addEventListener("click", () => {
          notifyAndRedraw(ctx.career.submitInterview(b.dataset.job, Number(b.dataset.opt), ctx.education.state.skillLevel));
        });
      });
    } else if (id === "calendar") {
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Day ${day} · ${esc(ctx.weather.getTimePhase())}</div>
          <div>Clock: <strong>${esc(ctx.weather.formatClock())}</strong></div>
          <div>Weather: <strong>${esc(ctx.weather.state.weather)}</strong></div>
          <div>Next Billing/Rent/SIP Cycle: <strong>Day ${day + (5 - (day % 5 || 5)) + (day % 5 === 0 ? 5 : 0)}</strong></div>
        </div>
        <div class="p-card">
          <div class="p-label">Time & Weather Controls</div>
          <div class="p-row">
            <button class="btn-mini" id="cal-adv-2h" type="button">+2 Hours</button>
            <button class="btn-mini" id="cal-rain" type="button">Rain</button>
            <button class="btn-mini" id="cal-clear" type="button">Clear</button>
            <button class="btn-mini" id="cal-fog" type="button">Fog</button>
          </div>
        </div>
      `;
      body.querySelector("#cal-adv-2h")?.addEventListener("click", () => {
        ctx.weather.advanceHours(2, ctx.onNewDay);
        render();
      });
      body.querySelector("#cal-rain")?.addEventListener("click", () => {
        ctx.weather.setWeather("Rain");
        render();
      });
      body.querySelector("#cal-clear")?.addEventListener("click", () => {
        ctx.weather.setWeather("Clear");
        render();
      });
      body.querySelector("#cal-fog")?.addEventListener("click", () => {
        ctx.weather.setWeather("Fog");
        render();
      });
    } else if (id === "expenses") {
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Cycle Cash Flow</div>
          <div>Income: <strong style="color:#69c79b;">+₹${f.monthlyIncome.toLocaleString("en-IN")}</strong></div>
          <div>Expenses: <strong style="color:#e6837a;">-₹${f.monthlyExpenses.toLocaleString("en-IN")}</strong></div>
          <div>Total Tax Paid: <strong>₹${f.taxPaidTotal.toLocaleString("en-IN")}</strong></div>
        </div>
        ${f.ledger
          .slice(0, 14)
          .map(
            (tx) => `
          <div class="p-card" style="display:flex;justify-content:space-between;font-size:12px;">
            <div><strong>${esc(tx.label)}</strong><br/><span style="opacity:.65;">Day ${tx.day} · ${esc(tx.mode)}</span></div>
            <strong style="color:${tx.type === "credit" ? "#69c79b" : "#e6837a"};">${tx.type === "credit" ? "+" : "-"}₹${tx.amount.toLocaleString("en-IN")}</strong>
          </div>`
          )
          .join("")}
      `;
    } else if (id === "invest") {
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Portfolio Net Worth: ₹${ctx.finance.getNetWorth().toLocaleString("en-IN")}</div>
          <div>Mutual Funds / EPF: <strong>₹${f.mutualFunds.toLocaleString("en-IN")}</strong> (SIP: ₹${f.sipMonthly}/cycle)</div>
          <div>Digital Gold: <strong>${f.goldGrams}g</strong> (₹${f.goldPricePerGram}/g)</div>
          <div>Govt Bonds: <strong>₹${f.bondsValue.toLocaleString("en-IN")}</strong></div>
          <div class="p-row" style="margin-top:6px;">
            <button class="btn-mini primary" id="sip-2k" type="button">Set ₹2,000 SIP</button>
            <button class="btn-mini" id="buy-gold-1g" type="button">Buy 1g Gold</button>
            <button class="btn-mini" id="buy-bond-5k" type="button">Buy ₹5,000 Bond</button>
          </div>
        </div>
        ${Object.entries(f.stocks)
          .map(
            ([sym, s]) => `
          <div class="p-card">
            <div class="p-label">${esc(sym)} · ${esc(s.name)}</div>
            <div>Price: <strong>₹${s.price}</strong> · Held: <strong>${s.units}</strong></div>
            <div class="p-row" style="margin-top:6px;">
              <button class="btn-mini primary buy-stk" data-sym="${sym}" type="button">Buy 2</button>
              <button class="btn-mini sell-stk" data-sym="${sym}" type="button">Sell 2</button>
            </div>
          </div>`
          )
          .join("")}
      `;
      body.querySelector("#sip-2k")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.setSIP(2000)));
      body.querySelector("#buy-gold-1g")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.buyGold(day, 1)));
      body.querySelector("#buy-bond-5k")?.addEventListener("click", () => notifyAndRedraw(ctx.finance.buyBonds(day, 5000)));
      body.querySelectorAll(".buy-stk").forEach((b) =>
        b.addEventListener("click", () => notifyAndRedraw(ctx.finance.buyStock(day, b.dataset.sym, 2)))
      );
      body.querySelectorAll(".sell-stk").forEach((b) =>
        b.addEventListener("click", () => notifyAndRedraw(ctx.finance.sellStock(day, b.dataset.sym, 2)))
      );
    } else if (id === "education") {
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Skill Level ${ctx.education.state.skillLevel} · Courses Done: ${ctx.education.state.completedCourses.length}</div>
          <button class="btn-mini primary" id="ph-self-study" type="button">Quick Study (+Resume, -12 Energy)</button>
        </div>
        ${ctx.education.courses
          .map(
            (c) => `
          <div class="p-card">
            <div class="p-label">${esc(c.title)}</div>
            <div style="font-size:12px;color:var(--muted);">Fee ₹${c.fee} · +${c.skillGain} Skill · ${c.hours}h</div>
            <button class="btn-mini enroll-course" data-id="${c.id}" style="margin-top:6px;" type="button">Enroll & Complete</button>
          </div>`
          )
          .join("")}
      `;
      body.querySelector("#ph-self-study")?.addEventListener("click", () => notifyAndRedraw(ctx.education.selfStudy(ctx.health, ctx.career, ctx.weather)));
      body.querySelectorAll(".enroll-course").forEach((b) =>
        b.addEventListener("click", () => notifyAndRedraw(ctx.education.attendCourse(b.dataset.id, day, ctx.finance, ctx.health, ctx.weather)))
      );
    } else if (id === "news") {
      body.innerHTML = `
        <div class="p-card"><div class="p-label">Naya Nagar Civic Bulletin</div><div>RBI reminds citizens: never enter UPI PIN to receive money and always verify `.gov.in` portals before paying fees.</div></div>
        <div class="p-card"><div class="p-label">Markets Update</div><div>Nifty 50 Index ETF trading at ₹${f.stocks.NIFTY50.price}; Gold at ₹${f.goldPricePerGram}/gram.</div></div>
        <div class="p-card"><div class="p-label">Rental Awareness</div><div>Tenants advised to record timestamped walkthrough videos and sign clear 11-month leave & licence agreements.</div></div>
      `;
    } else if (id === "property") {
      const curHome = ctx.housing.getCurrentHome();
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Current Residence: ${esc(curHome.name)}</div>
          <div>Rent/Cycle: ₹${curHome.rentPerCycle.toLocaleString("en-IN")}</div>
        </div>
        ${ctx.housing.properties
          .map(
            (p) => `
          <div class="p-card">
            <div class="p-label">${esc(p.name)}</div>
            <div style="font-size:12px;color:var(--muted);">${esc(p.summary)}</div>
            <div style="font-size:12px;margin:4px 0;">Rent: ₹${p.rentPerCycle.toLocaleString("en-IN")} · Deposit: ₹${p.deposit.toLocaleString("en-IN")} ${p.buyPrice ? `· Buy: ₹${p.buyPrice.toLocaleString("en-IN")}` : ""}</div>
            <div class="p-row">
              <button class="btn-mini prop-rent" data-id="${p.id}" type="button">Rent</button>
              ${p.buyPrice ? `<button class="btn-mini primary prop-buy" data-id="${p.id}" type="button">Buy</button>` : ""}
            </div>
          </div>`
          )
          .join("")}
        <div class="p-card">
          <div class="p-label">Personal Vehicle</div>
          <button class="btn-mini primary" id="buy-car-btn" type="button">Buy City Hatchback Car (₹4,20,000)</button>
        </div>
      `;
      body.querySelectorAll(".prop-rent").forEach((b) =>
        b.addEventListener("click", () => {
          const r = ctx.housing.rentProperty(b.dataset.id, day, ctx.finance);
          notifyAndRedraw(r);
          if (r.showRentalEdu) ctx.ui.showEducationBrief("rental");
        })
      );
      body.querySelectorAll(".prop-buy").forEach((b) =>
        b.addEventListener("click", () => notifyAndRedraw(ctx.housing.buyProperty(b.dataset.id, day, ctx.finance)))
      );
      body.querySelector("#buy-car-btn")?.addEventListener("click", () => notifyAndRedraw(ctx.transport.buyHatchback(day, ctx.finance, ctx.world)));
    } else if (id === "settings") {
      const aud = ctx.audio.getConfig();
      body.innerHTML = `
        <div class="p-card">
          <div class="p-label">Graphics Quality (${ctx.renderer.quality})</div>
          <div class="p-row">
            ${["Low", "Medium", "High", "Epic"]
              .map(
                (q) =>
                  `<button class="btn-mini ${ctx.renderer.quality === q ? "primary" : ""} gfx-q-btn" data-q="${q}" type="button">${q}</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="p-card">
          <div class="p-label">Audio (${aud.enabled ? "On" : "Muted"})</div>
          <button class="btn-mini" id="toggle-audio-btn" type="button">${aud.enabled ? "Mute Spatial Audio" : "Unmute Spatial Audio"}</button>
        </div>
        <div class="p-card">
          <div class="p-label">Save & Load Game (SQLite)</div>
          <div class="p-row">
            <button class="btn-mini primary" id="save-slot1-btn" type="button">Save Slot 1</button>
            <button class="btn-mini" id="load-slot1-btn" type="button">Load Slot 1</button>
            <button class="btn-mini" id="load-auto-btn" type="button">Load Autosave</button>
          </div>
        </div>
        <div class="p-card">
          <div class="p-label">LIFEWISE Portal Membership</div>
          <div>Plan: <strong>${esc(ctx.portalMembership?.plan_name || "Free Open Access")}</strong></div>
          <div style="margin-top:6px;"><a href="/#pricing" class="btn-mini primary" style="display:inline-block;text-decoration:none;">Manage on Portal</a></div>
        </div>
      `;
      body.querySelectorAll(".gfx-q-btn").forEach((b) => {
        b.addEventListener("click", () => {
          ctx.renderer.setQuality(b.dataset.q);
          ctx.ui.toast(`Graphics set to ${b.dataset.q}`);
          render();
        });
      });
      body.querySelector("#toggle-audio-btn")?.addEventListener("click", () => {
        ctx.audio.setEnabled(!aud.enabled);
        render();
      });
      body.querySelector("#save-slot1-btn")?.addEventListener("click", async () => {
        await ctx.saveSystem.saveToSlot("slot_1", "Manual Save 1");
        ctx.ui.toast("Saved to Slot 1.");
      });
      body.querySelector("#load-slot1-btn")?.addEventListener("click", async () => {
        const res = await ctx.saveSystem.loadFromSlot("slot_1");
        ctx.ui.toast(res.ok ? "Loaded Slot 1!" : res.msg);
        if (res.ok) close();
      });
      body.querySelector("#load-auto-btn")?.addEventListener("click", async () => {
        const res = await ctx.saveSystem.loadFromSlot("autosave");
        ctx.ui.toast(res.ok ? "Loaded Autosave!" : res.msg);
        if (res.ok) close();
      });
    }
  }

  function notifyAndRedraw(res) {
    if (res && res.msg) {
      ctx.ui.toast(res.msg);
      if (res.ok) ctx.audio.playPaymentSuccess();
    }
    render();
  }

  function drawMinimap(c) {
    if (!c) return;
    const g = c.getContext("2d");
    const w = c.width, h = c.height;
    g.fillStyle = "#192226";
    g.fillRect(0, 0, w, h);
    const toMap = (wx, wz) => [w / 2 + wx * 0.9, h / 2 + wz * 0.72];

    // Roads
    g.fillStyle = "#2d383e";
    for (const rz of [0, -58, 58]) {
      const [, y] = toMap(0, rz);
      g.fillRect(0, y - 5, w, 10);
    }
    for (const rx of [0, -58, 58]) {
      const [x] = toMap(rx, 0);
      g.fillRect(x - 5, 0, 10, h);
    }

    for (const lm of ctx.world.landmarks) {
      const [x, y] = toMap(lm.x, lm.z);
      g.fillStyle = lm.color;
      g.beginPath();
      g.arc(x, y, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    const p = ctx.playerCtrl.player.pos;
    const [px, py] = toMap(p.x, p.z);
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(px, py, 5.5, 0, Math.PI * 2);
    g.fill();
  }

  return {
    open,
    close,
    toggle,
    isOpen: () => isOpen,
    pushMessage,
  };
}
