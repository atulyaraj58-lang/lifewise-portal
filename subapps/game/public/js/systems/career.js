/**
 * Module 6 — Career System
 * Job Search, Resumes, Simulated Interviews, Salary Negotiation, Payroll & Promotions.
 */

const JOB_CATALOG = [
  {
    id: "cafe_barista",
    title: "Operations Associate (Part-Time)",
    company: "Filter Kaapi Co.",
    industry: "Hospitality & Retail",
    reqSkill: 1,
    baseCTC: 216000,
    shiftPay: 750,
    question: "A customer gets an incorrect order during rush hour. What do you do first?",
    options: [
      "Apologise calmly, replace the order promptly, and inform the counter lead",
      "Argue that they ordered wrong",
      "Ignore them until the rush clears",
    ],
    answer: 0,
  },
  {
    id: "junior_analyst",
    title: "Junior Data & Finance Analyst",
    company: "Apex Tech Services",
    industry: "IT & Financial Operations",
    reqSkill: 2,
    baseCTC: 480000,
    shiftPay: 1750,
    question: "Your manager gives you an urgent task while you're mid-way on a deadline. Best response?",
    options: [
      "Say yes silently and miss both",
      "Show current priorities clearly and ask which task takes precedence",
      "Refuse without explanation",
    ],
    answer: 1,
  },
  {
    id: "software_dev",
    title: "Software Engineer",
    company: "Apex Tech Park",
    industry: "Software Engineering",
    reqSkill: 4,
    baseCTC: 840000,
    shiftPay: 3100,
    question: "You discover a bug in production right before a client demo. What should you do?",
    options: [
      "Hide it and hope nobody notices",
      "Document root cause immediately, notify your lead, and ship a tested fix or rollback",
      "Blame another teammate in public chat",
    ],
    answer: 1,
  },
  {
    id: "bank_advisor",
    title: "Wealth & Banking Associate",
    company: "National Bank of India",
    industry: "Banking & Finance",
    reqSkill: 3,
    baseCTC: 620000,
    shiftPay: 2250,
    question: "A young fresher asks whether to put their ₹50,000 emergency fund into volatile small-cap stocks.",
    options: [
      "Advise keeping emergency funds in liquid/safe deposits before market investing",
      "Promise 25% guaranteed monthly returns in stocks",
      "Sell them a locked 20-year endowment policy instead",
    ],
    answer: 0,
  },
];

export function createCareerSystem() {
  const state = {
    currentJob: null,
    pendingOffer: null,
    shiftsCompleted: 0,
    resumeStrength: 45,
    firstSalaryTriggered: false,
    applications: [],
  };

  function getOpenings(skillLevel) {
    return JOB_CATALOG.map((j) => ({
      ...j,
      eligible: skillLevel >= j.reqSkill,
    }));
  }

  function submitInterview(jobId, selectedOption, skillLevel) {
    const job = JOB_CATALOG.find((j) => j.id === jobId);
    if (!job) return { ok: false, msg: "Job listing not found." };
    if (skillLevel < job.reqSkill) {
      return { ok: false, msg: `Requires Skill Level ${job.reqSkill} (study at College or Laptop first).` };
    }
    const passed = selectedOption === job.answer;
    if (!passed) {
      state.applications.unshift({ title: job.title, status: "Rejected" });
      return { ok: false, msg: "Interview feedback: review workplace communication & try again after practising." };
    }
    state.pendingOffer = {
      ...job,
      offeredCTC: job.baseCTC,
      offeredShiftPay: job.shiftPay,
      negotiated: false,
    };
    return {
      ok: true,
      offer: state.pendingOffer,
      msg: `Offer received from ${job.company}! CTC: ₹${job.baseCTC.toLocaleString("en-IN")}/yr.`,
    };
  }

  function negotiateOffer() {
    if (!state.pendingOffer || state.pendingOffer.negotiated) {
      return { ok: false, msg: "No active negotiable offer." };
    }
    state.pendingOffer.negotiated = true;
    const bump = state.resumeStrength >= 60 ? 1.12 : 1.06;
    state.pendingOffer.offeredCTC = Math.round(state.pendingOffer.offeredCTC * bump);
    state.pendingOffer.offeredShiftPay = Math.round(state.pendingOffer.offeredShiftPay * bump);
    return {
      ok: true,
      offer: state.pendingOffer,
      msg: `HR revised offer CTC to ₹${state.pendingOffer.offeredCTC.toLocaleString("en-IN")}/yr!`,
    };
  }

  function acceptOffer() {
    if (!state.pendingOffer) return { ok: false, msg: "No pending offer." };
    state.currentJob = {
      id: state.pendingOffer.id,
      title: state.pendingOffer.title,
      company: state.pendingOffer.company,
      ctc: state.pendingOffer.offeredCTC,
      shiftPay: state.pendingOffer.offeredShiftPay,
      level: 1,
    };
    state.pendingOffer = null;
    state.shiftsCompleted = 0;
    return { ok: true, msg: `Joined ${state.currentJob.company} as ${state.currentJob.title}!` };
  }

  function workShift(day, finance, health) {
    if (!state.currentJob) return { ok: false, msg: "Apply for a job via Smartphone or Apex Office first!" };
    if (health.state.energy < 22) return { ok: false, msg: "Too exhausted to work a shift—eat or sleep first." };

    health.applyShiftCost();
    state.shiftsCompleted += 1;
    state.resumeStrength = Math.min(100, state.resumeStrength + 3);

    const gross = state.currentJob.shiftPay;
    const pf = Math.round(gross * 0.08);
    const tax = gross > 2000 ? Math.round((gross - 1500) * 0.1) : 0;
    const net = finance.depositSalary(day, gross, tax, pf);

    let promoNote = "";
    if (state.shiftsCompleted % 6 === 0) {
      state.currentJob.level += 1;
      state.currentJob.shiftPay = Math.round(state.currentJob.shiftPay * 1.15);
      state.currentJob.ctc = Math.round(state.currentJob.ctc * 1.15);
      promoNote = ` Promoted to Level ${state.currentJob.level}! Pay increased 15%.`;
    }

    const showSalaryEducation = !state.firstSalaryTriggered;
    state.firstSalaryTriggered = true;

    return {
      ok: true,
      gross,
      tax,
      pf,
      net,
      showSalaryEducation,
      msg: `Shift complete! Gross ₹${gross} → Net ₹${net} credited (PF ₹${pf}, TDS ₹${tax}).${promoNote}`,
    };
  }

  function resign() {
    if (!state.currentJob) return { ok: false, msg: "Not currently employed." };
    const prev = state.currentJob.company;
    state.currentJob = null;
    return { ok: true, msg: `Submitted graceful resignation at ${prev} and collected experience letter.` };
  }

  return {
    state,
    getOpenings,
    submitInterview,
    negotiateOffer,
    acceptOffer,
    workShift,
    resign,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
