/**
 * Module 8 — Universal Contextual Interaction System
 * Surfaces a single clean contextual prompt when near doors, ATMs, desks, shops, vehicles, or NPCs.
 */

export function createInteractionSystem() {
  let currentTarget = null;

  function update(playerPos, interactables, npcs) {
    let best = null;
    let bestDist = Infinity;

    for (const item of interactables) {
      const dx = item.x - playerPos.x;
      const dz = item.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const radius = item.radius || 2.8;
      if (dist <= radius && dist < bestDist) {
        bestDist = dist;
        best = item;
      }
    }

    for (const npc of npcs) {
      const dx = npc.x - playerPos.x;
      const dz = npc.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 2.6 && dist < bestDist) {
        bestDist = dist;
        best = {
          id: `npc_${npc.id}`,
          label: `TALK — ${npc.name.toUpperCase()} (${npc.role})`,
          type: "npc",
          npc,
        };
      }
    }

    currentTarget = best;
    return currentTarget;
  }

  return {
    update,
    getCurrent: () => currentTarget,
  };
}
