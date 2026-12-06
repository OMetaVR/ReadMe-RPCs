import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";

const UA = "ReadMe-RPCs/3.0 (+https://github.com/OMetaVR/ReadMe-RPCs)";
const MAX_IMAGE_BYTES = 1_500_000;
const ART_CACHE_MAX = 64;
const ART_TTL_MS = 6 * 60 * 60 * 1000;
const LOOKUP_FAIL_TTL_MS = 30 * 60 * 1000;

const dataUriCache = new Map(); // key -> { uri, at }
const lookupCache = new Map(); // trackKey -> { url, at, failed }

function setLru(map, key, val, max = ART_CACHE_MAX) {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  if (map.size > max) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
  }
}

export function normalizeDiscordAssetUrl(raw, applicationId = "") {
  if (!raw || typeof raw !== "string") return null;
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:") || raw.startsWith("file://")) {
    return raw;
  }
  if (raw.startsWith("spotify:")) {
    return `https://i.scdn.co/image/${raw.slice("spotify:".length)}`;
  }
  if (raw.startsWith("mp:external/")) {
    const rest = raw.slice("mp:external/".length);
    const httpsIdx = rest.indexOf("/https/");
    if (httpsIdx !== -1) {
      return `https://${rest.slice(httpsIdx + "/https/".length)}`;
    }
    const httpIdx = rest.indexOf("/http/");
    if (httpIdx !== -1) {
      return `http://${rest.slice(httpIdx + "/http/".length)}`;
    }
    return `https://media.discordapp.net/external/${rest}`;
  }
  if (applicationId && /^[a-zA-Z0-9_-]+$/.test(raw)) {
    return `https://cdn.discordapp.com/app-assets/${applicationId}/${raw}.png`;
  }
  return null;
}

function sniffMime(buf, headerType = "") {
  const clean = (headerType || "").split(";")[0].trim().toLowerCase();
  if (clean.startsWith("image/") && clean !== "image/svg+xml") {
    return clean;
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (buf.length >= 6 && buf.subarray(0, 3).toString("ascii") === "GIF") {
    return "image/gif";
  }
  return null;
}

async function fetchBuffer(url, timeoutMs = 3500) {
  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "image/jpeg,image/png,image/webp,image/*;q=0.8" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  const contentLength = Number(res.headers.get("content-length") || 0);
  if (contentLength > MAX_IMAGE_BYTES) return null;
  const ab = await res.arrayBuffer();
  const buf = Buffer.from(ab);
  if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) return null;
  const mime = sniffMime(buf, res.headers.get("content-type") || "");
  if (!mime) return null;
  return { buf, mime };
}

async function fetchArtAsDataUri(rawUrl) {
  if (!rawUrl) return null;
  if (rawUrl.startsWith("data:image/")) return rawUrl;

  const cached = dataUriCache.get(rawUrl);
  if (cached && Date.now() - cached.at < ART_TTL_MS) {
    return cached.uri;
  }

  let result = null;

  try {
    if (rawUrl.startsWith("file://")) {
      const filePath = fileURLToPath(rawUrl);
      const stat = await fs.stat(filePath);
      if (stat.isFile() && stat.size > 0 && stat.size <= MAX_IMAGE_BYTES) {
        const buf = await fs.readFile(filePath);
        const mime = sniffMime(buf);
        if (mime) result = { buf, mime };
      }
    } else if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      // Prefer Spotify's 300px cover over 640px to keep inline SVG lightweight & fast for Camo
      if (rawUrl.includes("i.scdn.co/image/ab67616d0000b273")) {
        const mediumUrl = rawUrl.replace("ab67616d0000b273", "ab67616d00001e02");
        result = await fetchBuffer(mediumUrl, 2500).catch(() => null);
      }
      if (!result) {
        result = await fetchBuffer(rawUrl, 3500).catch(() => null);
      }
    }
  } catch {
    result = null;
  }

  if (!result) return null;
  const uri = `data:${result.mime};base64,${result.buf.toString("base64")}`;
  setLru(dataUriCache, rawUrl, { uri, at: Date.now() });
  return uri;
}

async function lookupCoverUrl(artist, title) {
  const key = `${(artist || "").toLowerCase().trim()}::${(title || "").toLowerCase().trim()}`;
  if (!title) return null;

  const hit = lookupCache.get(key);
  if (hit) {
    const ttl = hit.failed ? LOOKUP_FAIL_TTL_MS : ART_TTL_MS;
    if (Date.now() - hit.at < ttl) return hit.url;
  }

  const query = [artist, title].filter(Boolean).join(" ").trim();
  let found = null;

  // 1. Deezer public search
  try {
    const u = `https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&limit=3`;
    const res = await fetch(u, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data = await res.json();
      const first = (data?.data || [])[0];
      const cover = first?.album?.cover_medium || first?.album?.cover_big;
      if (cover && !cover.includes("default")) found = cover;
    }
  } catch {
    // fallback below
  }

  // 2. iTunes public search
  if (!found) {
    try {
      const u = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=3`;
      const res = await fetch(u, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const data = await res.json();
        const first = (data?.results || [])[0];
        const cover = first?.artworkUrl100 || first?.artworkUrl60;
        if (cover) found = cover.replace(/\d+x\d+bb/, "300x300bb");
      }
    } catch {
      // ignore
    }
  }

  setLru(lookupCache, key, { url: found, at: Date.now(), failed: !found });
  return found;
}

export async function resolveTrackArt(track) {
  if (!track) return null;
  const normalized = normalizeDiscordAssetUrl(track.art, track.applicationId);
  if (normalized) {
    const uri = await fetchArtAsDataUri(normalized);
    if (uri) return uri;
  }
  if (track.title) {
    const fallbackUrl = await lookupCoverUrl(track.artist, track.title);
    if (fallbackUrl) {
      return await fetchArtAsDataUri(fallbackUrl);
    }
  }
  return null;
}
