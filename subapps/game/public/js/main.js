/**
 * LIFE — THE REAL WORLD | Main Game Coordinator
 * Connects all 20 modular systems with WebGL 2 PBR rendering and SQLite Save/Load.
 */

import { WebGL2Renderer } from "./engine/renderer.js";
import { createMaterialLibrary } from "./engine/textures.js";
import { createAudioSystem } from "./systems/audio.js";
import { createBusinessSystem } from "./systems/business.js";
import { createCareerSystem } from "./systems/career.js";
import { createCharacterBuilder } from "./systems/character.js";
import { createEducationSystem } from "./systems/education.js";
import { createFinanceSystem } from "./systems/finance.js";
import { createHealthSystem } from "./systems/health.js";
import { createHousingSystem } from "./systems/housing.js";
import { createInteractionSystem } from "./systems/interaction.js";
import { createInventorySystem } from "./systems/inventory.js";
import { createNPCSystem } from "./systems/npc.js";
import { createPlayerController } from "./systems/player.js";
import { createRelationshipSystem } from "./systems/relationships.js";
import { createSaveSystem } from "./systems/save.js";
import { createSmartphoneSystem } from "./systems/smartphone.js";
import { createTransportSystem } from "./systems/transport.js";
import { createTravelSystem } from "./systems/travel.js";
import { createUISystem } from "./systems/ui.js";
import { createWeatherSystem } from "./systems/weather.js";
import { createWorldSystem } from "./systems/world.js";

function bootstrap() {
  const canvas = document.getElementById("gl-canvas");
  let renderer;
  try {
    renderer = new WebGL2Renderer(canvas);
  } catch (err) {
    document.getElementById("webgl-fallback").hidden = false;
    document.getElementById("webgl-fallback").textContent = err.message;
    return;
  }

  const mats = createMaterialLibrary(renderer.gl);
  const audio = createAudioSystem();
  const weather = createWeatherSystem();
  const world = createWorldSystem(renderer, mats);
  const charBuilder = createCharacterBuilder(world.meshes, mats);
  const playerCtrl = createPlayerController(canvas, audio);
  const interaction = createInteractionSystem();
  const npcSystem = createNPCSystem();
  const finance = createFinanceSystem();
  const career = createCareerSystem();
  const education = createEducationSystem();
  const housing = createHousingSystem();
  const travel = createTravelSystem();
  const relationships = createRelationshipSystem();
  const health = createHealthSystem();
  const inventory = createInventorySystem();
  const business = createBusinessSystem();
  const transport = createTransportSystem();

  const ctx = {
    renderer,
    audio,
    weather,
    world,
    playerCtrl,
    interaction,
    npcSystem,
    finance,
    career,
    education,
    housing,
    travel,
    relationships,
    health,
    inventory,
    business,
    transport,
    smartphone: null,
    ui: null,
    saveSystem: null,
    onNewDay: null,
  };

  function collectFullState() {
    const p = playerCtrl.player;
    return {
      character: { name: p.name, appearance: p.appearance, pos: p.pos, yaw: p.yaw, indoor: world.activeInterior?.id || null },
      world: { day: weather.state.day, hour: weather.state.hour, weather: weather.state.weather, zoneLabel: world.getZoneLabel(p.pos), vehicles: world.getPlayerVehiclesState() },
      finance: finance.serialize(),
      career: career.serialize(),
      education: education.serialize(),
      housing: housing.serialize(),
      travel: travel.serialize(),
      relationships: relationships.serialize(),
      health: health.serialize(),
      inventory: inventory.serialize(),
      business: business.serialize(),
      npcs: npcSystem.serialize(),
    };
  }

  function applyFullState(saved) {
    if (!saved) return;
    if (saved.character) {
      playerCtrl.player.name = saved.character.name || "Citizen";
      if (saved.character.appearance) Object.assign(playerCtrl.player.appearance, saved.character.appearance);
      if (saved.character.indoor) {
        world.enterBuilding(saved.character.indoor);
        weather.state.indoors = true;
      } else {
        world.exitBuilding();
        weather.state.indoors = false;
      }
      if (saved.character.pos) {
        playerCtrl.teleport(saved.character.pos.x, saved.character.pos.z, saved.character.yaw || 0);
      }
    }
    if (saved.world) {
      weather.state.day = Number(saved.world.day || 1);
      weather.state.hour = Number(saved.world.hour || 9);
      weather.state.weather = saved.world.weather || "Clear";
      world.restorePlayerVehiclesState(saved.world.vehicles);
    }
    finance.restore(saved.finance);
    career.restore(saved.career);
    education.restore(saved.education);
    housing.restore(saved.housing);
    travel.restore(saved.travel);
    relationships.restore(saved.relationships);
    health.restore(saved.health);
    inventory.restore(saved.inventory);
    business.restore(saved.business);
    npcSystem.restore(saved.npcs);
  }

  ctx.saveSystem = createSaveSystem(collectFullState, applyFullState);
  ctx.ui = createUISystem(ctx);
  ctx.smartphone = createSmartphoneSystem(ctx);

  ctx.onNewDay = (newDay) => {
    const marketNotes = finance.tickDailyMarketAndCycle(newDay);
    const bizNote = business.tickDaily(newDay, education.state.skillLevel);
    if (bizNote) ctx.smartphone.pushMessage("Business Ledger", bizNote);

    if (newDay % 5 === 0) {
      const rentMsg = housing.tickCycle(newDay, finance, relationships);
      if (rentMsg) ctx.smartphone.pushMessage("Rent & Utilities", rentMsg);
    }
    for (const note of marketNotes) ctx.smartphone.pushMessage("Bank & Auto-Debit", note);
    ctx.saveSystem.saveToSlot("autosave", "Auto Save");
  };

  // Wire HUD Buttons & Shortcuts
  document.getElementById("btn-phone")?.addEventListener("click", () => {
    audio.unlock();
    ctx.smartphone.toggle();
  });
  document.getElementById("btn-customise")?.addEventListener("click", () => {
    audio.unlock();
    ctx.ui.openCharacterCustomiser(false);
  });
  document.getElementById("btn-save")?.addEventListener("click", async () => {
    audio.unlock();
    await ctx.saveSystem.saveToSlot("slot_1", "Manual Save 1");
    ctx.ui.toast("Progress saved to Slot 1.");
  });
  document.getElementById("btn-settings")?.addEventListener("click", () => {
    audio.unlock();
    ctx.smartphone.open("settings");
  });

  const triggerInteract = () => {
    audio.unlock();
    if (playerCtrl.player.drivingVehicleId) {
      playerCtrl.player.drivingVehicleId = null;
      playerCtrl.player.pos.x += 1.6;
      ctx.ui.toast("Parked vehicle.");
      return;
    }
    const target = interaction.getCurrent();
    if (target) ctx.ui.handleInteraction(target);
  };

  document.getElementById("btn-interact-touch")?.addEventListener("click", triggerInteract);

  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyM" || e.code === "KeyP") {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;
      e.preventDefault();
      ctx.smartphone.toggle();
    } else if (e.code === "KeyE") {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;
      if (document.getElementById("game-modal-root")?.innerHTML || ctx.smartphone.isOpen()) return;
      triggerInteract();
    } else if (e.code === "Escape") {
      if (ctx.smartphone.isOpen()) ctx.smartphone.close();
      const mr = document.getElementById("game-modal-root");
      if (mr && mr.innerHTML) {
        mr.innerHTML = "";
        playerCtrl.setModalLock(false);
      }
    }
  });

  // Mobile Touch D-Pad
  const pad = document.getElementById("touch-pad");
  if (pad) {
    let activeTouch = false;
    const handlePad = (clientX, clientY) => {
      const rect = pad.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height - 0.5) * 2));
      playerCtrl.setTouchMove(nx, ny);
    };
    pad.addEventListener("touchstart", (e) => {
      activeTouch = true;
      audio.unlock();
      handlePad(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    pad.addEventListener("touchmove", (e) => {
      if (activeTouch) handlePad(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    pad.addEventListener("touchend", () => {
      activeTouch = false;
      playerCtrl.setTouchMove(0, 0);
    });
  }

  // Register PWA Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/game/sw.js").catch(() => {});
  }

  // Expose live engine handle for verification/testing
  window.__LIFE_GAME__ = ctx;
  ctx.portalMembership = { plan_name: "Free Open Access", is_pro: false };
  fetch("/api/portal/me", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (d && d.membership) ctx.portalMembership = d.membership;
      if (d && d.user && d.user.full_name && !localStorage.getItem("life_game_slot_autosave")) {
        playerCtrl.player.name = d.user.full_name;
      }
    })
    .catch(() => {});

  // Attempt non-blocking autosave recovery on boot
  ctx.saveSystem.loadFromSlot("autosave").catch(() => {});

  // Main Simulation & 3D Frame Loop
  let lastTs = performance.now();
  let hudAccum = 1.0;
  let autosaveAccum = 0;

  function frame(now) {
    const dtSec = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const timeSec = now / 1000;

    weather.update(dtSec, ctx.onNewDay);
    world.update(dtSec);
    playerCtrl.update(dtSec, world, weather.state.rainIntensity);
    npcSystem.update(dtSec, weather.state.hour, world.activeInterior?.id || null);
    health.update(dtSec, playerCtrl.player.isSprinting, weather.state.rainIntensity, weather.state.indoors);
    audio.updateAmbience(weather.state.rainIntensity, weather.state.indoors);

    const interactTarget = interaction.update(
      playerCtrl.player.pos,
      world.getActiveInteractables(Boolean(playerCtrl.player.drivingVehicleId)),
      npcSystem.getVisibleNPCs(world.activeInterior?.id || null)
    );

    const env = weather.getRenderEnv();
    const { drawables, pointLights } = world.getRenderList(playerCtrl.player.pos, env.lampGlow, timeSec);

    if (!playerCtrl.player.drivingVehicleId) {
      charBuilder.appendCharacterDrawables(drawables, {
        pos: playerCtrl.player.pos,
        yaw: playerCtrl.player.yaw,
        speed: playerCtrl.player.speed,
        isSprinting: playerCtrl.player.isSprinting,
        isCrouching: playerCtrl.player.isCrouching,
        isSitting: playerCtrl.player.isSitting,
        usingPhone: playerCtrl.player.usingPhone,
        jumpOffset: 0,
        timeSec,
        appearance: playerCtrl.player.appearance,
      });
    }

    npcSystem.appendDrawables(drawables, charBuilder, world.activeInterior?.id || null, timeSec);

    renderer.renderFrame({
      camera: playerCtrl.camera,
      focusPos: [playerCtrl.player.pos.x, playerCtrl.player.pos.y, playerCtrl.player.pos.z],
      drawables,
      env,
      pointLights,
      timeSec,
    });

    hudAccum += dtSec;
    if (hudAccum >= 0.12) {
      hudAccum = 0;
      ctx.ui.updateHUD(interactTarget);
    }

    autosaveAccum += dtSec;
    if (autosaveAccum >= 45) {
      autosaveAccum = 0;
      ctx.saveSystem.saveToSlot("autosave", "Auto Save");
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

bootstrap();
