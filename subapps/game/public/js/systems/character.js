/**
 * Module 2 — Third-Person Articulated Humanoid Character & Customiser
 */

import { mat4TRS } from "../engine/math.js";

export const DEFAULT_APPEARANCE = {
  gender: "male",
  skinTone: "medium",
  hairStyle: "short",
  hairColor: "black",
  shirtColor: "navy",
  pantsColor: "charcoal",
  backpack: true,
};

export function createCharacterBuilder(meshes, mats) {
  function resolveAppearanceMats(app) {
    const skin =
      app.skinTone === "light"
        ? mats.skinLight
        : app.skinTone === "deep"
        ? mats.skinDeep
        : mats.skinMedium;
    const hair = app.hairColor === "brown" ? mats.hairBrown : mats.hairBlack;
    const shirtMap = {
      navy: mats.fabricNavy,
      olive: mats.fabricOlive,
      maroon: mats.fabricMaroon,
      charcoal: mats.fabricCharcoal,
    };
    const shirt = shirtMap[app.shirtColor] || mats.fabricNavy;
    const pants = app.pantsColor === "navy" ? mats.fabricNavy : mats.fabricCharcoal;
    return { skin, hair, shirt, pants, shoe: mats.metalDark, bag: mats.plasterTerracotta };
  }

  function appendCharacterDrawables(
    drawables,
    { pos, yaw, speed = 0, isSprinting = false, isCrouching = false, isSitting = false, usingPhone = false, jumpOffset = 0, timeSec = 0, appearance = DEFAULT_APPEARANCE }
  ) {
    const m = resolveAppearanceMats(appearance);
    const isFemale = appearance.gender === "female";
    const shoulderW = isFemale ? 0.38 : 0.44;
    const hipW = isFemale ? 0.14 : 0.13;

    const moving = speed > 0.25 && !isSitting;
    const freq = isSprinting ? 11.5 : 7.5;
    const phase = timeSec * freq;
    const swing = moving ? Math.sin(phase) * (isSprinting ? 0.65 : 0.42) : 0;
    const bob = moving ? Math.abs(Math.sin(phase)) * (isSprinting ? 0.065 : 0.035) : Math.sin(timeSec * 2.1) * 0.012;

    const baseHeight = isCrouching ? -0.32 : isSitting ? -0.42 : 0;
    const yRoot = pos.y + jumpOffset + bob + baseHeight;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);

    const worldPt = (lx, ly, lz) => [
      pos.x + lx * cosY + lz * sinY,
      yRoot + ly,
      pos.z - lx * sinY + lz * cosY,
    ];

    // Torso
    const lean = moving ? (isSprinting ? 0.16 : 0.07) : isCrouching ? 0.22 : 0;
    drawables.push({
      mesh: meshes.box,
      mat: m.shirt,
      model: mat4TRS(worldPt(0, 1.16, 0), yaw, [shoulderW, 0.56, 0.24], lean, 0),
    });

    // Optional Backpack
    if (appearance.backpack) {
      drawables.push({
        mesh: meshes.box,
        mat: m.bag,
        model: mat4TRS(worldPt(0, 1.16, -0.18), yaw, [0.30, 0.38, 0.14], lean, 0),
      });
    }

    // Head
    drawables.push({
      mesh: meshes.sphere,
      mat: m.skin,
      model: mat4TRS(worldPt(0, 1.58, lean * 0.25), yaw, [0.22, 0.25, 0.23]),
    });

    // Hair Styles
    if (appearance.hairStyle === "long") {
      drawables.push({
        mesh: meshes.box,
        mat: m.hair,
        model: mat4TRS(worldPt(0, 1.55, -0.04), yaw, [0.25, 0.34, 0.22]),
      });
    } else if (appearance.hairStyle === "bun") {
      drawables.push({
        mesh: meshes.sphere,
        mat: m.hair,
        model: mat4TRS(worldPt(0, 1.66, -0.02), yaw, [0.23, 0.18, 0.23]),
      });
      drawables.push({
        mesh: meshes.sphere,
        mat: m.hair,
        model: mat4TRS(worldPt(0, 1.64, -0.14), yaw, [0.11, 0.11, 0.11]),
      });
    } else {
      drawables.push({
        mesh: meshes.box,
        mat: m.hair,
        model: mat4TRS(worldPt(0, 1.67, -0.01), yaw, [0.23, 0.11, 0.23]),
      });
    }

    // Arms
    const armOffset = shoulderW * 0.5 + 0.06;
    const leftArmRotX = -swing;
    const rightArmRotX = usingPhone ? -0.95 : swing;
    drawables.push({
      mesh: meshes.box,
      mat: m.shirt,
      model: mat4TRS(worldPt(-armOffset, 1.15, Math.sin(leftArmRotX) * 0.14), yaw, [0.11, 0.50, 0.11], leftArmRotX, 0),
    });
    drawables.push({
      mesh: meshes.box,
      mat: m.shirt,
      model: mat4TRS(worldPt(armOffset, 1.15, Math.sin(rightArmRotX) * 0.14), yaw, [0.11, 0.50, 0.11], rightArmRotX, 0),
    });

    // Held smartphone prop when viewing phone
    if (usingPhone) {
      drawables.push({
        mesh: meshes.box,
        mat: mats.lampGlow,
        model: mat4TRS(worldPt(0.18, 1.24, 0.34), yaw, [0.08, 0.14, 0.02], -0.45, 0),
      });
    }

    // Legs & Shoes
    if (isSitting) {
      drawables.push({
        mesh: meshes.box,
        mat: m.pants,
        model: mat4TRS(worldPt(-hipW, 0.82, 0.22), yaw, [0.15, 0.16, 0.48]),
      });
      drawables.push({
        mesh: meshes.box,
        mat: m.pants,
        model: mat4TRS(worldPt(hipW, 0.82, 0.22), yaw, [0.15, 0.16, 0.48]),
      });
      drawables.push({
        mesh: meshes.box,
        mat: m.shoe,
        model: mat4TRS(worldPt(-hipW, 0.58, 0.44), yaw, [0.14, 0.34, 0.14]),
      });
      drawables.push({
        mesh: meshes.box,
        mat: m.shoe,
        model: mat4TRS(worldPt(hipW, 0.58, 0.44), yaw, [0.14, 0.34, 0.14]),
      });
    } else {
      const leftLegRot = swing;
      const rightLegRot = -swing;
      drawables.push({
        mesh: meshes.box,
        mat: m.pants,
        model: mat4TRS(worldPt(-hipW, 0.50, Math.sin(leftLegRot) * 0.18), yaw, [0.15, 0.72, 0.16], leftLegRot, 0),
      });
      drawables.push({
        mesh: meshes.box,
        mat: m.pants,
        model: mat4TRS(worldPt(hipW, 0.50, Math.sin(rightLegRot) * 0.18), yaw, [0.15, 0.72, 0.16], rightLegRot, 0),
      });
      drawables.push({
        mesh: meshes.box,
        mat: m.shoe,
        model: mat4TRS(worldPt(-hipW, 0.08, Math.sin(leftLegRot) * 0.34 + 0.04), yaw, [0.15, 0.12, 0.24]),
      });
      drawables.push({
        mesh: meshes.box,
        mat: m.shoe,
        model: mat4TRS(worldPt(hipW, 0.08, Math.sin(rightLegRot) * 0.34 + 0.04), yaw, [0.15, 0.12, 0.24]),
      });
    }

    return { phase, moving };
  }

  return { appendCharacterDrawables };
}
