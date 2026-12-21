/**
 * Networking & Server Directory client for Web + Android APK.
 *
 * BEFORE BUILDING THE ANDROID APK:
 * Set DEFAULT_PUBLIC_SERVER_URL below to your public website URL, e.g.:
 *   export const DEFAULT_PUBLIC_SERVER_URL = "https://yourwebsite.com";
 * When left empty, browsers use the site they loaded from, and APKs prompt once for a server URL.
 */
export const DEFAULT_PUBLIC_SERVER_URL = "";
export const CLIENT_APP_VERSION = "1.0.0";

const STORAGE_SERVER_KEY = "blockcity_server_url";

export function isPackagedApp() {
  return (
    Boolean(window.BlockCityAndroid) ||
    window.location.hostname === "appassets.androidplatform.net" ||
    window.location.protocol === "capacitor:" ||
    window.location.protocol === "file:"
  );
}

export function normalizeServerUrl(raw) {
  let s = (raw || "").trim();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) {
    const isLocal = /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.)/.test(s);
    s = (isLocal ? "http://" : "https://") + s;
  }
  return s.replace(/\/+$/, "");
}

export function detectMountPrefix() {
  if (isPackagedApp()) return "";
  return window.location.pathname.startsWith("/arcade") ? "/arcade" : "";
}

export function getSavedServerUrl() {
  if (!isPackagedApp()) {
    return window.location.origin + detectMountPrefix();
  }
  const saved = localStorage.getItem(STORAGE_SERVER_KEY) || "";
  if (saved) return normalizeServerUrl(saved);
  if (DEFAULT_PUBLIC_SERVER_URL) return normalizeServerUrl(DEFAULT_PUBLIC_SERVER_URL);
  return "";
}

export function saveServerUrl(url) {
  const clean = normalizeServerUrl(url);
  if (clean) localStorage.setItem(STORAGE_SERVER_KEY, clean);
  else localStorage.removeItem(STORAGE_SERVER_KEY);
  return clean;
}

export function toWebSocketUrl(httpBase) {
  const base = normalizeServerUrl(httpBase || window.location.origin);
  return base.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:") + "/ws";
}

export class GameNet {
  constructor(onMessage, onStatus) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.ws = null;
    this.serverBase = getSavedServerUrl();
    this.connected = false;
    this.pingMs = 0;
    this._pingTimer = null;
    this._lastHello = null;
    this._manualClose = false;
  }

  async fetchDirectory(baseUrl) {
    const base = normalizeServerUrl(baseUrl || this.serverBase || window.location.origin);
    const res = await fetch(`${base}/api/servers`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    return res.json();
  }

  async checkVersion(baseUrl) {
    try {
      const base = normalizeServerUrl(baseUrl || this.serverBase || window.location.origin);
      const res = await fetch(`${base}/api/app-version`, { cache: "no-store" });
      if (!res.ok) return null;
      return res.json();
    } catch (_) {
      return null;
    }
  }

  connect(serverBase, helloPayload) {
    this._manualClose = false;
    this.serverBase = normalizeServerUrl(serverBase || this.serverBase || window.location.origin);
    this._lastHello = helloPayload;
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
    }

    const wsUrl = toWebSocketUrl(this.serverBase);
    this.onStatus("connecting", `Connecting to ${this.serverBase}...`);
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.onStatus("connected", "Connected");
      if (this._lastHello) {
        this.send({ type: "hello", ...this._lastHello });
      }
      clearInterval(this._pingTimer);
      this._pingTimer = setInterval(() => {
        if (this.connected) this.send({ type: "ping", t: performance.now() });
      }, 3000);
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "pong") {
          this.pingMs = Math.max(1, Math.round(performance.now() - Number(msg.t || 0)));
          this.onStatus("ping", this.pingMs);
          return;
        }
        this.onMessage(msg);
      } catch (_) {}
    };

    ws.onerror = () => {
      this.onStatus("error", "Could not reach game server.");
    };

    ws.onclose = () => {
      this.connected = false;
      clearInterval(this._pingTimer);
      if (!this._manualClose) {
        this.onStatus("disconnected", "Disconnected from server");
      }
    };
  }

  disconnect() {
    this._manualClose = true;
    clearInterval(this._pingTimer);
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
    this.connected = false;
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }
}
