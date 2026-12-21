import { SoundFX } from "./audio.js";
import {
  CLIENT_APP_VERSION,
  GameNet,
  getSavedServerUrl,
  isPackagedApp,
  normalizeServerUrl,
  saveServerUrl,
} from "./net.js";
import {
  BLOCKS,
  HOTBAR_BLOCKS,
  VoxelRenderer,
  VoxelWorld,
  raycastVoxel,
  stepPlayerPhysics,
} from "./voxel-engine.js";

const SKIN_COLORS = [
  "#38bdf8",
  "#22c55e",
  "#f59e0b",
  "#ec4899",
  "#a855f7",
  "#ef4444",
  "#14b8a6",
  "#eab308",
];

const $ = (id) => document.getElementById(id);

const canvas = $("gameCanvas");
const renderer = new VoxelRenderer(canvas);
const world = new VoxelWorld();
const sfx = new SoundFX();

const playerId = (() => {
  let id = localStorage.getItem("blockcity_player_id");
  if (!id) {
    id = "p_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem("blockcity_player_id", id);
  }
  return id;
})();

const state = {
  inGame: false,
  room: null,
  meta: {
    spawn: [24.5, 3.1, 28.5],
    portals: [],
    hatShop: null,
    sky: [0.48, 0.78, 0.99],
    fog: [0.68, 0.87, 1.0],
    canBreak: false,
    canPlace: false,
  },
  selfProfile: {
    id: playerId,
    name: localStorage.getItem("blockcity_name") || "Builder" + Math.floor(10 + Math.random() * 89),
    skin: localStorage.getItem("blockcity_skin") || SKIN_COLORS[0],
    hat: "cap",
    unlockedHats: ["none", "cap"],
    coins: 20,
    wins: 0,
  },
  hatsCatalog: [],
  directory: { cities: [], games: [], portals: [], totalOnline: 0 },
  pos: { x: 24.5, y: 3.1, z: 28.5, onGround: false },
  vel: { x: 0, y: 0, z: 0 },
  yaw: 0,
  pitch: -0.18,
  thirdPerson: true,
  selectedSlot: 0,
  alive: true,
  phase: "open",
  bombHolderId: null,
  targetColorName: "",
  targetColorHex: "",
  remotes: new Map(),
  chatsByPlayer: new Map(),
  labels: new Map(),
  activePrompt: null,
  lastTarget: { hit: false },
  walkPhase: 0,
  keys: new Set(),
  joy: { x: 0, y: 0, pointerId: null },
  look: { pointerId: null, lastX: 0, lastY: 0 },
  wantJump: false,
  lastMoveSent: 0,
};

const net = new GameNet(handleServerMessage, handleNetStatus);

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2800);
}

function addChatLine(name, text) {
  const log = $("chatLog");
  const line = document.createElement("div");
  line.className = "chat-line";
  line.textContent = `${name}: ${text}`;
  log.appendChild(line);
  while (log.children.length > 5) log.removeChild(log.firstChild);
  setTimeout(() => line.remove(), 9000);
}

function handleNetStatus(status, detail) {
  if (status === "ping") {
    $("pingBadge").textContent = `${detail} ms`;
  } else if (status === "error" || status === "disconnected") {
    if (state.inGame) {
      showToast(`${detail} — tap Servers or reconnect`);
    } else {
      $("serverStatusText").textContent = detail;
    }
  }
}

function applyRoomState(msg) {
  state.room = msg.room;
  state.meta = msg.meta || state.meta;
  world.loadRle(msg.world);
  renderer.skyColor = state.meta.sky || [0.48, 0.78, 0.99];
  renderer.fogColor = state.meta.fog || [0.68, 0.87, 1.0];

  const sp = state.meta.spawn || [24.5, 3.1, 28.5];
  state.pos = { x: sp[0], y: sp[1], z: sp[2], onGround: false };
  state.vel = { x: 0, y: 0, z: 0 };
  state.alive = true;
  state.phase = msg.room.phase;
  state.bombHolderId = null;
  state.targetColorName = "";

  if (msg.hatsCatalog) state.hatsCatalog = msg.hatsCatalog;
  if (msg.self) {
    state.selfProfile = { ...state.selfProfile, ...msg.self };
    updateProfileHud();
  }

  state.remotes.clear();
  for (const pl of msg.players || []) {
    if (pl.id === state.selfProfile.id) {
      state.pos.x = pl.x;
      state.pos.y = pl.y;
      state.pos.z = pl.z;
      state.alive = pl.alive;
    } else {
      state.remotes.set(pl.id, { ...pl, tx: pl.x, ty: pl.y, tz: pl.z, tyaw: pl.yaw, walkPhase: 0 });
    }
  }

  $("roomTitle").textContent = msg.room.title;
  $("bannerText").textContent = msg.banner || "";
  state.inGame = true;
  $("lobbyModal").classList.add("hidden");
  $("hud").classList.remove("hidden");
  updateModeHud();
  sfx.portal();
}

function updateProfileHud() {
  $("coinsBadge").textContent = `🪙 ${state.selfProfile.coins}`;
  $("shopCoins").textContent = `🪙 ${state.selfProfile.coins}`;
}

function updateModeHud() {
  const gtype = state.room?.gameType || "city";
  const isCity = gtype === "city";
  const isSandbox = gtype === "sandbox";
  const isSpleef = gtype === "spleef";
  const isMiniGame = !isCity && !isSandbox;

  $("btnBackCity").classList.toggle("hidden", isCity);
  $("hotbar").classList.toggle("hidden", !isSandbox);
  $("btnActionPlace").classList.toggle("hidden", !isSandbox);
  $("btnStartRound").classList.toggle("hidden", !(isMiniGame && state.phase === "waiting"));

  const actBtn = $("btnActionPrimary");
  if (isSandbox) actBtn.textContent = "BREAK";
  else if (isSpleef) actBtn.textContent = "DIG";
  else if (gtype === "bomb_tag") actBtn.textContent = "TAG";
  else actBtn.textContent = "USE";

  const alertEl = $("modeAlert");
  if (gtype === "block_drop" && state.phase === "playing" && state.targetColorName) {
    alertEl.textContent = `STEP ON: ${state.targetColorName}`;
    alertEl.style.background = state.targetColorHex || "#f59e0b";
    alertEl.style.color = "#0f172a";
    alertEl.classList.remove("hidden");
  } else if (gtype === "bomb_tag" && state.phase === "playing" && state.bombHolderId === state.selfProfile.id) {
    alertEl.textContent = "YOU HAVE TNT! RUN & TAG SOMEONE!";
    alertEl.style.background = "#ef4444";
    alertEl.style.color = "#fff";
    alertEl.classList.remove("hidden");
  } else {
    alertEl.classList.add("hidden");
  }
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case "room_joined":
      applyRoomState(msg);
      break;

    case "arena_reset":
    case "world_sync":
      world.loadRle(msg.world);
      if (msg.meta) state.meta = msg.meta;
      if (msg.banner) $("bannerText").textContent = msg.banner;
      if (msg.type === "arena_reset") {
        state.phase = "waiting";
        state.bombHolderId = null;
        state.targetColorName = "";
        for (const pl of msg.players || []) {
          if (pl.id === state.selfProfile.id) {
            state.pos = { x: pl.x, y: pl.y, z: pl.z, onGround: false };
            state.vel = { x: 0, y: 0, z: 0 };
            state.alive = true;
          }
        }
      }
      updateModeHud();
      break;

    case "round_start":
      state.phase = "playing";
      for (const pl of msg.players || []) {
        if (pl.id === state.selfProfile.id) {
          state.pos = { x: pl.x, y: pl.y, z: pl.z, onGround: false };
          state.vel = { x: 0, y: 0, z: 0 };
          state.alive = true;
        }
      }
      sfx.portal();
      updateModeHud();
      break;

    case "round_end":
      state.phase = "ended";
      if (msg.banner) $("bannerText").textContent = msg.banner;
      showToast(msg.banner || "Round finished!");
      sfx.win();
      updateModeHud();
      break;

    case "block_set":
      world.set(msg.x, msg.y, msg.z, msg.blockId);
      break;

    case "player_join": {
      const pl = msg.player;
      if (pl && pl.id !== state.selfProfile.id) {
        state.remotes.set(pl.id, { ...pl, tx: pl.x, ty: pl.y, tz: pl.z, tyaw: pl.yaw, walkPhase: 0 });
      }
      break;
    }

    case "player_leave":
      state.remotes.delete(msg.id);
      break;

    case "state": {
      state.phase = msg.phase || state.phase;
      if (msg.banner !== undefined) $("bannerText").textContent = msg.banner;
      if (msg.bombHolderId !== undefined) state.bombHolderId = msg.bombHolderId;
      if (msg.targetColorName !== undefined) state.targetColorName = msg.targetColorName;
      if (msg.targetColorHex !== undefined) state.targetColorHex = msg.targetColorHex;

      const seen = new Set();
      for (const pl of msg.players || []) {
        seen.add(pl.id);
        if (pl.id === state.selfProfile.id) {
          state.alive = pl.alive;
          state.selfProfile.hat = pl.hat;
          state.selfProfile.coins = pl.coins;
          state.selfProfile.wins = pl.wins;
        } else {
          const cur = state.remotes.get(pl.id);
          if (cur) {
            cur.tx = pl.x;
            cur.ty = pl.y;
            cur.tz = pl.z;
            cur.tyaw = pl.yaw;
            cur.spd = pl.spd;
            cur.alive = pl.alive;
            cur.hat = pl.hat;
            cur.skin = pl.skin;
            cur.name = pl.name;
          } else {
            state.remotes.set(pl.id, { ...pl, tx: pl.x, ty: pl.y, tz: pl.z, tyaw: pl.yaw, walkPhase: 0 });
          }
        }
      }
      for (const id of state.remotes.keys()) {
        if (!seen.has(id)) state.remotes.delete(id);
      }
      updateModeHud();
      break;
    }

    case "profile_update":
      state.selfProfile.hat = msg.hat ?? state.selfProfile.hat;
      state.selfProfile.coins = msg.coins ?? state.selfProfile.coins;
      state.selfProfile.wins = msg.wins ?? state.selfProfile.wins;
      if (msg.unlockedHats) state.selfProfile.unlockedHats = msg.unlockedHats;
      updateProfileHud();
      renderHatShop();
      if (msg.message) showToast(msg.message);
      break;

    case "chat":
      state.chatsByPlayer.set(msg.id, { text: msg.text, until: performance.now() + 5500 });
      addChatLine(msg.name, msg.text);
      break;

    case "toast":
      if (msg.message) showToast(msg.message);
      break;

    case "servers":
      state.directory = msg.directory;
      renderServerLists();
      break;
  }
}

function getSelectedServerBase() {
  const typed = normalizeServerUrl($("inputServerUrl").value);
  if (typed) return saveServerUrl(typed);
  const saved = getSavedServerUrl();
  if (saved) return saved;
  return window.location.origin;
}

async function refreshLobbyDirectory() {
  const base = getSelectedServerBase();
  if (!base || (isPackagedApp() && base.includes("appassets.androidplatform.net"))) {
    $("serverStatusText").textContent = "Enter your server URL above";
    return;
  }
  $("serverStatusText").textContent = "Loading...";
  try {
    const dir = await net.fetchDirectory(base);
    state.directory = dir;
    $("serverStatusText").textContent = `${dir.totalOnline} online`;
    renderServerLists();

    const ver = await net.checkVersion(base);
    if (ver && ver.apkAvailable && isPackagedApp() && ver.version !== CLIENT_APP_VERSION) {
      $("updateLink").href = `${base}${ver.apkUrl}`;
      $("updateBanner").classList.remove("hidden");
    }
  } catch (err) {
    $("serverStatusText").textContent = "Server offline / unreachable";
  }
}

function renderServerLists() {
  const all = [
    ...(state.directory.cities || []),
    ...(state.directory.games || []),
  ];
  for (const listId of ["serverList", "inGameServerList"]) {
    const el = $(listId);
    el.innerHTML = "";
    if (!all.length) {
      el.innerHTML = '<div class="muted">No servers found yet.</div>';
      continue;
    }
    for (const s of all) {
      const row = document.createElement("div");
      row.className = "server-item";
      const tag = s.gameType === "city" ? "HUB CITY" : s.gameType.toUpperCase().replace("_", " ");
      const isCurrent = state.inGame && state.room && state.room.roomId === s.roomId;
      row.innerHTML = `
        <div>
          <strong>${s.title} <span class="badge">${tag}</span></strong>
          <small>${s.players} / ${s.maxPlayers} players · ${s.phase}</small>
        </div>
        <button class="primary-btn" ${isCurrent ? "disabled" : ""}>${isCurrent ? "Here" : "Join"}</button>
      `;
      row.querySelector("button").onclick = () => {
        if (state.inGame && net.connected) {
          net.send({ type: "join_room", gameType: s.gameType, roomId: s.roomId });
          $("serversModal").classList.add("hidden");
        } else {
          joinFromLobby(s.gameType, s.roomId);
        }
      };
      el.appendChild(row);
    }
  }
}

function renderHatShop() {
  const list = $("hatList");
  list.innerHTML = "";
  for (const h of state.hatsCatalog) {
    const unlocked = state.selfProfile.unlockedHats.includes(h.id);
    const equipped = state.selfProfile.hat === h.id;
    const row = document.createElement("div");
    row.className = "server-item";
    row.innerHTML = `
      <div>
        <strong>${h.name}</strong>
        <small>${unlocked ? "Unlocked" : `Cost: ${h.cost} coins`}</small>
      </div>
      <button class="primary-btn" ${equipped ? "disabled" : ""}>
        ${equipped ? "Equipped" : unlocked ? "Equip" : `Buy (${h.cost})`}
      </button>
    `;
    row.querySelector("button").onclick = () => {
      net.send({ type: "action", action: "buy_hat", hatId: h.id });
    };
    list.appendChild(row);
  }
}

function joinFromLobby(gameType = "city", roomId = null) {
  sfx.unlock();
  const name = $("inputName").value.trim().slice(0, 16) || "Builder";
  state.selfProfile.name = name;
  localStorage.setItem("blockcity_name", name);
  localStorage.setItem("blockcity_skin", state.selfProfile.skin);

  const base = getSelectedServerBase();
  if (!base || base.includes("appassets.androidplatform.net")) {
    showToast("Enter your public website or LAN server URL first!");
    return;
  }

  net.connect(base, {
    playerId: state.selfProfile.id,
    name: state.selfProfile.name,
    skin: state.selfProfile.skin,
    gameType,
    roomId,
  });
}

// ---------- UI Setup ----------
function initUi() {
  $("inputName").value = state.selfProfile.name;
  const savedBase = getSavedServerUrl();
  $("inputServerUrl").value = savedBase;

  if (!isPackagedApp()) {
    const dl = $("apkDownloadLink");
    dl.href = `${getSavedServerUrl()}/download`;
    dl.classList.remove("hidden");
    $("serverUrlWrap").classList.add("hidden");
  }

  const pal = $("skinPalette");
  for (const c of SKIN_COLORS) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "skin-dot" + (c === state.selfProfile.skin ? " active" : "");
    dot.style.background = c;
    dot.onclick = () => {
      state.selfProfile.skin = c;
      for (const ch of pal.children) ch.classList.remove("active");
      dot.classList.add("active");
    };
    pal.appendChild(dot);
  }

  const hb = $("hotbar");
  HOTBAR_BLOCKS.forEach((b, idx) => {
    const slot = document.createElement("div");
    slot.className = "slot" + (idx === 0 ? " active" : "");
    slot.style.background = b.color;
    slot.textContent = b.name.slice(0, 5);
    slot.onclick = () => selectHotbar(idx);
    hb.appendChild(slot);
  });

  $("btnRefreshServers").onclick = refreshLobbyDirectory;
  $("btnQuickJoin").onclick = () => joinFromLobby("city", null);

  $("btnServers").onclick = () => {
    net.send({ type: "list_servers" });
    $("serversModal").classList.remove("hidden");
  };
  $("btnCloseServers").onclick = () => $("serversModal").classList.add("hidden");
  $("btnCloseHats").onclick = () => $("hatModal").classList.add("hidden");

  $("btnCam").onclick = () => {
    state.thirdPerson = !state.thirdPerson;
    $("btnCam").textContent = state.thirdPerson ? "3rd" : "1st";
  };

  $("btnMute").onclick = () => {
    sfx.setMuted(!sfx.muted);
    $("btnMute").textContent = sfx.muted ? "🔇" : "🔊";
  };

  $("btnBackCity").onclick = () => {
    net.send({ type: "join_room", gameType: "city" });
  };

  $("btnStartRound").onclick = () => {
    net.send({ type: "action", action: "start_now" });
  };

  $("btnPromptAction").onclick = triggerContextPrompt;

  $("btnChatToggle").onclick = () => {
    const f = $("chatForm");
    f.classList.toggle("hidden");
    if (!f.classList.contains("hidden")) $("chatInput").focus();
  };

  $("chatForm").onsubmit = (e) => {
    e.preventDefault();
    const txt = $("chatInput").value.trim();
    if (txt) {
      net.send({ type: "chat", text: txt });
      $("chatInput").value = "";
    }
    $("chatForm").classList.add("hidden");
  };

  initControls();
  refreshLobbyDirectory();

  if ("serviceWorker" in navigator && !isPackagedApp()) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

function selectHotbar(idx) {
  state.selectedSlot = Math.max(0, Math.min(HOTBAR_BLOCKS.length - 1, idx));
  const slots = $("hotbar").children;
  for (let i = 0; i < slots.length; i++) {
    slots[i].classList.toggle("active", i === state.selectedSlot);
  }
}

function triggerContextPrompt() {
  if (!state.activePrompt) return;
  if (state.activePrompt.kind === "portal") {
    net.send({ type: "join_room", gameType: state.activePrompt.gameType });
  } else if (state.activePrompt.kind === "hat_shop") {
    renderHatShop();
    $("hatModal").classList.remove("hidden");
  }
}

function performPrimaryAction() {
  sfx.unlock();
  const gtype = state.room?.gameType || "city";
  if (gtype === "city") {
    if (state.activePrompt) triggerContextPrompt();
    return;
  }
  if (!state.alive) return;

  if (gtype === "bomb_tag") {
    net.send({ type: "action", action: "tag" });
    sfx.tick();
    return;
  }

  if (gtype === "sandbox" || gtype === "spleef") {
    let hit = state.lastTarget;
    if (!hit.hit && gtype === "spleef") {
      // Mobile assist: break the floor block right under player's feet/front if not aiming at a block
      const fx = Math.floor(state.pos.x - Math.sin(state.yaw) * 0.65);
      const fy = Math.floor(state.pos.y - 0.5);
      const fz = Math.floor(state.pos.z - Math.cos(state.yaw) * 0.65);
      if (world.isSolid(fx, fy, fz)) hit = { hit: true, x: fx, y: fy, z: fz };
    }
    if (hit.hit) {
      net.send({ type: "action", action: "set_block", x: hit.x, y: hit.y, z: hit.z, blockId: BLOCKS.AIR });
      sfx.breakBlock();
    }
  }
}

function performPlaceAction() {
  sfx.unlock();
  if (state.room?.gameType !== "sandbox" || !state.alive) return;
  const hit = state.lastTarget;
  if (!hit.hit) return;
  const px = hit.x + hit.nx;
  const py = hit.y + hit.ny;
  const pz = hit.z + hit.nz;
  if (!world.inBounds(px, py, pz)) return;
  const chosen = HOTBAR_BLOCKS[state.selectedSlot]?.id || BLOCKS.PLANKS;
  net.send({ type: "action", action: "set_block", x: px, y: py, z: pz, blockId: chosen });
  sfx.placeBlock();
}

function initControls() {
  if ("ontouchstart" in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 920) {
    document.body.classList.add("touch-device");
  }
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") document.body.classList.add("touch-device");
    },
    { passive: true }
  );

  // Desktop keyboard
  window.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (e.code === "KeyC") {
      $("btnCam").click();
      return;
    }
    if (e.code === "KeyE") {
      if (state.room?.gameType === "sandbox") performPlaceAction();
      else triggerContextPrompt();
      return;
    }
    if (e.code === "Enter" && state.inGame) {
      $("btnChatToggle").click();
      return;
    }
    if (e.code.startsWith("Digit")) {
      const n = parseInt(e.code.replace("Digit", ""), 10);
      if (n >= 1 && n <= 9) selectHotbar(n - 1);
      if (n === 0) selectHotbar(9);
    }
    state.keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => state.keys.delete(e.code));

  // Mouse look & clicks on canvas
  canvas.addEventListener("mousedown", (e) => {
    if (!state.inGame) return;
    sfx.unlock();
    if (document.pointerLockElement !== canvas && !("ontouchstart" in window)) {
      canvas.requestPointerLock?.();
      return;
    }
    if (e.button === 0) performPrimaryAction();
    else if (e.button === 2) performPlaceAction();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas) {
      state.yaw -= e.movementX * 0.0026;
      state.pitch = Math.max(-1.25, Math.min(1.25, state.pitch - e.movementY * 0.0026));
    }
  });

  // Mobile Virtual Joystick
  const joyBase = $("joyBase");
  const joyStick = $("joyStick");
  const updateJoy = (clientX, clientY) => {
    const r = joyBase.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = r.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    state.joy.x = dx / maxR;
    state.joy.y = dy / maxR;
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  joyBase.addEventListener("pointerdown", (e) => {
    sfx.unlock();
    state.joy.pointerId = e.pointerId;
    joyBase.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  joyBase.addEventListener("pointermove", (e) => {
    if (e.pointerId === state.joy.pointerId) updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = (e) => {
    if (e.pointerId === state.joy.pointerId) {
      state.joy.pointerId = null;
      state.joy.x = 0;
      state.joy.y = 0;
      joyStick.style.transform = "translate(0px, 0px)";
    }
  };
  joyBase.addEventListener("pointerup", resetJoy);
  joyBase.addEventListener("pointercancel", resetJoy);

  // Mobile Right-Side Look Drag
  const lookPad = $("lookPad");
  lookPad.addEventListener("pointerdown", (e) => {
    sfx.unlock();
    state.look.pointerId = e.pointerId;
    state.look.lastX = e.clientX;
    state.look.lastY = e.clientY;
    lookPad.setPointerCapture(e.pointerId);
  });
  lookPad.addEventListener("pointermove", (e) => {
    if (e.pointerId !== state.look.pointerId) return;
    const dx = e.clientX - state.look.lastX;
    const dy = e.clientY - state.look.lastY;
    state.look.lastX = e.clientX;
    state.look.lastY = e.clientY;
    state.yaw -= dx * 0.0055;
    state.pitch = Math.max(-1.25, Math.min(1.25, state.pitch - dy * 0.005));
  });
  const endLook = (e) => {
    if (e.pointerId === state.look.pointerId) state.look.pointerId = null;
  };
  lookPad.addEventListener("pointerup", endLook);
  lookPad.addEventListener("pointercancel", endLook);

  // Touch Action Buttons
  $("btnJump").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sfx.unlock();
    state.wantJump = true;
  });
  $("btnJump").addEventListener("pointerup", () => (state.wantJump = false));
  $("btnJump").addEventListener("pointercancel", () => (state.wantJump = false));

  $("btnActionPrimary").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    performPrimaryAction();
  });
  $("btnActionPlace").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    performPlaceAction();
  });
}

function updateProximityPrompt() {
  if (state.room?.gameType !== "city") {
    state.activePrompt = null;
    $("promptBar").classList.add("hidden");
    return;
  }

  let found = null;
  for (const p of state.meta.portals || []) {
    const dist = Math.hypot(state.pos.x - (p.x + 0.5), state.pos.z - (p.z + 0.5));
    if (dist <= (p.radius || 2.6)) {
      found = {
        kind: "portal",
        gameType: p.gameType,
        title: p.name,
        sub: p.subtitle,
        btn: `Join ${p.name}`,
      };
      break;
    }
  }
  if (!found && state.meta.hatShop) {
    const hs = state.meta.hatShop;
    const dist = Math.hypot(state.pos.x - (hs.x + 0.5), state.pos.z - (hs.z + 0.5));
    if (dist <= (hs.radius || 2.4)) {
      found = {
        kind: "hat_shop",
        title: hs.name,
        sub: "Unlock & equip 3D hats with coins!",
        btn: "Open Hat Shop",
      };
    }
  }

  state.activePrompt = found;
  if (found) {
    $("promptTitle").textContent = found.title;
    $("promptSub").textContent = found.sub;
    $("btnPromptAction").textContent = found.btn;
    $("promptBar").classList.remove("hidden");
  } else {
    $("promptBar").classList.add("hidden");
  }
}

function syncProjectedLabels(nowMs) {
  const layer = $("worldLabelsLayer");
  const activeKeys = new Set();

  const placeLabel = (key, wx, wy, wz, html, cls = "world-label", borderColor = null) => {
    const pt = renderer.projectToScreen(wx, wy, wz);
    if (!pt || pt.depth > 48) return;
    activeKeys.add(key);
    let el = state.labels.get(key);
    if (!el) {
      el = document.createElement("div");
      layer.appendChild(el);
      state.labels.set(key, el);
    }
    el.className = cls;
    el.style.borderColor = borderColor || "";
    el.style.left = `${pt.x.toFixed(1)}px`;
    el.style.top = `${pt.y.toFixed(1)}px`;
    if (el.innerHTML !== html) el.innerHTML = html;
  };

  if (state.room?.gameType === "city") {
    for (const p of state.meta.portals || []) {
      placeLabel(
        `portal_${p.id}`,
        p.x + 0.5,
        p.y + 2.8,
        p.z + 0.5,
        `<div>${p.name}</div><small style="color:${p.color}">${p.subtitle}</small>`,
        "world-label portal",
        p.color
      );
    }
    if (state.meta.hatShop) {
      const hs = state.meta.hatShop;
      placeLabel(
        "hat_shop",
        hs.x + 0.5,
        hs.y + 3.0,
        hs.z + 0.5,
        `<div>Voxel Hat Shop</div><small style="color:#facc15">Spend Coins</small>`,
        "world-label portal",
        "#facc15"
      );
    }
  }

  for (const r of state.remotes.values()) {
    if (!r.alive) continue;
    const chat = state.chatsByPlayer.get(r.id);
    const bubble = chat && chat.until > nowMs ? `<span class="chat-bubble">${chat.text}</span>` : "";
    const tnt = state.bombHolderId === r.id ? ` <span style="color:#ef4444">[TNT]</span>` : "";
    placeLabel(`pl_${r.id}`, r.x, r.y + 2.25, r.z, `${bubble}${r.name}${tnt}`);
  }

  for (const [k, el] of state.labels.entries()) {
    if (!activeKeys.has(k)) {
      el.remove();
      state.labels.delete(k);
    }
  }
}

let lastFrame = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrame) / 1000));
  lastFrame = nowMs;

  if (!state.inGame) return;

  // 1. Gather movement input
  let fwd = -state.joy.y;
  let right = state.joy.x;
  if (state.keys.has("KeyW") || state.keys.has("ArrowUp")) fwd += 1;
  if (state.keys.has("KeyS") || state.keys.has("ArrowDown")) fwd -= 1;
  if (state.keys.has("KeyD") || state.keys.has("ArrowRight")) right += 1;
  if (state.keys.has("KeyA") || state.keys.has("ArrowLeft")) right -= 1;
  const len = Math.hypot(fwd, right);
  if (len > 1) {
    fwd /= len;
    right /= len;
  }

  const fx = -Math.sin(state.yaw);
  const fz = -Math.cos(state.yaw);
  const rx = Math.cos(state.yaw);
  const rz = -Math.sin(state.yaw);
  const wishX = fx * fwd + rx * right;
  const wishZ = fz * fwd + rz * right;
  const jump = state.wantJump || state.keys.has("Space");

  if (state.alive) {
    const wasOnGround = state.pos.onGround;
    stepPlayerPhysics(world, state.pos, state.vel, wishX, wishZ, jump, dt);
    if (jump && wasOnGround && !state.pos.onGround) sfx.jump();

    // Prevent falling off City/Sandbox world bounds
    if (state.pos.y < -4 && (state.room?.gameType === "city" || state.room?.gameType === "sandbox")) {
      const sp = state.meta.spawn || [24.5, 3.1, 28.5];
      state.pos = { x: sp[0], y: sp[1], z: sp[2], onGround: false };
      state.vel = { x: 0, y: 0, z: 0 };
    }
  }

  const moveSpd = Math.hypot(state.vel.x, state.vel.z);
  state.walkPhase += moveSpd * dt * 2.1;

  // 2. Smoothly interpolate remote players
  for (const r of state.remotes.values()) {
    const lerp = Math.min(1, dt * 14);
    r.x += (r.tx - r.x) * lerp;
    r.y += (r.ty - r.y) * lerp;
    r.z += (r.tz - r.z) * lerp;
    let dyaw = r.tyaw - r.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    r.yaw += dyaw * lerp;
    r.walkPhase += (r.spd || 0) * dt * 2.1;
  }

  // 3. Camera setup (1st or 3rd person with collision pull-in)
  const dirX = -Math.sin(state.yaw) * Math.cos(state.pitch);
  const dirY = Math.sin(state.pitch);
  const dirZ = -Math.cos(state.yaw) * Math.cos(state.pitch);
  let camEye;
  let camTarget;
  if (!state.thirdPerson || !state.alive) {
    const yOff = state.alive ? 1.52 : 7.5;
    camEye = [state.pos.x, state.pos.y + yOff, state.pos.z];
    camTarget = [camEye[0] + dirX, camEye[1] + dirY, camEye[2] + dirZ];
  } else {
    const pivot = [state.pos.x, state.pos.y + 1.52, state.pos.z];
    let dist = 4.2;
    for (let d = 0.5; d <= 4.2; d += 0.35) {
      const tx = pivot[0] - dirX * d;
      const ty = pivot[1] - dirY * d;
      const tz = pivot[2] - dirZ * d;
      if (world.isSolid(Math.floor(tx), Math.floor(ty), Math.floor(tz))) {
        dist = Math.max(0.7, d - 0.35);
        break;
      }
    }
    camEye = [pivot[0] - dirX * dist, pivot[1] - dirY * dist, pivot[2] - dirZ * dist];
    camTarget = [pivot[0] + dirX * 4, pivot[1] + dirY * 4, pivot[2] + dirZ * 4];
  }

  // 4. Raycast aimed voxel block
  if (state.meta.canBreak || state.meta.canPlace) {
    const hit = raycastVoxel(world, camEye[0], camEye[1], camEye[2], dirX, dirY, dirZ, 9.0);
    if (hit.hit) {
      const pdist = Math.hypot(hit.x + 0.5 - state.pos.x, hit.y + 0.5 - (state.pos.y + 1.0), hit.z + 0.5 - state.pos.z);
      state.lastTarget = pdist <= 6.2 ? hit : { hit: false };
    } else {
      state.lastTarget = { hit: false };
    }
  } else {
    state.lastTarget = { hit: false };
  }

  // 5. Render 3D scene & projected labels
  const avatars = [];
  if (state.thirdPerson && state.alive) {
    avatars.push({
      x: state.pos.x,
      y: state.pos.y,
      z: state.pos.z,
      yaw: state.yaw,
      speed: moveSpd,
      walkPhase: state.walkPhase,
      skin: state.selfProfile.skin,
      hat: state.selfProfile.hat,
      alive: true,
      hasBomb: state.bombHolderId === state.selfProfile.id,
    });
  }
  for (const r of state.remotes.values()) {
    avatars.push({
      ...r,
      speed: r.spd || 0,
      hasBomb: state.bombHolderId === r.id,
    });
  }

  renderer.render(
    world,
    { eye: camEye, target: camTarget },
    avatars,
    state.meta.portals,
    state.lastTarget,
    nowMs / 1000
  );
  syncProjectedLabels(nowMs);
  updateProximityPrompt();

  // 6. Send movement snapshot at ~18 Hz
  if (net.connected && nowMs - state.lastMoveSent > 55) {
    state.lastMoveSent = nowMs;
    net.send({
      type: "move",
      x: state.pos.x,
      y: state.pos.y,
      z: state.pos.z,
      yaw: state.yaw,
      spd: moveSpd,
    });
  }
}

initUi();
requestAnimationFrame(frame);
