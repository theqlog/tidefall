# Tidefall

A two-player marble duel with ten opening formations and three beacons. Black goes first. Eject six marbles or control all three beacons at the start of your turn. Tap How to play for replayable SVG examples of sliding, sidestepping and pushing. Reduced motion uses before and after views.

## Run locally

Use Node 24.3+ and run `npm ci`, `npm test`, then `npm start`. Open http://127.0.0.1:3007/ for pass and play or online rooms. Use separate browser profiles or devices for opposing seats. Share the six-digit code or copy the invite link. A room link invites the first guest to White. Reload the same URL in the same browser to recover your seat.

## Team demo

When Sequence is checked out alongside Tidefall, `npm run start:shared` loads its .env.local for local testing. This uses the same Pusher account and quota. Otherwise use the dedicated configuration below.

Copy .env.example to .env.local and fill in the four Pusher Channels settings using the same names as Sequence. Restart the server. The server also accepts PUSHER_APP_SECRET_FILE instead of a literal secret. Only public client settings reach the browser. Pusher events on tidefall-CODE carry empty refresh signals. The server checks seat tokens, turn and version and returns authoritative state. With Pusher disconnected, visible clients poll every 1.8 seconds. With Pusher connected, a 15-second check recovers missed events.

For a trusted Wi-Fi demo run `HOST=0.0.0.0 npm start` and share the host's LAN address with port 3007. For a hosted demo put one instance behind HTTPS. The following commands bind the container to host loopback for a reverse proxy.

```sh
docker build -t tidefall .
docker run --rm --env-file .env.local -p 127.0.0.1:3007:3007 tidefall
```

Serve at the site root or strip a trailing-slash prefix such as /games/tidefall/ at the proxy. Use one process. Rooms live in memory for 24 hours since the last change and disappear on restart. Keep room links private. This demo has no account system or public-service abuse protection.

## Rendering

SVG gradients and reusable marble shapes give depth without a WebGL context or a continuous render loop. Short move animations respect reduced motion. Web Audio synthesizes one-shot impacts after user interaction. Pusher JS only loads for configured online rooms. The shared theme snapshot comes from no-game-no-life/games/theme.css.
