/**
 * Module 19 — Minimalist Neutral HUD, Contextual Modals & Optional Real-World Educational Briefs
 */

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const EDU_BRIEFS = {
  salary: {
    title: "Real-World Note: Your First Salary & Payslip",
    body: "Notice how your bank credit (Net Pay) is lower than Gross Pay? Your employer deducted EPF (long-term retirement corpus saved in your UAN account) and Income Tax (TDS). Always check your monthly breakup, not only annual CTC.",
  },
  rental: {
    title: "Real-World Note: Renting & Security Deposits",
    body: "Most Indian city rentals use an 11-month agreement. Before moving in, take a timestamped video of taps, walls, and switches so unfair deductions aren't taken from your Security Deposit when you leave.",
  },
  travel: {
    title: "Real-World Note: Flights & Boarding Protocol",
    body: "Always keep power banks and laptops inside your Cabin hand baggage (banned in check-in suitcases), complete Web Check-In 24 hours prior, and arrive 2 hours early for domestic flights.",
  },
};

export function createUISystem(ctx) {
  let waypoint = null;
  let toastTimer = null;

  function toast(msg) {
    const el = document.getElementById("toast-bar");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("visible"), 3400);
  }

  function showEducationBrief(key) {
    const brief = EDU_BRIEFS[key];
    if (!brief) return;
    openModal(brief.title, `<p style="margin:0 0 14px;line-height:1.6;">${esc(brief.body)}</p><button class="btn-primary" id="edu-close-ok" type="button">Got It</button>`, (root, close) => {
      root.querySelector("#edu-close-ok")?.addEventListener("click", close);
    });
  }

  function openModal(title, bodyHtml, onMount) {
    const root = document.getElementById("game-modal-root");
    if (!root) return;
    ctx.playerCtrl.setModalLock(true);
    root.innerHTML = `
      <div class="modal-backdrop" id="g-modal-bg">
        <div class="modal-card" role="dialog" aria-modal="true">
          <div class="modal-head">
            <h3>${esc(title)}</h3>
            <button class="btn-mini" id="g-modal-close" type="button">Close</button>
          </div>
          <div class="modal-content">${bodyHtml}</div>
        </div>
      </div>
    `;
    const close = () => {
      root.innerHTML = "";
      ctx.playerCtrl.setModalLock(false);
    };
    root.querySelector("#g-modal-close")?.addEventListener("click", close);
    root.querySelector("#g-modal-bg")?.addEventListener("click", (e) => {
      if (e.target.id === "g-modal-bg") close();
    });
    if (onMount) onMount(root, close);
  }

  function handleInteraction(target) {
    if (!target) return;
    const day = ctx.weather.state.day;
    const p = ctx.playerCtrl.player;

    if (target.type === "enter_building") {
      const spawn = ctx.world.enterBuilding(target.buildingId, target.exitPos);
      if (spawn) {
        ctx.audio.playDoor();
        ctx.weather.state.indoors = true;
        ctx.playerCtrl.teleport(spawn.x, spawn.z, spawn.yaw);
        toast(`Entered ${target.zoneLabel}`);
      }
      return;
    }

    if (target.type === "exit_building") {
      const out = ctx.world.exitBuilding();
      ctx.audio.playDoor();
      ctx.weather.state.indoors = false;
      ctx.playerCtrl.teleport(out.x, out.z, 0);
      return;
    }

    if (target.type === "vehicle") {
      p.drivingVehicleId = target.vehicleId;
      toast(`Driving ${target.vehicleId}. Press E to park & exit.`);
      return;
    }

    if (target.type === "atm") {
      ctx.audio.playAtmBeep();
      openModal(
        "24×7 ATM Terminal",
        `
        <div class="m-stat">Savings: <strong>₹${ctx.finance.state.bankBalance.toLocaleString("en-IN")}</strong> · Cash: <strong>₹${ctx.finance.state.cash.toLocaleString("en-IN")}</strong></div>
        <div class="m-actions">
          <button class="btn-primary" id="atm-w1000" type="button">Withdraw ₹1,000</button>
          <button class="btn-primary" id="atm-w5000" type="button">Withdraw ₹5,000</button>
          <button class="btn-secondary" id="atm-d1000" type="button">Deposit ₹1,000</button>
        </div>
        `,
        (r, close) => {
          r.querySelector("#atm-w1000")?.addEventListener("click", () => {
            const res = ctx.finance.atmWithdraw(day, 1000);
            toast(res.msg); if (res.ok) ctx.audio.playPaymentSuccess(); close();
          });
          r.querySelector("#atm-w5000")?.addEventListener("click", () => {
            const res = ctx.finance.atmWithdraw(day, 5000);
            toast(res.msg); if (res.ok) ctx.audio.playPaymentSuccess(); close();
          });
          r.querySelector("#atm-d1000")?.addEventListener("click", () => {
            const res = ctx.finance.atmDeposit(day, 1000);
            toast(res.msg); if (res.ok) ctx.audio.playPaymentSuccess(); close();
          });
        }
      );
      return;
    }

    if (target.type === "bank_counter") {
      openModal(
        "National Bank of India — Teller Desk",
        `
        <div class="m-stat">Savings: ₹${ctx.finance.state.bankBalance.toLocaleString("en-IN")} · CIBIL: ${ctx.finance.state.cibil} · Loan: ₹${ctx.finance.state.loanPrincipal.toLocaleString("en-IN")}</div>
        <div class="m-actions">
          <button class="btn-primary" id="bk-fd" type="button">Open ₹10,000 FD (7.1%)</button>
          <button class="btn-secondary" id="bk-loan" type="button">Apply ₹50,000 Personal Loan</button>
          <button class="btn-secondary" id="bk-phone" type="button">Open Full Banking App</button>
        </div>
        `,
        (r, close) => {
          r.querySelector("#bk-fd")?.addEventListener("click", () => { toast(ctx.finance.openFD(day, 10000).msg); close(); });
          r.querySelector("#bk-loan")?.addEventListener("click", () => { toast(ctx.finance.takeLoan(day, 50000).msg); close(); });
          r.querySelector("#bk-phone")?.addEventListener("click", () => { close(); ctx.smartphone.open("banking"); });
        }
      );
      return;
    }

    if (target.type === "chai") {
      const pay = ctx.finance.paySmart(day, "Chai & Samosa", 20);
      toast(pay.ok ? ctx.health.eatMeal("Hot Chai & Samosa (₹20)", 22, 16, 18).msg : pay.msg);
      return;
    }

    if (target.type === "sleep") {
      p.isSitting = true;
      const res = ctx.health.sleep(ctx.housing.getCurrentHome().energyBonus, ctx.weather);
      toast(res.msg);
      ctx.saveSystem.saveToSlot("autosave", "Auto Save");
      return;
    }

    if (target.type === "cook") {
      if (!ctx.inventory.consumeItem("groceries")) {
        toast("Out of groceries! Visit Apna Mart to buy fresh groceries.");
        return;
      }
      toast(ctx.health.eatMeal("Home-Cooked Dal & Rice", 48, 22, 20).msg);
      return;
    }

    if (target.type === "laptop") {
      openModal(
        "Personal Laptop — Study & Career",
        `<div class="m-actions">
          <button class="btn-primary" id="lap-study" type="button">Self-Study (+Skill & Resume)</button>
          <button class="btn-secondary" id="lap-jobs" type="button">Browse Job Portal</button>
          <button class="btn-secondary" id="lap-inv" type="button">Check Investments</button>
        </div>`,
        (r, close) => {
          r.querySelector("#lap-study")?.addEventListener("click", () => { toast(ctx.education.selfStudy(ctx.health, ctx.career, ctx.weather).msg); close(); });
          r.querySelector("#lap-jobs")?.addEventListener("click", () => { close(); ctx.smartphone.open("jobs"); });
          r.querySelector("#lap-inv")?.addEventListener("click", () => { close(); ctx.smartphone.open("invest"); });
        }
      );
      return;
    }

    if (target.type === "customise") {
      openCharacterCustomiser(false);
      return;
    }

    if (target.type === "shop") {
      openModal(
        "Apna Mart — Checkout Counter",
        ctx.inventory.catalog
          .map(
            (item) => `
          <div class="m-list-row">
            <div><strong>${esc(item.name)}</strong><br/><small>₹${item.price.toLocaleString("en-IN")} · ${esc(item.category)}</small></div>
            <button class="btn-mini primary buy-mart-item" data-id="${item.id}" type="button">Buy</button>
          </div>`
          )
          .join(""),
        (r, close) => {
          r.querySelectorAll(".buy-mart-item").forEach((b) => {
            b.addEventListener("click", () => {
              const res = ctx.inventory.buyItem(b.dataset.id, day, ctx.finance, ctx.career);
              toast(res.msg);
              if (res.ok) ctx.audio.playPaymentSuccess();
              if (b.dataset.id === "ready_meal" && res.ok) {
                ctx.inventory.consumeItem("ready_meal");
                ctx.health.eatMeal("Nutritious Tiffin Bowl", 40, 18, 10);
              }
            });
          });
        }
      );
      return;
    }

    if (target.type === "work_office") {
      const c = ctx.career.state;
      openModal(
        "Apex Tech Park — Work & Career Desk",
        c.currentJob
          ? `<p>Active Role: <strong>${esc(c.currentJob.title)}</strong> (Pay ₹${c.currentJob.shiftPay}/shift)</p>
             <div class="m-actions">
               <button class="btn-primary" id="off-work-shift" type="button">Work 4-Hour Shift</button>
               <button class="btn-secondary" id="off-jobs" type="button">View Job Portal</button>
             </div>`
          : `<p>You don't have an active employment offer yet. Open the Jobs portal to apply and interview.</p>
             <button class="btn-primary" id="off-jobs" type="button">Open Jobs App</button>`,
        (r, close) => {
          r.querySelector("#off-work-shift")?.addEventListener("click", () => {
            const res = ctx.career.workShift(day, ctx.finance, ctx.health);
            if (res.ok) {
              ctx.weather.advanceHours(4, ctx.onNewDay);
              ctx.audio.playPaymentSuccess();
            }
            toast(res.msg);
            close();
            if (res.showSalaryEducation) showEducationBrief("salary");
          });
          r.querySelector("#off-jobs")?.addEventListener("click", () => { close(); ctx.smartphone.open("jobs"); });
        }
      );
      return;
    }

    if (target.type === "study_college") {
      ctx.smartphone.open("education");
      return;
    }

    if (target.type === "workout") {
      toast(ctx.health.workout(ctx.weather).msg);
      return;
    }

    if (target.type === "clinic") {
      toast(ctx.health.clinicCheckup(day, ctx.finance).msg);
      return;
    }

    if (target.type === "housing_office") {
      ctx.smartphone.open("property");
      return;
    }

    if (target.type === "bus_stop") {
      openModal(
        "Naya Nagar City Bus Stop (₹25 per ride)",
        ctx.world.landmarks
          .map(
            (lm) => `
          <div class="m-list-row">
            <span>${esc(lm.name)}</span>
            <button class="btn-mini primary bus-go" data-x="${lm.x}" data-z="${lm.z}" data-n="${esc(lm.name)}" type="button">Ride ₹25</button>
          </div>`
          )
          .join(""),
        (r, close) => {
          r.querySelectorAll(".bus-go").forEach((b) => {
            b.addEventListener("click", () => {
              const res = ctx.transport.boardBus(Number(b.dataset.x), Number(b.dataset.z), b.dataset.n, day, ctx.finance, ctx.playerCtrl, ctx.weather);
              toast(res.msg);
              close();
            });
          });
        }
      );
      return;
    }

    if (target.type === "travel_terminal") {
      const ab = ctx.travel.state.activeBooking;
      openModal(
        "Naya Nagar Railway & Airport Terminal",
        ab
          ? `<p>Active Ticket: <strong>${esc(ab.mode)} → ${esc(ab.dest)}</strong></p>
             <div class="m-actions">
               <button class="btn-primary" id="trv-checkin" ${ab.checkedIn ? "disabled" : ""} type="button">1. Baggage & Check-In</button>
               <button class="btn-primary" id="trv-sec" ${!ab.checkedIn || ab.securityCleared ? "disabled" : ""} type="button">2. Security Check</button>
               <button class="btn-primary" id="trv-board" ${!ab.securityCleared ? "disabled" : ""} type="button">3. Board Departure</button>
             </div>`
          : `<p>No active booking. Book a train, flight, or international trip on your Smartphone first.</p>
             <button class="btn-primary" id="trv-open-app" type="button">Open Travel App</button>`,
        (r, close) => {
          r.querySelector("#trv-open-app")?.addEventListener("click", () => { close(); ctx.smartphone.open("travel"); });
          r.querySelector("#trv-checkin")?.addEventListener("click", () => { toast(ctx.travel.advanceTerminalStep("checkin", ctx.weather, ctx.health).msg); close(); handleInteraction(target); });
          r.querySelector("#trv-sec")?.addEventListener("click", () => { toast(ctx.travel.advanceTerminalStep("security", ctx.weather, ctx.health).msg); close(); handleInteraction(target); });
          r.querySelector("#trv-board")?.addEventListener("click", () => {
            const res = ctx.travel.advanceTerminalStep("board", ctx.weather, ctx.health);
            toast(res.msg);
            close();
            if (res.showTravelEdu) showEducationBrief("travel");
          });
        }
      );
      return;
    }

    if (target.type === "business_hub") {
      const b = ctx.business.state.activeBusiness;
      openModal(
        "Filter Kaapi Co. — Entrepreneurship Hub",
        b
          ? `<div class="m-stat"><strong>${esc(b.name)}</strong> (Udyam Registered)</div>
             <p>Cash Reserve: <strong>₹${b.cashReserve.toLocaleString("en-IN")}</strong> · Last Day Profit: <strong>₹${b.lastDayProfit.toLocaleString("en-IN")}</strong><br/>Unit Price: ₹${b.price} · Staff: ${b.staffCount}</p>
             <div class="m-actions">
               <button class="btn-secondary" id="biz-price-up" type="button">Price +₹10</button>
               <button class="btn-secondary" id="biz-price-dn" type="button">Price -₹10</button>
               <button class="btn-secondary" id="biz-hire" type="button">Hire Helper (+₹400/d)</button>
               <button class="btn-primary" id="biz-draw" type="button">Withdraw ₹5,000 Profit</button>
             </div>`
          : `<p>Launch an MSME Udyam-registered business and manage real daily revenue, expenses, and cash flow:</p>
             ${ctx.business.types
               .map(
                 (bt) => `
               <div class="m-list-row">
                 <div><strong>${esc(bt.name)}</strong><br/><small>Capital: ₹${bt.setupCost.toLocaleString("en-IN")} · Fixed/day: ₹${bt.dailyFixedCost}</small></div>
                 <button class="btn-mini primary start-biz" data-id="${bt.id}" type="button">Launch</button>
               </div>`
               )
               .join("")}`,
        (r, close) => {
          r.querySelectorAll(".start-biz").forEach((btn) =>
            btn.addEventListener("click", () => { toast(ctx.business.startBusiness(btn.dataset.id, day, ctx.finance).msg); close(); })
          );
          r.querySelector("#biz-price-up")?.addEventListener("click", () => { toast(ctx.business.updatePrice(b.price + 10).msg); close(); });
          r.querySelector("#biz-price-dn")?.addEventListener("click", () => { toast(ctx.business.updatePrice(b.price - 10).msg); close(); });
          r.querySelector("#biz-hire")?.addEventListener("click", () => { toast(ctx.business.hireStaff().msg); close(); });
          r.querySelector("#biz-draw")?.addEventListener("click", () => { toast(ctx.business.withdrawProfit(day, 5000, ctx.finance).msg); close(); });
        }
      );
      return;
    }

    if (target.type === "npc") {
      const npc = target.npc;
      const rel = ctx.relationships.state.contacts[npc.id];
      const line = npc.greetings[npc.talkCount % npc.greetings.length];
      npc.talkCount += 1;
      openModal(
        `${npc.name} — ${npc.role}`,
        `<p style="font-size:14.5px;">"${esc(line)}"</p>
         <p style="font-size:12.5px;color:var(--muted);">Personality: ${esc(npc.personality)}<br/>Relationship: <strong>${esc(rel?.status || "Contact")} (${rel?.affinity || 50}/100)</strong></p>
         <div class="m-actions">
           <button class="btn-primary" id="npc-chat" type="button">Deepen Conversation</button>
           <button class="btn-secondary" id="npc-coffee" type="button">Invite for Coffee (₹280)</button>
         </div>`,
        (r, close) => {
          r.querySelector("#npc-chat")?.addEventListener("click", () => { toast(ctx.relationships.interactSocial(npc.id, "chat", day, ctx.finance, ctx.health).msg); close(); });
          r.querySelector("#npc-coffee")?.addEventListener("click", () => { toast(ctx.relationships.interactSocial(npc.id, "coffee", day, ctx.finance, ctx.health).msg); close(); });
        }
      );
    }
  }

  function openCharacterCustomiser(isInitial = false) {
    const app = ctx.playerCtrl.player.appearance;
    openModal(
      isInitial ? "LIFE — THE REAL WORLD | Create Your Citizen" : "Customise Appearance",
      `
      <div class="m-form-grid">
        <label>Name <input class="m-input" id="cust-name" value="${esc(ctx.playerCtrl.player.name)}" /></label>
        <label>Gender
          <select class="m-input" id="cust-gender">
            <option value="male" ${app.gender === "male" ? "selected" : ""}>Male</option>
            <option value="female" ${app.gender === "female" ? "selected" : ""}>Female</option>
          </select>
        </label>
        <label>Skin Tone
          <select class="m-input" id="cust-skin">
            <option value="light" ${app.skinTone === "light" ? "selected" : ""}>Light</option>
            <option value="medium" ${app.skinTone === "medium" ? "selected" : ""}>Medium</option>
            <option value="deep" ${app.skinTone === "deep" ? "selected" : ""}>Deep</option>
          </select>
        </label>
        <label>Hair Style
          <select class="m-input" id="cust-hair">
            <option value="short" ${app.hairStyle === "short" ? "selected" : ""}>Short</option>
            <option value="long" ${app.hairStyle === "long" ? "selected" : ""}>Long</option>
            <option value="bun" ${app.hairStyle === "bun" ? "selected" : ""}>Bun</option>
          </select>
        </label>
        <label>Shirt Colour
          <select class="m-input" id="cust-shirt">
            <option value="navy" ${app.shirtColor === "navy" ? "selected" : ""}>Navy</option>
            <option value="olive" ${app.shirtColor === "olive" ? "selected" : ""}>Olive</option>
            <option value="maroon" ${app.shirtColor === "maroon" ? "selected" : ""}>Maroon</option>
            <option value="charcoal" ${app.shirtColor === "charcoal" ? "selected" : ""}>Charcoal</option>
          </select>
        </label>
        <label>Backpack
          <select class="m-input" id="cust-bag">
            <option value="1" ${app.backpack ? "selected" : ""}>Yes</option>
            <option value="0" ${!app.backpack ? "selected" : ""}>No</option>
          </select>
        </label>
      </div>
      <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:12px;color:var(--muted);">WASD Move · Mouse Drag Look · E Interact · M Smartphone</span>
        <button class="btn-primary" id="cust-save-btn" type="button">${isInitial ? "Enter Naya Nagar" : "Apply Look"}</button>
      </div>
      `,
      (r, close) => {
        r.querySelector("#cust-save-btn")?.addEventListener("click", () => {
          ctx.playerCtrl.player.name = r.querySelector("#cust-name").value.trim() || "Citizen";
          app.gender = r.querySelector("#cust-gender").value;
          app.skinTone = r.querySelector("#cust-skin").value;
          app.hairStyle = r.querySelector("#cust-hair").value;
          app.shirtColor = r.querySelector("#cust-shirt").value;
          app.backpack = r.querySelector("#cust-bag").value === "1";
          close();
          toast(`Welcome to Naya Nagar, ${ctx.playerCtrl.player.name}!`);
        });
      }
    );
  }

  function updateHUD(interactTarget) {
    const f = ctx.finance.state;
    const h = ctx.health.state;
    const w = ctx.weather;

    const topMeta = document.getElementById("hud-top-meta");
    if (topMeta) {
      const zone = ctx.world.getZoneLabel(ctx.playerCtrl.player.pos);
      let wpText = "";
      if (waypoint) {
        const d = Math.round(Math.hypot(waypoint.x - ctx.playerCtrl.player.pos.x, waypoint.z - ctx.playerCtrl.player.pos.z));
        if (d < 5) {
          waypoint = null;
          toast("Arrived at GPS destination.");
        } else {
          wpText = ` · GPS ${waypoint.name}: ${d}m`;
        }
      }
      topMeta.textContent = `Day ${w.state.day} · ${w.formatClock()} (${w.getTimePhase()}) · ${w.state.weather} · ${zone}${wpText}`;
    }

    const finEl = document.getElementById("hud-fin");
    if (finEl) {
      finEl.textContent = `Bank ₹${f.bankBalance.toLocaleString("en-IN")} · Cash ₹${f.cash.toLocaleString("en-IN")} · CIBIL ${f.cibil}`;
    }

    const barsEl = document.getElementById("hud-bars");
    if (barsEl) {
      barsEl.innerHTML = `
        <span>Energy ${Math.round(h.energy)}%</span>
        <span>Food ${Math.round(h.hunger)}%</span>
        <span>Hydration ${Math.round(h.hydration)}%</span>
        <span>Stress ${Math.round(h.stress)}%</span>
      `;
    }

    const promptEl = document.getElementById("interact-prompt");
    if (promptEl) {
      if (ctx.playerCtrl.player.drivingVehicleId) {
        promptEl.textContent = "[E] PARK & EXIT VEHICLE";
        promptEl.classList.add("visible");
      } else if (interactTarget) {
        promptEl.textContent = `[E] ${interactTarget.label}`;
        promptEl.classList.add("visible");
      } else {
        promptEl.classList.remove("visible");
      }
    }
  }

  return {
    toast,
    openModal,
    showEducationBrief,
    handleInteraction,
    openCharacterCustomiser,
    updateHUD,
    setWaypoint: (wp) => {
      waypoint = wp;
    },
  };
}
