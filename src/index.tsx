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
            <span>Time <strong id="time">00:00</strong></span>
            <span>Shards <strong id="shards">0 / 8</strong></span>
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

      <div id="whisper" class="whisper" role="status" aria-live="polite"></div>
      <div id="prompt" class="interact-prompt" hidden></div>

      <footer class="hud hud-bottom">
        <ol id="log" class="log" aria-live="polite"></ol>
        <p class="controls">
          <kbd>W</kbd><kbd>S</kbd> walk &middot; <kbd>A</kbd><kbd>D</kbd> turn &middot; drag to look &middot;
          <kbd>Tab</kbd> or <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> change view &middot; <kbd>E</kbd> listen &middot; <kbd>M</kbd> sound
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
          <button id="start-btn" class="btn" type="button">Enter the hollow</button>
          <p class="fine-print">Sound recommended. Headphones are better.</p>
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
