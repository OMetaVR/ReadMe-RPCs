import {
  FONT_SANS,
  escapeXml,
  truncate,
  rgba,
  formatTime,
  relativeTime,
  renderArtwork,
  renderEqualizer,
  renderProgressBar,
  renderSourceIcon,
  renderLiveDot,
} from "../shared.js";

/**
 * Classic style (600x150):
 * Spiritual successor to ReadMe-RPCs v2's dark green-tinted pill card with glowing neon border,
 * now rendered as crisp animated vector SVG.
 */
export function renderClassic(track, opts) {
  const W = 600;
  const H = 150;
  const { accent, animate, showSource, showProgress, artDataUri } = opts;
  const playing = Boolean(track?.playing);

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
      <stop offset="0%" stop-color="#27322b"/>
      <stop offset="100%" stop-color="#19211c"/>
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
    <text x="161" y="45" font-family="${FONT_SANS}" font-size="10.5" font-weight="700" letter-spacing="1.1" fill="${playing ? accent : "#98a69e"}">${escapeXml(statusText)}</text>

    <text x="144" y="75" font-family="${FONT_SANS}" font-size="21" font-weight="700" fill="#ffffff">${title}</text>
    <text x="144" y="99" font-family="${FONT_SANS}" font-size="15" font-weight="500" fill="#cdd7d1">${artist}</text>

    ${
      hasProgress
        ? `
          ${renderProgressBar(144, 113, 308, 4.5, {
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            accent,
            trackBg: "rgba(255,255,255,0.13)",
            animate,
            playing,
          })}
          <text x="462" y="118.5" font-family="${FONT_SANS}" font-size="10.5" font-weight="600" fill="#95a59b">${formatTime(track.positionMs)} / ${formatTime(track.durationMs)}</text>
        `
        : album
          ? `<text x="144" y="119" font-family="${FONT_SANS}" font-size="12" fill="#899990">${album}</text>`
          : `<text x="144" y="119" font-family="${FONT_SANS}" font-size="12" fill="#899990">via ${sourceLabel}</text>`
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
