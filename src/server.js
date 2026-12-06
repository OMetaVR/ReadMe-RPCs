import http from "node:http";
import { config } from "./config.js";
import { PlaybackState } from "./state.js";
import { fetchCurrentTrack, listConfiguredProviders } from "./providers/index.js";
import { resolveTrackArt } from "./art.js";
import { renderCard, STYLE_NAMES } from "./render/index.js";

const state = new PlaybackState();

let cachedTrack = null;
let cachedAt = 0;
let inFlight = null;

async function getLatestTrack(force = false) {
  const now = Date.now();
  if (!force && cachedTrack !== null && now - cachedAt < config.liveCacheMs) {
    // Advance playing position smoothly during the short cache window
    if (cachedTrack.playing && cachedTrack.durationMs > 0) {
      const elapsed = now - cachedAt;
      return {
        ...cachedTrack,
        positionMs: Math.min(cachedTrack.durationMs, (cachedTrack.positionMs || 0) + elapsed),
      };
    }
    return cachedTrack;
  }

  if (!inFlight) {
    inFlight = fetchCurrentTrack(state)
      .then((track) => {
        cachedTrack = track;
        cachedAt = Date.now();
        return track;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0",
  "CDN-Cache-Control": "no-store",
  "Cloudflare-CDN-Cache-Control": "no-store",
  "Surrogate-Control": "no-store",
  Pragma: "no-cache",
  Expires: "0",
};

const IMAGE_PATHS = new Set([
  "/nowplayingstatus",
  "/nowplayingstatus.svg",
  "/nowplayingstatus.png",
  "/nowplaying",
  "/nowplaying.svg",
  "/nowplaying.png",
]);

function previewHtml(basePath = "/nowplayingstatus") {
  const stylesJson = JSON.stringify(STYLE_NAMES);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>ReadMe-RPCs — Live Preview &amp; Style Picker</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 32px 20px 64px;
      background: #0d1117; color: #e6edf3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex; flex-direction: column; align-items: center;
    }
    .wrap { width: 100%; max-width: 720px; }
    h1 { margin: 0 0 6px; font-size: 26px; }
    .sub { color: #8b949e; margin: 0 0 24px; font-size: 14px; }
    .controls {
      display: flex; flex-wrap: wrap; gap: 14px; align-items: center;
      padding: 14px 16px; background: #161b22; border: 1px solid #30363d;
      border-radius: 12px; margin-bottom: 24px;
    }
    label { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #c9d1d9; }
    input[type="color"] { width: 32px; height: 26px; border: 0; background: none; cursor: pointer; }
    .card {
      background: #161b22; border: 1px solid #30363d; border-radius: 14px;
      padding: 18px; margin-bottom: 18px;
    }
    .card-head {
      display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;
    }
    .style-name { font-weight: 700; text-transform: capitalize; font-size: 15px; }
    button {
      background: #21262d; color: #e6edf3; border: 1px solid #30363d;
      padding: 5px 11px; border-radius: 7px; font-size: 12px; cursor: pointer;
    }
    button:hover { background: #30363d; }
    .img-wrap { display: flex; justify-content: center; padding: 6px 0; }
    .img-wrap img { max-width: 100%; height: auto; display: block; }
    code {
      display: block; margin-top: 10px; padding: 8px 10px;
      background: #0d1117; border: 1px solid #21262d; border-radius: 8px;
      font-size: 12px; color: #7ee787; overflow-x: auto; white-space: nowrap;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>ReadMe-RPCs</h1>
    <p class="sub">Live animated SVG now-playing cards for GitHub READMEs. Pick a style and copy the Markdown snippet.</p>
    <div class="controls">
      <label>Accent <input id="accent" type="color" value="#${config.defaultAccent}"/></label>
      <label><input id="animate" type="checkbox" ${config.defaultAnimate ? "checked" : ""}/> Animate</label>
      <label><input id="source" type="checkbox" ${config.defaultShowSource ? "checked" : ""}/> Source badge</label>
      <label><input id="progress" type="checkbox" ${config.defaultShowProgress ? "checked" : ""}/> Progress bar</label>
      <button id="refresh">Refresh Now</button>
    </div>
    <div id="grid"></div>
  </div>
  <script>
    const STYLES = ${stylesJson};
    const BASE = ${JSON.stringify(basePath)};
    const grid = document.getElementById("grid");
    const accentEl = document.getElementById("accent");
    const animateEl = document.getElementById("animate");
    const sourceEl = document.getElementById("source");
    const progressEl = document.getElementById("progress");

    function buildUrl(style, bust = false) {
      const p = new URLSearchParams();
      if (style !== "classic") p.set("style", style);
      const hex = accentEl.value.replace(/^#/, "");
      if (hex !== "1ed760") p.set("accent", hex);
      if (!animateEl.checked) p.set("animate", "false");
      if (!sourceEl.checked) p.set("show_source", "false");
      if (!progressEl.checked) p.set("show_progress", "false");
      if (bust) p.set("_", String(Date.now()));
      const qs = p.toString();
      return qs ? BASE + "?" + qs : BASE;
    }

    function render() {
      const origin = location.origin;
      grid.innerHTML = "";
      for (const s of STYLES) {
        const rel = buildUrl(s, false);
        const full = origin + rel;
        const md = "![Now Playing](" + full + ")";
        const div = document.createElement("div");
        div.className = "card";
        div.innerHTML =
          '<div class="card-head">' +
            '<span class="style-name">' + s + '</span>' +
            '<button data-md="' + md.replace(/"/g, "&quot;") + '">Copy Markdown</button>' +
          '</div>' +
          '<div class="img-wrap"><img src="' + buildUrl(s, true) + '" alt="' + s + ' preview"/></div>' +
          '<code>' + md.replace(/</g, "&lt;") + '</code>';
        div.querySelector("button").addEventListener("click", (e) => {
          navigator.clipboard?.writeText(md);
          e.target.textContent = "Copied!";
          setTimeout(() => (e.target.textContent = "Copy Markdown"), 1200);
        });
        grid.appendChild(div);
      }
    }

    accentEl.addEventListener("input", render);
    animateEl.addEventListener("change", render);
    sourceEl.addEventListener("change", render);
    progressEl.addEventListener("change", render);
    document.getElementById("refresh").addEventListener("click", render);
    render();
  </script>
</body>
</html>`;
}

async function handleRequest(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";

  if (IMAGE_PATHS.has(pathname)) {
    try {
      const track = await getLatestTrack(false);
      const artDataUri = track ? await resolveTrackArt(track) : null;
      const svg = renderCard(track, url.searchParams, artDataUri);
      const body = Buffer.from(svg, "utf8");

      res.writeHead(200, {
        ...NO_CACHE_HEADERS,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Length": String(body.length),
        "X-Content-Type-Options": "nosniff",
        "X-ReadMe-RPC-Provider": track?.provider || "none",
        "X-ReadMe-RPC-Playing": track?.playing ? "true" : "false",
      });
      if (req.method === "HEAD") {
        res.end();
      } else {
        res.end(body);
      }
    } catch (err) {
      console.error("[server] render error:", err);
      const fallback = Buffer.from(renderCard(state.lastPlayed, url.searchParams, null), "utf8");
      res.writeHead(200, {
        ...NO_CACHE_HEADERS,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Length": String(fallback.length),
      });
      res.end(req.method === "HEAD" ? undefined : fallback);
    }
    return;
  }

  if (pathname === "/api/status" || pathname === "/nowplaying.json" || pathname === "/nowplayingstatus.json") {
    const track = await getLatestTrack(false);
    const body = Buffer.from(
      JSON.stringify(
        {
          ok: true,
          providers: listConfiguredProviders(),
          styles: STYLE_NAMES,
          track,
        },
        null,
        2
      ),
      "utf8"
    );
    res.writeHead(200, {
      ...NO_CACHE_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": String(body.length),
    });
    res.end(req.method === "HEAD" ? undefined : body);
    return;
  }

  if (pathname === "/health") {
    const body = Buffer.from(
      JSON.stringify({
        ok: true,
        providers: listConfiguredProviders(),
        hasLastPlayed: Boolean(state.lastPlayed),
      }),
      "utf8"
    );
    res.writeHead(200, {
      ...NO_CACHE_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": String(body.length),
    });
    res.end(req.method === "HEAD" ? undefined : body);
    return;
  }

  if (pathname === "/" || pathname === "/preview" || pathname === "/nowplayingstatus/preview") {
    const html = Buffer.from(previewHtml("/nowplayingstatus"), "utf8");
    res.writeHead(200, {
      ...NO_CACHE_HEADERS,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": String(html.length),
    });
    res.end(req.method === "HEAD" ? undefined : html);
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
}

async function start() {
  await state.init();

  // Warm initial state immediately
  await getLatestTrack(true).catch((err) => console.warn("[poll] initial check failed:", err.message));

  // Background poller keeps last-played.json up-to-date even when nobody views the README
  const timer = setInterval(() => {
    getLatestTrack(true).catch((err) => console.warn("[poll] background error:", err.message));
  }, config.pollIntervalMs);
  timer.unref();

  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      console.error("[server] unhandled error:", err);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      }
      res.end("Internal Server Error");
    });
  });

  server.listen(config.port, config.host, () => {
    console.log(
      `[ReadMe-RPCs] listening on http://${config.host}:${config.port} | providers: ${listConfiguredProviders().join(", ")}`
    );
  });

  const shutdown = () => {
    clearInterval(timer);
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start();
