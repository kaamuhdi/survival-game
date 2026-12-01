![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)
[![make.fun rank](https://make.fun/badge/best-survival-game-20261130-2200/kaamuhdi/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![make.fun reward](https://make.fun/badge/best-survival-game-20261130-2200/kaamuhdi/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall — Bertahan di Malam Api

A complete, original day/night survival game that runs offline in a desktop browser from static files. No network requests, no build step, no libraries — just canvas, WebAudio and the files in `game/`.

Entry for the [make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200) (`best-survival-game-20261130-2200`).

## How to play

**Siang (day):** gather wood from trees, food from berry bushes and stone from rocks. Hold **E** beside a node to gather. Craft with the HUD buttons or keys **2 / 3 / 4**: a torch widens the light you carry, a campfire burns enemies and heals you, a trap snaps the first enemy that steps on it.

**Malam (night):** the wave comes — ember wolves, shades and brutes, more and stronger every night. Fight with **Space** (axe swing), stay near your campfire's light, eat with **1** to restore hunger and health. Survive until dawn: each survived night scores +100.

**Controls:** WASD / arrows to move, Shift to sprint (stamina), Space to attack, E (hold) to gather, 1 to eat, 2 torch, 3 campfire, 4 trap, P to pause. Touch screens get an on-screen d-pad and action buttons.

**Meters that matter:** HP, hunger and stamina are linked — hunger drains always, at zero hunger your health drains, and sprinting spends stamina. A campfire slowly heals you while you rest beside it.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Deterministic screenshots: `?shot=start|day|night|gameover&seed=7` stages a fixed scene (see `shots.json`).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Layout

```
main.ts            # hands the game in (copies game/ + screenshots/, writes dossier.json)
serve.ts           # tiny static server for local play
game/
  index.html       # canvas + UI shell
  src/config.js    # tuning numbers, palette
  src/random.js    # seeded RNG (deterministic worlds)
  src/input.js     # keyboard, mouse, touch
  src/player.js    # survivor: movement, stamina, hunger, HP, axe, eating
  src/resources.js # trees, bushes, rocks: spawn + gather
  src/craft.js     # torch, campfire, trap
  src/enemies.js   # wolves, shades, brutes: chase, burn, traps, axe hits
  src/waves.js     # night wave composition and trickle
  src/audio.js     # WebAudio synth sounds
  src/render.js    # world, lighting, HUD, screens
  src/shots.js     # deterministic ?shot= scenes
  src/game.js      # the simulation: one state, one fixed step
  src/main.js      # boot and the game loop
screenshots/       # 4 renders of the game's own code
```

## License

MIT — see [LICENSE](LICENSE).
