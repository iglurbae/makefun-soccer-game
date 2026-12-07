[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/iglurbae/makefun-soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/iglurbae/makefun-soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Lantern Cup — Harbor Lanterns vs Ember Rovers

An original five-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600). Under the harbor lights, the Harbor Lanterns meet the Ember Rovers for ninety minutes: pass to shape the move, sprint on borrowed stamina, shoot when the keeper is beaten, and hear the crowd rise when the ball crosses the line.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: every file the game loads lives under `game/`, all art is drawn in code on canvas, and all sound is synthesised with WebAudio.

## The match

- **Five a side** — keeper, two defenders, a midfielder and a forward per team, in original kits: teal-and-gold Harbor Lanterns against red Ember Rovers.
- **Passing that travels** — a pass finds the teammate best placed up the pitch; dribbling is slower than running free, so shaping a move beats chasing the ball.
- **Shooting with lift and curve** — shots rise off the ground and bend; keepers dive and parry, and a parried ball stays live.
- **Pressing and stamina** — opponents press the carrier and can win the ball with a sustained tackle; sprinting drains stamina and a tired player runs slower.
- **A match that ends** — the clock counts a full ninety minutes down to the whistle, with kickoff, goal celebrations (confetti, crowd swell, GOAL! banner) and a full-time screen with the result, shots, passes and a restart.

## Controls

- **Move:** `WASD` / arrow keys
- **Pass:** `X` (or click toward a teammate)
- **Shoot:** `C` (or click in the attacking third to aim)
- **Sprint:** hold `Shift` (drains stamina)
- **Switch player:** `Tab`
- **Pause:** `P` — **Mute:** `M` — **Start / restart:** `Enter` / `Space`

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot and loop; `game/src/match.js` — kickoff, goal, clock and full-time state; `game/src/physics.js` — ball and player movement, kicks, tackles and saves; `game/src/ai.js` — teammate support, opponent pressing and keeper dives; `game/src/input.js` — keyboard and mouse; `game/src/render.js` — pitch, players, ball, scoreboard and crowd; `game/src/audio.js` — synthesised sounds; `game/src/config.js` — tuning, palette and teams; `game/src/random.js` — seeded random; `game/src/shots.js` — the staged screenshot scenes.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game's own code in headless Chromium (`shots.json` lists the `?shot=` scenes).

## License

MIT — see [LICENSE](LICENSE).
