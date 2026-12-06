// Optional helper for legacy Spotify Web API users (requires Spotify Premium for live playback).
// Most users should use Lanyard (Discord RPC) or Local OS media reading instead — no Spotify API keys needed!
import http from "node:http";
import crypto from "node:crypto";
import { config } from "./src/config.js";

const PORT = 3000;
const SCOPES = "user-read-currently-playing user-read-recently-played";
const state = crypto.randomBytes(8).toString("hex");
const redirectUri = `http://127.0.0.1:${PORT}/callback`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);

  if (url.pathname === "/login") {
    const authUrl =
      "https://accounts.spotify.com/authorize?" +
      new URLSearchParams({
        response_type: "code",
        client_id: config.spotify.clientId,
        scope: SCOPES,
        redirect_uri: redirectUri,
        state,
      }).toString();
    res.writeHead(302, { Location: authUrl });
    res.end();
    return;
  }

  if (url.pathname === "/callback") {
    const code = url.searchParams.get("code");
    if (!code) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("Missing code parameter");
      return;
    }
    try {
      const basic = Buffer.from(
        `${config.spotify.clientId}:${config.spotify.clientSecret}`
      ).toString("base64");
      const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          authorization: `Basic ${basic}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          code,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      const data = await tokenRes.json();
      if (!data.refresh_token) {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end(`Failed to get refresh token: ${JSON.stringify(data)}`);
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        `<h1>Spotify Refresh Token</h1><p>Add this to your <code>.env</code> as <code>SPOTIFY_REFRESH_TOKEN</code>:</p><pre>${data.refresh_token}</pre>`
      );
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end(`Error: ${err.message}`);
    }
    return;
  }

  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end('<p>Visit <a href="/login">/login</a> to authorize Spotify.</p>');
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Spotify OAuth helper listening on http://127.0.0.1:${PORT}/login`);
  console.log(`Make sure ${redirectUri} is added as a Redirect URI in your Spotify Developer Dashboard.`);
});
