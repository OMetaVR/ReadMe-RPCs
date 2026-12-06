import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";

const UA = "ReadMe-RPCs/3.0 (+https://github.com/OMetaVR/ReadMe-RPCs)";

function normalizeSavedTrack(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = raw.title || raw.song;
  if (!title) return null;
  return {
    title: String(title),
    artist: String(raw.artist || "Unknown Artist"),
    album: String(raw.album || ""),
    art: raw.art || null,
    url: raw.url || null,
    durationMs: Number(raw.durationMs ?? raw.duration ?? 0) || 0,
    positionMs: 0,
    playing: false,
    source: raw.source || "Spotify",
    sourceId: raw.sourceId || "spotify",
    provider: raw.provider || "saved",
    playedAt: raw.playedAt || new Date().toISOString(),
  };
}

export class PlaybackState {
  constructor() {
    this.lastPlayed = null;
    this.lastTrackSignature = null;
    this.lastPurgeAt = 0;
    this.discoveredCamoUrls = new Set();
    this.lastCamoDiscoverAt = 0;
  }

  async init() {
    const loaded = await this._readFile(config.stateFile);
    if (loaded) {
      this.lastPlayed = loaded;
      return;
    }
    if (config.seedStateFile) {
      const seeded = await this._readFile(config.seedStateFile);
      if (seeded) {
        this.lastPlayed = seeded;
        await this._writeFile(seeded);
      }
    }
  }

  async _readFile(filePath) {
    try {
      const text = await fs.readFile(filePath, "utf8");
      return normalizeSavedTrack(JSON.parse(text));
    } catch {
      return null;
    }
  }

  async _writeFile(track) {
    if (!config.stateFile) return;
    try {
      const dir = path.dirname(config.stateFile);
      await fs.mkdir(dir, { recursive: true });
      const tmp = `${config.stateFile}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(track, null, 2), "utf8");
      await fs.rename(tmp, config.stateFile);
    } catch (err) {
      console.warn(`[state] failed to save ${config.stateFile}:`, err.message);
    }
  }

  async record(track) {
    if (!track || !track.title) return;

    const sig = `${track.playing ? "1" : "0"}|${track.title}|${track.artist}|${track.sourceId || ""}`;
    const trackChanged = this.lastTrackSignature !== null && this.lastTrackSignature !== sig;
    this.lastTrackSignature = sig;

    const shouldPersist =
      track.playing ||
      !this.lastPlayed ||
      track.title !== this.lastPlayed.title ||
      track.artist !== this.lastPlayed.artist;

    if (shouldPersist) {
      const saved = {
        title: track.title,
        artist: track.artist,
        album: track.album || "",
        art: track.art || null,
        url: track.url || null,
        durationMs: track.durationMs || 0,
        positionMs: 0,
        playing: false,
        source: track.source || "Spotify",
        sourceId: track.sourceId || "spotify",
        provider: track.provider || "saved",
        playedAt: track.playedAt || new Date().toISOString(),
      };
      // Only overwrite persisted last-played when live, or if we had nothing yet
      if (track.playing || !this.lastPlayed) {
        this.lastPlayed = saved;
        await this._writeFile(saved);
      }
    }

    if (trackChanged) {
      this.purgeCamoCaches().catch(() => {});
    }
  }

  async _discoverCamoUrls() {
    if (!config.camo.discoverRepo) return;
    // Re-discover at most once every 30 minutes
    if (Date.now() - this.lastCamoDiscoverAt < 30 * 60 * 1000 && this.discoveredCamoUrls.size > 0) {
      return;
    }
    this.lastCamoDiscoverAt = Date.now();
    try {
      const [owner, repo] = config.camo.discoverRepo.split("/");
      const pageUrl =
        owner && repo && owner.toLowerCase() === repo.toLowerCase()
          ? `https://github.com/${owner}`
          : `https://github.com/${config.camo.discoverRepo}`;
      const res = await fetch(pageUrl, {
        headers: { "user-agent": UA, accept: "text/html" },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return;
      const html = await res.text();
      const re = /https:\/\/camo\.githubusercontent\.com\/[a-f0-9]+\/([a-f0-9]+)/gi;
      let m;
      const needle = config.camo.discoverMatch.toLowerCase();
      while ((m = re.exec(html)) !== null) {
        const full = m[0];
        const hex = m[1];
        try {
          const decoded = Buffer.from(hex, "hex").toString("utf8").toLowerCase();
          if (!needle || decoded.includes(needle)) {
            this.discoveredCamoUrls.add(full);
          }
        } catch {
          // ignore malformed hex
        }
      }
    } catch {
      // non-fatal
    }
  }

  async purgeCamoCaches() {
    if (config.camo.purgeUrls.length === 0 && !config.camo.discoverRepo) return;
    if (Date.now() - this.lastPurgeAt < 5000) return;
    this.lastPurgeAt = Date.now();

    await this._discoverCamoUrls();
    const targets = new Set([...config.camo.purgeUrls, ...this.discoveredCamoUrls]);
    await Promise.all(
      [...targets].map(async (url) => {
        try {
          await fetch(url, {
            method: "PURGE",
            headers: { "user-agent": UA },
            signal: AbortSignal.timeout(4000),
          });
        } catch {
          // ignore
        }
      })
    );
  }
}
