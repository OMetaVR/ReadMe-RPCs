<div align="center">
  <img width="600" src="images/banner.png" alt="ReadMe-RPCs Banner">

  <p>
    A zero-dependency Node.js / Bun server that renders animated SVG now-playing cards for GitHub READMEs,<br/>
    working <strong>without Spotify Premium</strong> via Lanyard (Discord RPC), local OS media players, Last.fm, or custom endpoints.
  </p>

  <a href="https://github.com/OMetaVR/ReadMe-RPCs/stargazers"><img src="https://img.shields.io/github/stars/OMetaVR/ReadMe-RPCs?style=flat-square" alt="GitHub Repo stars"></a>
  <a href="https://github.com/OMetaVR/ReadMe-RPCs/issues"><img src="https://img.shields.io/github/issues/OMetaVR/ReadMe-RPCs?style=flat-square" alt="GitHub issues"></a>
  <a href="https://github.com/OMetaVR/ReadMe-RPCs/blob/main/LICENSE"><img src="https://img.shields.io/github/license/OMetaVR/ReadMe-RPCs?style=flat-square" alt="GitHub License"></a>

  <br/><br/>
  <p><strong>Live demo (my current or last played song):</strong></p>
  <a href="https://mmeta.info/nowplayingstatus/preview">
    <img src="https://mmeta.info/nowplayingstatus" width="600" alt="Live Now Playing Status">
  </a>
</div>

---

## Why v3?

Spotify locked live playback API endpoints behind Spotify Premium. ReadMe-RPCs v3 replaces the old Spotify-only PNG pipeline with:

- **No Spotify Premium required**: reads live playback from **Lanyard (Discord RPC)**, **local OS media** (Linux MPRIS / Windows SMTC / macOS AppleScript), **Last.fm**, custom local JSON endpoints (including `music.lan`), or the legacy Spotify Web API.
- **Multi-source fallback chain**: combine sources in priority order (for example `music-lan,local,lanyard`) and automatically fall back to your persisted last-played track when nothing is playing.
- **Zero npm dependencies**: pure Node.js 18+ / Bun with native SVG rendering (no `sharp`, no native C++ builds).
- **5 animated SVG styles**: crisp vector cards with SMIL animations (equalizer bars, spinning vinyl, live gliding progress bar, pulsing live dot) and inlined base64 album art so GitHub's strict SVG CSP renders covers cleanly.
- **Anti-cache built for GitHub Camo**: sends `no-store, no-cache, must-revalidate, max-age=0, s-maxage=0` + `CDN-Cache-Control: no-store` + `Surrogate-Control: no-store` with no `ETag`, plus optional automatic HTTP `PURGE` of GitHub Camo URLs whenever your track changes.
- **Built-in live preview & style picker**: visit `http://localhost:3002/` (or `/nowplayingstatus/preview`) to preview all 5 styles and copy Markdown snippets.

---

## Styles

All styles can be selected via `?style=<name>` or set globally with `DEFAULT_STYLE`:

<div align="center">
  <img src="images/styles.png" width="600" alt="ReadMe-RPCs Styles Showcase">
</div>

| Style | Query Param | Description |
| :--- | :--- | :--- |
| **Classic** | `?style=classic` | Upgraded v2 card: dark green-charcoal pill with neon glow border, equalizer, live progress bar, and source badge. |
| **Vinyl** | `?style=vinyl` | Animated spinning vinyl record peeking out from behind the album sleeve. |
| **Glass** | `?style=glass` | Frosted dark glass card with a blurred album-art backdrop that dynamically themes itself to every song. |
| **Compact** | `?style=compact` | Slim `520x96` horizontal pill with a bottom hairline progress bar. |
| **Terminal** | `?style=terminal` | GitHub-dark CLI window with monospace metadata and a blinking live cursor. |

### Query Parameters

| Param | Default | Example |
| :--- | :--- | :--- |
| `style` | `classic` | `?style=vinyl` |
| `accent` | `1ed760` | `?accent=ff2a6d` |
| `animate` | `true` | `?animate=false` |
| `show_source` | `true` | `?show_source=false` |
| `show_progress` | `true` | `?show_progress=false` |

Example:
```markdown
![Now Playing](https://your-domain.com/nowplayingstatus?style=vinyl&accent=ff2a6d)
```

---

## Data Sources (Providers)

Set `PROVIDERS` in `.env` as a comma-separated priority list. The server checks all enabled providers, picks the highest-priority one that is actively playing, and saves every played song to `STATE_FILE` so your card always shows your last played song when idle.

### 1. Lanyard (Discord RPC, recommended for non-Premium Spotify)
Works on desktop and mobile with zero Spotify API keys.
1. Join the [Lanyard Discord server](https://discord.gg/lanyard) so Lanyard can observe your Discord presence.
2. Make sure **Display Spotify as your status** is enabled in Discord Settings -> Connections -> Spotify.
3. Set in `.env`:
   ```env
   PROVIDERS=lanyard
   DISCORD_USER_ID=your_discord_user_id
   LANYARD_INCLUDE_LISTENING_RPC=true
   ```
   With `LANYARD_INCLUDE_LISTENING_RPC=true`, any other Discord "Listening" RPC activity (Apple Music RPC, `music.lan`, iPod, Audiobookshelf, etc.) is automatically picked up too.

### 2. Local OS Media Reader (`local`)
Reads directly from your machine with no Discord or external accounts required:
- **Linux**: uses MPRIS via `playerctl` (`sudo pacman -S playerctl` / `sudo apt install playerctl`). Configure `MPRIS_PLAYERS` to whitelist music players so browser YouTube tabs don't hijack your status.
- **Windows**: uses WinRT `GlobalSystemMediaTransportControls` via `scripts/smtc.ps1`.
- **macOS**: uses AppleScript (`osascript`) for Spotify and Apple Music.

```env
PROVIDERS=local
```

### 3. `music.lan` / Custom HTTP JSON Endpoint (`music-lan` / `custom`)
- Set `MUSIC_LAN_URL=http://127.0.0.1:3791` to integrate directly with a local `music.lan` instance (including fast local cover art).
- Or set `CUSTOM_ENDPOINT_URL=http://127.0.0.1:8080/now-playing` to pull from any custom JSON endpoint returning `{ playing, title, artist, album, art, duration, position, source }`.

### 4. Last.fm (`lastfm`)
Free, works without Spotify Premium, and includes recent tracks automatically:
```env
PROVIDERS=lastfm
LASTFM_API_KEY=your_api_key
LASTFM_USERNAME=your_username
```

### 5. Legacy Spotify Web API (`spotify`)
Still supported if you have Spotify Premium:
```env
PROVIDERS=spotify
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
SPOTIFY_REFRESH_TOKEN=...
```
Run `npm run spotify-auth` to generate a refresh token via `get-refresh-token.js`.

---

## Quick Start

Requires **Node.js 18+** or **Bun**. No `npm install` needed.

```bash
git clone https://github.com/OMetaVR/ReadMe-RPCs.git
cd ReadMe-RPCs
cp .env.example .env
# Edit .env with your DISCORD_USER_ID and/or PROVIDERS
node src/server.js
```

Endpoints:
- `GET /nowplayingstatus` (also `/nowplaying`, `/nowplaying.svg`, `/nowplaying.png`): animated SVG card
- `GET /nowplayingstatus.json` (also `/api/status`): raw JSON state & active provider
- `GET /` (also `/nowplayingstatus/preview`): interactive live style picker
- `GET /health`: health check

---

## Preventing GitHub README Caching

GitHub proxies README images through `camo.githubusercontent.com`. ReadMe-RPCs handles this at three layers:

1. **No static file extension**: embed `/nowplayingstatus` instead of `/nowplaying.png` so reverse proxies and CDNs (like Cloudflare) treat it as dynamic (`cf-cache-status: DYNAMIC`).
2. **Strict anti-cache headers**: every response sets `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0`, `CDN-Cache-Control: no-store`, `Surrogate-Control: no-store`, `Pragma: no-cache`, `Expires: 0`, with no `ETag` or `Last-Modified`.
3. **Automatic Camo `PURGE` (optional)**: set `CAMO_DISCOVER_REPO=YourUser/YourUser` (and `CAMO_DISCOVER_MATCH=nowplayingstatus`) in `.env`. Whenever your active track or play state changes, ReadMe-RPCs automatically sends an HTTP `PURGE` to GitHub's Camo edge cache for your README image.

---

## Running as a Linux `systemd --user` Service

```ini
[Unit]
Description=ReadMe-RPCs dynamic now-playing SVG server
After=default.target network-online.target

[Service]
Type=simple
WorkingDirectory=/path/to/ReadMe-RPCs
EnvironmentFile=/path/to/ReadMe-RPCs/.env
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
```

Then run:
```bash
systemctl --user daemon-reload
systemctl --user enable --now readme-rpcs.service
```

---

## License

Unlicense. See [LICENSE](LICENSE).
