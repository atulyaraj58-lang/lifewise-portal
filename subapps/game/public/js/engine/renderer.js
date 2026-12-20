/**
 * WebGL 2 PBR Forward Renderer with Dynamic Directional Shadow Mapping,
 * Wet-Road Rain Reflections, Atmospheric Fog, Sky Dome, & Rain Particles.
 */

import { mat4Identity, mat4LookAt, mat4Multiply, mat4Ortho, mat4Perspective } from "./math.js";

const SKY_VS = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vNdc;
void main() {
  vNdc = POS[gl_VertexID];
  gl_Position = vec4(POS[gl_VertexID], 0.9999, 1.0);
}`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform mat4 uInvViewProj;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
out vec4 fragColor;
void main() {
  vec4 farPt = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(farPt.xyz / farPt.w);
  float h = clamp(dir.y * 0.85 + 0.12, 0.0, 1.0);
  vec3 col = mix(uSkyHorizon, uSkyTop, pow(h, 0.65));
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSunColor * pow(sunDot, 180.0) * (1.2 * uSunIntensity);
  col += uSunColor * pow(sunDot, 14.0) * (0.18 * uSunIntensity);
  fragColor = vec4(col, 1.0);
}`;

const SHADOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
uniform mat4 uLightVP;
uniform mat4 uModel;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPosition, 1.0);
}`;

const SHADOW_FS = `#version 300 es
precision highp float;
void main() {}`;

const MAIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat4 uLightVP;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec2 vUv;
out vec4 vLightPos;

void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorldPos = world.xyz;
  vWorldNormal = mat3(uModel) * aNormal;
  vUv = aUv;
  vLightPos = uLightVP * world;
  gl_Position = uViewProj * world;
}`;

const MAIN_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec2 vUv;
in vec4 vLightPos;

uniform sampler2D uAlbedoMap;
uniform sampler2D uNormalMap;
uniform sampler2D uShadowMap;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uRoughness;
uniform float uMetalness;
uniform float uRainWetness;
uniform float uIsRoad;
uniform float uShadowsEnabled;
uniform float uLampGlow;
uniform vec3 uEmissive;
uniform vec3 uTint;

// Up to 6 local point lights (nearby streetlights / interior lamps)
uniform vec3 uPointLights[6];
uniform vec3 uPointColors[6];
uniform int uPointCount;

out vec4 fragColor;

float calcShadow(vec4 lightSpace, vec3 geomN, vec3 L) {
  if (uShadowsEnabled < 0.5) return 1.0;
  vec3 proj = lightSpace.xyz / lightSpace.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) return 1.0;
  float bias = max(0.0045 * (1.0 - max(dot(geomN, L), 0.0)), 0.0018);
  vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float depth = texture(uShadowMap, proj.xy + vec2(float(x), float(y)) * texel).r;
      lit += (proj.z - bias <= depth) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

vec3 perturbNormal(vec3 N, vec3 pos, vec2 uv) {
  vec3 mapN = texture(uNormalMap, uv).xyz * 2.0 - 1.0;
  vec3 q0 = dFdx(pos);
  vec3 q1 = dFdy(pos);
  vec2 st0 = dFdx(uv);
  vec2 st1 = dFdy(uv);
  float det = st0.x * st1.y - st1.x * st0.y;
  if (abs(det) < 1e-6) return normalize(N);
  vec3 T = normalize((q0 * st1.y - q1 * st0.y) / det);
  vec3 B = normalize((-q0 * st1.x + q1 * st0.x) / det);
  mat3 TBN = mat3(T, B, normalize(N));
  return normalize(TBN * mapN);
}

void main() {
  vec4 albedoSample = texture(uAlbedoMap, vUv);
  vec3 albedo = albedoSample.rgb * uTint;
  vec3 N = perturbNormal(vWorldNormal, vWorldPos, vUv);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);

  float wetness = uIsRoad * uRainWetness;
  float rough = clamp(mix(uRoughness, 0.14, wetness), 0.08, 0.98);
  albedo *= mix(1.0, 0.62, wetness);

  // Direct Sun / Moon PBR approximation (GGX-inspired Blinn-Phong + Fresnel)
  float NdotL = max(dot(N, L), 0.0);
  float shadow = calcShadow(vLightPos, normalize(vWorldNormal), L);
  vec3 H = normalize(L + V);
  float specPower = mix(256.0, 8.0, rough * rough);
  float spec = pow(max(dot(N, H), 0.0), specPower) * mix(0.28, 1.0, uMetalness + wetness * 0.7);
  vec3 f0 = mix(vec3(0.04), albedo, uMetalness);
  vec3 fresnel = f0 + (1.0 - f0) * pow(1.0 - max(dot(N, V), 0.0), 4.0);

  vec3 direct = (albedo * (1.0 - uMetalness) + fresnel * spec) * uSunColor * NdotL * shadow;

  // Sky-Ground Hemisphere Ambient
  float hemi = dot(N, vec3(0.0, 1.0, 0.0)) * 0.5 + 0.5;
  vec3 ambient = albedo * mix(uGroundColor, uSkyColor, hemi);

  // Local point lights (streetlamps & warm interiors)
  vec3 ptAccum = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    if (i >= uPointCount) break;
    vec3 toLight = uPointLights[i] - vWorldPos;
    float d2 = dot(toLight, toLight);
    float atten = 1.0 / (1.0 + 0.05 * d2);
    vec3 pl = normalize(toLight);
    float pdiff = max(dot(N, pl), 0.0);
    vec3 ph = normalize(pl + V);
    float pspec = pow(max(dot(N, ph), 0.0), specPower) * (0.25 + wetness * 0.6);
    ptAccum += (albedo * pdiff + fresnel * pspec) * uPointColors[i] * atten * 2.2;
  }

  vec3 color = ambient + direct + ptAccum + uEmissive * max(uLampGlow, 0.2);

  // Atmospheric distance fog
  float dist = length(uCamPos - vWorldPos);
  float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.35));
  color = mix(color, uFogColor, clamp(fogFactor, 0.0, 0.96));

  // ACES-like tone mapping + sRGB gamma
  color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(color, 1.0);
}`;

const RAIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
uniform mat4 uViewProj;
void main() {
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}`;

const RAIN_FS = `#version 300 es
precision highp float;
uniform float uAlpha;
out vec4 fragColor;
void main() {
  fragColor = vec4(0.78, 0.84, 0.90, uAlpha);
}`;

function compileProgram(gl, vsSrc, fsSrc) {
  const mk = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || "Shader compile error");
    }
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, mk(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Shader link error");
  }
  return prog;
}

export const GRAPHICS_PRESETS = {
  Low: { dpr: 0.8, shadowSize: 512, shadows: false, drawDist: 140, rainCount: 350 },
  Medium: { dpr: 1.0, shadowSize: 1024, shadows: true, drawDist: 190, rainCount: 700 },
  High: { dpr: 1.5, shadowSize: 1536, shadows: true, drawDist: 250, rainCount: 1100 },
  Epic: { dpr: 2.0, shadowSize: 2048, shadows: true, drawDist: 320, rainCount: 1600 },
};

export class WebGL2Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
    if (!this.gl) {
      throw new Error("WebGL 2 is required to run LIFE — THE REAL WORLD.");
    }
    const gl = this.gl;

    this.quality = "High";
    this.preset = GRAPHICS_PRESETS.High;

    this.skyProg = compileProgram(gl, SKY_VS, SKY_FS);
    this.shadowProg = compileProgram(gl, SHADOW_VS, SHADOW_FS);
    this.mainProg = compileProgram(gl, MAIN_VS, MAIN_FS);
    this.rainProg = compileProgram(gl, RAIN_VS, RAIN_FS);

    this.skyVao = gl.createVertexArray();
    this._initShadowBuffer(this.preset.shadowSize);
    this._initRainBuffer(1600);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    this.resize();
  }

  setQuality(level) {
    if (!GRAPHICS_PRESETS[level]) return;
    this.quality = level;
    this.preset = GRAPHICS_PRESETS[level];
    this._initShadowBuffer(this.preset.shadowSize);
    this.resize();
  }

  resize() {
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.dpr);
    const w = Math.max(320, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(240, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
  }

  _initShadowBuffer(size) {
    const gl = this.gl;
    if (this.shadowFbo) gl.deleteFramebuffer(this.shadowFbo);
    if (this.shadowTex) gl.deleteTexture(this.shadowTex);
    this.shadowSize = size;

    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _initRainBuffer(maxCount) {
    const gl = this.gl;
    this.rainMax = maxCount;
    this.rainSeeds = new Float32Array(maxCount * 3);
    for (let i = 0; i < maxCount; i++) {
      this.rainSeeds[i * 3] = (Math.random() - 0.5) * 34;
      this.rainSeeds[i * 3 + 1] = Math.random() * 18;
      this.rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    this.rainVerts = new Float32Array(maxCount * 6);
    this.rainVao = gl.createVertexArray();
    this.rainVbo = gl.createBuffer();
    gl.bindVertexArray(this.rainVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rainVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.rainVerts.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  createMesh(geom) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const bindAttr = (loc, data, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bindAttr(0, geom.positions, 3);
    bindAttr(1, geom.normals, 3);
    bindAttr(2, geom.uvs, 2);

    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    return { vao, count: geom.indices.length };
  }

  renderFrame({ camera, focusPos, drawables, env, pointLights, timeSec }) {
    const gl = this.gl;
    this.resize();
    const w = this.canvas.width;
    const h = this.canvas.height;

    const proj = mat4Perspective((56 * Math.PI) / 180, w / h, 0.25, this.preset.drawDist);
    const view = mat4LookAt(camera.pos, camera.target, [0, 1, 0]);
    const viewProj = mat4Multiply(proj, view);

    // Light space matrix centered around player/focus for sharp shadows
    const sun = env.sunDir;
    const lightEye = [focusPos[0] + sun[0] * 75, focusPos[1] + sun[1] * 75, focusPos[2] + sun[2] * 75];
    const lightView = mat4LookAt(lightEye, focusPos, [0, 0, -1]);
    const lightProj = mat4Ortho(-52, 52, -52, 52, 4, 175);
    const lightVP = mat4Multiply(lightProj, lightView);

    // 1. Directional Shadow Pass (cull front faces to prevent surface shadow acne)
    if (this.preset.shadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.cullFace(gl.FRONT);
      gl.useProgram(this.shadowProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.shadowProg, "uLightVP"), false, lightVP);
      const uModelLoc = gl.getUniformLocation(this.shadowProg, "uModel");
      for (const d of drawables) {
        if (d.noShadow) continue;
        gl.uniformMatrix4fv(uModelLoc, false, d.model);
        gl.bindVertexArray(d.mesh.vao);
        gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.cullFace(gl.BACK);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // 2. Main Scene Pass
    gl.viewport(0, 0, w, h);
    gl.clearColor(env.fogColor[0], env.fogColor[1], env.fogColor[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Sky Dome
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.skyProg);
    const invVP = invertMat4(viewProj);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.skyProg, "uInvViewProj"), false, invVP);
    gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uSkyTop"), env.skyTop);
    gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uSkyHorizon"), env.skyHorizon);
    gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uSunDir"), env.sunDir);
    gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uSunColor"), env.sunColor);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, "uSunIntensity"), env.sunIntensity);
    gl.bindVertexArray(this.skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);

    // Forward PBR Objects
    const p = this.mainProg;
    gl.useProgram(p);
    gl.uniformMatrix4fv(gl.getUniformLocation(p, "uViewProj"), false, viewProj);
    gl.uniformMatrix4fv(gl.getUniformLocation(p, "uLightVP"), false, lightVP);
    gl.uniform3fv(gl.getUniformLocation(p, "uCamPos"), camera.pos);
    gl.uniform3fv(gl.getUniformLocation(p, "uSunDir"), env.sunDir);
    gl.uniform3fv(gl.getUniformLocation(p, "uSunColor"), env.sunColor);
    gl.uniform3fv(gl.getUniformLocation(p, "uSkyColor"), env.skyAmbient);
    gl.uniform3fv(gl.getUniformLocation(p, "uGroundColor"), env.groundAmbient);
    gl.uniform3fv(gl.getUniformLocation(p, "uFogColor"), env.fogColor);
    gl.uniform1f(gl.getUniformLocation(p, "uFogDensity"), env.fogDensity);
    gl.uniform1f(gl.getUniformLocation(p, "uRainWetness"), env.rainWetness);
    gl.uniform1f(gl.getUniformLocation(p, "uShadowsEnabled"), this.preset.shadows ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(p, "uLampGlow"), env.lampGlow);

    const ptPosFlat = new Float32Array(18);
    const ptColFlat = new Float32Array(18);
    const ptCount = Math.min(6, pointLights.length);
    for (let i = 0; i < ptCount; i++) {
      ptPosFlat.set(pointLights[i].pos, i * 3);
      ptColFlat.set(pointLights[i].color, i * 3);
    }
    gl.uniform1i(gl.getUniformLocation(p, "uPointCount"), ptCount);
    gl.uniform3fv(gl.getUniformLocation(p, "uPointLights[0]"), ptPosFlat);
    gl.uniform3fv(gl.getUniformLocation(p, "uPointColors[0]"), ptColFlat);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(gl.getUniformLocation(p, "uShadowMap"), 2);
    gl.uniform1i(gl.getUniformLocation(p, "uAlbedoMap"), 0);
    gl.uniform1i(gl.getUniformLocation(p, "uNormalMap"), 1);

    const locModel = gl.getUniformLocation(p, "uModel");
    const locRough = gl.getUniformLocation(p, "uRoughness");
    const locMetal = gl.getUniformLocation(p, "uMetalness");
    const locIsRoad = gl.getUniformLocation(p, "uIsRoad");
    const locEmissive = gl.getUniformLocation(p, "uEmissive");
    const locTint = gl.getUniformLocation(p, "uTint");

    for (const d of drawables) {
      const m = d.mat;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, m.albedo);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, m.normal);

      gl.uniformMatrix4fv(locModel, false, d.model);
      gl.uniform1f(locRough, m.roughness ?? 0.7);
      gl.uniform1f(locMetal, m.metalness ?? 0.0);
      gl.uniform1f(locIsRoad, m.isRoad ? 1.0 : 0.0);
      gl.uniform3fv(locEmissive, m.emissive || [0, 0, 0]);
      gl.uniform3fv(locTint, d.tint || [1, 1, 1]);

      gl.bindVertexArray(d.mesh.vao);
      gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    // 3. Rain Streaks Pass
    if (env.rainIntensity > 0.05 && !env.indoors) {
      const activeCount = Math.min(this.preset.rainCount, Math.floor(this.preset.rainCount * env.rainIntensity));
      const speed = 19.0;
      for (let i = 0; i < activeCount; i++) {
        const sx = this.rainSeeds[i * 3];
        const sy0 = this.rainSeeds[i * 3 + 1];
        const sz = this.rainSeeds[i * 3 + 2];
        const y = 16.0 - ((sy0 + timeSec * speed) % 16.0);
        const x = focusPos[0] + sx - timeSec * 1.2 % 0.8;
        const z = focusPos[2] + sz;
        const b = i * 6;
        this.rainVerts[b] = x;
        this.rainVerts[b + 1] = y;
        this.rainVerts[b + 2] = z;
        this.rainVerts[b + 3] = x - 0.09;
        this.rainVerts[b + 4] = y - 0.65;
        this.rainVerts[b + 5] = z;
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.rainProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.rainProg, "uViewProj"), false, viewProj);
      gl.uniform1f(gl.getUniformLocation(this.rainProg, "uAlpha"), 0.25 + env.rainIntensity * 0.35);
      gl.bindVertexArray(this.rainVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.rainVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.rainVerts.subarray(0, activeCount * 6));
      gl.drawArrays(gl.LINES, 0, activeCount * 2);
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(null);
  }
}

function invertMat4(m) {
  const out = new Float32Array(16);
  const m00 = m[0], m01 = m[1], m02 = m[2], m03 = m[3];
  const m10 = m[4], m11 = m[5], m12 = m[6], m13 = m[7];
  const m20 = m[8], m21 = m[9], m22 = m[10], m23 = m[11];
  const m30 = m[12], m31 = m[13], m32 = m[14], m33 = m[15];

  const b00 = m00 * m11 - m01 * m10;
  const b01 = m00 * m12 - m02 * m10;
  const b02 = m00 * m13 - m03 * m10;
  const b03 = m01 * m12 - m02 * m11;
  const b04 = m01 * m13 - m03 * m11;
  const b05 = m02 * m13 - m03 * m12;
  const b06 = m20 * m31 - m21 * m30;
  const b07 = m20 * m32 - m22 * m30;
  const b08 = m20 * m33 - m23 * m30;
  const b09 = m21 * m32 - m22 * m31;
  const b10 = m21 * m33 - m23 * m31;
  const b11 = m22 * m33 - m23 * m32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return mat4Identity();
  det = 1.0 / det;

  out[0] = (m11 * b11 - m12 * b10 + m13 * b09) * det;
  out[1] = (m02 * b10 - m01 * b11 - m03 * b09) * det;
  out[2] = (m31 * b05 - m32 * b04 + m33 * b03) * det;
  out[3] = (m22 * b04 - m21 * b05 - m23 * b03) * det;
  out[4] = (m12 * b08 - m10 * b11 - m13 * b07) * det;
  out[5] = (m00 * b11 - m02 * b08 + m03 * b07) * det;
  out[6] = (m32 * b02 - m30 * b05 - m33 * b01) * det;
  out[7] = (m20 * b05 - m22 * b02 + m23 * b01) * det;
  out[8] = (m10 * b10 - m11 * b08 + m13 * b06) * det;
  out[9] = (m01 * b08 - m00 * b10 - m03 * b06) * det;
  out[10] = (m30 * b04 - m31 * b02 + m33 * b00) * det;
  out[11] = (m21 * b02 - m20 * b04 - m23 * b00) * det;
  out[12] = (m11 * b07 - m10 * b09 - m12 * b06) * det;
  out[13] = (m00 * b09 - m01 * b07 + m02 * b06) * det;
  out[14] = (m31 * b01 - m30 * b03 - m32 * b00) * det;
  out[15] = (m20 * b03 - m21 * b01 + m22 * b00) * det;
  return out;
}
