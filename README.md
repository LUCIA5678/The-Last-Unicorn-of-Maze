# Silver Gate: A Unicorn in the Hollow

## Project Overview
- **Name**: Silver Gate (code name: webapp)
- **Goal**: A dark fantasy maze escape. A unicorn must find the silver gate while deciding which fairies to trust.
- **Style**: Black, dark purple, dark blue, and silver. Glowing mushrooms, drifting fog, twisted trees, and silver crystals. Light is scarce and dread rises in the dark.

## Current Features (v0.2, 3D)
- Three.js 3D world (CDN, r160) with instanced twisted trees, glowing mushrooms, silver crystals, the silver gate, and volumetric-looking fog sprites
- Three camera views: first-person **Unicorn view** (default), third-person **Chase view**, and an overhead **Map view** that clears the fog
- Switch views with Tab or C (cycle), or keys 1, 2, 3. Drag to look around, scroll to zoom in chase view
- Procedural 3D unicorn with trot animation and a horn light that flickers as dread rises

## Previous Features (v0.1, 2D canvas)
- Procedurally generated maze (recursive backtracker with extra loops) rendered on a canvas
- Darkness overlay with light pools around the unicorn, mushrooms, crystals, fairies, and the exit
- Animated fog layer, pulsing glowing mushrooms, shimmering crystals
- Three fairies with hidden reliability:
  - **Lumen** (honest, ~90% truthful)
  - **Sable** (deceiver, ~15% truthful; her light stutters as a visual tell)
  - **Vesper** (fickle, ~50% truthful)
- Light and dread meters. Dread climbs faster in the dark and triggers heartbeats, whispers, and purple flashes
- Silver shards restore light and calm dread
- Procedural Web Audio drone, chimes, and heartbeat (no audio assets). Press M to mute
- Story: fairy introductions, a Memories journal, a Vesper confession after 3 shards, and a Lumen bond after 3 honest steps
- Three endings (truth, feast, named) chosen by how you trusted the fairies
- End screen revealing each fairy's record and the ending

## Functional Entry Points
| Path | Method | Description |
|------|--------|-------------|
| `/` | GET | Game page (HTML, Hono JSX renderer) |
| `/static/game.js` | GET | Game logic and canvas rendering |
| `/static/style.css` | GET | Dark fantasy UI styles |

### Controls
- `W`/`S` (or up/down): walk forward and back
- `A`/`D` (or left/right): turn
- Drag: look around (unicorn view) or orbit (chase view)
- `Tab` or `C`: cycle views. `1` unicorn, `2` chase, `3` map
- `E`: listen to a nearby fairy (she gives a direction; you are judged on the step you take)
- `M`: mute or unmute sound

## Not Yet Implemented
- Generated sprites are not yet used in the 3D build (unicorn, fairy, mushroom, crystal, gate are procedural 3D models)
- Unicorn and fairy animation beyond procedural motion
- Persistent records or leaderboards (would use D1)
- Multiple maze levels and difficulty settings
- Story art (sprites are being generated, see Next Steps)
- Mobile touch controls

## Recommended Next Steps
1. Playtest the trust mechanic and tune fairy reliability and fog density
2. Add fairy personality lines and a scripted encounter with a betrayal
3. Add touch controls and a reduced-motion / low-light accessibility option
4. Consider a D1 table for best escape times if a leaderboard is wanted

## Data Architecture
- **Data Models**: Maze grid (2D array), fairies (name, type, truth rate, record), crystals, mushrooms
- **Storage Services**: None yet. All state is in memory per run.

## Deployment
- **Platform**: Cloudflare Pages (Hono + Vite)
- **Local dev**: `npm run build`, then `pm2 start ecosystem.config.cjs` on port 3000
- **Status**: Prototype running in the sandbox, not yet deployed
- **Last Updated**: 2026-12-02
