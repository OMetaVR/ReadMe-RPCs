export const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
export const FONT_MONO =
  "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

export function escapeXml(value) {
  return String(value ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function truncate(str, maxChars) {
  const s = String(str ?? "").trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

export function sanitizeHex(input, fallback = "1ed760") {
  const clean = String(input || "")
    .trim()
    .replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean
      .split("")
      .map((c) => c + c)
      .join("")
      .toLowerCase()}`;
  }
  return `#${fallback.replace(/^#/, "").toLowerCase()}`;
}

export function hexToRgb(hex) {
  const clean = sanitizeHex(hex).slice(1);
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function mixHex(baseHex, tintHex, weight = 0.1) {
  const a = hexToRgb(baseHex);
  const b = hexToRgb(tintHex);
  const w = Math.max(0, Math.min(1, weight));
  const ch = (c1, c2) => Math.round(c1 * (1 - w) + c2 * w).toString(16).padStart(2, "0");
  return `#${ch(a.r, b.r)}${ch(a.g, b.g)}${ch(a.b, b.b)}`;
}

export function formatTime(ms) {
  const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/**
 * Pure-SVG SMIL ticking mm:ss clock (works inside <img> / GitHub READMEs with zero JS).
 * Steps in lockstep with renderProgressBar and freezes cleanly at durationMs.
 */
export function renderLiveTimer(x, y, opts = {}) {
  const {
    id = "timer",
    positionMs = 0,
    durationMs = 0,
    fontFamily = FONT_SANS,
    fontSize = 11,
    fontWeight = 600,
    fill = "#95a59b",
    animate = true,
    playing = false,
    showDuration = true,
  } = opts;

  const durSec = Math.max(0, Math.floor((Number(durationMs) || 0) / 1000));
  const posSec = Math.max(0, Math.min(durSec, Math.floor((Number(positionMs) || 0) / 1000)));
  const remSec = Math.max(0, durSec - posSec);
  const suffix = showDuration ? ` / ${formatTime(durSec * 1000)}` : "";

  if (!playing || !animate || remSec <= 0) {
    return `<text x="${x}" y="${y}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}" fill="${fill}">${formatTime(posSec * 1000)}${suffix}</text>`;
  }

  const startMin = Math.floor(posSec / 60);
  const endMin = Math.floor(durSec / 60);
  const startSecInMin = posSec % 60;
  const startS1 = Math.floor(startSecInMin / 10);
  const startS0 = startSecInMin % 10;

  const step = Math.ceil(fontSize * 1.55);
  const clipY = (y - fontSize * 1.05).toFixed(2);
  const clipH = (fontSize * 1.35).toFixed(2);
  const digitW = Math.round(fontSize * 0.64 * 10) / 10;
  const colonW = Math.round(fontSize * 0.36 * 10) / 10;
  const minDigits = String(endMin).length;

  const minX = x + minDigits * digitW;
  const colonX = minX + colonW / 2;
  const s1X = minX + colonW + digitW / 2;
  const s0X = minX + colonW + digitW * 1.5;
  const elapsedW = minDigits * digitW + colonW + digitW * 2;
  const stopDur = `${(remSec + 0.05).toFixed(2)}s`;

  // 1. Minutes column (only changes at minute boundaries; capped to 60 steps for ultra-long tracks)
  let minNode = "";
  if (endMin === startMin) {
    minNode = `<text x="${minX}" y="${y}" text-anchor="end">${startMin}</text>`;
  } else {
    const maxSteps = Math.min(endMin - startMin, 60);
    const totalDur = remSec + 0.05;
    const minVals = [];
    const minKeys = [];
    const minTexts = [];
    for (let i = 0; i <= maxSteps; i++) {
      const mVal = startMin + i;
      const t = i === 0 ? 0 : (60 - startSecInMin) + (i - 1) * 60;
      if (t > remSec) break;
      minTexts.push(`<text x="${minX}" y="${y + i * step}" text-anchor="end">${mVal}</text>`);
      minVals.push(`0 ${-i * step}`);
      minKeys.push((t / totalDur).toFixed(5));
    }
    minNode = `
      <g>
        ${minTexts.join("")}
        ${
          minVals.length > 1
            ? `<animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${minVals.join(";")}" keyTimes="${minKeys.join(";")}" dur="${totalDur.toFixed(2)}s" fill="freeze"/>`
            : ""
        }
      </g>
    `;
  }

  // 2. Tens-of-seconds column (repeats every 60s, shifted by startS0 so it flips at :x0)
  const s1Digits = Array.from({ length: 6 }, (_, i) => (startS1 + i) % 6);
  const s1Texts = s1Digits.map(
    (d, i) => `<text x="${s1X}" y="${y + i * step}" text-anchor="middle">${d}</text>`
  );
  const s1Vals = [];
  const s1Keys = [];
  if (startS0 === 0) {
    for (let i = 0; i < 6; i++) {
      s1Vals.push(`0 ${-i * step}`);
      s1Keys.push((i / 6).toFixed(5));
    }
  } else {
    s1Vals.push("0 0");
    s1Keys.push("0");
    for (let i = 1; i <= 6; i++) {
      const tSec = i * 10 - startS0;
      const idx = i % 6;
      s1Vals.push(`0 ${-idx * step}`);
      s1Keys.push((tSec / 60).toFixed(5));
    }
  }
  const s1Node = `
    <g>
      ${s1Texts.join("")}
      <animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${s1Vals.join(";")}" keyTimes="${s1Keys.join(";")}" dur="60s" repeatCount="indefinite" repeatDur="${stopDur}" fill="freeze"/>
    </g>
  `;

  // 3. Ones-of-seconds column (repeats every 10s, 1 step per second)
  const s0Digits = Array.from({ length: 10 }, (_, i) => (startS0 + i) % 10);
  const s0Texts = s0Digits.map(
    (d, i) => `<text x="${s0X}" y="${y + i * step}" text-anchor="middle">${d}</text>`
  );
  const s0Vals = s0Digits.map((_, i) => `0 ${-i * step}`);
  const s0Keys = s0Digits.map((_, i) => (i / 10).toFixed(1));
  const s0Node = `
    <g>
      ${s0Texts.join("")}
      <animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${s0Vals.join(";")}" keyTimes="${s0Keys.join(";")}" dur="10s" repeatCount="indefinite" repeatDur="${stopDur}" fill="freeze"/>
    </g>
  `;

  const clipId = `${id}Clip`;
  return `
    <g font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}" fill="${fill}">
      <defs>
        <clipPath id="${clipId}">
          <rect x="${x - 2}" y="${clipY}" width="${elapsedW + 4}" height="${clipH}"/>
        </clipPath>
      </defs>
      <g clip-path="url(#${clipId})">
        ${minNode}
        <text x="${colonX}" y="${y}" text-anchor="middle">:</text>
        ${s1Node}
        ${s0Node}
      </g>
      ${showDuration ? `<text x="${(x + elapsedW + 4).toFixed(1)}" y="${y}">/ ${formatTime(durSec * 1000)}</text>` : ""}
    </g>
  `;
}

export function relativeTime(iso) {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function renderFallbackArt(x, y, size, rx, accent) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const rOuter = size * 0.34;
  const rInner = size * 0.11;
  return `
    <g>
      <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="#1a221e" stroke="${rgba(accent, 0.35)}" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="#101513" stroke="${rgba(accent, 0.55)}" stroke-width="1.5"/>
      <circle cx="${cx}" cy="${cy}" r="${rOuter * 0.68}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="${accent}"/>
      <circle cx="${cx}" cy="${cy}" r="${rInner * 0.35}" fill="#101513"/>
    </g>
  `;
}

export function renderArtwork(artDataUri, x, y, size, rx, clipId, accent) {
  if (!artDataUri) {
    return renderFallbackArt(x, y, size, rx, accent);
  }
  return `
    <g>
      <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="#141816"/>
      <image href="${artDataUri}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
      <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
    </g>
  `;
}

export function renderEqualizer(x, y, opts = {}) {
  const {
    bars = 4,
    barWidth = 3,
    gap = 3,
    maxHeight = 14,
    minHeight = 3,
    color = "#1ed760",
    animate = true,
    active = true,
  } = opts;

  const patterns = [
    { h: [0.35, 0.95, 0.45, 0.8, 0.35], dur: "0.95s" },
    { h: [0.85, 0.3, 1.0, 0.45, 0.85], dur: "0.78s" },
    { h: [0.45, 0.85, 0.28, 0.92, 0.45], dur: "1.08s" },
    { h: [0.7, 0.35, 0.88, 0.4, 0.7], dur: "0.86s" },
    { h: [0.3, 0.78, 0.5, 0.95, 0.3], dur: "1.02s" },
  ];

  const staticHeights = [0.4, 0.75, 0.55, 0.85, 0.45];
  let out = "<g>";

  for (let i = 0; i < bars; i++) {
    const bx = x + i * (barWidth + gap);
    if (!active) {
      const h = Math.max(minHeight, Math.round(maxHeight * 0.28));
      const by = y + (maxHeight - h);
      out += `<rect x="${bx}" y="${by}" width="${barWidth}" height="${h}" rx="${barWidth / 2}" fill="${color}" opacity="0.35"/>`;
      continue;
    }

    if (!animate) {
      const h = Math.max(minHeight, Math.round(maxHeight * staticHeights[i % staticHeights.length]));
      const by = y + (maxHeight - h);
      out += `<rect x="${bx}" y="${by}" width="${barWidth}" height="${h}" rx="${barWidth / 2}" fill="${color}"/>`;
      continue;
    }

    const p = patterns[i % patterns.length];
    const heights = p.h.map((f) => Math.max(minHeight, Math.round(maxHeight * f)));
    const ys = heights.map((h) => y + (maxHeight - h));

    out += `
      <rect x="${bx}" y="${ys[0]}" width="${barWidth}" height="${heights[0]}" rx="${barWidth / 2}" fill="${color}">
        <animate attributeName="height" values="${heights.join(";")}" dur="${p.dur}" repeatCount="indefinite"/>
        <animate attributeName="y" values="${ys.join(";")}" dur="${p.dur}" repeatCount="indefinite"/>
      </rect>
    `;
  }

  out += "</g>";
  return out;
}

export function renderProgressBar(x, y, width, height, opts = {}) {
  const {
    positionMs = 0,
    durationMs = 0,
    accent = "#1ed760",
    trackBg = "rgba(255,255,255,0.14)",
    animate = true,
    playing = false,
  } = opts;

  const rx = height / 2;
  const durSec = Math.max(0, Math.floor((Number(durationMs) || 0) / 1000));
  const posSec = Math.max(0, Math.min(durSec, Math.floor((Number(positionMs) || 0) / 1000)));
  const pct = durSec > 0 ? Math.max(0.03, Math.min(1, posSec / durSec)) : 0;
  const fillW = Math.round(width * pct * 10) / 10;
  const remainingSec = Math.max(0, durSec - posSec);

  const animTag =
    playing && animate && durSec > 0 && remainingSec > 0 && fillW < width
      ? `<animate attributeName="width" from="${fillW}" to="${width}" dur="${remainingSec}s" fill="freeze"/>`
      : "";

  return `
    <g>
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${trackBg}"/>
      ${
        fillW > 0
          ? `<rect x="${x}" y="${y}" width="${fillW}" height="${height}" rx="${rx}" fill="${accent}">${animTag}</rect>`
          : ""
      }
    </g>
  `;
}

export function renderSourceIcon(sourceId, x, y, size, color = "#1ed760") {
  const scale = size / 24;
  if (sourceId === "spotify") {
    return `
      <g transform="translate(${x}, ${y}) scale(${scale})">
        <circle cx="12" cy="12" r="11.2" fill="#0d1310"/>
        <path fill="${color}" d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.72 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
      </g>
    `;
  }
  if (sourceId === "discord") {
    return `
      <g transform="translate(${x}, ${y}) scale(${scale})">
        <circle cx="12" cy="12" r="12" fill="${color}"/>
        <path d="M16.9 7.8a11.3 11.3 0 0 0-2.8-.9c-.1.2-.3.5-.4.8a10.4 10.4 0 0 0-3.4 0c-.1-.3-.3-.6-.4-.8a11.3 11.3 0 0 0-2.8.9C5.3 10.5 4.8 13.1 5 15.7a11.4 11.4 0 0 0 3.4 1.7c.3-.4.5-.8.7-1.2-.4-.1-.8-.3-1.1-.5l.3-.2c2.2 1 4.6 1 6.8 0l.3.2c-.3.2-.7.4-1.1.5.2.4.4.8.7 1.2a11.4 11.4 0 0 0 3.4-1.7c.3-3-.5-5.6-1.5-7.9ZM9.8 14.1c-.7 0-1.2-.6-1.2-1.4s.5-1.4 1.2-1.4 1.2.6 1.2 1.4-.5 1.4-1.2 1.4Zm4.4 0c-.7 0-1.2-.6-1.2-1.4s.5-1.4 1.2-1.4 1.2.6 1.2 1.4-.5 1.4-1.2 1.4Z" fill="#0d1310"/>
      </g>
    `;
  }
  // Music note badge for music.lan, local, lastfm, apple, etc.
  return `
    <g transform="translate(${x}, ${y}) scale(${scale})">
      <circle cx="12" cy="12" r="12" fill="${color}"/>
      <path d="M16.5 6.5v8.2a2.7 2.7 0 1 1-1.6-2.46V8.9l-5.2 1.1v6.2a2.7 2.7 0 1 1-1.6-2.46V8.1l8.4-1.6Z" fill="#0d1310"/>
    </g>
  `;
}

export function renderLiveDot(cx, cy, r, accent, playing, animate) {
  if (!playing) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#8a968f"/>`;
  }
  if (!animate) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}"/>`;
  }
  return `
    <g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}" opacity="0.45">
        <animate attributeName="r" values="${r};${r * 2.1};${r}" dur="2s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.5;0;0.5" dur="2s" repeatCount="indefinite"/>
      </circle>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}"/>
    </g>
  `;
}
