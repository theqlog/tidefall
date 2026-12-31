import { metrics } from "./stats.mjs";
const stats = metrics("tidefall");
import { createServer } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import Pusher from "pusher";
import { start, play, setups } from "./public/rules.js";

const env = process.env;
const key = env.NEXT_PUBLIC_PUSHER_APP_KEY,
  cluster = env.NEXT_PUBLIC_PUSHER_APP_CLUSTER;
const secret = env.PUSHER_APP_SECRET_FILE
  ? readFileSync(env.PUSHER_APP_SECRET_FILE, "utf8").trim()
  : env.PUSHER_APP_SECRET;
const appId = env.PUSHER_APP_ID;
const push =
  key &&
  cluster &&
  secret &&
  appId &&
  new Pusher({ key, cluster, secret, appId, useTLS: true, timeout: 3000 });
const rooms = new Map();
setInterval(() => {
  for (const [id, r] of rooms)
    if (Date.now() - r.updated > 86400000) rooms.delete(id);
}, 600000).unref();

function action({ code, token, type, id, line, d, version }) {
  let r = rooms.get(code);
  if (type === "create") {
    if (!Number.isInteger(id) || !setups[id] || rooms.size >= 2000)
      throw Error("Cannot open room.");
    do {
      code = String(randomInt(100000, 1000000));
    } while (rooms.has(code));
    token = randomUUID();
    r = { tokens: [token], state: start(id), version: 0 };
    rooms.set(code, r);
  }
  if (!r) throw Error("Room missing or expired.");
  let changed = type === "create";
  if (type === "join" && r.tokens.length === 1 && token !== r.tokens[0]) {
    token = randomUUID();
    r.tokens.push(token);
    changed = true;
  }
  const side = r.tokens.indexOf(token) + 1;
  if (!side) throw Error("Room is full.");
  if (type === "move" || type === "rematch") {
    changed = true;
    if (version !== r.version || r.tokens.length !== 2)
      throw Error("Board changed. Please try again.");
    if (type === "move") {
      if (side !== r.state.turn) throw Error("Wait for your turn.");
      r.state = play(r.state, line, d);
    } else {
      if (!r.state.result) throw Error("Game still in progress.");
      r.state = start(r.state.id);
      r.tokens.reverse();
    }
  }
  if (changed) {
    r.ready = r.tokens.length === 2;
    r.updated = Date.now();
    r.version++;
    stats.online(r, type);
    if (push)
      push
        .trigger("tidefall-" + code, "refresh", {})
        .catch(() => console.warn("Notification failed. Polling continues."));
  }
  const { history, ...state } = r.state;
  return {
    state,
    version: r.version,
    ready: r.ready,
    side: r.tokens.indexOf(token) + 1,
    code,
    token,
    config: push ? { key, cluster } : null,
  };
}
const files = new Map(
  [
    "index.html",
    "theme.css",
    "style.css",
    "app.js",
    "report.js",
    "rules.js",
    "pusher.min.js",
  ].map((name) => [
    "/" + name,
    readFileSync(
      name === "pusher.min.js"
        ? "node_modules/pusher-js/dist/web/" + name
        : "public/" + name,
    ),
  ]),
);
export const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  if (path === "/stat")
    return stats.handle(req, res, [...rooms.values()].filter(r => !r.ready).length);
  res.setHeader("Cache-Control", "no-store");
  if (
    req.method === "POST" &&
    path === "/api" &&
    req.headers["content-type"] === "application/json"
  ) {
    res.setHeader("Content-Type", "application/json");
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) throw Error("Request too large.");
      }
      const data = JSON.parse(body);
      if (!["create", "join", "move", "rematch", "read"].includes(data.type))
        throw Error("Unknown request.");
      res.end(JSON.stringify(action(data)));
    } catch (e) {
      res.writeHead(400).end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  const file = files.get(path === "/" ? "/index.html" : path);
  if (!file) return res.writeHead(404).end();
  res.setHeader(
    "Content-Type",
    path.endsWith(".js")
      ? "text/javascript"
      : path.endsWith(".css")
        ? "text/css"
        : "text/html",
  );
  res.end(file);
});
if (import.meta.main)
  server.listen(Number(env.PORT || 3007), env.HOST || "127.0.0.1");
