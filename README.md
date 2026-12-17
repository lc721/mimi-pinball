# Pip's Woodland Pinball 🦊⭐

A browser pinball machine starring **Pip the fox**, made for Mimi and Dad.
No installs, no internet, no build step: just open `index.html`.

## How to play

1. Double-click `index.html` in Finder (it opens in your web browser).
2. Choose **1 Player** or **2 Players (Mimi vs. Dad)** and type the player names.
3. Click **Start Game** (or press **Space**).
4. Hold **Space** to pull back the plunger, then let go to launch the ball around the top arch.
5. Use the flippers to keep the ball in play and hit the bumpers, stars and lanes!

You can also serve it locally, e.g. `python3 -m http.server 8000` and open http://localhost:8000.

## Controls

| Action | Keys |
| --- | --- |
| Left flipper | `←` or `Z` or `A` |
| Right flipper | `→` or `/` or `D` |
| Launch ball (plunger) | Hold & release `Space` or `↓` |
| Gentle nudge | `↑` (3 nudges in a short time = TILT!) |
| Pause | `P` |
| Sound on/off | `S` |
| New game | `R` |

On-screen buttons: Start Game, 1/2 Player toggle, Sound, New Game (plus touch flipper/launch buttons on touch screens).

## Features

- Realistic fixed-timestep physics (12 sub-steps per frame) so the steel ball never tunnels through walls or flippers.
- Rotating flipper physics: tip shots rocket up the table, and a held-up flipper can cradle the ball.
- Spring plunger with power gauge; the ball travels up the shooter lane and around the arch through a one-way gate.
- 3 top rollover lanes **P - I - P**: lighting all three raises the bonus multiplier (up to 5x).
- 3 woodland pop bumpers (mushroom, acorn, berry) with flashes, sparks and kickback.
- 2 rubber slingshots, inlanes and outlanes with rubber posts.
- **Fox Den Ball Save**: for 6 seconds after each launch, a drained ball comes back for free.
- 3 star drop targets: knock all 3 down for the **Lost Star Bonus!** (+2,500 × multiplier).
- Left orbit with a spinning leaf that ticks bonus points.
- Gentle nudge with shake and tilt warning; anti-stuck rescue if the ball stops moving.
- 3 balls per game, 1 or 2 players taking turns ball by ball, turn banners and a winner celebration.
- Local high-score leaderboard (top 8) saved in the browser's `localStorage`.
- Arcade sound effects synthesized with the Web Audio API (no audio files).

## Project files

```
index.html      page layout
styles.css      cabinet & panel styling
src/audio.js    Web Audio sound effects
src/physics.js  rigid-body pinball physics
src/table.js    table geometry & features
src/render.js   playfield artwork
src/game.js     rules, scoring, input, HUD, main loop
```

All scripts are classic `<script>` tags (no ES modules), so the game works straight from `file://`.

## Put it on GitHub later

The folder is already a Git repository with an initial commit. To publish it:

1. On https://github.com/new create a new **empty** repository named `mimi-pinball` under the `lc721` account
   (do **not** add a README, .gitignore or license there).
2. In Terminal, go to this folder and push:

```bash
cd /path/to/mimi-pinball   # the folder that contains index.html
git remote add origin https://github.com/lc721/mimi-pinball.git
git branch -M main
git push -u origin main
```

If GitHub asks you to sign in, use the GitHub CLI (`gh auth login`) or a personal access token as the password.

Later changes:

```bash
git add .
git commit -m "Describe what changed"
git push
```

Optional: GitHub Pages can host it for free (repo Settings → Pages → deploy from `main` branch, root folder).
