/**
 * Clean 3D Geometry Mesh Builders (Box, Plane, Cylinder, Sphere)
 * Returns { positions, normals, uvs, indices } typed arrays ready for WebGL2 VAOs.
 */

export function buildBox(w = 1, h = 1, d = 1, uvScale = [1, 1]) {
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const faces = [
    // +Z front
    { n: [0, 0, 1], c: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]], u: w, v: h },
    // -Z back
    { n: [0, 0, -1], c: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]], u: w, v: h },
    // +X right
    { n: [1, 0, 0], c: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]], u: d, v: h },
    // -X left
    { n: [-1, 0, 0], c: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]], u: d, v: h },
    // +Y top
    { n: [0, 1, 0], c: [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]], u: w, v: d },
    // -Y bottom
    { n: [0, -1, 0], c: [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]], u: w, v: d },
  ];

  const pos = [], norm = [], uv = [], idx = [];
  let base = 0;
  for (const f of faces) {
    const us = f.u * uvScale[0];
    const vs = f.v * uvScale[1];
    const tcoords = [[0, 0], [us, 0], [us, vs], [0, vs]];
    for (let i = 0; i < 4; i++) {
      pos.push(...f.c[i]);
      norm.push(...f.n);
      uv.push(...tcoords[i]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base += 4;
  }

  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    uvs: new Float32Array(uv),
    indices: new Uint16Array(idx),
  };
}

export function buildPlane(w = 1, d = 1, uvTile = [1, 1]) {
  const hw = w / 2, hd = d / 2;
  return {
    positions: new Float32Array([
      -hw, 0, hd,
      hw, 0, hd,
      hw, 0, -hd,
      -hw, 0, -hd,
    ]),
    normals: new Float32Array([
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
    ]),
    uvs: new Float32Array([
      0, 0,
      uvTile[0], 0,
      uvTile[0], uvTile[1],
      0, uvTile[1],
    ]),
    indices: new Uint16Array([0, 1, 2, 0, 2, 3]),
  };
}

export function buildCylinder(radiusTop = 0.5, radiusBottom = 0.5, height = 1, segs = 14) {
  const pos = [], norm = [], uv = [], idx = [];
  const hh = height / 2;

  for (let yStep = 0; yStep <= 1; yStep++) {
    const y = yStep === 0 ? -hh : hh;
    const r = yStep === 0 ? radiusBottom : radiusTop;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ca * r, y, sa * r);
      norm.push(ca, 0, sa);
      uv.push(i / segs, yStep);
    }
  }

  const rowLen = segs + 1;
  for (let i = 0; i < segs; i++) {
    const a = i, b = i + 1, c = rowLen + i, d = rowLen + i + 1;
    idx.push(a, c, b, b, c, d);
  }

  // Caps
  for (const [y, ny, r, flip] of [[hh, 1, radiusTop, false], [-hh, -1, radiusBottom, true]]) {
    const centerIdx = pos.length / 3;
    pos.push(0, y, 0);
    norm.push(0, ny, 0);
    uv.push(0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      norm.push(0, ny, 0);
      uv.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
    }
    for (let i = 0; i < segs; i++) {
      if (flip) idx.push(centerIdx, centerIdx + 1 + i, centerIdx + 2 + i);
      else idx.push(centerIdx, centerIdx + 2 + i, centerIdx + 1 + i);
    }
  }

  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    uvs: new Float32Array(uv),
    indices: new Uint16Array(idx),
  };
}

export function buildSphere(radius = 0.5, latBands = 10, longBands = 14) {
  const pos = [], norm = [], uv = [], idx = [];
  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let lon = 0; lon <= longBands; lon++) {
      const phi = (lon * 2 * Math.PI) / longBands;
      const x = Math.cos(phi) * st;
      const y = ct;
      const z = Math.sin(phi) * st;
      pos.push(x * radius, y * radius, z * radius);
      norm.push(x, y, z);
      uv.push(lon / longBands, lat / latBands);
    }
  }
  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < longBands; lon++) {
      const first = lat * (longBands + 1) + lon;
      const second = first + longBands + 1;
      idx.push(first, second, first + 1, second, second + 1, first + 1);
    }
  }
  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    uvs: new Float32Array(uv),
    indices: new Uint16Array(idx),
  };
}
