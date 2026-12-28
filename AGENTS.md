# AGENTS.md

Guide for AI coding agents (and humans) working on this repo. Read this before changing code.

It holds what the code can't tell you: decisions, reasons and traps. How things work is documented in comments
next to the code. Before adding a line here, ask: could someone get this wrong after reading the code? If not,
write a code comment instead.

## What this is

**WCS Musicality Planner**: a static, single-page web app for West Coast Swing dancers. Users build
choreographies of 6-count / 8-count patterns and see which **hit points** (pattern counts such as "the 5 of a whip")
land on **phrase changes** and **small 1s** (the 1 of an 8-count inside a phrase).

- Plain HTML/CSS/vanilla JS. **No framework, no bundler, no runtime dependencies.** The only npm package is
  `@playwright/test`, a dev dependency for the UI tests. Ask before adding another one; its license must be
  compatible with MIT.
- Node ≥ 20 is only used for tests, the build and the dev server.
- Deployed to GitHub Pages from a version tag.

## Commands

```bash
npm test                # unit tests (must pass before any commit)
npm run test:ui         # UI tests in Chromium (once: npm ci && npx playwright install chromium)
npm run test:ui:webkit  # UI tests in WebKit; doesn't start on every Linux (e.g. Arch), always runs on GitHub
npm run build           # -> dist/index.html (single self-contained file)
npm start               # serve src/ at http://localhost:8080 (no build needed)
npm run preview         # build, then serve dist/
```

There is no linter or formatter. Follow `.editorconfig` and match the surrounding style.

## Layout

```
src/index.html     Shell; loads styles.css and the scripts below in this order
src/logic.js       PURE logic: timing, planner, validation and migration, issue reports (no DOM!)
src/defaults.js    Curated default patterns, songs and choreographies
src/state.js       Shared helpers, persistence, the globals `state` and `ui`, changed()
src/theme.js       Light / dark / system theme
src/render.js      render() and all render* functions except modals
src/metronome.js   Metronome, count-in, tap tempo, playhead (applyNow)
src/youtube.js     YouTube player, video clock, calibration
src/dialogs.js     Modals (pattern editor, export, import, bug report), toast, download, clipboard
src/app.js         Event listeners, drag & drop, first render()
src/styles.css     All styles
scripts/           build.mjs, serve.mjs (dev server), release.sh
test/              Unit tests for logic.js (node:test)
test-ui/           UI tests (Playwright): smoke, data, editing, video; fixtures.js, fake-youtube.js
.github/workflows/ test.yml (every push / pull request), deploy.yml (tags v*)
```

`dist/` is build output and git-ignored. Never edit or commit it.

## Domain model (the core of the app)

- **Song count `g`**: 0-based index on the music timeline. Shown to users as `g + 1`.
- **8-count**: 8 consecutive counts. **Phrase** = 32 counts (four 8-counts).
- **Sections** are plain phrases: `{ len, name? }`. Every section starts on a phrase change. What it is musically
  (intro, verse, break, …) is only its free-text `name`; don't bring section types back.
- **Targets** (`buildMusic`): count 1 of a section → `'phrase'`; any other beat 1 → `'small1'`; beat 5 →
  `'five'`, which only counts when `settings.showFives` is on. Always go through `targetOf`.
- If the choreography runs past the song, `buildMusic` appends **virtual** 32-count phrases.
- **Down / up beats**: odd beats of an 8-count are down, even beats are up. Based on `beat`, not on `g`, so
  sections of odd length don't flip it.
- **Pattern**: length `len`, counts `1…len`. **Extension** `ext` adds counts `len+1 … len+ext`.
- **Rock & Go** (`rg: true` on a choreography item): the pattern ends on its last count **minus 1** (rock replaces
  the anchor), and the **next** pattern starts on its **2** (its 1 is skipped). So each R&G makes the choreography
  2 counts shorter. The tests verify this against the maintainer's hand-written counting table.
  **Do not change it without explicit instruction.**
- **Hit point**: a pattern count listed in `pattern.hits`. It's a *hit* when the song count where it lands has a
  target. It can be `skipped` (e.g. the 1 after an R&G); then its `g` is `null`.
- `choreo.start` (1-based) moves the whole choreography on the timeline.
- **Video-backed song**: `video: { id, anchor?, beat? }`. The video only supplies the clock: song count `g` is at
  `anchor + g * beat` seconds. Targets still come from the sections. `id` alone means linked but not calibrated.
- **Lead-in**: the full beats of a video before the first 1, counts `g < 0`. Display only for now (no patterns, no
  targets), derived from the calibration and never saved. So a playhead (`curG`) is `null`, not `-1`, when nothing plays.

## Architecture rules

- **Classic scripts, one shared global scope**: no `import`/`export`. Functions may call into any file at run time,
  but code that runs *while loading* may only use earlier files. Top-level names must be unique across files.
  Each file starts with `'use strict'`. A new script only needs a tag in `index.html`, in the same form as the others.
- **`logic.js` stays free of DOM access and browser globals**: the Node tests `require` it. Validation and migration
  live there so the tests cover old file shapes.
- **`state` is persisted, `ui` is not.** After any `state` change call **`changed()`** (saves and re-renders); use
  `render()` alone for `ui` changes. `render()` rebuilds all of `#app`.
- **Text fields in `#app`** save on `change` through `fieldChanged()`, not `changed()`: `change` also fires while a button
  is being pressed, and a `render()` then swallows the click. Actions on `pointerdown` call `commitTyping()` first.
- Read the active song through `curSong()` and `songLen()`.
- **Events are delegated**: add markup with a new `data-a` and a `case` in the `switch` in `app.js`. Don't attach
  listeners in render functions; only drag & drop does (`bindDnD()`).
- **Escape user text** with `esc()` whenever it goes into HTML.
- **Destructive actions** need two clicks: the first arms a flag and changes the label, any other click disarms it.
  Don't use `confirm()`.
- **Narrow layout (≤900px)**: the sidebar and the main panels are never stacked; the `.mnav` tabs switch between
  them. Drag & drop needs a button alternative there (the ←/→ buttons on choreography cards).
- **The build is one self-contained file** that works offline from `file://`. Don't split the output.
- **Network**: no tracking, analytics, CDNs or external fonts. There are two approved exceptions: YouTube's player,
  only while a video-backed song is active, and the GitHub issue page, only when the user clicks
  **Open GitHub issue**. Songs without a video make no requests.

## Maintainer decisions (don't change without asking)

- Every potential hit point has a dotted underline, whether or not it lands on a target. A hit is shown **only** by
  the gold corner ribbon (PC / 1 / 5); don't recolor the cell. The ribbon animates only while playing and respects
  `prefers-reduced-motion`.
- Up beats are shaded only barely.
- Every 1 clicks higher than a regular beat.
- **Count-in = Tap + Play**: the user taps 5, 6, 7, 8, 1; the taps set the tempo and the 5th tap starts playback on
  that 1. Don't turn it into an automatic count-in.
- Legend samples look like real grid cells, not color swatches.
- Pattern colors, the navy header, the gold ribbon and the danger red are the same in both themes.
- No phrase-change calibration and no "Back 4 counts" button for videos. `spikes/ytclock/` has the former on purpose:
  it is only a design reference.
- `defaults.js` is curated: names, lengths, hit points, sections, tempos and **fixed IDs** that exported files refer
  to. The unit tests mirror the pattern lengths and hits, so update them together when asked for a change.

## Playback traps

- **Never time audio with `setTimeout`.** Clicks are scheduled ahead on the audio clock; the playhead moves when a
  click is heard, not when it is scheduled.
- **Moving the playhead must not call `render()`.** `applyNow()` toggles classes on the existing cells and needs
  their `data-g`.
- Connect new sounds to `metro.bus`, not `metro.master`, or stopping and seeking won't silence them.
- **Play, Count-in, Tap and beat cells react on `pointerdown`**, because tap timing depends on it. The `click` handler
  must not run them a second time. Touch browsers only unlock audio on release, so keep `unlockAudio()` there too.
- Create the `AudioContext` inside a user action (browser autoplay rules).
- **The YouTube iframe must stay outside `#app`**, or every re-render reloads the video. It is positioned over the
  visible `.yt-slot`.
- Events of a destroyed player can still arrive; keep the `yt.player !== player` guards.
- While the video buffers, `yt.playing` stays true but the clock must hold still.
- `seekTo` on a video that was never played starts playback; use `ytSeek()`, which handles that.
- Switching the song or choreography, or changing the video, calls `stopAllPlayback()`. Editing doesn't stop playback.

## User data

Users have localStorage data and exported JSON files from every version. The same shape is used for both:

```js
{
  version: 4,
  patterns:  [{ id, name, len, hits: [3, 5], color: '#rrggbb', note }],
  songs:     [{ id, name, bpm, sections: [{ len, name? }], video?: { id, anchor?, beat? } }],
  choreographies: [{ id, name, start, items: [{ uid, pid, rg, ext }] }],   // pid -> patterns[].id
  currentChoreo: '<choreography id>',
  currentSong: '<song id>',
  settings:  { showFives, onlyTargets, volume, loop, follow, hitSound, accentFives, transportHidden }
}
```

- **Old files must keep opening**: `validState()` accepts them and `normalize()` migrates them. New fields are
  optional, with a default in `normalize()`. For a breaking change, bump `version` and migrate; change `STORAGE_KEY`
  only if unavoidable.
- **Imported data is untrusted**: everything, single items included, goes through `normalize()`. IDs end up in
  `data-…` attributes and colors in inline styles, so validate new fields there too.
- **Never lose saved data silently.** Data that can't be read is copied before anything overwrites it, and a failed
  save shows a notice. The check for available storage must not write: a full storage still holds the user's work.
- Embedded data (`<script id="embedded-data">`) wins over localStorage, because old offline copies carry their
  data there. New builds embed `null`.
- Choreography exports include the patterns they use, so they work on another device.
- The theme is a per-device preference with its own storage key. It is never part of `state` or exports.
- Theme values that exist twice: the storage key and background colors (`theme.js` and the inline script in
  `index.html`), and the dark palette (two blocks in `styles.css`, because older phones lack `light-dark()`).

## Testing

- A change to `logic.js` needs unit tests. The existing ones encode musically verified behavior (R&G counting, the
  cycles from the counting table, target positions). **Don't "fix" a failing reference test by changing its expected
  values.** Fix the code, or ask.
- A change to behavior the user sees or data that is saved needs a UI test where one is practical. Import `test`
  from `fixtures.js`, not from Playwright: it blocks the internet, serves the fake YouTube player and fails a test
  when the page throws an error. Video tests run on a simulated clock; advance it with `run()` instead of waiting.
  If the app starts using another YouTube player method, add it to `fake-youtube.js`.
- Before finishing, run `npm test && npm run test:ui`. Then check by hand what your change touches and the tests
  don't cover:
  - reordering patterns, R&G / Ext, song section editing, "Fill for phrases"
  - metronome: count-in, click-to-seek, Follow, tempo changes while playing; how it sounds and feels, on an iPhone
    too (the metronome test is skipped in WebKit)
  - real YouTube playback and calibration, also at 390px width
  - both themes, including System, and the phone header at 390px (the title must not be clipped)
  - the player bar on a phone: stopped, playing, with Options open, and hidden

## Conventions

- UI text is **English**. Use dance terms consistently: *pattern*, *hit point*, *phrase change*, *small 1*,
  *Rock & Go (R&G)*, *extension (Ext)*, *8-count*, *anchor*. The hit point label is "Potential Hit Points".
- Small focused commits with clear messages. **No `Co-Authored-By` or other AI attribution lines.**
- User-facing changes get a line under `## [Unreleased]` in `CHANGELOG.md`, and an update to `README.md` and the
  Help tab where they describe the behavior. Update this file when a decision, rule or trap changes.
- **Releasing is up to the maintainer**: don't bump the version, date the changelog or create tags unless asked.
  The steps are in `README.md` ("Releasing").

## Ideas on the roadmap (not implemented)

- **Solver**: suggest pattern combinations for a chosen hit point on a chosen target count ("Fill for phrases" already
  targets every phrase change).
- Optional spoken or automatic count-in as a separate setting (recorded samples; speechSynthesis timing is too
  unreliable).
- **Real music**: load an audio file, tap or detect the beat grid and phrases, and play along.
