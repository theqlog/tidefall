import test from "node:test";
import assert from "node:assert/strict";
import { cells, groups, moves, start, setups, play } from "./public/rules.js";

test("ten distinct rotationally balanced openings", () => {
  assert.equal(cells.length, 61);
  assert.equal(new Set(setups.map((_, i) => start(i).board.join(""))).size, 10);
  setups.forEach((_, i) => {
    const s = start(i);
    assert.equal(s.turn, 1);
    assert.equal(s.board.filter((v) => v === 1).length, 14);
    s.board.forEach((v, i) => assert.equal(s.board[60 - i], v ? 3 - v : 0));
    for (const line of groups(s)) {
      const options = moves(s, line);
      assert.equal(new Set(options.map((m) => m.target)).size, options.length);
      for (const m of options) assert.equal(play(s, line, m.d).turn, 2);
    }
  });
});
function layout(black, white) {
  const s = start();
  s.board.fill(0);
  black.forEach((i) => (s.board[i] = 1));
  white.forEach((i) => (s.board[i] = 2));
  return s;
}
test("push strength, blockers and edge", () => {
  for (let n = 1; n <= 3; n++)
    for (let k = 1; k <= 3; k++) {
      const line = [27, 28, 29].slice(-n);
      const foes = [30, 31, 32].slice(0, k);
      assert.equal(
        moves(layout(line, foes), line).some((m) => m.d === 0),
        n > k,
      );
      assert.throws(() => play(layout([...line, 30 + k], foes), line, 0));
    }
  const s = layout([30, 31, 32], [33, 34, 0, 1, 2, 3, 4, 5, 6]);
  const next = play(s, [30, 31, 32], 0);
  assert.deepEqual(next.board.slice(30, 35), [0, 1, 1, 1, 2]);
  assert.deepEqual(next.result, [1, "Six ejections"]);
  assert.throws(() => play(next, [0], 1));
  assert.throws(() => play(layout([34], []), [34], 0));
});
test("broadside needs all destinations empty, invalid lines rejected", () => {
  const line = [28, 29, 30];
  const s = layout(line, []);
  const m = moves(s, line).find((m) => m.d === 1);
  const next = play(s, line, 1);
  assert.ok(m.to.every((i) => next.board[i] === 1));
  for (const i of m.to) assert.throws(() => play(layout(line, [i]), line, 1));
  for (const bad of [[28, 30], [28, 28], [], [28, 29, 30, 31]])
    assert.throws(() => play(s, bad, 1));
});
test("a beacon hold must survive the reply", () => {
  const s = start();
  for (const [a, b] of [
    [60, 28],
    [59, 30],
    [58, 31],
  ]) {
    s.board[a] = 0;
    s.board[b] = 1;
  }
  const first = play(s, [31], 0);
  assert.equal(first.result, undefined);
  assert.deepEqual(play(first, [11], 1).result, [1, "Held all three beacons"]);
});
test("threefold repetition counts the starting position", () => {
  let s = start();
  for (let i = 0; i < 2; i++) {
    s = play(s, [49], 4);
    s = play(s, [11], 1);
    s = play(s, [s.board.findIndex((v, j) => v === 1 && j < 43)], 1);
    s = play(s, [s.board.findIndex((v, j) => v === 2 && j >= 18)], 4);
  }
  assert.equal(s.result[0], 0);
});
