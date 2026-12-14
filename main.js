"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { searchGames } = require("./src/games");
const forum = require("./src/forum");

const games = JSON.parse(fs.readFileSync(path.join(__dirname, "seed", "games.json"), "utf8"));
const boards = JSON.parse(fs.readFileSync(path.join(__dirname, "seed", "boards.json"), "utf8"));
let store = forum.createStore();
const copy = (value) => JSON.parse(JSON.stringify(value));

function sendJson(res, status, value) {
  const bytes = Buffer.from(JSON.stringify(value), "utf8");
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": bytes.length,
    "cache-control": "no-store"
  });
  res.end(bytes);
}

function sendStatic(res, pathname) {
  const files = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/src/app.js": ["src/app.js", "text/javascript; charset=utf-8"],
    "/src/styles.css": ["src/styles.css", "text/css; charset=utf-8"]
  };
  let selected = files[pathname];
  if (!selected && /^\/assets\/[a-zA-Z0-9_./-]+$/.test(pathname) && !pathname.includes("..")) {
    const extension = path.extname(pathname).toLowerCase();
    const types = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };
    if (types[extension]) selected = [pathname.slice(1), types[extension]];
  }
  if (!selected) { res.writeHead(404); res.end("Not found"); return; }
  const file = path.join(__dirname, selected[0]);
  if (!fs.existsSync(file)) { res.writeHead(404); res.end("Not found"); return; }
  const bytes = fs.readFileSync(file);
  res.writeHead(200, {
    "content-type": selected[1],
    "content-length": bytes.length,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(bytes);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const pathname = url.pathname;
    if (req.method === "GET" && !pathname.startsWith("/api/") && pathname !== "/health") {
      sendStatic(res, pathname);
      return;
    }
    if (req.method === "GET" && pathname === "/health") {
      sendJson(res, 200, { ok: true });
      return;
    }
    if (req.method === "GET" && pathname === "/api/games") {
      sendJson(res, 200, { ok: true, games: copy(games) });
      return;
    }
    if (req.method === "GET" && pathname === "/api/games/search") {
      sendJson(res, 200, { ok: true, games: copy(searchGames(games, url.searchParams.get("q"))) });
      return;
    }
    if (req.method === "GET" && pathname === "/api/boards") {
      sendJson(res, 200, { ok: true, boards: copy(boards) });
      return;
    }
    if (req.method === "POST" && pathname === "/api/reset") {
      store = forum.createStore();
      sendJson(res, 200, { ok: true });
      return;
    }

    let body = {};
    if (req.method !== "GET") {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1024 * 1024) { sendJson(res, 413, { ok: false, error: "BODY_TOO_LARGE" }); return; }
        chunks.push(chunk);
      }
      const source = Buffer.concat(chunks).toString("utf8");
      body = source ? JSON.parse(source) : {};
    }
    const authorization = req.headers.authorization || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : null;
    const response = forum.handle(store, req.method, url.pathname + url.search, body, {
      token,
      games: copy(games),
      boards: copy(boards)
    });
    sendJson(res, 200, response);
  } catch (error) {
    console.error(error);
    sendJson(res, error instanceof SyntaxError ? 400 : 500, {
      ok: false,
      error: error instanceof SyntaxError ? "INVALID_JSON" : "SERVER_ERROR"
    });
  }
});

const port = Number(process.env.PORT || 8000);
server.listen(port, "0.0.0.0", () => console.log(`Game forum listening on ${port}`));
