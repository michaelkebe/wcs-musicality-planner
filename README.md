# WCS Musicality Planner

Plan **West Coast Swing** pattern choreographies and see which hit points land on **phrase changes** and **small 1s**.

**[Open the live planner →](https://michaelkebe.github.io/wcs-musicality-planner/)**

- Pattern library with name, length, hit points, color and note (pre-filled, fully editable)
- Choreographies with **Rock & Go** (skip the last count, next pattern starts on its 2) and **extensions** (+2 / +4 / +6 / +8)
- **Fill for phrases** builds a choreography from your pattern library that puts a hit point on every phrase change after the start, hitting small 1s when possible and mixing pattern lengths so it does not repeat the same pattern over and over. It adds 2-4 Rock & Gos and 2-4 extensions (mostly +2/+4) at random places in the song.
- Song structures: several named songs, each with its own tempo, built from freely named phrases (intro, verse, chorus, break, … — what you call them is up to you)
- Timeline grid (one row = one 8-count); a potential hit point that lands on a phrase change or small 1 gets a gold corner ribbon (PC / 1) that flashes when the metronome plays it; up beats (even) lightly shaded, down beats (odd) plain
- **Metronome** with a moving playhead in the grid: higher pitch on every 1 (highest on phrase changes), tap tempo, loop, follow, optional hit-point sound. **Space** plays and stops it.
- **YouTube video songs** (optional): link a YouTube video to a song and calibrate its tempo against the video clock (first 1, tap the beat, small nudges); the transport then plays the video and the playhead follows it.
- Phone layout: a Timeline / Patterns / Song / Help tab bar switches between the library and the timeline, controls are touch-sized, and the metronome bar collapses its rarer options behind one button.
- Light / Dark / System theme: follow your device or pin one theme. The choice is remembered on this device and is not part of exported files.
- Report a bug or request a feature from the app (header bug button or Help tab): it opens a pre-filled GitHub issue in a new tab, with optional environment details, current song/choreography context or a full data backup
- Autosave in the browser, plus JSON import/export (everything, or one pattern, song structure or choreography at a time)

Zero runtime dependencies. Plain HTML/CSS/JS.

Working on the code with an AI coding agent? See [AGENTS.md](AGENTS.md).

## Project layout

```
src/            app source (index.html, styles.css, logic.js and the UI scripts, see AGENTS.md)
scripts/        build.mjs (inlines everything into one file), serve.mjs (local server),
                release.sh (version bump, CHANGELOG date, commit and tag)
test/           unit tests for the timing logic (node:test)
test-ui/        UI tests (Playwright), with a fake YouTube player
.github/workflows/test.yml     on every push and pull request: unit and UI tests
.github/workflows/deploy.yml   on tag v*: build and deploy to GitHub Pages
CHANGELOG.md    release notes (Keep a Changelog format)
```

## Local development

Requires Node 20+.

```bash
npm start          # serve src/ at http://localhost:8080
npm test           # run the unit tests
npm run test:ui    # run the UI tests in Chromium (one-time setup below)
npm run preview    # build dist/ and serve it
```

You can also just open `src/index.html` directly in a browser.

The UI tests use [Playwright](https://playwright.dev), the project's only (development) dependency. Set it up once
with `npm ci && npx playwright install chromium`. The app itself has no dependencies.
GitHub also runs them in WebKit (Safari's engine) on every push. To do that locally, install `webkit` the same way and
use `npm run test:ui:webkit`; Playwright's WebKit doesn't start on every Linux distribution (e.g. Arch).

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

Releases are cut locally with `scripts/release.sh` and deployed by pushing the tag. The tag name is the
app version: a change without a new tag is not a release.

**Before you start**

- Release from your default branch (`master` here): the script bumps and tags whatever `HEAD` is,
  so don't tag a feature branch.
- Add user-facing notes under `## [Unreleased]` in `CHANGELOG.md`. The script only dates them.
- Commit everything; the script refuses a dirty tree.
- Pick the next version: `patch` for fixes, `minor` for features, `major` for breaking changes.
  Tags are never reused. The `github-pages` environment must allow tags `v*`
  (see *One-time GitHub setup*, step 4).

### 1. Cut the release

```bash
scripts/release.sh 1.2.3        # explicit version
scripts/release.sh patch        # 1.0.0 -> 1.0.1 (also: minor, major)

npm run release -- 1.2.3        # the same, through npm
npm run release:patch           # also: release:minor, release:major
```

The script:

1. bumps `package.json` and `package-lock.json` and checks that both agree,
2. runs `npm test`, `npm run test:ui` and `npm run build`,
3. inserts `## [X.Y.Z] - <date>` under `## [Unreleased]` in `CHANGELOG.md`,
4. commits `release: vX.Y.Z` and creates the local tag `vX.Y.Z`.

It stops on a dirty tree, a missing Unreleased heading, a version/lock mismatch or an existing tag.
It never pushes.

The UI tests in this script only use Chromium. Push `master` first and wait for the **Tests** workflow if you
want the WebKit result before the tag goes out.

### 2. Review and push

```bash
git show --stat HEAD
git push && git push origin v1.2.3
```

Pushing the branch alone does not deploy. Only the tag push starts the **Deploy** workflow.

### 3. What the Deploy workflow does

`.github/workflows/deploy.yml` runs for tags matching `v*` and:

- verifies that `package.json` and `package-lock.json` carry the same version,
- runs `npm ci` and `npm run build` (the build stamps the tag's version into the app),
- uploads `dist/` and deploys it to `https://<user>.github.io/<repo-name>/`.

It does **not** run the tests (the release script already did) and does **not** create a GitHub Release.

Tags with a suffix (e.g. `v1.3.0-beta.1`) deploy the same way. The tag's version wins over
`package.json`; if they differ, the build logs a warning.

### If the deploy fails

- Open the failed run under **Actions → Deploy to GitHub Pages** and use **Re-run jobs** for a
  transient failure. The tag is unchanged.
- To deploy the latest `master` without a new tag, use **Actions → Deploy to GitHub Pages →
  Run workflow** (it builds with the version from `package.json`).
- If the tag points at a broken commit, fix it on `master` and cut a **new patch version**. Move a
  tag only if nobody has used it yet: `git tag -d vX.Y.Z && git push origin :refs/tags/vX.Y.Z`.
- *"Tag vX.Y.Z is not allowed to deploy to github-pages"* means the environment's tag rule is
  missing (see *One-time GitHub setup*, step 4).

## Metronome

The bar at the bottom of the page:

| Control | What it does |
|---|---|
| ▶ Play / ■ Stop | Start or stop (keyboard: **Space**). If a pattern is selected, playback starts at that pattern. |
| **Count-in** (next to Play, key **C**) | Tap + Play in one: tap **5, 6, 7, 8, 1** on the beat like a dance teacher. Each tap sounds a wood block; the taps set the tempo, and on the **1** playback starts right away at that tempo. Reacts on press. Always leads into a 1 (snaps the start back to the 1 of its 8-count, outlined while counting). Pause > 2 s starts over, Esc cancels. |
| Click a beat (while playing) | Playback jumps to that beat immediately. Playback always covers the whole song, so any beat before the end can be clicked. |
| BPM slider, −/+, number, **Tap** | Tempo 40–220 BPM. Each song structure has its own tempo, so switching songs switches the BPM. Tap the beat a few times to set it. |
| Loop / Follow | Repeat at the end; keep the current count in view by scrolling |
| Hit sound | Extra "clap" on every pattern hit point, so you can hear whether it lands on a 1 |
| Accent 5s | Slightly higher click on beat 5 |
| ▾ Hide / ▴ Player | Hide the bar to give the timeline more room. A small "Player" handle stays in the bottom-left corner and brings it back; the choice is remembered. **Space** still plays and stops while it is hidden. |

Pitches: phrase change A6 (1760 Hz), small 1 E6 (1319 Hz), 5 C6 (1047 Hz, optional), other beats A5 (880 Hz).
Audio uses the Web Audio API with a lookahead scheduler, so timing stays steady even when the page is busy.
On phones, turn off silent mode if you hear nothing.

## YouTube video songs

A song can optionally be backed by a YouTube video. Songs without a video are unchanged and stay fully offline.

- In the **Song** tab, paste a YouTube link and press **Load**. The video id is saved with the song immediately and
  the video player loads automatically whenever that song is opened (including on startup when it is the current
  song). The app contacts YouTube for this; it needs an internet connection.
- With a video, the video is the audio: the player bar's **Play / Space**, click-to-seek, Loop and Follow control the
  video, and the grid playhead follows the smoothed video clock. **Play** starts the video from its beginning
  (including any lead-in before the song's first 1) unless a pattern is selected, and **Loop** restarts from the
  video beginning too. Count-in, hit sound, accent 5s, volume and the BPM controls are hidden or disabled; the
  fitted tempo belongs to the video calibration.
- The timeline shows the **lead-in**, the full beats before the song's first 1, above the first phrase. The playhead
  runs through them and a click jumps to them. They are not song counts: count 1 stays the first 1, and patterns
  can't be placed there.
- **Calibration** in the Song tab: seek the video to the song's first 1 and press **This is the song's first 1**
  (key **1**). That anchors the grid and starts with a 100 BPM placeholder. Press Play and tap **Tap the beat**
  (key **T**) on every beat for a few beats: a least-squares fit locks the tempo while the first 1 stays anchored;
  the rounded tempo is stored in the song's BPM as a fallback. Fine-tune with **Beat ±20 / ±10 ms** (shifts the
  whole grid) and **Length ±1 ms / ±0.1 ms** (changes the beat length around the anchored first 1). The panel also
  shows the anchor time, taps, beat length, BPM, tune vs taps, tap fit error and live video time.
- Song sections keep defining phrase changes, small 1s and 5s; the video sync only maps song counts to video time.
  Taps are not saved, so "Tune vs taps" and "Tap fit error" show `—` after reload; the calibrated grid itself is
  saved and exported with the song.
- If a video is unavailable (private, removed, embedding disabled), the error is shown and you can load another
  link or remove the video, which returns the song to the metronome at its last BPM.

## Data & saving

- On the deployed site, everything is **saved automatically** in your browser (localStorage).
  If saving fails, a notice at the top says so; use **Export all** to keep your work. If saved data can't be read,
  the app starts with the defaults and lets you download the old data.
- The top bar keeps a **Song** menu and a **Choreography** menu: create, duplicate, rename and delete each one
  next to its picker. All songs and choreographies live side by side.
- **Export all / Import** in the top bar: one JSON file to back up, move between devices or share everything.
- **Single items**: **Export library** in the Patterns panel saves all patterns as one JSON file; the ⤓ button
  on a pattern card, **Export song** in the *Song structure* tab and **Export choreography** next to the
  choreography save one item. A song file carries its sections, tempo and optional YouTube video/calibration; a
  choreography file carries the patterns it uses, so it works on another device. Import accepts any of these
  files: known patterns are updated by ID, new ones are added, and a choreography brings its missing patterns
  along.
- **Save app + data**: _removed_, together with the duplicate standalone HTML file it used to produce.
  **Export all** carries the data; the app itself is the deployed page.
- **Reset**: restores the default patterns, songs and choreographies. (Existing browsers keep their saved library, so use Reset to get new defaults after an update.)

## How the counting works

- Song counts are grouped into 8-counts. Count 1 of a phrase is a **phrase change**, and every other 1 of an
  8-count is a **small 1**. Optionally 5s can count as targets too.
- A song is built from sections. Every section is a phrase with a length and an optional name, so you can call
  it intro, verse, chorus, break, outro — whatever helps you hear the song. Sections without a name are
  labelled **Phrase 1**, **Phrase 2**, … automatically.
- A pattern of length *L* runs counts 1…*L* (+ extension).
- **Rock & Go** on a pattern: it ends on *L−1* (rock), and the next pattern starts on its **2**, so the choreography gets 2 counts shorter.
- A hit point is a pattern count. It's a hit when that count lands on a target in the song.

## License

[MIT](LICENSE)
