import { config } from "../config.js";

const UA = "ReadMe-RPCs/3.0 (+https://github.com/OMetaVR/ReadMe-RPCs)";
const LASTFM_DEFAULT_PLACEHOLDER = "2a96cbd8b46e442fc41c2b86b821562f";

export async function fetchLastFm() {
  const { apiKey, username } = config.lastfm;
  if (!apiKey || !username) return null;

  const url =
    `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks` +
    `&user=${encodeURIComponent(username)}` +
    `&api_key=${encodeURIComponent(apiKey)}` +
    `&format=json&limit=1`;

  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return null;

  const data = await res.json();
  const tracks = data?.recenttracks?.track;
  const t = Array.isArray(tracks) ? tracks[0] : tracks;
  if (!t || !t.name) return null;

  const playing = t["@attr"]?.nowplaying === "true";
  const images = Array.isArray(t.image) ? t.image : [];
  const artObj =
    images.find((i) => i.size === "extralarge") ||
    images.find((i) => i.size === "large") ||
    images[images.length - 1];
  const rawArt = artObj?.["#text"] || "";
  const art = rawArt && !rawArt.includes(LASTFM_DEFAULT_PLACEHOLDER) ? rawArt : null;

  const playedAt = t.date?.uts
    ? new Date(Number(t.date.uts) * 1000).toISOString()
    : new Date().toISOString();

  return {
    title: t.name,
    artist: t.artist?.["#text"] || t.artist?.name || "Unknown Artist",
    album: t.album?.["#text"] || "",
    art,
    url: t.url || null,
    durationMs: 0,
    positionMs: 0,
    playing,
    source: "Last.fm",
    sourceId: "lastfm",
    provider: "lastfm",
    playedAt,
  };
}
