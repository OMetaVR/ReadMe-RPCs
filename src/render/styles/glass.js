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
 * Glass style (600x160):
 * Dynamic album-art blurred backdrop behind a frosted dark glass card,
 * so every track automatically themes the entire card with its cover colors.
 */
export function renderGlass(track, opts) {
  const W = 600;
  const H = 160;
  const { accent, animate, showSource, showProgress, artDataUri } = opts;
  const playing = Boolean(track?.playing);

  const title = escapeXml(truncate(track?.title || "Nothing Playing", 30));
  const artist = escapeXml(truncate(track?.artist || "Start listening to update", 36));
  const album = track?.album ? escapeXml(truncate(track.album, 34)) : "";
  const sourceLabel = escapeXml(track?.source || "Spotify");
  const ago = relativeTime(track?.playedAt);
  const statusText = playing ? "LISTENING LIVE" : ago ? `LAST PLAYED · ${ago.toUpperCase()}` : "LAST PLAYED";

  const hasProgress = showProgress && playing && track?.durationMs > 0;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} by ${artist}">
  <title>${title} - ${artist}</title>
  <defs>
    <clipPath id="glassOuterClip">
      <rect x="4" y="4" width="592" height="152" rx="22"/>
    </clipPath>
    <clipPath id="glassArtClip">
      <rect x="26" y="26" width="108" height="108" rx="14"/>
    </clipPath>
    <clipPath id="glassTextClip">
      <rect x="154" y="20" width="420" height="122"/>
    </clipPath>
    <filter id="glassBlur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="24"/>
    </filter>
    <filter id="glassArtShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000000" flood-opacity="0.55"/>
    </filter>
    <linearGradient id="glassTint" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="rgba(14,16,22,0.58)"/>
      <stop offset="100%" stop-color="rgba(10,12,16,0.82)"/>
    </linearGradient>
    <linearGradient id="glassFallbackBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${rgba(accent, 0.35)}"/>
      <stop offset="100%" stop-color="#11151c"/>
    </linearGradient>
    ${
      artDataUri
        ? `<image id="glassArtSrc" href="${artDataUri}" width="108" height="108" preserveAspectRatio="xMidYMid slice"/>`
        : ""
    }
  </defs>

  <!-- Clipped Ambient Backdrop -->
  <g clip-path="url(#glassOuterClip)">
    <rect x="4" y="4" width="592" height="152" fill="url(#glassFallbackBg)"/>
    ${
      artDataUri
        ? `<use href="#glassArtSrc" transform="translate(-20, -240) scale(5.95)" filter="url(#glassBlur)" opacity="0.88"/>`
        : ""
    }
    <rect x="4" y="4" width="592" height="152" fill="url(#glassTint)"/>
  </g>

  <!-- Specular Glass Border -->
  <rect x="4" y="4" width="592" height="152" rx="22" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.2"/>

  <!-- Cover Art -->
  <g filter="url(#glassArtShadow)">
    ${
      artDataUri
        ? `
          <g>
            <rect x="26" y="26" width="108" height="108" rx="14" fill="#141816"/>
            <g clip-path="url(#glassArtClip)">
              <use href="#glassArtSrc" x="26" y="26"/>
            </g>
            <rect x="26" y="26" width="108" height="108" rx="14" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
          </g>
        `
        : renderArtwork(null, 26, 26, 108, 14, "glassArtClip", accent)
    }
  </g>

  <!-- Metadata -->
  <g clip-path="url(#glassTextClip)">
    ${renderLiveDot(160, 40, 3.8, accent, playing, animate)}
    <text x="171" y="44" font-family="${FONT_SANS}" font-size="10.5" font-weight="700" letter-spacing="1.2" fill="${playing ? "#ffffff" : "rgba(255,255,255,0.68)"}">${escapeXml(statusText)}</text>

    <text x="154" y="77" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#ffffff">${title}</text>
    <text x="154" y="101" font-family="${FONT_SANS}" font-size="15.5" font-weight="500" fill="rgba(255,255,255,0.82)">${artist}</text>

    ${
      hasProgress
        ? `
          ${renderProgressBar(154, 121, 318, 5, {
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            accent,
            trackBg: "rgba(255,255,255,0.22)",
            animate,
            playing,
          })}
          ${renderLiveTimer(482, 127, {
            id: "glassTimer",
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            fontFamily: FONT_SANS,
            fontSize: 11,
            fontWeight: 600,
            fill: "rgba(255,255,255,0.72)",
            animate,
            playing,
            showDuration: true,
          })}
        `
        : album
          ? `<text x="154" y="124" font-family="${FONT_SANS}" font-size="12.5" fill="rgba(255,255,255,0.58)">${album}</text>`
          : ""
    }
  </g>

  <!-- Top-right Frosted Source Pill -->
  ${
    showSource
      ? `
        <g>
          <rect x="466" y="24" width="108" height="26" rx="13" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
          ${renderSourceIcon(track?.sourceId || "spotify", 473, 29, 16, accent)}
          <text x="496" y="41" font-family="${FONT_SANS}" font-size="11" font-weight="600" fill="#ffffff">${escapeXml(truncate(sourceLabel, 11))}</text>
        </g>
      `
      : ""
  }

  <!-- Animated Equalizer (bottom-right when idle/no-progress, or right-middle when live) -->
  ${
    playing
      ? renderEqualizer(540, 82, { bars: 5, barWidth: 3.5, gap: 3, maxHeight: 18, color: "#ffffff", animate, active: true })
      : ""
  }
</svg>`;
}
