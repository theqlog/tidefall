// Best effort. Never send room credentials, names or board contents.
export function report(game, round, move, done, points, score) {
  try {
    const key = game + ".browser";
    const browser = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, browser);
    fetch("./stat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ browser, round, move, done, points, score }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* Storage may be unavailable. */ }
}
