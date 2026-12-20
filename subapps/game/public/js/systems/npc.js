/**
 * Module 4 — Scheduled NPC AI System
 * Named Indian citizens with occupations, daily routines, personalities, & memories.
 */

import { clamp, normalizeAngleDiff } from "../engine/math.js";

const INITIAL_NPCS = [
  {
    id: "ramesh", name: "Ramesh Sharma", age: 52, role: "Landlord",
    personality: "Practical, strict on timely rent, helpful if respected",
    locationZone: "outside",
    appearance: { gender: "male", skinTone: "medium", hairStyle: "short", hairColor: "black", shirtColor: "olive", pantsColor: "charcoal", backpack: false },
    schedule: [
      { from: 0, to: 10, x: -38, z: -27, indoor: null },
      { from: 10, to: 18, x: 2.5, z: 1.5, indoor: "property" },
      { from: 18, to: 24, x: -36, z: -28, indoor: null },
    ],
    greetings: [
      "Morning! Remember rent is due cleanly via UPI—keep your agreement receipt safe.",
      "Always take photos of any tap or switch issue before moving into a flat, beta.",
    ],
  },
  {
    id: "ananya", name: "Ananya Rao", age: 31, role: "Bank Relationship Officer",
    personality: "Analytical, patient, explains RBI/SEBI rules cleanly",
    appearance: { gender: "female", skinTone: "light", hairStyle: "bun", hairColor: "black", shirtColor: "navy", pantsColor: "charcoal", backpack: false },
    schedule: [
      { from: 0, to: 9.5, x: 28, z: -22, indoor: null },
      { from: 9.5, to: 17.5, x: -1.5, z: -3.0, indoor: "bank" },
      { from: 17.5, to: 24, x: 76, z: -24, indoor: null },
    ],
    greetings: [
      "Keep 3–6 months of living expenses in a liquid FD before chasing volatile stocks.",
      "Never pay only the Minimum Due on a credit card—interest jumps above 36% a year.",
    ],
  },
  {
    id: "kabir", name: "Kabir Mehta", age: 29, role: "Tech Lead & Interviewer",
    personality: "Direct, supportive of real skill, dislikes fake resumes",
    appearance: { gender: "male", skinTone: "light", hairStyle: "short", hairColor: "brown", shirtColor: "charcoal", pantsColor: "navy", backpack: true },
    schedule: [
      { from: 0, to: 9.5, x: -16, z: -22, indoor: null },
      { from: 9.5, to: 18.5, x: -3.5, z: -1.8, indoor: "office" },
      { from: 18.5, to: 24, x: -2.0, z: -1.5, indoor: "cafe" },
    ],
    greetings: [
      "Show me one real project you built or solved, and that beats ten paid certificates.",
      "Check your fixed monthly in-hand salary vs CTC before signing any job offer.",
    ],
  },
  {
    id: "priya", name: "Priya Verma", age: 24, role: "Product Designer & Friend",
    personality: "Warm, independent, curious about personal finance & travel",
    appearance: { gender: "female", skinTone: "medium", hairStyle: "long", hairColor: "black", shirtColor: "maroon", pantsColor: "navy", backpack: true },
    schedule: [
      { from: 0, to: 10, x: -22, z: -18, indoor: null },
      { from: 10, to: 17, x: 3.5, z: -1.8, indoor: "office" },
      { from: 17, to: 24, x: 2.0, z: 0.5, indoor: "cafe" },
    ],
    greetings: [
      "Hey! Just trying to balance rent, SIPs, and planning my first solo train trip.",
      "Filter Kaapi Co. is a great spot to meet people or brainstorm a small side project.",
    ],
  },
  {
    id: "raju", name: "Raju Bhaiya", age: 40, role: "Chai & Snacks Vendor",
    personality: "Observant, cheerful, knows every neighbourhood update",
    appearance: { gender: "male", skinTone: "deep", hairStyle: "short", hairColor: "black", shirtColor: "olive", pantsColor: "charcoal", backpack: false },
    schedule: [
      { from: 0, to: 24, x: -16.2, z: -12.8, indoor: null },
    ],
    greetings: [
      "Garama-garam chai! Skipping breakfast slows your entire morning down, bhai.",
      "Look around—everyone who builds real habits starts with small consistent steps.",
    ],
  },
  {
    id: "meera", name: "Dr. Meera Nair", age: 36, role: "General Physician",
    personality: "Calm, evidence-based, focuses on preventive health",
    appearance: { gender: "female", skinTone: "medium", hairStyle: "bun", hairColor: "black", shirtColor: "navy", pantsColor: "charcoal", backpack: false },
    schedule: [
      { from: 0, to: 24, x: -1.8, z: -2.0, indoor: "hospital" },
    ],
    greetings: [
      "Seven hours of sleep, hydration, and daily movement beat half the supplements on the shelf.",
      "Never ignore persistent exhaustion or stress—preventive checkups catch issues early.",
    ],
  },
];

export function createNPCSystem() {
  const npcs = INITIAL_NPCS.map((def) => ({
    ...def,
    x: def.schedule[0].x,
    z: def.schedule[0].z,
    yaw: 0,
    speed: 0,
    currentIndoor: def.schedule[0].indoor,
    memories: [],
    talkCount: 0,
  }));

  function update(dtSec, hour, activeInteriorId) {
    for (const npc of npcs) {
      const slot = npc.schedule.find((s) => hour >= s.from && hour < s.to) || npc.schedule[0];
      npc.currentIndoor = slot.indoor;

      const isVisibleHere = (activeInteriorId || null) === (npc.currentIndoor || null);
      if (!isVisibleHere) {
        npc.x = slot.x;
        npc.z = slot.z;
        npc.speed = 0;
        continue;
      }

      const dx = slot.x - npc.x;
      const dz = slot.z - npc.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.35) {
        const spd = 1.65;
        npc.x += (dx / dist) * spd * dtSec;
        npc.z += (dz / dist) * spd * dtSec;
        npc.speed = spd;
        const targetYaw = Math.atan2(dx, dz);
        npc.yaw += normalizeAngleDiff(targetYaw, npc.yaw) * clamp(dtSec * 6, 0, 1);
      } else {
        npc.speed = 0;
      }
    }
  }

  function getVisibleNPCs(activeInteriorId) {
    return npcs.filter((n) => (activeInteriorId || null) === (n.currentIndoor || null));
  }

  function appendDrawables(drawables, charBuilder, activeInteriorId, timeSec) {
    for (const npc of getVisibleNPCs(activeInteriorId)) {
      charBuilder.appendCharacterDrawables(drawables, {
        pos: { x: npc.x, y: 0, z: npc.z },
        yaw: npc.yaw,
        speed: npc.speed,
        timeSec,
        appearance: npc.appearance,
      });
    }
  }

  return {
    npcs,
    update,
    getVisibleNPCs,
    appendDrawables,
    serialize: () => npcs.map((n) => ({ id: n.id, memories: n.memories, talkCount: n.talkCount })),
    restore: (saved) => {
      if (!Array.isArray(saved)) return;
      for (const s of saved) {
        const target = npcs.find((n) => n.id === s.id);
        if (target) {
          target.memories = Array.isArray(s.memories) ? s.memories : [];
          target.talkCount = Number(s.talkCount || 0);
        }
      }
    },
  };
}
