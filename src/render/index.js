import { config } from "../config.js";
import { sanitizeHex } from "./shared.js";
import { renderClassic } from "./styles/classic.js";
import { renderVinyl } from "./styles/vinyl.js";
import { renderGlass } from "./styles/glass.js";
import { renderCompact } from "./styles/compact.js";
import { renderTerminal } from "./styles/terminal.js";

export const STYLES = {
  classic: renderClassic,
  vinyl: renderVinyl,
  glass: renderGlass,
  compact: renderCompact,
  terminal: renderTerminal,
};

export const STYLE_NAMES = Object.keys(STYLES);

function parseBoolParam(val, fallback) {
  if (val === null || val === undefined || val === "") return fallback;
  const v = String(val).toLowerCase();
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return fallback;
}

export function renderCard(track, queryParams = new URLSearchParams(), artDataUri = null) {
  const requestedStyle = (queryParams.get("style") || config.defaultStyle || "classic").toLowerCase();
  const renderer = STYLES[requestedStyle] || STYLES.classic;

  const opts = {
    style: STYLES[requestedStyle] ? requestedStyle : "classic",
    accent: sanitizeHex(queryParams.get("accent") || config.defaultAccent, "1ed760"),
    animate: parseBoolParam(queryParams.get("animate"), config.defaultAnimate),
    showSource: parseBoolParam(queryParams.get("show_source"), config.defaultShowSource),
    showProgress: parseBoolParam(queryParams.get("show_progress"), config.defaultShowProgress),
    artDataUri,
  };

  return renderer(track, opts);
}
