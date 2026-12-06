import {
  FONT_SANS,
  escapeXml,
  truncate,
  rgba,
  relativeTime,
  renderArtwork,
  renderEqualizer,
  renderProgressBar,
  renderSourceIcon,
  renderLiveDot,
} from "../shared.js";

/**
 * Compact style (520x96):
 * Minimalist pill badge card for tight README layouts.
 */
export function renderCompact(track, opts) {
  const W = 520;
  const H = 96;
  const { accent, animate, showSource, showProgress, artDataUri } = opts;
  const playing = Boolean(track?.playing);

  const title = escapeXml(truncate(track?.title || "Nothing Playing", 30));
  const artist = escapeXml(truncate(track?.artist || "Offline", 34));
  const ago = relativeTime(track?.playedAt);
  const badgeText = playing ? "LIVE" : ago ? ago.toUpperCase() : "IDLE";

  const hasProgress = showProgress && playing && track?.durationMs > 0;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} by ${artist}">
  <title>${title} - ${artist}</title>
  <defs>
    <linearGradient id="compactBg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#161b22"/>
      <stop offset="100%" stop-color="#11161d"/>
    </linearGradient>
    <clipPath id="compactOuterClip">
      <rect x="2" y="2" width="516" height="92" rx="18"/>
    </clipPath>
    <clipPath id="compactArtClip">
      <rect x="16" y="16" width="64" height="64" rx="11"/>
    </clipPath>
    <clipPath id="compactTextClip">
      <rect x="94" y="14" width="340" height="68"/>
    </clipPath>
  </defs>

  <g clip-path="url(#compactOuterClip)">
    <rect x="2" y="2" width="516" height="92" rx="18" fill="url(#compactBg)"/>
    ${
      hasProgress
        ? renderProgressBar(2, 90, 516, 4, {
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            accent,
            trackBg: "rgba(255,255,255,0.06)",
            animate,
            playing,
          })
        : ""
    }
  </g>
  <rect x="2" y="2" width="516" height="92" rx="18" fill="none" stroke="${playing ? rgba(accent, 0.65) : "rgba(255,255,255,0.12)"}" stroke-width="1.3"/>

  ${renderArtwork(artDataUri, 16, 16, 64, 11, "compactArtClip", accent)}

  <g clip-path="url(#compactTextClip)">
    ${renderLiveDot(100, 29, 3.4, accent, playing, animate)}
    <text x="110" y="33" font-family="${FONT_SANS}" font-size="10" font-weight="700" letter-spacing="1" fill="${playing ? accent : "#8b949e"}">${escapeXml(badgeText)}</text>
    <text x="94" y="55" font-family="${FONT_SANS}" font-size="17" font-weight="700" fill="#f0f6fc">${title}</text>
    <text x="94" y="75" font-family="${FONT_SANS}" font-size="13.5" font-weight="500" fill="#9ea8b4">${artist}</text>
  </g>

  ${
    playing
      ? renderEqualizer(446, 39, { bars: 4, barWidth: 3, gap: 3, maxHeight: 16, color: accent, animate, active: true })
      : ""
  }
  ${showSource ? renderSourceIcon(track?.sourceId || "spotify", 482, 36, 22, accent) : ""}
</svg>`;
}
