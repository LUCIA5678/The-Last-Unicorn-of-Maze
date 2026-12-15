# Silver Gate: A Unicorn in the Hollow

## Project Overview
- **Name**: Silver Gate (code name: webapp)
- **Goal**: A dark fantasy maze escape. A unicorn must find the silver gate through three depths while deciding which fairies to trust.
- **Style**: Black, dark purple, dark blue, and silver. Glowing mushrooms, drifting fog, twisted trees, and silver crystals. Light is scarce, dread rises in the dark, and things watch from the walls.

## Current Features (v0.4)
- **Choose your form** before each run: four mystical creatures with their own stats
  - *Unicorn*: steady, balanced, horn of starlight
  - *Pegasus*: wings that beat as you move. Faster, but burns light quicker
  - *Stag of Stars*: antlers strung with stars. Light lasts longer, but dread finds him sooner
  - *Kelpie*: river horse with lantern eyes. Dread creeps more slowly
- **Coat, mane and glow colours** can be changed with swatches. The choice is saved on this device
- **Pause menu** (`Esc` or `P`, or the Pause button): resume, full map, how to play, or quit to title. Quitting ends the run
- **Map**: a minimap in the top panel shows only ground you have walked near. Press `F` for the full map. Shards, fairies you have met and the gate appear once you have been close to them. Wraiths show only while awake and on explored ground
- **Three depths**, each larger and darker than the last:
  - *The Hollow's Edge*: 21x21 maze, 5 shards, slow light drain, no hunters
  - *The Weeping Thicket*: 27x27 maze, 7 shards, one wraith, blackouts, watching eyes
  - *The Heart of Night*: 33x33 maze, 9 shards, two wraiths, faster drain, more eyes
- **Depth card** announces each level. Reaching the gate on depths 1 and 2 moves you deeper and restores light. Depth 3 is the escape
- **Wraiths** hunt along your trail once they notice you. Light holds them back. Touching one costs light and dread and shoves the wraith away. If you have no light left when touched, the hollow takes you (game over)
- **Blackouts** (depths 2 and 3, when dread is high) plunge the view into darkness for a few seconds. Wraiths lose track during a blackout
- **Watching eyes** open in the walls when you are unseen and dread is high
- **Jump scare**: when a wraith gets close, the world freezes for a held breath. A stinger and a scream hit in silence, a pale face lunges out of the fog, and the wraith is already behind you. Only one real jump scare can happen every 16 seconds
- **False scares**: at high dread, a flicker and a sting sometimes play with nothing there, so silence never feels safe
- Screen shake, a dread tremor, and wind noise
- **In-game guide**: a "How to play" overlay from the start screen or the Guide button (`H`). Close with `H`, `Esc`, or the button
- **Procedural 3D world** (Three.js r160 from CDN): instanced trees, mushrooms, crystals, the silver gate, and fog
- **Three camera views**: first-person **Unicorn view** (default), third-person **Chase view**, and an overhead **Map view**
- **Procedural 3D unicorn** with trot animation and a horn light that flickers as dread rises
- **Fairies with hidden reliability**:
  - **Lumen** (honest, ~90% truthful)
  - **Sable** (deceiver, ~15% truthful; her light stutters as a visual tell)
  - **Vesper** (fickle, ~50% truthful until her confession, then reliable)
- **Story**: fairy introductions, a Memories journal, a Vesper confession after 3 shards, and a Lumen bond after 3 honest steps
- **Three endings** (truth, feast, named) chosen by how you trusted the fairies
- **Audio**: procedural Web Audio drone, wind, chimes, heartbeat, stings, and screams (no audio assets)

## Functional Entry Points
| Path | Method | Description |
|------|--------|-------------|
| `/` | GET | Game page (HTML, Hono JSX renderer) |
| `/static/game.js` | GET | Game logic, Three.js scene, levels, scares |
| `/static/style.css` | GET | Dark fantasy UI styles |

### Controls
- `W`/`S` (or up/down): walk forward and back
- `A`/`D` (or left/right): turn
- Drag: look around (unicorn view) or orbit (chase view)
- Scroll: zoom in chase view
- `Tab` or `C`: cycle views. `1` unicorn, `2` chase, `3` map
- `E`: listen to a nearby fairy (she gives a direction; you are judged on the step you take)
- `M`: mute or unmute sound
- `H`: open or close the guide
- `Esc`: pause, or close the guide, map or pause menu
- `P`: pause or resume
- `F`: open or close the full map

## Not Yet Implemented
- Creature stats are untuned and the other forms have not been playtested
- Generated sprites are not yet used in the 3D build (unicorn, fairy, mushroom, crystal, gate are procedural 3D models). Sprite generation tasks were dispatched but results have not been integrated
- Difficulty and scare pacing are untuned. Wraith speed, blackout timing, and eye frequency have not been playtested
- Unicorn and fairy animation beyond procedural motion
- Persistent records or leaderboards (would use D1)
- Mobile touch controls

## Recommended Next Steps
1. Playtest all three depths. Tune wraith speed, drain rates, blackout frequency, and eye density
2. Decide with the user whether to use the generated sprites as billboards or textures
3. Dispose of old crystal glow sprite materials when loading a new depth
4. Add touch controls and a reduced-motion / low-light accessibility option
5. Consider a D1 table for best escape times if a leaderboard is wanted

## Data Architecture
- **Data Models**: Maze grid (2D array), depth config (`LEVELS`), fairies (name, type, truth rate), wraiths, eyes, crystals, mushrooms
- **Storage Services**: None yet. All state is in memory per run

## Deployment
- **Platform**: Cloudflare Pages (Hono + Vite). Deploy path not chosen yet (see below)
- **Local dev**: `npm run build`, then `pm2 start ecosystem.config.cjs` on port 3000
- **Git**: branch `main`. GitHub is not connected yet
- **Status**: Running in the sandbox, not deployed
  - Options when ready: your own Cloudflare account (`*.pages.dev`), or Genspark-hosted (`*.vip.gensparksite.com`). Hosted deploy does not support `kv_namespaces` or `triggers`
- **Last Updated**: 2026-12-14
