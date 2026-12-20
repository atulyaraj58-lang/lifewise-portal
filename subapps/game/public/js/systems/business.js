/**
 * Module 14 — Simulated Business & Entrepreneurship System
 * Register Udyam (Free), select venture, manage pricing, staff, daily cash flow & profitability.
 */

const BUSINESS_TYPES = [
  { id: "chai_kiosk", name: "Specialty Chai & Snacks Kiosk", setupCost: 15000, dailyFixedCost: 450, baseCustomers: 28, unitCost: 18, suggestedPrice: 40 },
  { id: "tiffin_kitchen", name: "Healthy Office Tiffin Kitchen", setupCost: 30000, dailyFixedCost: 850, baseCustomers: 22, unitCost: 65, suggestedPrice: 135 },
  { id: "tech_studio", name: "Freelance Web & Data Studio", setupCost: 20000, dailyFixedCost: 600, baseCustomers: 3, unitCost: 400, suggestedPrice: 2400 },
];

export function createBusinessSystem() {
  const state = {
    activeBusiness: null, // { id, name, price, staffCount, udyamRegistered, cashReserve, totalRevenue, totalExpenses }
  };

  function startBusiness(typeId, day, finance) {
    if (state.activeBusiness) return { ok: false, msg: "You already operate an active business." };
    const def = BUSINESS_TYPES.find((b) => b.id === typeId);
    if (!def) return { ok: false, msg: "Business model not found." };
    const pay = finance.payUPI(day, `Business Setup Capital: ${def.name}`, def.setupCost);
    if (!pay.ok) return pay;

    state.activeBusiness = {
      id: def.id,
      name: def.name,
      price: def.suggestedPrice,
      suggestedPrice: def.suggestedPrice,
      unitCost: def.unitCost,
      baseCustomers: def.baseCustomers,
      dailyFixedCost: def.dailyFixedCost,
      staffCount: 0,
      udyamRegistered: true,
      cashReserve: 5000,
      totalRevenue: 0,
      totalExpenses: def.setupCost,
      lastDayProfit: 0,
    };
    return {
      ok: true,
      msg: `Launched ${def.name} with Free MSME Udyam registration! Manage pricing & cash flow at Filter Kaapi Hub.`,
    };
  }

  function updatePrice(newPrice) {
    if (!state.activeBusiness || newPrice <= 0) return { ok: false, msg: "Invalid price." };
    state.activeBusiness.price = Math.round(newPrice);
    return { ok: true, msg: `Updated unit price to ₹${state.activeBusiness.price}.` };
  }

  function hireStaff() {
    if (!state.activeBusiness) return { ok: false, msg: "Start a business first." };
    if (state.activeBusiness.staffCount >= 4) return { ok: false, msg: "Maximum 4 staff for this venture size." };
    state.activeBusiness.staffCount += 1;
    return { ok: true, msg: `Hired helper #${state.activeBusiness.staffCount}. Capacity +30%, Fixed cost +₹400/day.` };
  }

  function withdrawProfit(day, amount, finance) {
    const b = state.activeBusiness;
    if (!b || amount <= 0 || b.cashReserve < amount) return { ok: false, msg: "Insufficient business cash reserve." };
    b.cashReserve -= amount;
    finance.state.bankBalance += amount;
    finance.record(day, `Owner Draw from ${b.name}`, amount, "NEFT", "credit");
    return { ok: true, msg: `Transferred ₹${amount.toLocaleString("en-IN")} profit to personal Savings.` };
  }

  function tickDaily(day, skillLevel) {
    const b = state.activeBusiness;
    if (!b) return null;
    const priceRatio = b.suggestedPrice / Math.max(1, b.price);
    const demandMult = Math.max(0.25, Math.min(1.6, Math.pow(priceRatio, 1.35)));
    const capacityMult = 1 + b.staffCount * 0.3 + skillLevel * 0.06;
    const customers = Math.max(1, Math.round(b.baseCustomers * demandMult * capacityMult * (0.85 + Math.random() * 0.3)));

    const revenue = customers * b.price;
    const varCost = customers * b.unitCost;
    const fixedCost = b.dailyFixedCost + b.staffCount * 400;
    const netProfit = revenue - varCost - fixedCost;

    b.totalRevenue += revenue;
    b.totalExpenses += varCost + fixedCost;
    b.cashReserve += netProfit;
    b.lastDayProfit = netProfit;

    return `Business Day ${day}: ${customers} orders · Revenue ₹${revenue.toLocaleString("en-IN")} · Net ${
      netProfit >= 0 ? `+₹${netProfit.toLocaleString("en-IN")}` : `-₹${Math.abs(netProfit).toLocaleString("en-IN")}`
    }.`;
  }

  return {
    state,
    types: BUSINESS_TYPES,
    startBusiness,
    updatePrice,
    hireStaff,
    withdrawProfit,
    tickDaily,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
