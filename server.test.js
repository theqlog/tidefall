import { test } from "node:test";
import assert from "node:assert/strict";
import Pusher from "pusher";

test("room seats, Pusher invalidation, turn ownership and stale writes", async (t) => {
  const events = [];
  t.mock.method(Pusher.prototype, "trigger", async (...args) =>
    events.push(args),
  );
  Object.assign(process.env, {
    NEXT_PUBLIC_PUSHER_APP_KEY: "demo",
    NEXT_PUBLIC_PUSHER_APP_CLUSTER: "eu",
    PUSHER_APP_ID: "123",
    PUSHER_APP_SECRET: "test-secret",
    PUSHER_APP_SECRET_FILE: "",
  });
  const { server } = await import("./server.js");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  async function post(body) {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    return res.json();
  }
  const black = await post({ type: "create", id: 0 });
  const { code, token } = black;
  assert.match(code, /^[0-9]{6}$/);
  assert.equal(black.ready, false);
  assert.ok(!JSON.stringify(black).includes("test-secret"));
  const white = await post({ type: "join", code });
  assert.equal(white.side, 2);
  assert.ok((await post({ type: "join", code })).error);
  const move = { type: "move", code, version: white.version, line: [49], d: 4 };
  assert.ok((await post({ ...move, token: white.token })).error);
  const next = await post({ ...move, token });
  assert.equal(next.state.turn, 2);
  assert.ok((await post({ ...move, token })).error);
  assert.deepEqual(
    (await post({ type: "read", code, token: white.token })).state,
    next.state,
  );
  assert.equal(events.length, 3);
  assert.deepEqual(events[2], ["tidefall-" + code, "refresh", {}]);
});
