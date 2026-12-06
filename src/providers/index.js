import { config } from "../config.js";
import { fetchLanyard } from "./lanyard.js";
import { fetchLocal } from "./local.js";
import { fetchMusicLan, fetchCustomEndpoint } from "./music-lan.js";
import { fetchLastFm } from "./lastfm.js";
import { fetchSpotifyApi } from "./spotify.js";

const REGISTRY = {
  lanyard: fetchLanyard,
  local: fetchLocal,
  mpris: fetchLocal,
  "music-lan": fetchMusicLan,
  musiclan: fetchMusicLan,
  custom: fetchCustomEndpoint,
  lastfm: fetchLastFm,
  spotify: fetchSpotifyApi,
};

export function listConfiguredProviders() {
  return config.providers.filter((name) => Boolean(REGISTRY[name]));
}

export async function fetchCurrentTrack(state) {
  const names = listConfiguredProviders();
  const settled = await Promise.all(
    names.map(async (name) => {
      try {
        const track = await REGISTRY[name]();
        return { name, track };
      } catch (err) {
        console.warn(`[provider:${name}] error:`, err.message);
        return { name, track: null };
      }
    })
  );

  // 1. Prefer the highest-priority provider that is actively playing right now
  for (const { track } of settled) {
    if (track && track.playing) {
      await state.record(track);
      return track;
    }
  }

  // 2. Otherwise pick the highest-priority non-playing track (e.g. Last.fm recent, Spotify recent, or paused local)
  //    Compare against persisted lastPlayed so an older paused desktop track doesn't override a newer mobile/Lanyard play.
  const fallbackCandidate = settled.find((r) => r.track)?.track || null;

  if (state.lastPlayed && fallbackCandidate) {
    const savedTime = Date.parse(state.lastPlayed.playedAt || 0) || 0;
    const candTime = Date.parse(fallbackCandidate.playedAt || 0) || 0;
    // Local paused tracks report current time as playedAt, so only prefer them over saved if saved is older or same track
    const isFreshFromRemote = fallbackCandidate.provider === "lastfm" || fallbackCandidate.provider === "spotify";
    if (isFreshFromRemote && candTime >= savedTime) {
      await state.record(fallbackCandidate);
      return fallbackCandidate;
    }
    if (!isFreshFromRemote && savedTime > 0) {
      return { ...state.lastPlayed, playing: false };
    }
  }

  if (state.lastPlayed) {
    return { ...state.lastPlayed, playing: false };
  }

  if (fallbackCandidate) {
    await state.record(fallbackCandidate);
    return fallbackCandidate;
  }

  return null;
}
