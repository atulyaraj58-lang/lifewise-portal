/**
 * Module 10 — Relationships System
 * Friendships, Colleagues, Landlord, Romance, Dating, Marriage & Conflict Resolution.
 */

export function createRelationshipSystem() {
  const state = {
    contacts: {
      ramesh: { name: "Ramesh Sharma", category: "Landlord", affinity: 55, status: "Acquaintance", events: [] },
      ananya: { name: "Ananya Rao", category: "Professional", affinity: 52, status: "Contact", events: [] },
      kabir: { name: "Kabir Mehta", category: "Professional", affinity: 50, status: "Colleague", events: [] },
      priya: { name: "Priya Verma", category: "Friend", affinity: 62, status: "Friend", events: [] },
      raju: { name: "Raju Bhaiya", category: "Community", affinity: 60, status: "Neighbour", events: [] },
      meera: { name: "Dr. Meera Nair", category: "Healthcare", affinity: 50, status: "Doctor", events: [] },
    },
    partnerId: null,
    marriedTo: null,
  };

  function adjustAffinity(id, delta, note = "") {
    const c = state.contacts[id];
    if (!c) return;
    c.affinity = Math.max(0, Math.min(100, c.affinity + delta));
    if (note) {
      c.events.unshift(note);
      if (c.events.length > 6) c.events.length = 6;
    }
    if (state.marriedTo === id) c.status = "Spouse";
    else if (state.partnerId === id) c.status = "Partner";
    else if (c.affinity >= 80) c.status = "Close Bond";
    else if (c.affinity >= 60) c.status = "Trusted Friend";
  }

  function interactSocial(id, action, day, finance, health) {
    const c = state.contacts[id];
    if (!c) return { ok: false, msg: "Contact not found." };
    if (action === "chat") {
      adjustAffinity(id, 4, `Day ${day}: Meaningful conversation`);
      health.state.stress = Math.max(0, health.state.stress - 5);
      return { ok: true, msg: `Had a warm conversation with ${c.name}. Affinity ${c.affinity}/100.` };
    }
    if (action === "coffee") {
      const pay = finance.paySmart(day, `Coffee with ${c.name}`, 280);
      if (!pay.ok) return pay;
      adjustAffinity(id, 9, `Day ${day}: Shared coffee at Filter Kaapi Co.`);
      health.state.stress = Math.max(0, health.state.stress - 10);
      return { ok: true, msg: `Great hangout with ${c.name}! Affinity ${c.affinity}/100.` };
    }
    if (action === "date" && id === "priya") {
      if (c.affinity < 72) return { ok: false, msg: "Build stronger friendship first (need 72+ affinity)." };
      const pay = finance.paySmart(day, `Dinner date with ${c.name}`, 1200);
      if (!pay.ok) return pay;
      state.partnerId = id;
      adjustAffinity(id, 10, `Day ${day}: Open conversation & date`);
      return { ok: true, msg: `You and ${c.name} discussed life goals & values openly!` };
    }
    if (action === "marry" && state.partnerId === id) {
      if (c.affinity < 90) return { ok: false, msg: "Reach 90+ deep compatibility & trust before marriage." };
      state.marriedTo = id;
      c.status = "Spouse";
      adjustAffinity(id, 10, `Day ${day}: Registered marriage`);
      return { ok: true, msg: `Married ${c.name} with shared financial clarity & mutual respect!` };
    }
    if (action === "reconcile") {
      adjustAffinity(id, 7, `Day ${day}: Calm conflict resolution`);
      return { ok: true, msg: `Cleared misunderstanding calmly with ${c.name}.` };
    }
    return { ok: false, msg: "Action unavailable." };
  }

  return {
    state,
    adjustAffinity,
    interactSocial,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
