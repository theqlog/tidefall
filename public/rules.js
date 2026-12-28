// Axial coordinates, ordered top to bottom. Half a turn maps i to 60-i.
export const cells = [];
for (let r = -4; r <= 4; r++)
  for (let q = -4; q <= 4; q++) if (Math.abs(q + r) <= 4) cells.push([q, r]);
const vectors = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];
export const near = cells.map(([q, r]) =>
  vectors.map(([x, y]) =>
    cells.findIndex(([a, b]) => a === q + x && b === r + y),
  ),
);
export const lights = [28, 30, 32];
export const setups = [
  ["Breakwater", "11111 111111 1100010"],
  ["Twin coves", "11011 111111 1100011"],
  ["Crosscurrent", "00111 001111 0001111 00000111"],
  ["Archipelago", "10001 110011 1100011 10011001"],
  ["Manta", "00100 011110 1111111 10000001"],
  ["Fjord", "11011 110011 1100011 10000001"],
  ["Lagoon", "01110 110011 1000001 01111100"],
  ["Reef", "10101 010101 1010101 01010101"],
  ["Trident", "10101 111111 1001001 10000001"],
  ["Moonrise", "00000 011110 0111110 00111110"],
];
export function start(id = 0) {
  const board = Array(61).fill(0);
  const mask = setups[id][1].replaceAll(" ", "");
  for (let i = 0; i < mask.length; i++)
    if (mask[i] === "1") {
      board[i] = 2;
      board[60 - i] = 1;
    }
  const state = { board, turn: 1, ply: 0, id };
  state.history = { [key(state)]: 1 };
  return state;
}
const key = (s) => s.board.join("") + s.turn;
export function groups(s) {
  const lines = [];
  s.board.forEach((v, i) => {
    if (v !== s.turn) return;
    lines.push([i]);
    for (let d = 0; d < 3; d++) {
      const j = near[i][d];
      if (s.board[j] !== v) continue;
      lines.push([i, j]);
      const k = near[j][d];
      if (s.board[k] === v) lines.push([i, j, k]);
    }
  });
  return lines;
}
export function moves(s, line) {
  const out = [];
  for (let d = 0; d < 6; d++) {
    const to = line.map((i) => near[i][d]);
    if (to.includes(-1)) continue;
    const free = to.filter((i) => !line.includes(i));
    const pushed = [];
    if (free.length === 1) {
      let next = free[0];
      while (s.board[next] === 3 - s.turn) {
        pushed.push(next);
        next = near[next][d];
      }
      if (pushed.length >= line.length || s.board[next] === s.turn) continue;
    } else if (free.some((i) => s.board[i])) continue;
    out.push({ d, to, pushed, target: free[Math.floor(free.length / 2)] });
  }
  return out;
}
export function play(s, line, d) {
  if (
    s.result ||
    !Array.isArray(line) ||
    !groups(s).some(
      (g) => g.length === line.length && g.every((i, j) => i === line[j]),
    )
  )
    throw Error("Select a connected line.");
  const m = moves(s, line).find((m) => m.d === d);
  if (!m) throw Error("That move is blocked.");
  const board = s.board.slice();
  const from = [...line, ...m.pushed];
  from.forEach((i) => (board[i] = 0));
  for (const i of from) {
    const j = near[i][d];
    if (j >= 0) board[j] = s.board[i];
  }
  const turn = 3 - s.turn;
  const next = {
    board,
    turn,
    id: s.id,
    ply: s.ply + 1,
    last: { from, d },
    history: { ...s.history },
  };
  const k = key(next);
  next.history[k] = (next.history[k] || 0) + 1;
  if (board.filter((x) => x === turn).length <= 8)
    next.result = [s.turn, "Six ejections"];
  else if (!groups(next).some((g) => moves(next, g).length))
    next.result = [s.turn, "No legal moves"];
  else if (lights.every((i) => board[i] === turn))
    next.result = [turn, "Held all three beacons"];
  else if (next.history[k] >= 3) next.result = [0, "Threefold repetition"];
  return next;
}
