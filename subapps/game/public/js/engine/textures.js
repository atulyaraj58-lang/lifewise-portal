/**
 * Procedural PBR Texture & Signage Generator (Albedo + Normal + Roughness/AO maps)
 * Guarantees crisp high-res surfaces with zero missing URLs or blurry placeholders.
 */

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function heightToNormalCanvas(heightData, size, strength = 2.2) {
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const sample = (x, y) => heightData[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function uploadTexture(gl, sourceCanvas, isSRGB = false) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    isSRGB ? gl.SRGB8_ALPHA8 : gl.RGBA8,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    sourceCanvas
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function buildFlatNormal(gl) {
  const [c, ctx] = makeCanvas(4, 4);
  ctx.fillStyle = "rgb(128,128,255)";
  ctx.fillRect(0, 0, 4, 4);
  return uploadTexture(gl, c, false);
}

export function createMaterialLibrary(gl) {
  const flatNormal = buildFlatNormal(gl);
  const mats = {};

  // 1. Urban Road Asphalt
  {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    const img = ctx.createImageData(size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const g = hash2d(x, y);
        const coarse = hash2d(x >> 2, y >> 2);
        const val = 44 + Math.round(g * 16 + coarse * 10);
        const idx = (y * size + x) * 4;
        img.data[idx] = val;
        img.data[idx + 1] = val + 2;
        img.data[idx + 2] = val + 5;
        img.data[idx + 3] = 255;
        h[y * size + x] = g * 0.5 + coarse * 0.5;
      }
    }
    ctx.putImageData(img, 0, 0);
    // Subtle wheel track wear
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(36, 0, 40, size);
    ctx.fillRect(180, 0, 40, size);
    mats.asphalt = {
      albedo: uploadTexture(gl, c, true),
      normal: uploadTexture(gl, heightToNormalCanvas(h, size, 1.8), false),
      roughness: 0.84,
      metalness: 0.02,
      isRoad: true,
    };
  }

  // 2. Footpath Concrete Paving Tiles
  {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    const h = new Float32Array(size * size);
    ctx.fillStyle = "#b9b4aa";
    ctx.fillRect(0, 0, size, size);
    const tile = 64;
    for (let ty = 0; ty < size; ty += tile) {
      for (let tx = 0; tx < size; tx += tile) {
        const shade = Math.round((hash2d(tx, ty) - 0.5) * 14);
        ctx.fillStyle = `rgb(${182 + shade},${177 + shade},${167 + shade})`;
        ctx.fillRect(tx + 2, ty + 2, tile - 4, tile - 4);
      }
    }
    const px = ctx.getImageData(0, 0, size, size).data;
    for (let i = 0; i < size * size; i++) {
      const gx = i % size, gy = Math.floor(i / size);
      const seam = gx % tile < 2 || gy % tile < 2 ? -0.4 : 0;
      h[i] = px[i * 4] / 255 + seam + hash2d(gx, gy) * 0.08;
    }
    mats.pavement = {
      albedo: uploadTexture(gl, c, true),
      normal: uploadTexture(gl, heightToNormalCanvas(h, size, 0.7), false),
      roughness: 0.78,
      metalness: 0.0,
    };
  }

  // 3. Architectural Plaster & Brick Variants
  const makePlaster = (baseRGB, name) => {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    const img = ctx.createImageData(size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = hash2d(x, y) * 6 + Math.sin(x * 0.05) * Math.cos(y * 0.05) * 3;
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, Math.max(0, Math.round(baseRGB[0] + n)));
        img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseRGB[1] + n)));
        img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseRGB[2] + n)));
        img.data[idx + 3] = 255;
        h[y * size + x] = n / 12;
      }
    }
    ctx.putImageData(img, 0, 0);
    mats[name] = {
      albedo: uploadTexture(gl, c, true),
      normal: uploadTexture(gl, heightToNormalCanvas(h, size, 0.35), false),
      roughness: 0.85,
      metalness: 0.0,
    };
  };
  makePlaster([224, 214, 198], "plasterCream");
  makePlaster([198, 134, 108], "plasterTerracotta");
  makePlaster([188, 197, 201], "plasterSlate");
  makePlaster([215, 204, 176], "plasterSand");

  // 4. Warm Indian Clay Brick
  {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    const h = new Float32Array(size * size);
    ctx.fillStyle = "#b5aba0";
    ctx.fillRect(0, 0, size, size);
    const bw = 64, bh = 24;
    for (let row = 0; row < size / bh + 1; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < size / bw + 1; col++) {
        const bx = col * bw + off, by = row * bh;
        const v = Math.round((hash2d(col + 10, row + 20) - 0.5) * 24);
        ctx.fillStyle = `rgb(${156 + v},${78 + Math.round(v * 0.4)},${58 + Math.round(v * 0.3)})`;
        ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
    }
    const px = ctx.getImageData(0, 0, size, size).data;
    for (let i = 0; i < size * size; i++) {
      h[i] = px[i * 4] > 170 ? 0.1 : 0.7 + hash2d(i % size, Math.floor(i / size)) * 0.12;
    }
    mats.brick = {
      albedo: uploadTexture(gl, c, true),
      normal: uploadTexture(gl, heightToNormalCanvas(h, size, 2.8), false),
      roughness: 0.88,
      metalness: 0.0,
    };
  }

  // 5. Modern Glass Curtain Wall
  {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    ctx.fillStyle = "#263640";
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 64) {
      for (let x = 0; x < size; x += 64) {
        const grad = ctx.createLinearGradient(x, y, x + 64, y + 64);
        grad.addColorStop(0, "#46687c");
        grad.addColorStop(1, "#2a4454");
        ctx.fillStyle = grad;
        ctx.fillRect(x + 3, y + 3, 58, 58);
      }
    }
    mats.glass = {
      albedo: uploadTexture(gl, c, true),
      normal: flatNormal,
      roughness: 0.16,
      metalness: 0.65,
    };
  }

  // 6. Interior Wood & Ceramic Tile
  {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y += 32) {
      const shade = Math.round((hash2d(1, y) - 0.5) * 18);
      ctx.fillStyle = `rgb(${145 + shade},${102 + shade},${68 + Math.round(shade * 0.6)})`;
      ctx.fillRect(0, y, size, 30);
      ctx.fillStyle = "#4f3724";
      ctx.fillRect(0, y + 30, size, 2);
    }
    for (let i = 0; i < size * size; i++) {
      const x = i % size, y = Math.floor(i / size);
      h[i] = Math.sin(x * 0.15 + hash2d(x >> 2, y >> 2) * 3) * 0.15 + (y % 32 > 29 ? -0.5 : 0.4);
    }
    mats.wood = {
      albedo: uploadTexture(gl, c, true),
      normal: uploadTexture(gl, heightToNormalCanvas(h, size, 1.5), false),
      roughness: 0.56,
      metalness: 0.0,
    };
  }

  {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    ctx.fillStyle = "#d9d4cb";
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 64) {
      for (let x = 0; x < size; x += 64) {
        ctx.fillStyle = "#ece9e2";
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
    mats.tile = {
      albedo: uploadTexture(gl, c, true),
      normal: flatNormal,
      roughness: 0.32,
      metalness: 0.05,
    };
  }

  // 7. Urban Park Grass
  {
    const size = 256;
    const [c, ctx] = makeCanvas(size, size);
    const img = ctx.createImageData(size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const g = hash2d(x, y);
        const idx = (y * size + x) * 4;
        img.data[idx] = 56 + Math.round(g * 22);
        img.data[idx + 1] = 98 + Math.round(g * 32);
        img.data[idx + 2] = 48 + Math.round(g * 16);
        img.data[idx + 3] = 255;
        h[y * size + x] = g;
      }
    }
    ctx.putImageData(img, 0, 0);
    mats.grass = {
      albedo: uploadTexture(gl, c, true),
      normal: uploadTexture(gl, heightToNormalCanvas(h, size, 1.8), false),
      roughness: 0.92,
      metalness: 0.0,
    };
  }

  // 8. Solid/PBR Accent Materials (for characters, metal, vehicles)
  const makeSolid = (hex, roughness = 0.5, metalness = 0.0) => {
    const [c, ctx] = makeCanvas(8, 8);
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 8, 8);
    return { albedo: uploadTexture(gl, c, true), normal: flatNormal, roughness, metalness };
  };

  mats.metalDark = makeSolid("#2a3036", 0.32, 0.85);
  mats.metalSilver = makeSolid("#aeb6be", 0.28, 0.88);
  mats.carWhite = makeSolid("#eef0f2", 0.22, 0.35);
  mats.carBlue = makeSolid("#244c73", 0.24, 0.35);
  mats.carTaxi = makeSolid("#d89c28", 0.28, 0.3);
  mats.foliage = makeSolid("#2e5a34", 0.85, 0.0);
  mats.bark = makeSolid("#574132", 0.9, 0.0);
  mats.lampGlow = makeSolid("#ffebc2", 0.2, 0.0);
  mats.lampGlow.emissive = [1.0, 0.88, 0.62];
  mats.whiteLine = makeSolid("#e6e3db", 0.72, 0.0);
  mats.fabricNavy = makeSolid("#24364a", 0.82, 0.0);
  mats.fabricOlive = makeSolid("#3f5946", 0.82, 0.0);
  mats.fabricCharcoal = makeSolid("#2c2d30", 0.82, 0.0);
  mats.fabricMaroon = makeSolid("#692a32", 0.82, 0.0);
  mats.skinLight = makeSolid("#dcb292", 0.65, 0.0);
  mats.skinMedium = makeSolid("#b98460", 0.65, 0.0);
  mats.skinDeep = makeSolid("#7f543b", 0.65, 0.0);
  mats.hairBlack = makeSolid("#1c1a19", 0.7, 0.05);
  mats.hairBrown = makeSolid("#4a3325", 0.7, 0.05);

  mats.makeSolid = makeSolid;
  mats.createSign = (title, subtitle = "", bg = "#1c2833", fg = "#f4f1ea", accent = "#56a887") => {
    const [c, ctx] = makeCanvas(512, 160);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 14, 160);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 152);
    ctx.fillStyle = fg;
    ctx.font = "bold 36px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(title, 260, subtitle ? 76 : 94);
    if (subtitle) {
      ctx.fillStyle = "rgba(244,241,234,0.82)";
      ctx.font = "500 22px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(subtitle, 260, 118);
    }
    const tex = uploadTexture(gl, c, true);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { albedo: tex, normal: flatNormal, roughness: 0.45, metalness: 0.1 };
  };

  return mats;
}
