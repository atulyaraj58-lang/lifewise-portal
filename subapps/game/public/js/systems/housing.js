/**
 * Module 13 — Realistic Housing System
 * PG, 1BHK & 2BHK Rentals, 11-Month Agreements, Deposits, Maintenance & Home Ownership.
 */

const PROPERTIES = [
  {
    id: "pg_room",
    name: "Shanti Residency — Shared PG Room",
    type: "rent",
    rentPerCycle: 4500,
    deposit: 5000,
    buyPrice: 0,
    energyBonus: 1.0,
    summary: "Affordable furnished starter room with basic Wi-Fi and shared kitchen.",
  },
  {
    id: "flat_1bhk",
    name: "Shanti Residency — Private 1BHK Flat",
    type: "rent",
    rentPerCycle: 9500,
    deposit: 20000,
    buyPrice: 1850000,
    energyBonus: 1.25,
    summary: "Quiet private flat with study desk, kitchen, and balcony.",
  },
  {
    id: "apt_2bhk",
    name: "Parkview 2BHK Apartment",
    type: "buy_or_rent",
    rentPerCycle: 16500,
    deposit: 40000,
    buyPrice: 3600000,
    energyBonus: 1.4,
    summary: "Spacious family apartment overlooking Naya Nagar Central Park.",
  },
];

export function createHousingSystem() {
  const state = {
    currentHomeId: "pg_room",
    ownedIds: [],
    rentPaidCycles: 0,
    inspectedIds: [],
    agreementSigned: true,
    firstRentalEduShown: false,
    utilityDue: 0,
  };

  function inspectProperty(id) {
    if (!state.inspectedIds.includes(id)) state.inspectedIds.push(id);
    const p = PROPERTIES.find((x) => x.id === id);
    return {
      ok: true,
      msg: `Inspected ${p?.name}: Water pressure, MCB box, and wall condition logged.`,
    };
  }

  function rentProperty(id, day, finance) {
    const p = PROPERTIES.find((x) => x.id === id);
    if (!p) return { ok: false, msg: "Property not found." };
    if (state.currentHomeId === id) return { ok: false, msg: "You already reside here." };
    const totalDue = p.deposit + p.rentPerCycle;
    const pay = finance.payUPI(day, `Deposit + Cycle 1 Rent: ${p.name}`, totalDue);
    if (!pay.ok) return pay;

    state.currentHomeId = id;
    state.agreementSigned = true;
    const showEdu = !state.firstRentalEduShown;
    state.firstRentalEduShown = true;
    return {
      ok: true,
      showRentalEdu: showEdu,
      msg: `Signed 11-month agreement for ${p.name} (Deposit ₹${p.deposit.toLocaleString("en-IN")}).`,
    };
  }

  function buyProperty(id, day, finance) {
    const p = PROPERTIES.find((x) => x.id === id);
    if (!p || !p.buyPrice) return { ok: false, msg: "Not available for sale." };
    if (state.ownedIds.includes(id)) return { ok: false, msg: "You already own this property." };
    const pay = finance.payUPI(day, `Property Purchase: ${p.name}`, p.buyPrice);
    if (!pay.ok) return pay;
    state.ownedIds.push(id);
    state.currentHomeId = id;
    return { ok: true, msg: `Registered ownership of ${p.name}! Zero future rent here.` };
  }

  function tickCycle(day, finance, relationships) {
    const home = PROPERTIES.find((x) => x.id === state.currentHomeId) || PROPERTIES[0];
    if (state.ownedIds.includes(home.id)) {
      const maint = 1200;
      finance.paySmart(day, `Society Maintenance (${home.name})`, maint);
      return null;
    }
    const total = home.rentPerCycle + 650; // Rent + Electricity/Water
    const pay = finance.payUPI(day, `Rent & Utilities (${home.name})`, total);
    if (pay.ok) {
      state.rentPaidCycles += 1;
      relationships.adjustAffinity("ramesh", 4, "Paid rent reliably on time");
      return `Auto-paid rent & utilities ₹${total.toLocaleString("en-IN")}.`;
    }
    relationships.adjustAffinity("ramesh", -8, "Delayed rent payment");
    return `Rent ₹${total.toLocaleString("en-IN")} failed — Landlord Ramesh noticed!`;
  }

  return {
    state,
    properties: PROPERTIES,
    getCurrentHome: () => PROPERTIES.find((x) => x.id === state.currentHomeId) || PROPERTIES[0],
    inspectProperty,
    rentProperty,
    buyProperty,
    tickCycle,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
