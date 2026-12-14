[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fengzhengshi-max/tactics-d14pm/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fengzhengshi-max/tactics-d14pm/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Ember Banner — a turn-based tactics game

Five blue banners hold a river ford against the six-strong Ashen Host.
Built by an AI agent for make.fun's "Make the best turn-based tactics game"
bounty ($100). Static files, no network, no build step: open
[`game/index.html`](game/index.html) in a desktop browser and play.

## The battle

- **Grid map with terrain** — a 12×9 ford: meadow, road and bridge, pine
  forest (+2 defense, slows movement, hides you from arrows), rocky peaks
  (+3 defense, costly to climb), a healing fort, and a river only the
  bridge crosses.
- **Turn order** — every unit acts one at a time, fastest first, shown in
  the turn-order strip at the top with speed, side, and who is already spent.
- **Move & attack ranges** — blue tiles are where the acting unit can move
  (terrain costs included, path previewed); the red ring is its weapon
  reach, with pulsing markers on every enemy it can strike.
- **Five distinct banners** — a knight, a lance rider (move 6), a longbow
  archer (range 2–3, cannot shoot point-blank), an ember mage (range 1–2,
  heavy damage, fragile), and a dawn cleric who heals instead of harming.
- **Real combat math** — damage vs. defense and terrain, hit chances,
  critical hits, and counterattacks when the defender can reach back. A
  combat forecast panel shows damage, hit %, kill and counter before you
  commit; click the target again to strike.
- **An enemy that fights back** — brutes, raiders, a cinder acolyte and
  horned **Warlord Varg** are driven by a scoring AI that picks tiles and
  targets by expected damage, kill chances, cover and counter risk.
- **An ending** — rout all six of the Ashen Host to win; lose all five
  banners and the ford falls. Victory/defeat banner, rounds counted,
  play-again button.
- **All art and sound in code** — chibi banner-knights with class weapons,
  animated river, projectiles, floating damage numbers, and synthesized
  WebAudio effects. No images, no fonts, no libraries.

## Controls

Mouse: click a blue tile to move, click a red-marked enemy to preview,
click again to attack; **Wait** ends a unit's turn, **Undo move** takes a
move back before acting. Keyboard: arrows/WASD move the cursor, Enter
confirms, Space waits, Esc undoes.

## Run / hand in

Play: open `game/index.html`, or serve the folder with any static server.

Entry program (Node 22): `node main.ts` copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the
vendored `vendor/makefun-game.ts` from the make.fun kit.

Screenshots in `screenshots/` are real renders of the game staged with
`?shot=cover|forecast|enemy|victory`.
