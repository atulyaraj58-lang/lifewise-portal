/**
 * Module 1 — Third-Person Player Controller & Collision Orbit Camera
 */

import { clamp, normalizeAngleDiff, resolveCircleAABBs } from "../engine/math.js";
import { DEFAULT_APPEARANCE } from "./character.js";

export function createPlayerController(canvas, audio) {
  const player = {
    pos: { x: -42, y: 0, z: -29.8 }, // Right outside Shanti Residency entrance
    yaw: 0.35,
    velY: 0,
    speed: 0,
    isSprinting: false,
    isCrouching: false,
    isSitting: false,
    usingPhone: false,
    isGrounded: true,
    drivingVehicleId: null,
    appearance: { ...DEFAULT_APPEARANCE },
    name: "Aarav Verma",
    footstepAccum: 0,
  };

  const camera = {
    yaw: -0.32,
    pitch: 0.28,
    distance: 6.4,
    pos: [0, 3, 6],
    target: [0, 1.4, 0],
  };

  const keys = new Set();
  const touchMove = { x: 0, y: 0 };
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let modalLock = false;

  const onKeyDown = (e) => {
    if (modalLock) return;
    keys.add(e.code);
    if (e.code === "KeyC") {
      player.isCrouching = !player.isCrouching;
      player.isSitting = false;
    }
    if (e.code === "Space" && player.isGrounded && !player.drivingVehicleId) {
      player.velY = 6.2;
      player.isGrounded = false;
      player.isSitting = false;
    }
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
  };

  canvas.addEventListener("mousedown", (e) => {
    audio.unlock();
    if (modalLock) return;
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });

  window.addEventListener("mousemove", (e) => {
    if (!isDragging || modalLock) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    camera.yaw -= dx * 0.0065;
    camera.pitch = clamp(camera.pitch + dy * 0.005, 0.08, 1.08);
  });

  window.addEventListener("mouseup", () => {
    isDragging = false;
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (modalLock) return;
      camera.distance = clamp(camera.distance + e.deltaY * 0.004, 3.2, 11.5);
    },
    { passive: true }
  );

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  function update(dtSec, world, rainIntensity) {
    if (modalLock) {
      player.speed = 0;
      updateCamera(world);
      return;
    }

    // Rotate camera with Q/E as keyboard fallback
    if (keys.has("KeyQ")) camera.yaw += 1.9 * dtSec;
    if (keys.has("KeyR")) camera.yaw -= 1.9 * dtSec;

    let fwd = 0;
    let right = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) fwd += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) fwd -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) right += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) right -= 1;

    fwd += -touchMove.y;
    right += touchMove.x;

    // Driving mode delegates movement to vehicle physics
    if (player.drivingVehicleId) {
      const veh = world.getPlayerVehicle(player.drivingVehicleId);
      if (veh) {
        const accel = fwd;
        const steer = right;
        if (Math.abs(accel) > 0.05) {
          veh.speed = clamp(veh.speed + accel * 14 * dtSec, -7, veh.maxSpeed || 19);
        } else {
          veh.speed *= Math.pow(0.25, dtSec);
        }
        if (Math.abs(veh.speed) > 0.4) {
          const turnDir = veh.speed >= 0 ? 1 : -1;
          veh.yaw -= steer * 2.1 * turnDir * dtSec;
        }
        veh.x += Math.sin(veh.yaw) * veh.speed * dtSec;
        veh.z += Math.cos(veh.yaw) * veh.speed * dtSec;
        const posWrap = { x: veh.x, z: veh.z };
        resolveCircleAABBs(posWrap, 1.4, world.getActiveColliders());
        veh.x = clamp(posWrap.x, -148, 148);
        veh.z = clamp(posWrap.z, -148, 148);
        player.pos.x = veh.x;
        player.pos.z = veh.z;
        player.pos.y = 0;
        player.yaw = veh.yaw;
        player.speed = Math.abs(veh.speed);
        updateCamera(world, 8.2);
        return;
      }
    }

    const inputLen = Math.hypot(fwd, right);
    if (inputLen > 0.05) {
      player.isSitting = false;
      const nx = right / Math.max(1, inputLen);
      const nz = fwd / Math.max(1, inputLen);
      const camSin = Math.sin(camera.yaw);
      const camCos = Math.cos(camera.yaw);

      // Camera forward = (-camSin, -camCos), right = (camCos, -camSin)
      const moveX = -camSin * nz + camCos * nx;
      const moveZ = -camCos * nz - camSin * nx;
      const targetYaw = Math.atan2(moveX, moveZ);
      player.yaw += normalizeAngleDiff(targetYaw, player.yaw) * clamp(dtSec * 12, 0, 1);

      player.isSprinting = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const maxSpd = player.isCrouching ? 2.4 : player.isSprinting ? 7.6 : 4.4;
      player.speed = maxSpd * clamp(inputLen, 0, 1);

      player.pos.x += moveX * player.speed * dtSec;
      player.pos.z += moveZ * player.speed * dtSec;

      resolveCircleAABBs(player.pos, 0.42, world.getActiveColliders());

      if (world.activeInterior) {
        const b = world.activeInterior.bounds;
        player.pos.x = clamp(player.pos.x, b.minX + 0.5, b.maxX - 0.5);
        player.pos.z = clamp(player.pos.z, b.minZ + 0.5, b.maxZ - 0.5);
      } else {
        player.pos.x = clamp(player.pos.x, -152, 152);
        player.pos.z = clamp(player.pos.z, -152, 152);
      }

      if (player.isGrounded) {
        player.footstepAccum += player.speed * dtSec;
        const stepStride = player.isSprinting ? 2.0 : 1.55;
        if (player.footstepAccum >= stepStride) {
          player.footstepAccum = 0;
          audio.playFootstep(Boolean(world.activeInterior), rainIntensity > 0.25 && !world.activeInterior);
        }
      }
    } else {
      player.speed = 0;
      player.isSprinting = false;
    }

    // Gravity / jump
    if (!player.isGrounded) {
      player.velY -= 17.5 * dtSec;
      player.pos.y += player.velY * dtSec;
      if (player.pos.y <= 0) {
        player.pos.y = 0;
        player.velY = 0;
        player.isGrounded = true;
      }
    }

    updateCamera(world);
  }

  function updateCamera(world, overrideDist = null) {
    const dist = overrideDist || (world.activeInterior ? Math.min(camera.distance, 4.8) : camera.distance);
    const focusY = player.isCrouching || player.isSitting ? 1.05 : 1.45;
    const tx = player.pos.x;
    const ty = player.pos.y + focusY;
    const tz = player.pos.z;

    const horiz = Math.cos(camera.pitch) * dist;
    const vert = Math.sin(camera.pitch) * dist;
    let cx = tx + Math.sin(camera.yaw) * horiz;
    let cy = ty + vert;
    let cz = tz + Math.cos(camera.yaw) * horiz;

    if (world.activeInterior) {
      const b = world.activeInterior.bounds;
      cx = clamp(cx, b.minX + 0.35, b.maxX - 0.35);
      cz = clamp(cz, b.minZ + 0.35, b.maxZ - 0.35);
      cy = clamp(cy, 1.0, 3.6);
    } else {
      cy = Math.max(0.65, cy);
    }

    camera.target = [tx, ty, tz];
    camera.pos = [cx, cy, cz];
  }

  return {
    player,
    camera,
    update,
    setModalLock: (locked) => {
      modalLock = Boolean(locked);
      if (locked) keys.clear();
    },
    setTouchMove: (x, y) => {
      touchMove.x = x;
      touchMove.y = y;
    },
    teleport: (x, z, yaw = 0) => {
      player.pos.x = x;
      player.pos.z = z;
      player.pos.y = 0;
      player.yaw = yaw;
    },
  };
}
