import {
  FONT_MONO,
  escapeXml,
  truncate,
  formatTime,
  relativeTime,
  renderArtwork,
  renderProgressBar,
  renderLiveTimer,
} from "../shared.js";

/**
 * Terminal style (600x166):
 * GitHub-dark native developer CLI window showing live now-playing status.
 */
export function renderTerminal(track, opts) {
  const W = 600;
  const H = 166;
  const { accent, animate, showProgress, artDataUri } = opts;
  const playing = Boolean(track?.playing);

  const title = escapeXml(truncate(track?.title || "Nothing Playing", 32));
  const artist = escapeXml(truncate(track?.artist || "Idle", 32));
  const source = escapeXml(truncate(track?.source || "Spotify", 16));
  const ago = relativeTime(track?.playedAt);
  const stateLabel = playing ? "PLAYING" : ago ? `LAST PLAYED (${ago})` : "IDLE";

  const hasProgress = showProgress && playing && track?.durationMs > 0;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} by ${artist}">
  <title>${title} - ${artist}</title>
  <defs>
    <clipPath id="termArtClip">
      <rect x="478" y="48" width="96" height="96" rx="8"/>
    </clipPath>
    <clipPath id="termTextClip">
      <rect x="20" y="38" width="444" height="118"/>
    </clipPath>
  </defs>

  <!-- Window Frame -->
  <rect x="2" y="2" width="596" height="162" rx="12" fill="#0d1117" stroke="#30363d" stroke-width="1.3"/>
  <!-- Title Bar -->
  <path d="M 2 14 A 12 12 0 0 1 14 2 L 586 2 A 12 12 0 0 1 598 14 L 598 32 L 2 32 Z" fill="#161b22"/>
  <line x1="2" y1="32" x2="598" y2="32" stroke="#30363d" stroke-width="1"/>

  <!-- Traffic Lights -->
  <circle cx="20" cy="17" r="5" fill="#ff5f56"/>
  <circle cx="36" cy="17" r="5" fill="#ffbd2e"/>
  <circle cx="52" cy="17" r="5" fill="#27c93f"/>
  <text x="300" y="21" text-anchor="middle" font-family="${FONT_MONO}" font-size="11.5" fill="#8b949e">now-playing — rpc</text>

  <!-- CLI Output -->
  <g clip-path="url(#termTextClip)" font-family="${FONT_MONO}">
    <text x="22" y="56" font-size="12.5" fill="#7ee787">$</text>
    <text x="36" y="56" font-size="12.5" fill="#e6edf3">readme-rpc --live</text>
    ${
      playing && animate
        ? `<rect x="172" y="45" width="7" height="13" fill="${accent}"><animate attributeName="opacity" values="1;0;1" dur="1.1s" repeatCount="indefinite"/></rect>`
        : ""
    }

    <text x="22" y="80" font-size="12.5" fill="#8b949e">track </text>
    <text x="80" y="80" font-size="13" font-weight="700" fill="#ffffff">${title}</text>

    <text x="22" y="101" font-size="12.5" fill="#8b949e">artist</text>
    <text x="80" y="101" font-size="12.5" fill="#c9d1d9">${artist}</text>

    <text x="22" y="122" font-size="12.5" fill="#8b949e">status</text>
    <text x="80" y="122" font-size="12" fill="${playing ? accent : "#8b949e"}">● ${escapeXml(stateLabel)}<tspan dx="10" fill="#6e7681" font-size="11.5">via ${source}</tspan></text>

    ${
      hasProgress
        ? `
          ${renderLiveTimer(22, 146, {
            id: "termTimer",
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            fontFamily: FONT_MONO,
            fontSize: 11.5,
            fontWeight: 500,
            fill: "#8b949e",
            animate,
            playing,
            showDuration: false,
          })}
          ${renderProgressBar(64, 139, 338, 6, {
            positionMs: track.positionMs,
            durationMs: track.durationMs,
            accent,
            trackBg: "#21262d",
            animate,
            playing,
          })}
          <text x="412" y="146" font-size="11.5" fill="#8b949e">${formatTime(track.durationMs)}</text>
        `
        : `<text x="22" y="146" font-size="11.5" fill="#484f58">// refresh page for live updates</text>`
    }
  </g>

  <!-- Right Cover Art -->
  ${renderArtwork(artDataUri, 478, 48, 96, 8, "termArtClip", accent)}
</svg>`;
}
