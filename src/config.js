import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, "..");

function loadDotEnv(filePath) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch {
    return;
  }
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key || process.env[key] !== undefined) continue;
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

loadDotEnv(path.join(ROOT_DIR, ".env"));

const envStr = (k, fallback = "") => {
  const v = process.env[k];
  return v !== undefined && v.trim() !== "" ? v.trim() : fallback;
};

const envInt = (k, fallback) => {
  const n = Number.parseInt(envStr(k, ""), 10);
  return Number.isFinite(n) ? n : fallback;
};

const envBool = (k, fallback) => {
  const v = envStr(k, "").toLowerCase();
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return fallback;
};

const envList = (k, fallback = []) => {
  const v = envStr(k, "");
  if (!v) return fallback;
  return v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
};

function resolvePath(p) {
  if (!p) return "";
  if (p.startsWith("~/")) {
    return path.join(process.env.HOME || "", p.slice(2));
  }
  return path.isAbsolute(p) ? p : path.resolve(ROOT_DIR, p);
}

function autoProviders() {
  const explicit = envList("PROVIDERS", []);
  if (explicit.length > 0 && !(explicit.length === 1 && explicit[0] === "auto")) {
    return explicit.map((p) => p.toLowerCase());
  }
  const detected = [];
  if (envStr("MUSIC_LAN_URL")) detected.push("music-lan");
  if (envStr("CUSTOM_ENDPOINT_URL")) detected.push("custom");
  detected.push("local");
  if (envStr("DISCORD_USER_ID")) detected.push("lanyard");
  if (envStr("LASTFM_API_KEY") && envStr("LASTFM_USERNAME")) detected.push("lastfm");
  if (
    envStr("SPOTIFY_CLIENT_ID") &&
    envStr("SPOTIFY_CLIENT_SECRET") &&
    envStr("SPOTIFY_REFRESH_TOKEN")
  ) {
    detected.push("spotify");
  }
  return detected;
}

export const config = {
  port: envInt("PORT", 3002),
  host: envStr("HOST", "0.0.0.0"),
  providers: autoProviders(),

  defaultStyle: envStr("DEFAULT_STYLE", "classic").toLowerCase(),
  defaultAccent: envStr("DEFAULT_ACCENT", "1ed760").replace(/^#/, ""),
  defaultAnimate: envBool("DEFAULT_ANIMATE", true),
  defaultShowSource: envBool("DEFAULT_SHOW_SOURCE", true),
  defaultShowProgress: envBool("DEFAULT_SHOW_PROGRESS", true),

  stateFile: resolvePath(envStr("STATE_FILE", "./data/last-played.json")),
  seedStateFile: resolvePath(envStr("SEED_STATE_FILE", "")),
  pollIntervalMs: Math.max(3000, envInt("POLL_INTERVAL_MS", 15000)),
  liveCacheMs: Math.max(1000, envInt("LIVE_CACHE_MS", 4000)),

  lanyard: {
    discordUserId: envStr("DISCORD_USER_ID"),
    apiBase: envStr("LANYARD_API_BASE", "https://api.lanyard.rest").replace(/\/+$/, ""),
    includeListeningRpc: envBool("LANYARD_INCLUDE_LISTENING_RPC", true),
    ignoreApps: envList("LANYARD_IGNORE_APPS", []).map((s) => s.toLowerCase()),
  },

  local: {
    mprisPlayers: envList("MPRIS_PLAYERS", [
      "spotify",
      "spotifyd",
      "ncspot",
      "mpd",
      "vlc",
      "rhythmbox",
      "elisa",
      "amberol",
      "strawberry",
      "clementine",
      "audacious",
      "cmus",
      "tidal-hifi",
      "youtube-music",
      "feishin",
      "supersonic",
    ]).map((s) => s.toLowerCase()),
    mprisIgnorePlayers: envList("MPRIS_IGNORE_PLAYERS", [
      "firefox",
      "zen",
      "chromium",
      "chrome",
      "brave",
      "edge",
      "opera",
      "vivaldi",
    ]).map((s) => s.toLowerCase()),
    usePausedFallback: envBool("LOCAL_USE_PAUSED_FALLBACK", true),
  },

  musicLan: {
    url: envStr("MUSIC_LAN_URL").replace(/\/+$/, ""),
  },

  custom: {
    url: envStr("CUSTOM_ENDPOINT_URL"),
  },

  lastfm: {
    apiKey: envStr("LASTFM_API_KEY"),
    username: envStr("LASTFM_USERNAME"),
  },

  spotify: {
    clientId: envStr("SPOTIFY_CLIENT_ID"),
    clientSecret: envStr("SPOTIFY_CLIENT_SECRET"),
    refreshToken: envStr("SPOTIFY_REFRESH_TOKEN"),
  },

  camo: {
    purgeUrls: envList("CAMO_PURGE_URLS", []),
    discoverRepo: envStr("CAMO_DISCOVER_REPO"),
    discoverMatch: envStr("CAMO_DISCOVER_MATCH", "nowplaying"),
  },
};
