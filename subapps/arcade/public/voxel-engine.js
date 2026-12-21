/**
 * Zero-dependency WebGL2 3D Minecraft-style Voxel Engine.
 * - Procedural 16x16 pixel-art texture atlas
 * - Hidden-face culled chunk mesh builder
 * - Blocky 3D avatars + hats + TNT bomb attachment
 * - DDA voxel raycaster + AABB collision physics
 */

export const BLOCKS = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  BRICK_ROAD: 4,
  WOOD_LOG: 5,
  LEAVES: 6,
  PLANKS: 7,
  RED_BRICK: 8,
  GOLD: 9,
  CYAN_GLOW: 10,
  MAGENTA_GLOW: 11,
  EMERALD: 12,
  PURPLE_WOOL: 13,
  BLUE_WOOL: 14,
  TNT_RED: 15,
  LAVA: 16,
  WATER: 17,
  SNOW: 18,
  SANDSTONE: 19,
  LAMP: 20,
};

export const HOTBAR_BLOCKS = [
  { id: BLOCKS.GRASS, name: "Grass", color: "#4ade80" },
  { id: BLOCKS.STONE, name: "Stone", color: "#94a3b8" },
  { id: BLOCKS.PLANKS, name: "Planks", color: "#d97706" },
  { id: BLOCKS.RED_BRICK, name: "Brick", color: "#dc2626" },
  { id: BLOCKS.WOOD_LOG, name: "Log", color: "#78350f" },
  { id: BLOCKS.LEAVES, name: "Leaves", color: "#15803d" },
  { id: BLOCKS.GOLD, name: "Gold", color: "#facc15" },
  { id: BLOCKS.CYAN_GLOW, name: "Neon", color: "#22d3ee" },
  { id: BLOCKS.MAGENTA_GLOW, name: "Amethyst", color: "#e879f9" },
  { id: BLOCKS.LAMP, name: "Lamp", color: "#fde047" },
];

const NON_SOLID = new Set([BLOCKS.AIR, BLOCKS.WATER, BLOCKS.LAVA]);
const EMISSIVE_BLOCKS = new Set([
  BLOCKS.CYAN_GLOW,
  BLOCKS.MAGENTA_GLOW,
  BLOCKS.LAVA,
  BLOCKS.LAMP,
]);

// [topTile, sideTile, bottomTile] inside 8x4 tile atlas
const BLOCK_TILES = {
  [BLOCKS.GRASS]: [0, 1, 2],
  [BLOCKS.DIRT]: [2, 2, 2],
  [BLOCKS.STONE]: [3, 3, 3],
  [BLOCKS.BRICK_ROAD]: [4, 4, 4],
  [BLOCKS.WOOD_LOG]: [6, 5, 6],
  [BLOCKS.LEAVES]: [7, 7, 7],
  [BLOCKS.PLANKS]: [8, 8, 8],
  [BLOCKS.RED_BRICK]: [9, 9, 9],
  [BLOCKS.GOLD]: [10, 10, 10],
  [BLOCKS.CYAN_GLOW]: [11, 11, 11],
  [BLOCKS.MAGENTA_GLOW]: [12, 12, 12],
  [BLOCKS.EMERALD]: [13, 13, 13],
  [BLOCKS.PURPLE_WOOL]: [14, 14, 14],
  [BLOCKS.BLUE_WOOL]: [15, 15, 15],
  [BLOCKS.TNT_RED]: [16, 16, 16],
  [BLOCKS.LAVA]: [17, 17, 17],
  [BLOCKS.WATER]: [18, 18, 18],
  [BLOCKS.SNOW]: [19, 19, 19],
  [BLOCKS.SANDSTONE]: [20, 20, 20],
  [BLOCKS.LAMP]: [21, 21, 21],
};

function createProceduralAtlasCanvas() {
  const cols = 8;
  const rows = 4;
  const ts = 16;
  const canvas = document.createElement("canvas");
  canvas.width = cols * ts;
  canvas.height = rows * ts;
  const ctx = canvas.getContext("2d");

  const hash = (x, y, s) => {
    let n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };

  const paintTile = (idx, fn) => {
    const ox = (idx % cols) * ts;
    const oy = Math.floor(idx / cols) * ts;
    for (let y = 0; y < ts; y++) {
      for (let x = 0; x < ts; x++) {
        ctx.fillStyle = fn(x, y, hash(x, y, idx));
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  };

  // 0: Grass Top
  paintTile(0, (x, y, r) => (r > 0.68 ? "#4ade80" : r > 0.32 ? "#22c55e" : "#16a34a"));
  // 1: Grass Side
  paintTile(1, (x, y, r) => {
    const edge = 3 + Math.floor(hash(x, 0, 99) * 2);
    if (y < edge) return r > 0.5 ? "#22c55e" : "#16a34a";
    return r > 0.65 ? "#92400e" : r > 0.3 ? "#78350f" : "#65300e";
  });
  // 2: Dirt
  paintTile(2, (x, y, r) => (r > 0.72 ? "#92400e" : r > 0.32 ? "#78350f" : "#5c2b0d"));
  // 3: Stone
  paintTile(3, (x, y, r) => (r > 0.7 ? "#94a3b8" : r > 0.3 ? "#64748b" : "#475569"));
  // 4: Brick Road
  paintTile(4, (x, y, r) => {
    if (x === 0 || y === 0 || (y === 8) || (x === 8 && y < 8) || (x === 15 && y >= 8)) {
      return "#334155";
    }
    return r > 0.55 ? "#64748b" : "#475569";
  });
  // 5: Wood Log Side
  paintTile(5, (x, y, r) => (x % 3 === 0 ? "#451a03" : r > 0.5 ? "#78350f" : "#5c2b0d"));
  // 6: Wood Log Top
  paintTile(6, (x, y) => {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (d > 6) return "#451a03";
    return Math.floor(d) % 2 === 0 ? "#d97706" : "#b45309";
  });
  // 7: Leaves
  paintTile(7, (x, y, r) => (r > 0.72 ? "#22c55e" : r > 0.3 ? "#15803d" : "#14532d"));
  // 8: Planks
  paintTile(8, (x, y, r) => {
    if (y % 4 === 0 || (x === 0 && (y >> 2) % 2 === 0) || (x === 8 && (y >> 2) % 2 === 1)) {
      return "#78350f";
    }
    return r > 0.5 ? "#d97706" : "#b45309";
  });
  // 9: Red Brick
  paintTile(9, (x, y, r) => {
    const row = Math.floor(y / 4);
    const mortar = y % 4 === 0 || (x + (row % 2) * 4) % 8 === 0;
    if (mortar) return "#cbd5e1";
    return r > 0.55 ? "#dc2626" : "#b91c1c";
  });
  // 10: Gold
  paintTile(10, (x, y, r) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return "#ca8a04";
    if (x < 4 && y < 4) return "#fef08a";
    return r > 0.5 ? "#facc15" : "#eab308";
  });
  // 11: Cyan Glow
  paintTile(11, (x, y, r) => {
    if (x <= 1 || y <= 1 || x >= 14 || y >= 14) return "#0891b2";
    return r > 0.4 ? "#67e8f9" : "#22d3ee";
  });
  // 12: Magenta Glow
  paintTile(12, (x, y, r) => {
    if (x <= 1 || y <= 1 || x >= 14 || y >= 14) return "#a21caf";
    return r > 0.4 ? "#f0abfc" : "#e879f9";
  });
  // 13: Emerald
  paintTile(13, (x, y, r) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return "#047857";
    return r > 0.5 ? "#34d399" : "#10b981";
  });
  // 14: Purple Wool
  paintTile(14, (x, y, r) => (r > 0.55 ? "#a855f7" : "#9333ea"));
  // 15: Blue Wool
  paintTile(15, (x, y, r) => (r > 0.55 ? "#3b82f6" : "#2563eb"));
  // 16: Red TNT / Wool
  paintTile(16, (x, y, r) => {
    if (y >= 6 && y <= 9) return (x + y) % 2 === 0 ? "#f8fafc" : "#e2e8f0";
    return r > 0.5 ? "#ef4444" : "#dc2626";
  });
  // 17: Lava
  paintTile(17, (x, y, r) => (r > 0.72 ? "#fde047" : r > 0.35 ? "#f97316" : "#dc2626"));
  // 18: Water
  paintTile(18, (x, y, r) => (r > 0.72 ? "#7dd3fc" : r > 0.3 ? "#0ea5e9" : "#0284c7"));
  // 19: Snow
  paintTile(19, (x, y, r) => (r > 0.65 ? "#ffffff" : "#e0f2fe"));
  // 20: Sandstone
  paintTile(20, (x, y, r) => {
    if (y === 0 || y === 15) return "#d97706";
    return r > 0.6 ? "#fde68a" : "#fcd34d";
  });
  // 21: Glowstone Lamp
  paintTile(21, (x, y, r) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return "#b45309";
    return r > 0.45 ? "#fef08a" : "#fde047";
  });

  return canvas;
}

// Minimal 4x4 matrix math (column-major Float32Array)
export const Mat4 = {
  create: () => new Float32Array(16),
  perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy / 2);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
    return out;
  },
  multiply(out, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  },
  lookAt(out, eye, center, up) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  },
  fromTransform(out, tx, ty, tz, yaw, sx, sy, sz) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    out[0] = c * sx;  out[1] = 0;  out[2] = -s * sx; out[3] = 0;
    out[4] = 0;       out[5] = sy; out[6] = 0;       out[7] = 0;
    out[8] = s * sz;  out[9] = 0;  out[10] = c * sz; out[11] = 0;
    out[12] = tx;     out[13] = ty; out[14] = tz;    out[15] = 1;
    return out;
  },
  fromBoxRotX(out, tx, ty, tz, yaw, rx, px, py, pz, sx, sy, sz) {
    // Translates (tx,ty,tz) -> rotateY(yaw) -> offset(px,py,pz) -> rotateX(rx) -> scale(sx,sy,sz)
    const cy = Math.cos(yaw), syaw = Math.sin(yaw);
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    // R = Ry(yaw) * Rx(rx)
    const r00 = cy,         r01 = syaw * sxr, r02 = syaw * cx;
    const r10 = 0,          r11 = cx,         r12 = -sxr;
    const r20 = -syaw,      r21 = cy * sxr,   r22 = cy * cx;
    const wx = tx + cy * px + syaw * pz;
    const wy = ty + py;
    const wz = tz - syaw * px + cy * pz;
    out[0] = r00 * sx; out[1] = r10 * sx; out[2] = r20 * sx; out[3] = 0;
    out[4] = r01 * sy; out[5] = r11 * sy; out[6] = r21 * sy; out[7] = 0;
    out[8] = r02 * sz; out[9] = r12 * sz; out[10] = r22 * sz; out[11] = 0;
    out[12] = wx;      out[13] = wy;      out[14] = wz;      out[15] = 1;
    return out;
  },
};

export function hexToRgbNorm(hex) {
  const clean = (hex || "#38bdf8").replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16) || 0x38bdf8;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export class VoxelWorld {
  constructor() {
    this.w = 1;
    this.h = 1;
    this.d = 1;
    this.blocks = new Uint8Array(1);
    this.dirty = true;
  }

  loadRle(worldData) {
    this.w = worldData.w;
    this.h = worldData.h;
    this.d = worldData.d;
    const total = this.w * this.h * this.d;
    this.blocks = new Uint8Array(total);
    const rle = worldData.rle || [];
    let ptr = 0;
    for (let i = 0; i < rle.length; i += 2) {
      const val = rle[i];
      const count = rle[i + 1];
      this.blocks.fill(val, ptr, Math.min(total, ptr + count));
      ptr += count;
    }
    this.dirty = true;
  }

  inBounds(x, y, z) {
    return x >= 0 && x < this.w && y >= 0 && y < this.h && z >= 0 && z < this.d;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCKS.AIR;
    return this.blocks[(y * this.d + z) * this.w + x];
  }

  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return;
    this.blocks[(y * this.d + z) * this.w + x] = id;
    this.dirty = true;
  }

  isSolid(x, y, z) {
    return !NON_SOLID.has(this.get(x, y, z));
  }
}

export function raycastVoxel(world, ox, oy, oz, dx, dy, dz, maxDist = 5.5) {
  let x = Math.floor(ox);
  let y = Math.floor(oy);
  let z = Math.floor(oz);

  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const stepZ = dz > 0 ? 1 : -1;

  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e9;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e9;
  const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e9;

  let tMaxX = dx !== 0 ? ((dx > 0 ? x + 1 - ox : ox - x) * tDeltaX) : 1e9;
  let tMaxY = dy !== 0 ? ((dy > 0 ? y + 1 - oy : oy - y) * tDeltaY) : 1e9;
  let tMaxZ = dz !== 0 ? ((dz > 0 ? z + 1 - oz : oz - z) * tDeltaZ) : 1e9;

  let nx = 0, ny = 0, nz = 0;
  let dist = 0;

  while (dist <= maxDist) {
    if (world.inBounds(x, y, z)) {
      const b = world.get(x, y, z);
      if (!NON_SOLID.has(b)) {
        return { hit: true, x, y, z, nx, ny, nz, blockId: b, dist };
      }
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      dist = tMaxX;
      tMaxX += tDeltaX;
      x += stepX;
      nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      dist = tMaxY;
      tMaxY += tDeltaY;
      y += stepY;
      nx = 0; ny = -stepY; nz = 0;
    } else {
      dist = tMaxZ;
      tMaxZ += tDeltaZ;
      z += stepZ;
      nx = 0; ny = 0; nz = -stepZ;
    }
  }
  return { hit: false };
}

export function stepPlayerPhysics(world, pos, vel, wishX, wishZ, wantJump, dt) {
  const hw = 0.28;
  const height = 1.72;
  const moveSpeed = 6.2;

  vel.x = wishX * moveSpeed;
  vel.z = wishZ * moveSpeed;
  vel.y -= 23.0 * dt;
  if (vel.y < -26) vel.y = -26;

  if (wantJump && pos.onGround) {
    vel.y = 8.4;
    pos.onGround = false;
  }

  const overlapsSolid = (px, py, pz) => {
    const x0 = Math.floor(px - hw);
    const x1 = Math.floor(px + hw);
    const y0 = Math.floor(py + 0.01);
    const y1 = Math.floor(py + height);
    const z0 = Math.floor(pz - hw);
    const z1 = Math.floor(pz + hw);
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          if (world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  };

  // Y axis
  let nextY = pos.y + vel.y * dt;
  pos.onGround = false;
  if (overlapsSolid(pos.x, nextY, pos.z)) {
    if (vel.y < 0) {
      pos.y = Math.floor(nextY + 0.01) + 1.0;
      pos.onGround = true;
    } else if (vel.y > 0) {
      pos.y = Math.floor(nextY + height) - height - 0.01;
    }
    vel.y = 0;
  } else {
    pos.y = nextY;
  }

  // X axis (with gentle 1-block auto-step when walking into a single curb? No, classic Minecraft requires jump)
  let nextX = Math.max(0.4, Math.min(world.w - 0.4, pos.x + vel.x * dt));
  if (!overlapsSolid(nextX, pos.y, pos.z)) {
    pos.x = nextX;
  } else {
    vel.x = 0;
  }

  // Z axis
  let nextZ = Math.max(0.4, Math.min(world.d - 0.4, pos.z + vel.z * dt));
  if (!overlapsSolid(pos.x, pos.y, nextZ)) {
    pos.z = nextZ;
  } else {
    vel.z = 0;
  }
}

const WORLD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUv;
layout(location=2) in float aShade;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
out vec2 vUv;
out float vShade;
out float vDist;
void main() {
  vUv = aUv;
  vShade = aShade;
  vec4 wp = vec4(aPos, 1.0);
  vDist = length(uCamPos - aPos);
  gl_Position = uViewProj * wp;
}`;

const WORLD_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
in float vShade;
in float vDist;
uniform sampler2D uTex;
uniform vec3 uFogColor;
out vec4 fragColor;
void main() {
  vec4 tex = texture(uTex, vUv);
  vec3 lit = tex.rgb * vShade;
  float fog = clamp((vDist - 24.0) / 36.0, 0.0, 1.0);
  fragColor = vec4(mix(lit, uFogColor, fog), 1.0);
}`;

const ENTITY_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in float aShade;
uniform mat4 uViewProj;
uniform mat4 uModel;
out float vShade;
void main() {
  vShade = aShade;
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}`;

const ENTITY_FS = `#version 300 es
precision mediump float;
in float vShade;
uniform vec3 uColor;
out vec4 fragColor;
void main() {
  fragColor = vec4(uColor * vShade, 1.0);
}`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "Program link error");
  }
  return p;
}

export class VoxelRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 not supported on this device.");
    this.gl = gl;

    this.worldProg = createProgram(gl, WORLD_VS, WORLD_FS);
    this.entityProg = createProgram(gl, ENTITY_VS, ENTITY_FS);

    this.skyColor = [0.48, 0.78, 0.99];
    this.fogColor = [0.68, 0.87, 1.0];

    this.worldVao = gl.createVertexArray();
    this.worldVbo = gl.createBuffer();
    this.worldVertCount = 0;

    this._initAtlasTexture();
    this._initUnitCube();
    this._initWireCube();

    this.proj = Mat4.create();
    this.view = Mat4.create();
    this.viewProj = Mat4.create();
    this.tmpModel = Mat4.create();
  }

  _initAtlasTexture() {
    const gl = this.gl;
    const atlas = createProceduralAtlasCanvas();
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  _initUnitCube() {
    const gl = this.gl;
    // Centered unit cube [-0.5 .. +0.5] with per-face shading (x,y,z,shade)
    const faces = [
      // +Y top (1.0)
      [-0.5, 0.5, -0.5, 1.0], [-0.5, 0.5, 0.5, 1.0], [0.5, 0.5, 0.5, 1.0],
      [-0.5, 0.5, -0.5, 1.0], [0.5, 0.5, 0.5, 1.0], [0.5, 0.5, -0.5, 1.0],
      // -Y bottom (0.58)
      [-0.5, -0.5, 0.5, 0.58], [-0.5, -0.5, -0.5, 0.58], [0.5, -0.5, -0.5, 0.58],
      [-0.5, -0.5, 0.5, 0.58], [0.5, -0.5, -0.5, 0.58], [0.5, -0.5, 0.5, 0.58],
      // +Z front/back (0.86)
      [-0.5, -0.5, 0.5, 0.86], [0.5, -0.5, 0.5, 0.86], [0.5, 0.5, 0.5, 0.86],
      [-0.5, -0.5, 0.5, 0.86], [0.5, 0.5, 0.5, 0.86], [-0.5, 0.5, 0.5, 0.86],
      // -Z (0.86)
      [0.5, -0.5, -0.5, 0.86], [-0.5, -0.5, -0.5, 0.86], [-0.5, 0.5, -0.5, 0.86],
      [0.5, -0.5, -0.5, 0.86], [-0.5, 0.5, -0.5, 0.86], [0.5, 0.5, -0.5, 0.86],
      // +X (0.74)
      [0.5, -0.5, 0.5, 0.74], [0.5, -0.5, -0.5, 0.74], [0.5, 0.5, -0.5, 0.74],
      [0.5, -0.5, 0.5, 0.74], [0.5, 0.5, -0.5, 0.74], [0.5, 0.5, 0.5, 0.74],
      // -X (0.74)
      [-0.5, -0.5, -0.5, 0.74], [-0.5, -0.5, 0.5, 0.74], [-0.5, 0.5, 0.5, 0.74],
      [-0.5, -0.5, -0.5, 0.74], [-0.5, 0.5, 0.5, 0.74], [-0.5, 0.5, -0.5, 0.74],
    ];
    const data = new Float32Array(faces.flat());
    this.cubeVao = gl.createVertexArray();
    this.cubeVbo = gl.createBuffer();
    gl.bindVertexArray(this.cubeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
    gl.bindVertexArray(null);
  }

  _initWireCube() {
    const gl = this.gl;
    const p = 1.006, n = -0.006;
    const edges = [
      n,n,n,1, p,n,n,1,  p,n,n,1, p,n,p,1,  p,n,p,1, n,n,p,1,  n,n,p,1, n,n,n,1,
      n,p,n,1, p,p,n,1,  p,p,n,1, p,p,p,1,  p,p,p,1, n,p,p,1,  n,p,p,1, n,p,n,1,
      n,n,n,1, n,p,n,1,  p,n,n,1, p,p,n,1,  p,n,p,1, p,p,p,1,  n,n,p,1, n,p,p,1,
    ];
    this.wireVao = gl.createVertexArray();
    this.wireVbo = gl.createBuffer();
    gl.bindVertexArray(this.wireVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.wireVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edges), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
    gl.bindVertexArray(null);
  }

  rebuildWorldMesh(world) {
    const gl = this.gl;
    const cols = 8, rows = 4;
    const tw = 1 / cols, th = 1 / rows;
    const eps = 0.002;
    const verts = [];

    const pushFace = (x, y, z, faceIdx, tileIdx, shade) => {
      const u0 = (tileIdx % cols) * tw + eps;
      const v0 = Math.floor(tileIdx / cols) * th + eps;
      const u1 = u0 + tw - eps * 2;
      const v1 = v0 + th - eps * 2;
      if (faceIdx === 0) { // +Y
        verts.push(
          x, y+1, z, u0, v0, shade,   x, y+1, z+1, u0, v1, shade,  x+1, y+1, z+1, u1, v1, shade,
          x, y+1, z, u0, v0, shade,   x+1, y+1, z+1, u1, v1, shade, x+1, y+1, z, u1, v0, shade
        );
      } else if (faceIdx === 1) { // -Y
        verts.push(
          x, y, z+1, u0, v0, shade,   x, y, z, u0, v1, shade,     x+1, y, z, u1, v1, shade,
          x, y, z+1, u0, v0, shade,   x+1, y, z, u1, v1, shade,   x+1, y, z+1, u1, v0, shade
        );
      } else if (faceIdx === 2) { // +Z
        verts.push(
          x, y+1, z+1, u0, v0, shade, x, y, z+1, u0, v1, shade,   x+1, y, z+1, u1, v1, shade,
          x, y+1, z+1, u0, v0, shade, x+1, y, z+1, u1, v1, shade, x+1, y+1, z+1, u1, v0, shade
        );
      } else if (faceIdx === 3) { // -Z
        verts.push(
          x+1, y+1, z, u0, v0, shade, x+1, y, z, u0, v1, shade,   x, y, z, u1, v1, shade,
          x+1, y+1, z, u0, v0, shade, x, y, z, u1, v1, shade,     x, y+1, z, u1, v0, shade
        );
      } else if (faceIdx === 4) { // +X
        verts.push(
          x+1, y+1, z+1, u0, v0, shade, x+1, y, z+1, u0, v1, shade, x+1, y, z, u1, v1, shade,
          x+1, y+1, z+1, u0, v0, shade, x+1, y, z, u1, v1, shade,   x+1, y+1, z, u1, v0, shade
        );
      } else { // -X
        verts.push(
          x, y+1, z, u0, v0, shade,   x, y, z, u0, v1, shade,     x, y, z+1, u1, v1, shade,
          x, y+1, z, u0, v0, shade,   x, y, z+1, u1, v1, shade,   x, y+1, z+1, u1, v0, shade
        );
      }
    };

    const w = world.w, h = world.h, d = world.d;
    for (let y = 0; y < h; y++) {
      for (let z = 0; z < d; z++) {
        for (let x = 0; x < w; x++) {
          const b = world.get(x, y, z);
          if (b === BLOCKS.AIR) continue;
          const tiles = BLOCK_TILES[b] || [3, 3, 3];
          const glow = EMISSIVE_BLOCKS.has(b) ? 1.15 : 1.0;

          if (world.get(x, y + 1, z) === BLOCKS.AIR) pushFace(x, y, z, 0, tiles[0], 1.0 * glow);
          if (world.get(x, y - 1, z) === BLOCKS.AIR) pushFace(x, y, z, 1, tiles[2], 0.56 * glow);
          if (world.get(x, y, z + 1) === BLOCKS.AIR) pushFace(x, y, z, 2, tiles[1], 0.86 * glow);
          if (world.get(x, y, z - 1) === BLOCKS.AIR) pushFace(x, y, z, 3, tiles[1], 0.86 * glow);
          if (world.get(x + 1, y, z) === BLOCKS.AIR) pushFace(x, y, z, 4, tiles[1], 0.74 * glow);
          if (world.get(x - 1, y, z) === BLOCKS.AIR) pushFace(x, y, z, 5, tiles[1], 0.74 * glow);
        }
      }
    }

    const arr = new Float32Array(verts);
    this.worldVertCount = arr.length / 6;
    gl.bindVertexArray(this.worldVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.worldVbo);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    gl.bindVertexArray(null);
    world.dirty = false;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
    return { w, h };
  }

  projectToScreen(wx, wy, wz) {
    const vp = this.viewProj;
    const cx = vp[0] * wx + vp[4] * wy + vp[8] * wz + vp[12];
    const cy = vp[1] * wx + vp[5] * wy + vp[9] * wz + vp[13];
    const cw = vp[3] * wx + vp[7] * wy + vp[11] * wz + vp[15];
    if (cw <= 0.1) return null;
    const ndcX = cx / cw;
    const ndcY = cy / cw;
    if (ndcX < -1.15 || ndcX > 1.15 || ndcY < -1.15 || ndcY > 1.15) return null;
    return {
      x: (ndcX * 0.5 + 0.5) * this.canvas.clientWidth,
      y: (-ndcY * 0.5 + 0.5) * this.canvas.clientHeight,
      depth: cw,
    };
  }

  _drawCubePart(tx, ty, tz, yaw, rx, px, py, pz, sx, sy, sz, colorRgb) {
    const gl = this.gl;
    Mat4.fromBoxRotX(this.tmpModel, tx, ty, tz, yaw, rx, px, py, pz, sx, sy, sz);
    gl.uniformMatrix4fv(this.entModelLoc, false, this.tmpModel);
    gl.uniform3fv(this.entColorLoc, colorRgb);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }

  render(world, cam, avatars, portals, targetBlock, nowSec) {
    const gl = this.gl;
    if (world.dirty) this.rebuildWorldMesh(world);

    const { w, h } = this.resize();
    Mat4.perspective(this.proj, (66 * Math.PI) / 180, w / h, 0.1, 110);
    Mat4.lookAt(this.view, cam.eye, cam.target, [0, 1, 0]);
    Mat4.multiply(this.viewProj, this.proj, this.view);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(this.skyColor[0], this.skyColor[1], this.skyColor[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Draw voxel world
    gl.useProgram(this.worldProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.worldProg, "uViewProj"), false, this.viewProj);
    gl.uniform3fv(gl.getUniformLocation(this.worldProg, "uCamPos"), cam.eye);
    gl.uniform3fv(gl.getUniformLocation(this.worldProg, "uFogColor"), this.fogColor);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.bindVertexArray(this.worldVao);
    gl.drawArrays(gl.TRIANGLES, 0, this.worldVertCount);

    // 2. Draw entities (avatars, hats, rotating portal crystals)
    gl.useProgram(this.entityProg);
    this.entVpLoc = gl.getUniformLocation(this.entityProg, "uViewProj");
    this.entModelLoc = gl.getUniformLocation(this.entityProg, "uModel");
    this.entColorLoc = gl.getUniformLocation(this.entityProg, "uColor");
    gl.uniformMatrix4fv(this.entVpLoc, false, this.viewProj);
    gl.bindVertexArray(this.cubeVao);

    // Floating rotating portal crystals in Hub City
    for (const portal of portals || []) {
      const rgb = hexToRgbNorm(portal.color);
      const bob = Math.sin(nowSec * 2.8 + portal.x) * 0.22;
      Mat4.fromTransform(
        this.tmpModel,
        portal.x + 0.5,
        portal.y + 1.8 + bob,
        portal.z + 0.5,
        nowSec * 1.4,
        0.55,
        0.55,
        0.55
      );
      gl.uniformMatrix4fv(this.entModelLoc, false, this.tmpModel);
      gl.uniform3fv(this.entColorLoc, rgb);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }

    // Blocky Minecraft-style player avatars
    for (const av of avatars) {
      if (!av.alive) continue;
      const bodyRgb = av.hasBomb ? [0.95, 0.22, 0.22] : hexToRgbNorm(av.skin);
      const pantsRgb = [0.18, 0.24, 0.38];
      const headRgb = [0.98, 0.84, 0.72];
      const eyeRgb = [0.08, 0.1, 0.14];
      const swing = Math.sin(av.walkPhase) * Math.min(1, av.speed / 4.5) * 0.65;

      // Legs
      this._drawCubePart(av.x, av.y, av.z, av.yaw, swing, -0.14, 0.34, 0, 0.24, 0.68, 0.24, pantsRgb);
      this._drawCubePart(av.x, av.y, av.z, av.yaw, -swing, 0.14, 0.34, 0, 0.24, 0.68, 0.24, pantsRgb);
      // Torso
      this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 0.96, 0, 0.52, 0.62, 0.28, bodyRgb);
      // Arms
      this._drawCubePart(av.x, av.y, av.z, av.yaw, -swing, -0.38, 0.95, 0, 0.2, 0.58, 0.22, bodyRgb);
      this._drawCubePart(av.x, av.y, av.z, av.yaw, swing, 0.38, 0.95, 0, 0.2, 0.58, 0.22, bodyRgb);
      // Head + Eyes on -Z front
      this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.52, 0, 0.48, 0.48, 0.48, headRgb);
      this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, -0.11, 1.54, -0.245, 0.08, 0.08, 0.03, eyeRgb);
      this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0.11, 1.54, -0.245, 0.08, 0.08, 0.03, eyeRgb);

      // Voxel Hats or TNT Bomb above head!
      if (av.hasBomb) {
        const pulse = (Math.sin(nowSec * 14) > 0) ? [0.95, 0.15, 0.15] : [0.98, 0.95, 0.92];
        this._drawCubePart(av.x, av.y, av.z, av.yaw + nowSec * 3, 0, 0, 2.08, 0, 0.44, 0.44, 0.44, pulse);
      } else if (av.hat === "cap") {
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.80, 0, 0.52, 0.14, 0.52, [0.15, 0.65, 0.95]);
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.75, -0.30, 0.48, 0.06, 0.22, [0.1, 0.45, 0.78]);
      } else if (av.hat === "tophat") {
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.78, 0, 0.62, 0.07, 0.62, [0.12, 0.14, 0.2]);
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.98, 0, 0.44, 0.36, 0.44, [0.18, 0.2, 0.28]);
      } else if (av.hat === "crown") {
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.80, 0, 0.52, 0.14, 0.52, [0.98, 0.80, 0.12]);
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, -0.18, 1.91, -0.18, 0.12, 0.12, 0.12, [0.98, 0.92, 0.3]);
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0.18, 1.91, -0.18, 0.12, 0.12, 0.12, [0.98, 0.92, 0.3]);
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.93, 0.18, 0.14, 0.14, 0.14, [0.95, 0.2, 0.35]);
      } else if (av.hat === "halo") {
        const hover = Math.sin(nowSec * 3.5) * 0.04;
        this._drawCubePart(av.x, av.y, av.z, av.yaw + nowSec, 0, 0, 1.96 + hover, 0, 0.54, 0.07, 0.54, [0.4, 0.92, 0.98]);
      } else if (av.hat === "viking") {
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0, 1.80, 0, 0.54, 0.18, 0.54, [0.92, 0.45, 0.15]);
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, -0.34, 1.88, 0, 0.14, 0.28, 0.14, [0.96, 0.96, 0.94]);
        this._drawCubePart(av.x, av.y, av.z, av.yaw, 0, 0.34, 1.88, 0, 0.14, 0.28, 0.14, [0.96, 0.96, 0.94]);
      }
    }

    // 3. Target block wireframe outline
    if (targetBlock && targetBlock.hit) {
      gl.disable(gl.CULL_FACE);
      Mat4.fromTransform(
        this.tmpModel,
        targetBlock.x,
        targetBlock.y,
        targetBlock.z,
        0,
        1,
        1,
        1
      );
      gl.uniformMatrix4fv(this.entModelLoc, false, this.tmpModel);
      gl.uniform3fv(this.entColorLoc, [1.0, 1.0, 1.0]);
      gl.bindVertexArray(this.wireVao);
      gl.drawArrays(gl.LINES, 0, 24);
    }
  }
}
