import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { config, ROOT_DIR } from "../config.js";

const execFileAsync = promisify(execFile);

function playerBaseName(name) {
  return String(name || "")
    .toLowerCase()
    .split(".")[0];
}

function isAllowedPlayer(name) {
  const base = playerBaseName(name);
  if (!base) return false;
  if (config.local.mprisPlayers.length > 0) {
    return config.local.mprisPlayers.some((p) => base === p || name.toLowerCase().startsWith(p));
  }
  return !config.local.mprisIgnorePlayers.some((p) => base === p || name.toLowerCase().startsWith(p));
}

function prettySource(name) {
  const base = playerBaseName(name);
  const map = {
    spotify: "Spotify",
    spotifyd: "Spotify",
    ncspot: "Spotify",
    mpd: "MPD",
    vlc: "VLC",
    rhythmbox: "Rhythmbox",
    elisa: "Elisa",
    amberol: "Amberol",
    strawberry: "Strawberry",
    clementine: "Clementine",
    audacious: "Audacious",
    cmus: "cmus",
    "tidal-hifi": "Tidal",
    "youtube-music": "YouTube Music",
    feishin: "Feishin",
    supersonic: "Supersonic",
    music: "Apple Music",
  };
  return map[base] || name || "Local";
}

function sourceIdFor(name) {
  const base = playerBaseName(name);
  if (base.includes("spotify") || base === "ncspot") return "spotify";
  if (base.includes("youtube")) return "youtube";
  if (base.includes("apple") || base === "music") return "apple";
  return "local";
}

async function readLinuxMpris() {
  let listOut;
  try {
    ({ stdout: listOut } = await execFileAsync("playerctl", ["-l"], { timeout: 1500 }));
  } catch {
    return null;
  }

  const players = listOut
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((p) => p && isAllowedPlayer(p));

  if (players.length === 0) return null;

  const sep = "\x1f";
  const fmt = [
    "{{status}}",
    "{{title}}",
    "{{artist}}",
    "{{album}}",
    "{{mpris:artUrl}}",
    "{{mpris:length}}",
    "{{position}}",
    "{{xesam:url}}",
  ].join(sep);

  let pausedFallback = null;

  for (const player of players) {
    try {
      const { stdout } = await execFileAsync(
        "playerctl",
        ["-p", player, "metadata", "--format", fmt],
        { timeout: 1500 }
      );
      const parts = stdout.replace(/\r?\n$/, "").split(sep);
      const [status, title, artist, album, artUrl, lenUs, posUs, trackUrl] = parts;
      if (!title || !title.trim()) continue;

      const playing = (status || "").toLowerCase() === "playing";
      const durationMs = Math.max(0, Math.round((Number(lenUs) || 0) / 1000));
      const positionMs = Math.max(0, Math.round((Number(posUs) || 0) / 1000));

      const track = {
        title: title.trim(),
        artist: (artist || "Unknown Artist").trim(),
        album: (album || "").trim(),
        art: artUrl && artUrl.trim() ? artUrl.trim() : null,
        url: trackUrl && trackUrl.trim().startsWith("http") ? trackUrl.trim() : null,
        durationMs,
        positionMs: playing ? positionMs : 0,
        playing,
        source: prettySource(player),
        sourceId: sourceIdFor(player),
        provider: "local",
        playedAt: new Date().toISOString(),
      };

      if (playing) return track;
      if (!pausedFallback && config.local.usePausedFallback) {
        pausedFallback = track;
      }
    } catch {
      // player might have vanished or have no metadata
    }
  }

  return pausedFallback;
}

async function readMacOs() {
  const script = `
    set sep to ASCII character 31
    if application "Spotify" is running then
      tell application "Spotify"
        set st to player state as string
        if st is "playing" or st is "paused" then
          set tName to name of current track
          set tArtist to artist of current track
          set tAlbum to album of current track
          set tArt to artwork url of current track
          set tDur to duration of current track
          set tPos to (player position) * 1000
          set tId to id of current track
          return "Spotify" & sep & st & sep & tName & sep & tArtist & sep & tAlbum & sep & tArt & sep & tDur & sep & tPos & sep & tId
        end if
      end tell
    end if
    if application "Music" is running then
      tell application "Music"
        set st to player state as string
        if st is "playing" or st is "paused" then
          set tName to name of current track
          set tArtist to artist of current track
          set tAlbum to album of current track
          set tDur to (duration of current track) * 1000
          set tPos to (player position) * 1000
          return "Music" & sep & st & sep & tName & sep & tArtist & sep & tAlbum & sep & "" & sep & tDur & sep & tPos & sep & ""
        end if
      end tell
    end if
    return ""
  `;
  try {
    const { stdout } = await execFileAsync("osascript", ["-e", script], { timeout: 2000 });
    const raw = stdout.trim();
    if (!raw) return null;
    const [app, status, title, artist, album, art, dur, pos, id] = raw.split("\x1f");
    if (!title) return null;
    const playing = status === "playing";
    if (!playing && !config.local.usePausedFallback) return null;
    const spotifyId = id?.startsWith("spotify:track:") ? id.split(":")[2] : null;
    return {
      title,
      artist: artist || "Unknown Artist",
      album: album || "",
      art: art || null,
      url: spotifyId ? `https://open.spotify.com/track/${spotifyId}` : null,
      durationMs: Math.round(Number(dur) || 0),
      positionMs: playing ? Math.round(Number(pos) || 0) : 0,
      playing,
      source: app === "Music" ? "Apple Music" : app,
      sourceId: app === "Music" ? "apple" : "spotify",
      provider: "local",
      playedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function readWindowsSmtc() {
  const scriptPath = path.join(ROOT_DIR, "scripts", "smtc.ps1");
  try {
    const { stdout } = await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
      { timeout: 3500 }
    );
    const raw = stdout.trim();
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d?.title) return null;
    const playing = Boolean(d.playing);
    if (!playing && !config.local.usePausedFallback) return null;
    const app = String(d.source || "Local");
    return {
      title: d.title,
      artist: d.artist || "Unknown Artist",
      album: d.album || "",
      art: d.art || null,
      url: null,
      durationMs: Math.round(Number(d.durationMs) || 0),
      positionMs: playing ? Math.round(Number(d.positionMs) || 0) : 0,
      playing,
      source: app.toLowerCase().includes("spotify") ? "Spotify" : app,
      sourceId: app.toLowerCase().includes("spotify") ? "spotify" : "local",
      provider: "local",
      playedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function fetchLocal() {
  if (process.platform === "linux") return readLinuxMpris();
  if (process.platform === "darwin") return readMacOs();
  if (process.platform === "win32") return readWindowsSmtc();
  return null;
}
