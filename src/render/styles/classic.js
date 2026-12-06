import {
  FONT_SANS,
  escapeXml,
  truncate,
  mixHex,
  relativeTime,
  renderArtwork,
  renderEqualizer,
  renderProgressBar,
  renderLiveTimer,
  renderSourceIcon,
  renderLiveDot,
} from "../shared.js";

/**
 * Classic style (600x150):
 * Spiritual successor to ReadMe-RPCs v2's dark rounded pill card with glowing neon border,
 * dynamically tinted to match the chosen accent color.
 */
export function renderClassic(track, opts) {
  const W = 600;
  const H = 150;
  const { accent, animate, showSource, showProgress, artDataUri } = opts;
  const playing = Boolean(track?.playing);

  const bgTop = mixHex("#252628", accent, 0.085);
  const bgBottom = mixHex("#18191b", accent, 0.055);
  const mutedText = mixHex("#9ca0a4", accent, 0.08);
  const subText = mixHex("#cfd3d6", accent, 0.05);

  const title = escapeXml(truncate(track?.title || "Nothing Playing", 32));
  const artist = escapeXml(truncate(track?.artist || "Start listening to update", 38));
  const album = track?.album ? escapeXml(truncate(track.album, 36)) : "";
  const sourceLabel = escapeXml(track?.source || "Spotify");
  const ago = relativeTime(track?.playedAt);
  const statusText = playing
    ? "NOW PLAYING"
    : ago
      ? `LAST PLAYED · ${ago.toUpperCase()}`
      : "LAST PLAYED";

  const hasProgress = showProgress && playing && track?.durationMs > 0;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} by ${artist}">
  <title>${title} - ${artist}</title>
  <defs>
    <linearGradient id="classicBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgTop}"/>
      <stop offset="100%" stop-color="${bgBottom}"/>
    </linearGradient>
    <filter id="neonGlow" x="-6%" y="-20%" width="112%" height="140%">
      <feDropShadow dx="0" dy="0" stdDeviation="4.5" flood-color="${accent}" flood-opacity="${playing ? "0.75" : "0.45"}"/>
    </filter>
    <filter id="artShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000000" flood-opacity="0.45"/>
    </filter>
    <clipPath id="classicArtClip">
      <rect x="34" y="29" width="92" height="92" rx="12"/>
    </clipPath>
    <clipPath id="classicTextClip">
      <rect x="144" y="24" width="380" height="104"/>
    </clipPath>
  </defs>

  <!-- Outer neon-glow card -->
  <rect x="14" y="14" width="572" height="122" rx="22" fill="url(#classicBg)" stroke="${accent}" stroke-width="2.2" filter="url(#neonGlow)">
    ${
      playing && animate
        ? `<animate attributeName="stroke-opacity" values="0.82;1;0.82" dur="3.2s" repeatCount="indefinite"/>`
        : ""
    }
  </rect>
  <!-- Subtle inner top highlight -->
  <rect x="15" y="15" width="570" height="120" rx="21" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>

  <!-- Album Artwork -->
  <g filter="url(#artShadow)">
    ${renderArtwork(artDataUri, 34, 29, 92, 12, "classicArtClip", accent)}
  </g>

  <!-- Status & Track Text -->
  <g clip-path="url(#classicTextClip)">
    ${renderLiveDot(150, 41, 3.8, accent, playing, animate)}
    <text x="161" y="45" font-family="${FONT_SANS}" font-size="10.5" font-weight="700" letter-spacing="1.1" fill="${playing ? accent : mutedText}">${escapeXml(statusText)}</text>

    <text x="144" y="75" font-family="${FONT_SANS}" font-size="21" font-weight="700" fill="#ffffff">${title}</text>
    <text x="144" y="99" font-family="${FONT_SANS}" font-size="15" font-weight="500" fill="${subText}">${artist}</text>

    ${
      hasProgress
        ? `
          ${renderProgressBar(144, 113, 294, 4.5, {
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            accent,
            trackBg: "rgba(255,255,255,0.13)",
            animate,
            playing,
          })}
          ${renderLiveTimer(448, 118.5, {
            id: "classicTimer",
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            fontFamily: FONT_SANS,
            fontSize: 10.5,
            fontWeight: 600,
            fill: mutedText,
            animate,
            playing,
            showDuration: true,
          })}
        `
        : album
          ? `<text x="144" y="119" font-family="${FONT_SANS}" font-size="12" fill="${mutedText}">${album}</text>`
          : `<text x="144" y="119" font-family="${FONT_SANS}" font-size="12" fill="${mutedText}">via ${sourceLabel}</text>`
    }
  </g>

  <!-- Top-right Equalizer when playing -->
  ${
    playing
      ? renderEqualizer(539, 32, { bars: 4, barWidth: 3.5, gap: 3, maxHeight: 16, color: accent, animate, active: true })
      : ""
  }

  <!-- Bottom-right Source Icon -->
  ${showSource ? renderSourceIcon(track?.sourceId || "spotify", 534, 87, 34, accent) : ""}
</svg>`;
}
