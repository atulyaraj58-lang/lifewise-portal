/**
 * Module 20 — Save / Load System
 * Persists full simulation state to SQLite backend (/api/saves/<slot>) with localStorage fallback.
 */

export function createSaveSystem(collectStateFn, applyStateFn) {
  async function listSlots() {
    try {
      const res = await fetch("/game/api/saves");
      if (!res.ok) throw new Error("Server unreachable");
      const data = await res.json();
      return data.saves || [];
    } catch (e) {
      const localRaw = localStorage.getItem("life_game_local_saves");
      return localRaw ? Object.values(JSON.parse(localRaw)) : [];
    }
  }

  async function saveToSlot(slotKey = "autosave", slotLabel = "Auto Save") {
    const state = collectStateFn();
    const payload = { slot_label: slotLabel, state };
    try {
      localStorage.setItem(`life_game_slot_${slotKey}`, JSON.stringify(payload));
    } catch (e) {}

    try {
      const res = await fetch(`/game/api/saves/${encodeURIComponent(slotKey)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save to SQLite");
      const data = await res.json();
      return { ok: true, save: data.save };
    } catch (e) {
      return { ok: true, localOnly: true };
    }
  }

  async function loadFromSlot(slotKey = "autosave") {
    try {
      const res = await fetch(`/game/api/saves/${encodeURIComponent(slotKey)}`);
      if (!res.ok) throw new Error("Slot not found on server");
      const data = await res.json();
      applyStateFn(data.save.state);
      return { ok: true, save: data.save };
    } catch (e) {
      const localRaw = localStorage.getItem(`life_game_slot_${slotKey}`);
      if (!localRaw) return { ok: false, msg: "No save found in this slot." };
      const parsed = JSON.parse(localRaw);
      applyStateFn(parsed.state);
      return { ok: true, localOnly: true };
    }
  }

  return {
    listSlots,
    saveToSlot,
    loadFromSlot,
  };
}
