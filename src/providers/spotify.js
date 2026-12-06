import { config } from "../config.js";

const UA = "ReadMe-RPCs/3.0 (+https://github.com/OMetaVR/ReadMe-RPCs)";

let tokenCache = { token: null, expiresAt: 0 };

async function getAccessToken() {
  const { clientId, clientSecret, refreshToken } = config.spotify;
  if (!clientId || !clientSecret || !refreshToken) return null;

  if (tokenCache.token && Date.now() < tokenCache.expiresAt - 60_000) {
    return tokenCache.token;
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
      "user-agent": UA,
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    signal: AbortSignal.timeout(4500),
  });

  if (!res.ok) return null;
  const data = await res.json();
  if (!data?.access_token) return null;

  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  };
  return tokenCache.token;
}

function mapSpotifyItem(item, playing, progressMs = 0, playedAt = null) {
  const images = item?.album?.images || [];
  const art = (images.find((i) => i.width >= 200 && i.width <= 400) || images[0])?.url || null;
  return {
    title: item.name || "Unknown Track",
    artist: (item.artists || []).map((a) => a.name).join(", ") || "Unknown Artist",
    album: item.album?.name || "",
    art,
    url: item.external_urls?.spotify || null,
    durationMs: Number(item.duration_ms) || 0,
    positionMs: playing ? Number(progressMs) || 0 : 0,
    playing,
    source: "Spotify",
    sourceId: "spotify",
    provider: "spotify",
    playedAt: playedAt || new Date().toISOString(),
  };
}

export async function fetchSpotifyApi() {
  const token = await getAccessToken();
  if (!token) return null;

  const headers = { authorization: `Bearer ${token}`, "user-agent": UA };

  const curRes = await fetch("https://api.spotify.com/v1/me/player/currently-playing", {
    headers,
    signal: AbortSignal.timeout(4500),
  });
  if (curRes.status === 200) {
    const cur = await curRes.json();
    if (cur?.item) {
      return mapSpotifyItem(cur.item, Boolean(cur.is_playing), cur.progress_ms || 0);
    }
  }

  const recRes = await fetch("https://api.spotify.com/v1/me/player/recently-played?limit=1", {
    headers,
    signal: AbortSignal.timeout(4500),
  });
  if (recRes.ok) {
    const rec = await recRes.json();
    const first = rec?.items?.[0];
    if (first?.track) {
      return mapSpotifyItem(first.track, false, 0, first.played_at);
    }
  }

  return null;
}
