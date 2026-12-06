import { config } from "../config.js";
import { normalizeDiscordAssetUrl } from "../art.js";

const UA = "ReadMe-RPCs/3.0 (+https://github.com/OMetaVR/ReadMe-RPCs)";

function toMs(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Some Discord RPC clients send Unix seconds instead of milliseconds
  return n < 1e12 ? n * 1000 : n;
}

function parseSpotify(sp) {
  const start = toMs(sp.timestamps?.start);
  const end = toMs(sp.timestamps?.end);
  const durationMs = start && end && end > start ? end - start : 0;
  const positionMs = start ? Math.max(0, Math.min(durationMs || Infinity, Date.now() - start)) : 0;
  return {
    title: sp.song || "Unknown Track",
    artist: (sp.artist || "Unknown Artist").replace(/;\s*/g, ", "),
    album: sp.album || "",
    art: sp.album_art_url || null,
    url: sp.track_id ? `https://open.spotify.com/track/${sp.track_id}` : null,
    durationMs,
    positionMs,
    playing: true,
    source: "Spotify",
    sourceId: "spotify",
    provider: "lanyard",
    playedAt: new Date().toISOString(),
  };
}

function parseListeningActivity(act) {
  const start = toMs(act.timestamps?.start);
  const end = toMs(act.timestamps?.end);
  const durationMs = start && end && end > start ? end - start : 0;
  const positionMs = start ? Math.max(0, Math.min(durationMs || Infinity, Date.now() - start)) : 0;
  const appName = act.name || "Discord";
  const lower = appName.toLowerCase();
  const sourceId = lower.includes("spotify")
    ? "spotify"
    : lower.includes("music.lan") || lower.includes("ipod")
      ? "music-lan"
      : lower.includes("apple")
        ? "apple"
        : lower.includes("youtube")
          ? "youtube"
          : "discord";

  const art = normalizeDiscordAssetUrl(act.assets?.large_image, act.application_id);
  return {
    title: act.details || appName,
    artist: (act.state || "").replace(/;\s*/g, ", ") || appName,
    album: act.assets?.large_text || "",
    art,
    applicationId: act.application_id || "",
    url: null,
    durationMs,
    positionMs,
    playing: true,
    source: appName,
    sourceId,
    provider: "lanyard",
    playedAt: new Date().toISOString(),
  };
}

export async function fetchLanyard() {
  const id = config.lanyard.discordUserId;
  if (!id) return null;

  const res = await fetch(`${config.lanyard.apiBase}/v1/users/${encodeURIComponent(id)}`, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return null;

  const body = await res.json();
  if (!body?.success || !body.data) return null;

  const data = body.data;
  if (data.listening_to_spotify && data.spotify) {
    return parseSpotify(data.spotify);
  }

  if (config.lanyard.includeListeningRpc && Array.isArray(data.activities)) {
    const ignored = new Set(config.lanyard.ignoreApps);
    const listening = data.activities.find(
      (a) =>
        a &&
        a.type === 2 &&
        a.id !== "spotify:1" &&
        a.details &&
        !ignored.has((a.name || "").toLowerCase())
    );
    if (listening) {
      return parseListeningActivity(listening);
    }
  }

  return null;
}
