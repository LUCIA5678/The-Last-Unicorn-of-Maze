import { Hono } from 'hono'
import { jsxRenderer } from 'hono/jsx-renderer'

const app = new Hono()

const renderer = jsxRenderer(({ children }) => {
  return (
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Silver Gate: A Unicorn in the Hollow</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=EB+Garamond:ital,wght@0,400;0,500;1,400&display=swap"
          rel="stylesheet"
        />
        <link href="/static/style.css" rel="stylesheet" />
        <script
          type="importmap"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              imports: {
                three: 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
              },
            }),
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
})

app.use(renderer)

app.get('/', (c) => {
  return c.render(
    <>
      <canvas id="game" aria-label="Maze view"></canvas>
      <div id="vignette" class="screen-fx vignette" aria-hidden="true"></div>
      <div id="flash" class="screen-fx flash" aria-hidden="true"></div>
      <div id="cam-badge" class="hud cam-badge" aria-live="polite">
        View: <strong id="cam-label">Unicorn view</strong>
      </div>

      <header id="hud-top" class="hud hud-top">
        <div class="hud-panel" id="hud-stats">
          <div class="stat">
            <span class="stat-label">Light</span>
            <div class="meter-track">
              <div class="meter-fill light-fill" id="light-bar"></div>
            </div>
            <span class="stat-value" id="light-value">70%</span>
          </div>
          <div class="stat">
            <span class="stat-label">Dread</span>
            <div class="meter-track">
              <div class="meter-fill dread-fill" id="dread-bar"></div>
            </div>
            <span class="stat-value" id="dread-value">Calm</span>
          </div>
          <div class="stat-row">
            <span>Depth <strong id="level">1 / 3</strong></span>
            <span>Time <strong id="time">00:00</strong></span>
            <span>Shards <strong id="shards">0 / 5</strong></span>
          </div>
          <div class="minimap-wrap">
            <canvas id="minimap" width="236" height="150" aria-label="Minimap of the explored hollow"></canvas>
            <p class="minimap-hint">Walked ground only. <kbd>F</kbd> full map</p>
          </div>
        </div>
      </header>

      <aside id="fairy-panel" class="hud hud-side" aria-label="Fairies">
        <h2 class="panel-title">Fairies</h2>
        <ul id="fairy-list" class="fairy-list"></ul>
        <p class="panel-hint">Listen with <kbd>E</kbd>. Watch what they do, not only what they say.</p>
        <h2 class="panel-title journal-title">Memories</h2>
        <ol id="journal" class="journal" aria-live="polite"></ol>
      </aside>

      <button id="pause-btn" class="hud help-btn pause-btn" type="button" aria-controls="pause-screen">
        Pause <kbd>Esc</kbd>
      </button>
      <button id="help-btn" class="hud help-btn" type="button" aria-controls="help-screen">
        Guide <kbd>H</kbd>
      </button>

      <section id="level-card" class="overlay level-overlay" hidden aria-live="polite">
        <div class="overlay-card level-card">
          <p id="level-kicker" class="kicker"></p>
          <h2 id="level-title" class="title level-title"></h2>
          <p id="level-text" class="blurb level-text"></p>
        </div>
      </section>

      <div id="whisper" class="whisper" role="status" aria-live="polite"></div>
      <div id="prompt" class="interact-prompt" hidden></div>

      <footer class="hud hud-bottom">
        <ol id="log" class="log" aria-live="polite"></ol>
        <p class="controls">
          <kbd>W</kbd><kbd>S</kbd> walk &middot; <kbd>A</kbd><kbd>D</kbd> turn &middot; drag to look &middot;
          <kbd>Tab</kbd> or <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> view &middot; <kbd>E</kbd> listen &middot; <kbd>F</kbd> map &middot;
          <kbd>Esc</kbd> pause &middot; <kbd>M</kbd> sound
        </p>
      </footer>

      <section id="start-screen" class="overlay">
        <div class="overlay-card">
          <p class="kicker">A dark fantasy</p>
          <h1 class="title">Silver Gate</h1>
          <p class="subtitle">A unicorn in the hollow</p>
          <p class="blurb">
            You are lost in a maze of twisted trees, glowing mushrooms and drifting fog.
            Somewhere beyond the mist waits a silver gate. Three fairies offer you directions.
            Not all of them mean you well.
          </p>
          <div class="start-actions">
            <button id="start-btn" class="btn" type="button">Choose your form</button>
            <button id="start-help-btn" class="btn btn-ghost" type="button">How to play</button>
          </div>
          <p class="fine-print">Sound recommended. Headphones are better.</p>
        </div>
      </section>

      <section id="character-screen" class="overlay" hidden aria-labelledby="character-title">
        <div class="overlay-card character-card">
          <p class="kicker">Choose your form</p>
          <h2 id="character-title" class="title character-title">Who walks the hollow?</h2>

          <div class="character-layout">
            <div class="creature-column">
              <p class="section-label">Creature</p>
              <div id="creature-list" class="creature-list" role="group" aria-label="Creatures"></div>
              <div class="creature-info">
                <h3 id="creature-name" class="creature-name"></h3>
                <p id="creature-tagline" class="creature-tagline"></p>
                <ul id="creature-stats" class="creature-stats"></ul>
              </div>
            </div>

            <div class="look-column">
              <p class="section-label">Coat</p>
              <div id="coat-swatches" class="swatches" role="group" aria-label="Coat colour"></div>
              <p class="section-label">Mane, tail and wings</p>
              <div id="mane-swatches" class="swatches" role="group" aria-label="Mane colour"></div>
              <p class="section-label">Horn, halo and eyes</p>
              <div id="glow-swatches" class="swatches" role="group" aria-label="Glow colour"></div>
            </div>
          </div>

          <div class="start-actions">
            <button id="character-back" class="btn btn-ghost" type="button">Back</button>
            <button id="begin-btn" class="btn" type="button">Enter the maze</button>
          </div>
          <p class="fine-print">Your choice is remembered on this device. Stats change how the hollow treats you.</p>
        </div>
      </section>

      <section id="pause-screen" class="overlay" hidden aria-labelledby="pause-title">
        <div class="overlay-card pause-card">
          <p class="kicker">The hollow waits</p>
          <h2 id="pause-title" class="title pause-title">Paused</h2>
          <div class="pause-actions">
            <button id="resume-btn" class="btn" type="button">Resume <kbd>Esc</kbd></button>
            <button id="pause-map-btn" class="btn btn-ghost" type="button">Full map <kbd>F</kbd></button>
            <button id="pause-help-btn" class="btn btn-ghost" type="button">How to play <kbd>H</kbd></button>
            <button id="quit-btn" class="btn btn-danger" type="button">Quit to title</button>
          </div>
          <p class="fine-print">Quitting ends this run. Your shards and memories are lost.</p>
        </div>
      </section>

      <section id="map-screen" class="overlay" hidden aria-labelledby="map-title">
        <div class="overlay-card map-card">
          <p class="kicker">The hollow, as you remember it</p>
          <h2 id="map-title" class="title map-title">Full map</h2>
          <canvas id="full-map" class="full-map" aria-label="Full map of explored ground"></canvas>
          <p class="map-legend">
            <span class="legend-item legend-shard">Shard</span>
            <span class="legend-item legend-fairy">Fairy you have met</span>
            <span class="legend-item legend-gate">Gate</span>
            <span class="legend-item legend-you">You</span>
          </p>
          <button id="map-close" class="btn" type="button">Back to the hollow <kbd>F</kbd></button>
        </div>
      </section>

      <section id="help-screen" class="overlay help-overlay" hidden aria-labelledby="help-title">
        <div class="overlay-card help-card">
          <p class="kicker">The guide to the hollow</p>
          <h2 id="help-title" class="title help-title">How to play</h2>

          <div class="help-grid">
            <section class="help-section">
              <h3>Your goal</h3>
              <p>Find the silver gate at the far side of each maze. Three depths lie ahead, and each one is larger and darker than the last. Reach the gate on the third depth to escape.</p>
            </section>

            <section class="help-section">
              <h3>Controls</h3>
              <ul class="help-list">
                <li><kbd>W</kbd> <kbd>S</kbd> walk forward and back</li>
                <li><kbd>A</kbd> <kbd>D</kbd> turn left and right</li>
                <li>Drag the mouse to look around. Scroll to zoom in chase view.</li>
                <li><kbd>Tab</kbd> or <kbd>C</kbd> cycle views. <kbd>1</kbd> unicorn, <kbd>2</kbd> chase, <kbd>3</kbd> map.</li>
                <li><kbd>E</kbd> listen to a nearby fairy</li>
                <li><kbd>M</kbd> mute sound. <kbd>H</kbd> or <kbd>Esc</kbd> close this guide.</li>
              </ul>
            </section>

            <section class="help-section">
              <h3>Fairies</h3>
              <p>Each fairy has a hidden reliability. <strong>Lumen</strong> is honest, mostly. <strong>Sable</strong> is a deceiver, and rarely tells the truth. <strong>Vesper</strong> is fickle and might change. Their words are not proof. Test their directions against the maze, and against what you see.</p>
            </section>

            <section class="help-section">
              <h3>Light and dread</h3>
              <p>Your light drains over time, faster on deeper depths. Darkness raises dread. High dread makes the shadows press closer and the hollow more hostile. Crystal shards restore light and calm you.</p>
            </section>

            <section class="help-section">
              <h3>Shards</h3>
              <p>Each depth has silver crystal shards. Collect them to restore light and ease dread. The counter in the top panel shows how many remain on this depth.</p>
            </section>

            <section class="help-section help-danger">
              <h3>What hunts you</h3>
              <p><strong>Wraiths</strong> follow your trail once they notice you. Light holds them back. Touching one drains your light and dread, and it may shove you back into the dark. <strong>Blackouts</strong> plunge the hollow into darkness for a few seconds, when dread runs high. <strong>Watching eyes</strong> open in the walls when you are unseen.</p>
            </section>

            <section class="help-section">
              <h3>Depths and endings</h3>
              <p>Reaching the gate on depths one and two moves you deeper and restores some light. Your choices with the fairies and your memories decide how the story ends.</p>
            </section>
          </div>

          <button id="help-close" class="btn" type="button">Back to the hollow</button>
        </div>
      </section>

      <section id="end-screen" class="overlay" hidden>
        <div class="overlay-card">
          <p class="kicker">The hollow releases you</p>
          <h1 class="title" id="end-title">You reached the silver gate</h1>
          <p class="blurb" id="end-summary"></p>
          <ul id="end-reveal" class="reveal-list"></ul>
          <button id="restart-btn" class="btn" type="button">Wander again</button>
        </div>
      </section>

      <script type="module" src="/static/game.js"></script>
    </>
  )
})

export default app
