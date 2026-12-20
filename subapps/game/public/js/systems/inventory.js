/**
 * Module 12 — Player Inventory & Essential Documents
 */

const SHOP_CATALOG = [
  { id: "groceries", name: "Fresh Groceries Pack (3 Home Meals)", price: 420, category: "Food" },
  { id: "water_bottle", name: "Electrolyte Hydration Bottle", price: 60, category: "Food" },
  { id: "ready_meal", name: "Nutritious Tiffin Bowl", price: 160, category: "Food" },
  { id: "passport", name: "Indian Passport Application Fee", price: 1500, category: "Document", unique: true },
  { id: "laptop_upgrade", name: "Workstation SSD & Ergonomic Stand", price: 4500, category: "Career", unique: true },
  { id: "umbrella", name: "Windproof Monsoon Umbrella", price: 350, category: "Gear", unique: true },
];

export function createInventorySystem() {
  const state = {
    items: {
      aadhaar_pan: { name: "Aadhaar & PAN Card", qty: 1, category: "Document" },
      groceries: { name: "Fresh Groceries Pack", qty: 2, category: "Food" },
    },
  };

  function hasItem(id) {
    return Boolean(state.items[id] && state.items[id].qty > 0);
  }

  function buyItem(id, day, finance, career) {
    const def = SHOP_CATALOG.find((i) => i.id === id);
    if (!def) return { ok: false, msg: "Item not found." };
    if (def.unique && hasItem(id)) return { ok: false, msg: `You already own ${def.name}.` };

    const pay = finance.paySmart(day, `Purchased ${def.name}`, def.price);
    if (!pay.ok) return pay;

    const addQty = id === "groceries" ? 3 : 1;
    if (!state.items[id]) state.items[id] = { name: def.name, qty: 0, category: def.category };
    state.items[id].qty += addQty;

    if (id === "laptop_upgrade" && career) {
      career.state.resumeStrength = Math.min(100, career.state.resumeStrength + 12);
    }

    return { ok: true, msg: `Added ${def.name} to inventory.` };
  }

  function consumeItem(id) {
    if (!hasItem(id)) return false;
    state.items[id].qty -= 1;
    if (state.items[id].qty <= 0) delete state.items[id];
    return true;
  }

  return {
    state,
    catalog: SHOP_CATALOG,
    hasItem,
    buyItem,
    consumeItem,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && saved.items) state.items = saved.items;
    },
  };
}
