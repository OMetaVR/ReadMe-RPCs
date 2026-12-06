import {
  FONT_SANS,
  escapeXml,
  truncate,
  rgba,
  relativeTime,
  renderArtwork,
  renderEqualizer,
  renderProgressBar,
  renderLiveTimer,
  renderSourceIcon,
  renderLiveDot,
} from "../shared.js";

/**
 * Vinyl style (600x160):
 * Spinning vinyl record peeking out behind the album sleeve, with ambient glow and equalizer.
 */
export function renderVinyl(track, opts) {
  const W = 600;
  const H = 160;
  const { accent, animate, showSource, showProgress, artDataUri } = opts;
  const playing = Boolean(track?.playing);

  const title = escapeXml(truncate(track?.title || "Nothing Playing", 28));
  const artist = escapeXml(truncate(track?.artist || "Start listening to update", 34));
  const album = track?.album ? escapeXml(truncate(track.album, 36)) : "";
  const sourceLabel = escapeXml(track?.source || "Spotify");
  const ago = relativeTime(track?.playedAt);
  const statusText = playing ? "SPINNING NOW" : ago ? `LAST SPUN · ${ago.toUpperCase()}` : "LAST SPUN";

  const hasProgress = showProgress && playing && track?.durationMs > 0;
  const vx = 132;
  const vy = 80;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} by ${artist}">
  <title>${title} - ${artist}</title>
  <defs>
    <linearGradient id="vinylCardBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#14181f"/>
      <stop offset="100%" stop-color="#0d1016"/>
    </linearGradient>
    <radialGradient id="vinylGlow" cx="22%" cy="50%" r="48%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="${playing ? "0.24" : "0.10"}"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="vinylSheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.22)"/>
      <stop offset="35%" stop-color="rgba(255,255,255,0)"/>
      <stop offset="65%" stop-color="rgba(255,255,255,0)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0.14)"/>
    </linearGradient>
    <filter id="sleeveShadow" x="-15%" y="-15%" width="140%" height="140%">
      <feDropShadow dx="3" dy="4" stdDeviation="5" flood-color="#000000" flood-opacity="0.65"/>
    </filter>
    <clipPath id="vinylArtClip">
      <rect x="24" y="28" width="104" height="104" rx="10"/>
    </clipPath>
    <clipPath id="vinylTextClip">
      <rect x="196" y="20" width="380" height="122"/>
    </clipPath>
  </defs>

  <rect x="4" y="4" width="592" height="152" rx="20" fill="url(#vinylCardBg)" stroke="rgba(255,255,255,0.10)" stroke-width="1.2"/>
  <rect x="4" y="4" width="592" height="152" rx="20" fill="url(#vinylGlow)"/>

  <!-- Spinning Vinyl Record peeking from sleeve -->
  <g>
    <g>
      ${
        playing && animate
          ? `<animateTransform attributeName="transform" type="rotate" from="0 ${vx} ${vy}" to="360 ${vx} ${vy}" dur="4.5s" repeatCount="indefinite"/>`
          : ""
      }
      <circle cx="${vx}" cy="${vy}" r="48" fill="#090b0d" stroke="#22272f" stroke-width="1.2"/>
      <circle cx="${vx}" cy="${vy}" r="42" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
      <circle cx="${vx}" cy="${vy}" r="35" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
      <circle cx="${vx}" cy="${vy}" r="28" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
      <circle cx="${vx}" cy="${vy}" r="48" fill="url(#vinylSheen)"/>
      <!-- Label + groove marker so spin is visibly readable -->
      <circle cx="${vx}" cy="${vy}" r="16" fill="${accent}"/>
      <path d="M ${vx} ${vy - 16} A 16 16 0 0 1 ${vx + 16} ${vy} L ${vx} ${vy} Z" fill="rgba(0,0,0,0.22)"/>
      <circle cx="${vx}" cy="${vy}" r="4.2" fill="#0d1016"/>
    </g>
  </g>

  <!-- Album Sleeve -->
  <g filter="url(#sleeveShadow)">
    ${renderArtwork(artDataUri, 24, 28, 104, 10, "vinylArtClip", accent)}
  </g>

  <!-- Text Column -->
  <g clip-path="url(#vinylTextClip)">
    ${renderLiveDot(202, 38, 3.8, accent, playing, animate)}
    <text x="213" y="42" font-family="${FONT_SANS}" font-size="10.5" font-weight="700" letter-spacing="1.2" fill="${playing ? accent : "#8e99a8"}">${escapeXml(statusText)}</text>

    <text x="196" y="74" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#ffffff">${title}</text>
    <text x="196" y="98" font-family="${FONT_SANS}" font-size="15" font-weight="500" fill="#c6d0dd">${artist}</text>
    ${
      album && !hasProgress
        ? `<text x="196" y="121" font-family="${FONT_SANS}" font-size="12.5" fill="#7c8798">${album}</text>`
        : ""
    }

    ${
      hasProgress
        ? `
          ${renderProgressBar(196, 118, 276, 5, {
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            accent,
            trackBg: "rgba(255,255,255,0.12)",
            animate,
            playing,
          })}
          ${renderLiveTimer(482, 124, {
            id: "vinylTimer",
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            fontFamily: FONT_SANS,
            fontSize: 11,
            fontWeight: 600,
            fill: "#8b96a6",
            animate,
            playing,
            showDuration: true,
          })}
        `
        : !album
          ? `<text x="196" y="121" font-family="${FONT_SANS}" font-size="12.5" fill="#7c8798">${sourceLabel}</text>`
          : ""
    }
  </g>

  <!-- Top-right Equalizer + Source Badge -->
  ${
    playing
      ? renderEqualizer(showSource ? 514 : 542, 26, { bars: 4, barWidth: 3.5, gap: 3, maxHeight: 16, color: accent, animate, active: true })
      : ""
  }
  ${
    showSource
      ? renderSourceIcon(track?.sourceId || "spotify", 550, 23, 22, playing ? accent : rgba(accent, 0.9))
      : ""
  }
</svg>`;
}
