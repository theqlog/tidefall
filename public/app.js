import { report } from "./report.js";
let round;
import {
  cells,
  near,
  lights,
  start,
  setups,
  groups,
  moves,
  play,
} from "./rules.js";
const $ = (id) => document.getElementById(id);
const names = ["", "Black", "White"];
let id = 0,
  state = start(),
  selected = [],
  mode = "home",
  room,
  busy = false,
  audio;
let muted = localStorage.mute === "yes";
function speaker() {
  $("sound").innerHTML =
    '<svg width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z ' +
    (muted ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8M19 5q7 7 0 14") +
    '"/></svg>';
  $("sound").setAttribute("aria-pressed", String(!muted));
}
function clickSound(power = 1) {
  if (
    muted ||
    !window.AudioContext ||
    navigator.userActivation?.hasBeenActive === false
  )
    return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume().catch(() => {});
  for (let i = 0; i < power; i++) {
    const t = audio.currentTime + i * 0.055;
    for (const [freq, amp] of [
      [680, 0.09],
      [1640, 0.04],
      [315, 0.08],
    ]) {
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.frequency.value = freq / (1 + i * 0.22);
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }
}
speaker();
$("sound").onclick = () => {
  muted = !muted;
  localStorage.mute = muted ? "yes" : "no";
  speaker();
  clickSound();
};
const guide = document.querySelector("dialog");
const lessons = [...$("lessons").children];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let lesson = 0;
$("help").onclick = () => {
  guide.showModal();
  guide.scrollTop = 0;
  showMove(0);
};
$("close").onclick = () => guide.close();
guide.onclose = () => $("demo").replaceChildren();
lessons.forEach((button, i) => (button.onclick = () => showMove(i)));
$("replay").onclick = () =>
  showMove(lesson, $("replay").textContent === "After");

function showMove(index, after = false) {
  lesson = index;
  lessons.forEach((button, i) =>
    button.setAttribute("aria-pressed", i === index),
  );
  $("caption").textContent = [
    "Slide two black marbles one space to the right.",
    "Shift all three diagonally into clear spaces.",
    "Three push two. The last white marble falls off the edge.",
  ][index];
  const side = index === 1,
    push = index === 2;
  const count = index === 0 ? 2 : 3;
  const dx = side ? 29 : 58,
    dy = side ? 50 : 0;
  const x = push ? 29 : side ? 101 : 116,
    y = side ? 38 : 63;
  const row = (left, top, length) =>
    Array.from(
      { length },
      (_, i) =>
        `<g transform="translate(${left + i * 58} ${top})">${circle(26, "url(#lip)")}${circle(24, "url(#pit)")}</g>`,
    ).join("");
  const stone = (i, color) =>
    `<g transform="translate(${x + i * 58} ${y})"><use href="#marble${color}"/>${color === 1 ? '<circle r="26" fill="none" stroke="#73ffe1" stroke-width="3"/>' : ""}</g>`;
  $("demo").innerHTML = `
    ${push ? '<path fill="#071c27" d="M294 0H348V126H294Z"/><path stroke="#f3cb86" stroke-width="4" d="M294 0V126"/>' : ""}
    ${row(x, y, push ? 5 : 3)}
    ${side ? row(x + dx, y + dy, 3) : ""}
    <g id="demoLine">
      ${Array.from({ length: count }, (_, i) => stone(i, 1)).join("")}
      ${push ? stone(3, 2) + '<g id="depart">' + stone(4, 2) + "</g>" : ""}
    </g>
    <g id="direction" transform="translate(${side ? x + 58 + dx : x + 116} ${y + dy}) rotate(${side ? 60 : 0})">
      ${circle(17, "#83ffe1")}
      <path d="M-9 0H9M1 -8L9 0L1 8" fill="none" stroke="#062935" stroke-width="4"/>
    </g>`;
  const destination = `translate(${dx}px,${dy}px)`;
  if (reducedMotion.matches) {
    $("replay").textContent = after ? "Before" : "After";
    if (after) {
      $("demoLine").style.transform = destination;
      $("direction").remove();
      $("depart")?.remove();
    }
    return;
  }
  $("replay").textContent = "Replay";
  const timing = { fill: "forwards", easing: "ease-in-out" };
  $("direction").animate([{ opacity: 1 }, { opacity: 0 }], {
    ...timing,
    delay: 950,
    duration: 180,
  });
  $("demoLine").animate(
    [{ transform: "translate(0,0)" }, { transform: destination }],
    { ...timing, delay: 1130, duration: 800 },
  );
  $("depart")?.animate([{ opacity: 1 }, { opacity: 0 }], {
    ...timing,
    delay: 1560,
    duration: 370,
  });
}

const points = cells.map(([q, r]) => [(q + r / 2) * 58, r * 50.23]);
const hex = (r) =>
  Array.from({ length: 6 }, (_, i) =>
    [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r].join(
      ",",
    ),
  ).join(" ");
const polygon = (r, c, y = 0) =>
  `<polygon points="${hex(r)}" transform="translate(0 ${y})" fill="${c}"/>`;
const circle = (r, c, y = 0) => `<circle r="${r}" cy="${y}" fill="${c}"/>`;
function gradient(name, colors, radial = false) {
  const kind = radial ? "radialGradient" : "linearGradient";
  return `<${kind} id="${name}" ${radial ? 'cx=".34" cy=".24" r=".76"' : 'x2=".22" y2="1"'}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</${kind}>`;
}
$("board").innerHTML = `<defs>
${gradient("metal", ["#ffebba", "#c08a48", "#ffe6a5", "#885128", "#f4bd72"])}
${gradient("sea", ["#26747a", "#15525d", "#103b49"])}
${gradient("pit", ["#041924", "#0e3944", "#235762"])}
${gradient("lip", ["#0b323a", "#205360", "#6dabab"])}
${gradient("b1", ["#8595a7", "#344657", "#132334", "#08121d", "#020815", "#233847"], true)}
${gradient("b2", ["#ffffff", "#fffcf1", "#f7edd7", "#e3d4ba", "#ac9980", "#f9e9c8"], true)}
${[1, 2].map((v) => `<g id="marble${v}">${circle(25, "#0005", 3)}${circle(24, "url(#b" + v + ")")}<ellipse cx="-7" cy="-13" rx="8" ry="4" transform="rotate(-29 -7 -13)" fill="#fff" opacity=".56"/><circle cx="-15" cy="-5" r="1.6" fill="#fffd"/></g>`).join("")}
</defs>
${polygon(297, "#030e19", 10)}${polygon(296, "url(#metal)", 6)}${polygon(297, "#081e29", 3)}
${polygon(297, "url(#metal)")}${polygon(294, "#0b2933")}${polygon(282, "url(#metal)")}${polygon(280, "url(#sea)")}
${vectorsOfRim()}
${points.map(([x, y], i) => `<g transform="translate(${x} ${y})">${circle(26, lights.includes(i) ? "#ffce77" : "url(#lip)")}${circle(24, "url(#pit)")}${lights.includes(i) ? '<path fill="#ffcf79" d="M0 -13Q1 -1 10 0Q1 1 0 13Q-1 1 -10 0Q-1 -1 0 -13"/>' : ""}</g>`).join("")}
<g id="stones"></g><g id="actions"></g>`;
function vectorsOfRim() {
  return Array.from(
    { length: 6 },
    (_, i) =>
      `<g transform="rotate(${60 * i})" fill="#ffda91"><path d="M-124 -249H-11M11 -249H124" stroke="#b6975c"/><path d="M-8 -249L0 -253L8 -249L0 -245Z"/></g>`,
  ).join("");
}
function draw(animate = false, previous) {
  const active =
    mode !== "home" &&
    !state.result &&
    (!room || (room.ready && room.side === state.turn));
  const options = selected.length ? moves(state, selected) : [];
  let stones = "",
    actions = "";
  points.forEach(([x, y], i) => {
    const v = state.board[i],
      choice = options.find((m) => m.target === i);
    const prev = state.last?.from.find((j) => near[j][state.last.d] === i);
    const tr = `translate(${x} ${y})`;
    if (v) {
      let slide = "";
      if (
        animate &&
        prev !== undefined &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        slide = `<animateTransform attributeName="transform" type="translate" from="${points[prev].join(" ")}" to="${x} ${y}" dur=".18s" begin="indefinite"/>`;
      }
      stones += `<g transform="${tr}">${slide}<use href="#marble${v}"/>${selected.includes(i) ? '<circle r="26" fill="none" stroke="#73ffe1" stroke-width="4"/>' : prev !== undefined ? '<path d="M-8 26H8" stroke="#ffe096" stroke-width="3"/>' : ""}</g>`;
    }
    if (choice)
      actions += `<g transform="${tr} rotate(${choice.d * 60})">${circle(18, "#83ffe1")}<path d="M-10 0H9M1 -8L9 0L1 8" fill="none" stroke="#062935" stroke-width="4"/></g>`;
    if (active && (choice || v === state.turn))
      actions += `<circle class="hit" role="button" tabindex="0" aria-label="${choice ? "Move to" : "Select"} ${i + 1}" data-i="${i}" transform="${tr}" r="28" fill="transparent"/>`;
  });
  if (
    animate &&
    previous &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const edge = state.last.from.find((i) => near[i][state.last.d] < 0);
    if (edge !== undefined) {
      const [x, y] = points[edge],
        angle = (state.last.d * Math.PI) / 3;
      stones += `<g transform="translate(${x} ${y})"><g class="fall"><use href="#marble${previous[edge]}"/></g><animateTransform attributeName="transform" type="translate" from="${x} ${y}" to="${x + 48 * Math.cos(angle)} ${y + 48 * Math.sin(angle)}" dur=".27s" begin="indefinite" fill="freeze"/></g>`;
    }
  }
  $("stones").innerHTML = stones;
  $("actions").innerHTML = actions;
  document
    .querySelectorAll("animateTransform")
    .forEach((el) => el.beginElement());
}
function select(e) {
  if (busy || !e.target.dataset.i) return;
  const i = Number(e.target.dataset.i);
  const move =
    selected.length && moves(state, selected).find((m) => m.target === i);
  if (move) {
    if (room) return submit("move", { line: selected, d: move.d });
    update(play(state, selected, move.d));
    return;
  }
  const wanted = selected.includes(i)
    ? selected.filter((j) => j !== i)
    : [...selected, i];
  selected = wanted.length
    ? groups(state).find(
        (g) => g.length === wanted.length && wanted.every((j) => g.includes(j)),
      ) || [i]
    : [];
  clickSound();
  draw();
  $("notice").textContent =
    selected.length && !moves(state, selected).length
      ? "Blocked. Add a neighbor or choose another line."
      : "";
  if (e.type === "keydown")
    document.querySelector('[data-i="' + i + '"]')?.focus();
}
$("board").onclick = select;
$("board").onkeydown = (e) => {
  if (["Enter", " "].includes(e.key)) {
    e.preventDefault();
    select(e);
  }
};
function update(next) {
  if (mode === "local") {
    if (!next.ply) round = crypto.randomUUID?.();
    report("tidefall", round, next.ply, !!next.result, 28 - next.board.filter(Boolean).length);
  }
  const previous = state.board;
  const advance = next.ply === state.ply + 1;
  if (advance)
    clickSound(
      next.result
        ? 4
        : next.board.filter(Boolean).length < state.board.filter(Boolean).length
          ? 3
          : 2,
    );
  state = next;
  selected = [];
  render();
  draw(advance, previous);
}
const button = (id, text, cls = "") =>
  `<button id="${id}" class="${cls}">${text}</button>`;
function render() {
  $("notice").textContent = "";
  if (mode === "home") {
    $("panel").innerHTML = `<small>Marble duel &nbsp; / &nbsp; 2 players</small>
    <h1>Command<br> the tide.</h1><p>Push six rivals over the edge or hold all three beacons through your opponent’s turn.</p>
    <div class="switch">${button("back", "‹")}<div><small>Setup ${String(id + 1).padStart(2, "0")} / 10</small><strong>${setups[id][0]}</strong></div>${button("next", "›")}</div>
    ${button("create", "Create private room", "primary wide")}<div class="row">${button("join", "Join room")}${button("local", "Pass & play")}</div>`;
    for (const [name, step] of [
      ["back", -1],
      ["next", 1],
    ]) {
      $(name).setAttribute(
        "aria-label",
        step === 1 ? "Next setup" : "Previous setup",
      );
      $(name).onclick = () => {
        id = (id + step + 10) % 10;
        clickSound();
        update(start(id));
        $(name).focus({ preventScroll: true });
      };
    }
    $("create").onclick = () => submit("create", { id });
    $("local").onclick = () => {
      mode = "local";
      clickSound();
      update(start(id));
    };
    $("join").onclick = () => join("");
    return;
  }
  const { board, result, turn, ply } = state;
  const label = room
    ? "Room " + room.code + " · You’re " + names[room.side]
    : "Pass & play · " + setups[state.id][0];
  const score = names
    .slice(1)
    .map(
      (name, i) =>
        `<div class="${turn === i + 1 && !result ? "current" : ""}"><i class="ball ${i ? "white" : ""}"></i>${name}<span>${14 - board.filter((v) => v === 2 - i).length} / 6</span></div>`,
    )
    .join("");
  const title = result
    ? result[0]
      ? names[result[0]] + " wins"
      : "Draw"
    : names[turn] + " to move";
  const threat = lights.every((i) => board[i] === 3 - turn);
  $("panel").innerHTML =
    `<small>${label}</small>` +
    (room && !room.ready
      ? `<h2>Invite a rival</h2><p>Share this 6-digit code or send the link. Black starts when White joins.</p><h2>${room.code}</h2>${button("copy", "Copy invite link", "wide primary")}`
      : `<h2 aria-live="polite">${title}</h2><p>${result ? result[1] : threat ? "All beacons occupied! Break the hold this turn." : room && room.side !== turn ? "Waiting for your opponent…" : "Tap 1–3 in a line, then tap an arrow."}</p>
    <div class="scores">${score}</div><small>Move ${ply + (result ? 0 : 1)} · Ejections</small>
    ${result ? button("again", room ? "Rematch · swap sides" : "Play again", "wide primary") : ""}`) +
    button("home", "Back to lobby", "link wide");
  $("home").onclick = () => location.assign(location.pathname);
  if ($("again"))
    $("again").onclick = () => (room ? submit("rematch") : update(start(id)));
  if ($("copy"))
    $("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        $("copy").textContent = "Link copied";
      } catch {
        prompt("Copy this link", location.href);
      }
    };
}
function join(code) {
  $("panel").innerHTML =
    `<small>Player two</small><h2>Join a room</h2><form><input class="wide" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" aria-label="Room code" placeholder="6-digit code" autocomplete="off"><button class="wide primary">Join game</button></form>${button("cancel", "Cancel", "wide link")}`;
  const field = document.querySelector("input");
  field.value = code;
  field.focus();
  document.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const code = field.value.trim();
    submit("join", { code, token: localStorage["seat-" + code] });
  };
  $("cancel").onclick = () => location.assign(location.pathname);
}
let online = false,
  reading = false;
function subscribe({ config, code }) {
  if (config) {
    const script = document.createElement("script");
    script.src = "pusher.min.js";
    script.onload = () => {
      const client = new Pusher(config.key, {
        cluster: config.cluster,
        forceTLS: true,
        enabledTransports: ["ws", "wss"],
      });
      const channel = client.subscribe("tidefall-" + code);
      channel.bind("pusher:subscription_succeeded", () => {
        online = true;
        submit("read");
      });
      client.connection.bind("state_change", ({ current }) => {
        if (current !== "connected") online = false;
      });
      channel.bind("refresh", () => submit("read"));
    };
    document.head.append(script);
  }
  function poll() {
    if (!document.hidden) submit("read");
    setTimeout(poll, online ? 15000 : 1800);
  }
  setTimeout(poll, 1800);
  document.onvisibilitychange = () => {
    if (!document.hidden) submit("read");
  };
}
async function submit(type, extra = {}) {
  const read = type === "read";
  if (read ? reading : busy) return;
  if (read) reading = true;
  else {
    busy = true;
    clickSound();
  }
  try {
    const body = {
      type,
      code: room?.code,
      token: room?.token,
      version: room?.version,
      ...extra,
    };
    const response = await fetch("api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(7500),
    });
    const data = await response.json();
    if (data.error) throw Error(data.error);
    if ($("notice").textContent === "Reconnecting…")
      $("notice").textContent = "";
    if (room && room.version >= data.version) return;
    const initial = !room;
    if (data.ready && !room?.ready) report("tidefall");
    room = data;
    mode = "online";
    localStorage["seat-" + room.code] = room.token;
    history.replaceState(null, "", "?room=" + room.code);
    update(room.state);
    if (initial) subscribe(room);
  } catch (e) {
    $("notice").textContent =
      e instanceof TypeError || e.name === "TimeoutError"
        ? room
          ? "Reconnecting…"
          : "Could not reach the server. Try again."
        : e.message;
  } finally {
    if (read) reading = false;
    else busy = false;
  }
}
update(state);
const invite = new URLSearchParams(location.search).get("room");
if (/^[0-9]{6}$/.test(invite)) {
  join(invite);
  if (localStorage["seat-" + invite])
    submit("join", { code: invite, token: localStorage["seat-" + invite] });
}
