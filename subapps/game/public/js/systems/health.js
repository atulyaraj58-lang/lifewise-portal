/**
 * Module 11 — Health & Lifestyle System
 * Energy, Hunger, Hydration, Hygiene, Stress, Fitness, Gym, Cooking, & Clinic Visits.
 */

import { clamp } from "../engine/math.js";

export function createHealthSystem() {
  const state = {
    energy: 88,
    hunger: 82,
    hydration: 80,
    hygiene: 90,
    stress: 16,
    fitness: 54,
  };

  function update(dtSec, isSprinting, rainIntensity, indoors) {
    const rate = isSprinting ? 2.2 : 0.45;
    state.energy = clamp(state.energy - dtSec * rate * 0.14, 0, 100);
    state.hunger = clamp(state.hunger - dtSec * 0.08, 0, 100);
    state.hydration = clamp(state.hydration - dtSec * (isSprinting ? 0.2 : 0.09), 0, 100);
    state.hygiene = clamp(state.hygiene - dtSec * (rainIntensity > 0.3 && !indoors ? 0.12 : 0.03), 0, 100);
    if (state.hunger < 20 || state.energy < 15) {
      state.stress = clamp(state.stress + dtSec * 0.15, 0, 100);
    }
  }

  function applyShiftCost() {
    state.energy = clamp(state.energy - 22, 0, 100);
    state.hunger = clamp(state.hunger - 18, 0, 100);
    state.hydration = clamp(state.hydration - 15, 0, 100);
    state.stress = clamp(state.stress + 11, 0, 100);
  }

  function sleep(housingBonus = 1.0, weather) {
    state.energy = clamp(state.energy + 65 * housingBonus, 0, 100);
    state.stress = clamp(state.stress - 22, 0, 100);
    state.hygiene = clamp(state.hygiene + 15, 0, 100);
    weather.advanceHours(7.5);
    return { ok: true, msg: "Slept 7.5 hours. Energy restored and stress lowered." };
  }

  function eatMeal(costLabel = "Meal", hungerGain = 35, energyGain = 15, hydrationGain = 15) {
    state.hunger = clamp(state.hunger + hungerGain, 0, 100);
    state.energy = clamp(state.energy + energyGain, 0, 100);
    state.hydration = clamp(state.hydration + hydrationGain, 0, 100);
    state.stress = clamp(state.stress - 4, 0, 100);
    return { ok: true, msg: `Enjoyed ${costLabel}. Hunger +${hungerGain}, Energy +${energyGain}.` };
  }

  function workout(weather) {
    if (state.energy < 20) return { ok: false, msg: "Too tired to exercise. Eat or rest first." };
    state.energy = clamp(state.energy - 18, 0, 100);
    state.hydration = clamp(state.hydration - 20, 0, 100);
    state.hygiene = clamp(state.hygiene - 15, 0, 100);
    state.fitness = clamp(state.fitness + 5, 0, 100);
    state.stress = clamp(state.stress - 16, 0, 100);
    weather.advanceHours(1.0);
    return { ok: true, msg: `Workout done! Fitness ${Math.round(state.fitness)}/100, Stress reduced.` };
  }

  function clinicCheckup(day, finance) {
    const fee = finance.state.healthInsuranceActive ? 200 : 800;
    const pay = finance.paySmart(day, "City Hospital Preventive Checkup", fee);
    if (!pay.ok) return pay;
    state.energy = clamp(state.energy + 30, 0, 100);
    state.stress = clamp(state.stress - 20, 0, 100);
    state.hygiene = 100;
    return {
      ok: true,
      msg: `Doctor checkup complete (₹${fee}${finance.state.healthInsuranceActive ? " with Insurance" : ""}). Health metrics stabilised!`,
    };
  }

  return {
    state,
    update,
    applyShiftCost,
    sleep,
    eatMeal,
    workout,
    clinicCheckup,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
