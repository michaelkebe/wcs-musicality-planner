# WCS Musicality Planner

Plan **West Coast Swing** pattern sequences and see which hit points land on **phrase changes** and **small 1s**.

- Pattern library with name, length (3, 6, 8, 10 …), hit points, color and note (pre-filled, fully editable)
- Sequences with **Rock & Go** (skip the last count, next pattern starts on its 2) and **extensions** (+2 / +4)
- Song structure: phrases, half phrases, extra 8s and breaks
- Timeline grid (one row = one 8-count); a potential hit point that lands on a phrase change, small 1 or break gets a gold corner ribbon (PC / 1 / BRK) that flashes when the metronome plays it; up beats (even) lightly shaded, down beats (odd) plain
- **Metronome** with a moving playhead in the grid: higher pitch on every 1 (highest on phrase changes and breaks), tap tempo, loop, follow, optional hit-point sound. **Space** plays and stops it.
- Autosave in the browser, plus JSON import/export and a standalone offline HTML

Zero runtime dependencies, zero npm dependencies. Plain HTML/CSS/JS.

Working on the code with an AI coding agent? See [AGENTS.md](AGENTS.md).

## Project layout

```
src/            app source (index.html, styles.css, logic.js, app.js)
scripts/        build.mjs (inlines everything into one file), serve.mjs (local server)
test/           unit tests for the timing logic (node:test)
.github/workflows/
  ci.yml        tests + build on push to main and on PRs
  release.yml   on tag v*.*.*: test, build, deploy to GitHub Pages, create GitHub Release
```

## Local development

Requires Node 20+.

```bash
npm start          # serve src/ at http://localhost:8080
npm test           # run the unit tests
npm run preview    # build dist/ and serve it
```

You can also just open `src/index.html` directly in a browser.

## One-time GitHub setup

1. Create a repo. Its name becomes the URL path: `https://<user>.github.io/<repo-name>/`.
2. Push the code:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit"
   git remote add origin git@github.com:<user>/<repo-name>.git
   git push -u origin main
   ```
3. **Settings → Pages → Build and deployment → Source: _GitHub Actions_**.
4. **Allow tags to deploy** (important, otherwise the deploy job fails with
   *"Tag vX.Y.Z is not allowed to deploy to github-pages due to environment protection rules"*):
   **Settings → Environments → github-pages → Deployment branches and tags → Add deployment branch or tag rule →
   Ref type: _Tag_, pattern: `v*`**.
   (The `github-pages` environment shows up after step 3. If it isn't there yet, run the workflow once and it will be created.)

## Releasing

Bump the version, tag it and push in one step:

```bash
npm run release:patch   # 1.0.0 -> 1.0.1
npm run release:minor   # 1.0.0 -> 1.1.0
npm run release:major   # 1.0.0 -> 2.0.0
```

(`npm version` updates `package.json`, commits, and creates the tag `vX.Y.Z`.)

Or tag manually:

```bash
git tag v1.2.3
git push origin v1.2.3
```

The **Release & Deploy** workflow then:

1. runs the tests,
2. builds a single self-contained `index.html` with the version from the tag,
3. deploys it to `https://<user>.github.io/<repo-name>/`,
4. creates a GitHub Release with auto-generated notes and the standalone `wcs-musicality-planner.html` attached.

Tags with a suffix (e.g. `v1.3.0-beta.1`) are marked as pre-releases.
The tag's version wins over `package.json`. If they differ, the workflow logs a warning.

## Metronome

The bar at the bottom of the page:

| Control | What it does |
|---|---|
| ▶ Play / ■ Stop | Start or stop (keyboard: **Space**). If a pattern is selected, playback starts at that pattern. |
| **Count-in** (next to Play, key **C**) | Tap + Play in one: tap **5, 6, 7, 8, 1** on the beat like a dance teacher. Each tap sounds a wood block; the taps set the tempo, and on the **1** playback starts right away at that tempo. Reacts on press. Always leads into a 1 (snaps the start back to the 1 of its 8-count, outlined while counting). Pause > 2 s starts over, Esc cancels. |
| Click a beat (while playing) | Playback jumps to that beat immediately. In Sequence mode, beats before the start work as a lead-in. |
| BPM slider, −/+, number, **Tap** | Tempo 40–220 BPM. Tap the beat a few times to set it. |
| Song / Sequence | Play the whole timeline, or only from the sequence start to its end |
| Loop / Follow | Repeat at the end; keep the current count in view by scrolling |
| Hit sound | Extra "clap" on every pattern hit point, so you can hear whether it lands on a 1 |
| Accent 5s | Slightly higher click on beat 5 |

Pitches: phrase change / break A6 (1760 Hz), small 1 E6 (1319 Hz), 5 C6 (1047 Hz, optional), other beats A5 (880 Hz).
Audio uses the Web Audio API with a lookahead scheduler, so timing stays steady even when the page is busy.
On phones, turn off silent mode if you hear nothing.

## Data & saving

- On the deployed site, everything is **saved automatically** in your browser (localStorage).
- **Export / Import**: JSON file to back up, move between devices or share with others.
- **Save app + data**: downloads a single HTML file with your data inside, which works offline.
- **Reset**: restores the default patterns and sequences. (Existing browsers keep their saved library, so use Reset to get new defaults after an update.)

## How the counting works

- Song counts are grouped into 8-counts. Count 1 of a phrase is a **phrase change**, count 1 of a break is a **break**,
  and every other 1 of an 8-count is a **small 1**. Optionally 5s can count as targets too.
- A pattern of length *L* runs counts 1…*L* (+ extension).
- **Rock & Go** on a pattern: it ends on *L−1* (rock), and the next pattern starts on its **2**, so the sequence gets 2 counts shorter.
- A hit point is a pattern count. It's a hit when that count lands on a target in the song.

## License

[MIT](LICENSE)
