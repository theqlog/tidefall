// Copied into each standalone Node game. All counters cover this process only.
import { timingSafeEqual } from "node:crypto";

export function metrics(kind) {
  const browsers = new Set(), rounds = new Map(), hours = new Map();
  const bloom = kind === "blockudoku";
  const extra = bloom ? { "Best score": 0, "Units cleared": 0 } :
    { "Pass & play": 0, Rematches: 0, [kind === "tidefall" ? "Ejections" : "Boxes claimed"]: 0 };
  let started = 0, finished = 0, last = null;
  const hour = 3600000;

  function record(id, move, done, points, score = 0) {
    const previous = rounds.get(id);
    if (previous && (previous.done || previous.move >= move)) return;
    last = Date.now();
    if (!previous) {
      started++;
      if (!bloom && typeof id === "string") extra["Pass & play"]++;
      const slot = Math.floor(last / hour);
      hours.set(slot, (hours.get(slot) || 0) + 1);
      hours.delete(slot - 24);
    }
    if (done) finished++;
    const key = bloom ? "Units cleared" : kind === "tidefall" ? "Ejections" : "Boxes claimed";
    extra[key] += Math.max(0, points - (previous?.points || 0));
    if (bloom) extra["Best score"] = Math.max(extra["Best score"], score);
    rounds.set(id, { move, done, points, last });
  }

  function online(room, type) {
    if (!room.ready) return;
    if (type === "rematch") {
      extra.Rematches++;
      rounds.delete(room);
    }
    const s = room.state;
    const tide = kind === "tidefall";
    record(room, room.version, tide ? !!s.result : s.result !== null,
      tide ? 28 - s.board.filter(Boolean).length : s.score[1] + s.score[2]);
  }

  function snapshot(waiting = 0) {
    const now = Date.now();
    let active = 0, idle = 0;
    for (const round of rounds.values()) {
      if (!round.done) {
        if (now - round.last < 900000) active++;
        else idle++;
      }
    }
    return { since: Math.floor(performance.timeOrigin), now, started, finished, active, idle,
      waiting, browsers: browsers.size, last, hours: Object.fromEntries(hours), extra };
  }

  const uuid = /^[a-f0-9-]{36}$/;
  async function handle(req, res, waiting) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (req.method === "POST" && req.headers["content-type"] === "application/json") {
      try {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 512) throw Error();
        }
        const { browser, round, move, done, points, score = 0 } = JSON.parse(body);
        if (typeof browser === "string" && uuid.test(browser) && browsers.size < 100000)
          browsers.add(browser);
        if (typeof round === "string" && uuid.test(round) && typeof done === "boolean" &&
            [move, points, score].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1e8) &&
            (rounds.size < 25000 || rounds.has(round)))
          record(round, move, done, points, score);
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
      return;
    }
    const password = process.env.STAT_PASSWORD;
    if (!password || req.method !== "GET") return res.writeHead(404).end();
    const expected = Buffer.from("Basic " + Buffer.from("arcade:" + password).toString("base64"));
    const actual = Buffer.from(req.headers.authorization || "");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      return res.writeHead(401, { "WWW-Authenticate": 'Basic realm="Game stats"' }).end();
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(snapshot(waiting)));
  }
  setInterval(() => {
    for (const [id, r] of rounds)
      if (Date.now() - r.last > 86400000) rounds.delete(id);
    for (const slot of hours.keys())
      if (slot <= Math.floor(Date.now() / hour) - 24) hours.delete(slot);
  }, 600000).unref();
  return { online, snapshot, handle };
}
