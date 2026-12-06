import { config } from "../config.js";

const UA = "ReadMe-RPCs/3.0 (+https://github.com/OMetaVR/ReadMe-RPCs)";

export async function fetchMusicLan() {
  const base = config.musicLan.url;
  if (!base) return null;

  const res = await fetch(`${base}/api/now-playing`, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(2500),
  });
  if (!res.ok) return null;

  const d = await res.json();
  if (!d?.active || !d.title) return null;

  const playing = Boolean(d.playing);
  const artists = Array.isArray(d.artists) ? d.artists.join(", ") : String(d.artists || d.artist || "");
  const durSec = Number(d.duration || 0);
  let posSec = Number(d.position || 0);
  if (playing && d.updated_at) {
    const elapsed = Math.max(0, Date.now() / 1000 - Number(d.updated_at));
    posSec = Math.min(durSec || Infinity, posSec + elapsed);
  }

  const art = d.album_id ? `${base}/api/albums/${encodeURIComponent(d.album_id)}/cover.jpg?s=300` : null;
  const source = d.client === "ipod" ? "iPod" : "music.lan";

  return {
    title: String(d.title),
    artist: artists || "Unknown Artist",
    album: String(d.album || ""),
    art,
    url: d.spotify_url || null,
    durationMs: Math.round(durSec * 1000),
    positionMs: playing ? Math.round(posSec * 1000) : 0,
    playing,
    source,
    sourceId: "music-lan",
    provider: "music-lan",
    playedAt: new Date().toISOString(),
  };
}

export async function fetchCustomEndpoint() {
  const url = config.custom.url;
  if (!url) return null;

  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) return null;

  const d = await res.json();
  const title = d?.title || d?.song || d?.name;
  if (!title) return null;

  const playing = Boolean(d.playing ?? d.is_playing ?? d.active);
  const durationMs = Number(d.durationMs ?? d.duration_ms ?? (d.duration ? d.duration * 1000 : 0)) || 0;
  const positionMs = Number(d.positionMs ?? d.progress_ms ?? d.progress ?? (d.position ? d.position * 1000 : 0)) || 0;

  return {
    title: String(title),
    artist: String(d.artist || (Array.isArray(d.artists) ? d.artists.join(", ") : "Unknown Artist")),
    album: String(d.album || ""),
    art: d.art || d.cover || d.album_art_url || null,
    url: d.url || null,
    durationMs,
    positionMs: playing ? positionMs : 0,
    playing,
    source: String(d.source || "Now Playing"),
    sourceId: String(d.sourceId || "local"),
    provider: "custom",
    playedAt: d.playedAt || new Date().toISOString(),
  };
}
