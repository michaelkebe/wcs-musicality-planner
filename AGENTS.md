# AGENTS.md

Guide for AI coding agents (and humans) working on this repo. Read this before changing code.

## What this is

**WCS Musicality Planner**: a static, single-page web app for West Coast Swing dancers. Users build
choreographies of 6-count / 8-count patterns and see which **hit points** (pattern counts such as "the 5 of a whip")
land on **phrase changes** and **small 1s** (the 1 of an 8-count inside a phrase).

- Plain HTML/CSS/vanilla JS. **No framework, no bundler, no runtime dependencies.** The only npm package is
  `@playwright/test`, a dev dependency for the UI tests (maintainer-approved). Keep it that way unless the
  maintainer explicitly asks otherwise.
- Node ≥ 20 is only used for tests, the build script and the dev server (Node built-ins, except the UI tests).
- Deployed to GitHub Pages from a version tag.

## Commands

```bash
npm test           # node --test test/*.test.js   (must pass before any commit)
npm run test:ui    # Playwright UI tests in test-ui/ (once: npm ci && npx playwright install chromium)
npm run test:ui:webkit  # same in WebKit; needs a supported OS (not Arch), always runs on GitHub
npm run build      # -> dist/index.html (single self-contained file)
npm start          # serve src/ at http://localhost:8080 (no build needed)
npm run preview    # build, then serve dist/
```

There is no linter or formatter configured. Follow `.editorconfig` (2 spaces, LF, UTF-8, final newline)
and match the surrounding style.

## Layout

```
src/index.html     Shell: #app, #modal-root, <script id="embedded-data">, theme no-flash script, links styles.css and the scripts in load order
src/styles.css     All styles (CSS variables at :root, light + dark palettes)
src/logic.js       PURE timing logic, shared by the browser and Node tests (no DOM!)
src/defaults.js    Curated default patterns, songs, choreographies; defaultState()
src/state.js       Shared constants/helpers, persistence, global `state` and `ui`, accessors, changed()
src/theme.js       Light / dark / system theme
src/render.js      render() and all render* functions except modals (incl. renderTransport), save notices
src/metronome.js   Metronome, count-in, tap tempo, playhead (applyNow)
src/youtube.js     YouTube player, video clock, calibration actions
src/dialogs.js     Modals: pattern editor, export, bug report, import; toast, download, clipboard
src/app.js         Event listeners, drag & drop and the first render(). Loaded last.
scripts/build.mjs  Inlines CSS + JS into one HTML file and stamps the version
scripts/serve.mjs  Minimal static file server for local dev
scripts/release.sh Version bump + CHANGELOG date + commit + local tag (does not push)
test/logic.test.js Unit tests for src/logic.js (node:test, CommonJS)
test-ui/           Playwright UI tests: smoke, data (persistence/import/export), video; fixtures.js, fake-youtube.js
playwright.config.js  Browsers and servers for the UI tests
.github/workflows/test.yml    On every push / pull request: unit tests, build, UI tests
.github/workflows/deploy.yml  On tag v*: build and deploy to GitHub Pages
CHANGELOG.md       Release notes (Keep a Changelog). New entries go under "Unreleased".
```

`dist/` is build output and is git-ignored. Never edit or commit it.

## Domain model (read carefully, this is the core of the app)

- **Song count `g`**: 0-based index on the music timeline. Shown to users as `g + 1`.
- **8-count**: 8 consecutive counts. **Phrase** = 32 counts (four 8-counts).
- **Sections** are plain phrases: `{ len, name? }`. Every section starts on a phrase change; what a section
  represents musically (intro, verse, chorus, break, …) is only its free-text `name`. Sections without a
  name are labelled `Phrase 1`, `Phrase 2`, … by `autoSectionNames`. Older files still have a `type` field;
  `cleanSections` drops it and keeps the length and name.
- **Targets** (`buildMusic` in `logic.js`), per count:
  - count 1 of any section → `'phrase'` (phrase change)
  - any other beat 1 → `'small1'`
  - beat 5 → `'five'` (only counts as a target when `settings.showFives` is on, see `targetOf`)
- If the choreography runs past the song, `buildMusic` appends **virtual** 32-count phrases (`virtual: true`).
- **Down / up beats**: odd beats of an 8-count are down beats, even beats are up beats (`beatFeel`, based on
  `beat`, not on `g`, so odd-length sections don't flip it). Grid cells get class `down`/`up` and `data-feel`.
  Up beats are shaded only barely (`.cell.up::before`); keep it subtle, as the maintainer asked.
  While playing, the current cell and the status line show "down"/"up".
- **Pattern** has a length `len` (6, 8, 10 …) and counts `1…len`.
- **Extension** `ext` (0, 2, 4, 6, 8) adds counts `len+1 … len+ext`.
- **Rock & Go** (`rg: true` on a choreography item): the pattern ends on its last count **minus 1** (rock replaces
  the anchor), and the **next** pattern starts on its **2** (its 1 is skipped). So each R&G makes the choreography
  2 counts shorter. This rule is verified against the maintainer's hand-written counting table in the tests.
  **Do not change it without explicit instruction.**
- **Hit point**: a pattern count listed in `pattern.hits`. It's a *hit* when the song count where it lands has a
  target. A hit point can be `skipped` (e.g. the 1 after an R&G), in which case `g` is `null`.
- `choreo.start` (1-based) moves the whole choreography on the timeline.
- **Video-backed song**: a song may optionally carry `video: { id, anchor?, beat? }`. Sections stay
  authoritative for targets; the video only supplies the clock. `anchor` is the video time in seconds of
  song count 1 (`g = 0`), `beat` is seconds per count (so `t(g) = anchor + g * beat`). `id` alone means
  linked but not calibrated yet. When calibrated, the fitted tempo also overwrites the song's rounded
  `bpm` as fallback (the 100 BPM placeholder does not). There is no `origin`/`phrase0` and no phrase-change
  calibration button; the spike's `P` is intentionally gone.

### `logic.js` API

```js
buildMusic(song, minLen)        -> { counts: [{ g, si, name, inSec, eight, beat, target, virtual }], sections: [...] }
autoSectionNames(sections)      -> ['Phrase 1', 'Phrase 2', ...]  (app placeholders; custom names win)
computeTimeline(choreo, patMap)  -> { placements: [{ idx, uid, p, item, first, last, counts:[{g,c}], hits:[{c,g,skipped?}], start, end }], endG, prevRG }
planChoreography(patterns, sections, start) -> { items: [{ pid, rg, ext }], phrasesHit, phrasesTotal, small1sHit, small1sTotal }
                                (DP over timeline position + previous R&G, pattern length and R&G/extension
                                 counts; makes every phrase change after the start hit, then adds 2-4 R&Gs
                                 and 2-4 mostly-short extensions at random places in the song and balances
                                 small 1s against repeated pattern lengths and choreography length;
                                 ties are random)
targetOf(countEntry, showFives) -> 'phrase' | 'small1' | 'five' | null
beatFeel(countEntry)            -> 'down' (odd beats 1,3,5,7) | 'up' (even beats 2,4,6,8)
clickKind(countEntry, accentFives) -> 'phrase' | 'small1' | 'five' | 'beat'   (metronome sound)
displayEnd(music, choreoEndG, songLen) -> exclusive end of the timeline as drawn in the grid
                                (renderGrid calls it; don't re-implement the virtual-section test in render.js)
playRange(mode, music, tl, choreo, songLen, fromG?) -> { start, end, first }   mode: 'song' | 'choreo'
                                (the app always passes 'song'; 'choreo' is kept for the tests)
COUNT_IN_TAPS                   -> [5, 6, 7, 8, 1]   (+ COUNT_IN_TIMEOUT_MS 2000, COUNT_IN_MIN_GAP_MS 120)
countInBpm(times)               -> BPM from tap timestamps (ms), (last - first) / (n - 1); not clamped
countInTarget(music, g)         -> the 1 of the 8-count containing g (where play starts after a count-in)
seekTarget(range, g)            -> g or null (where a click on a beat may jump during playback)
ISSUE_REPO, ISSUE_URL_MAX       -> 'michaelkebe/wcs-musicality-planner', 7500
issueLabel(type)                -> 'bug' | 'enhancement'
issueTemplate(type)             -> editable description headings ('bug' | 'feature')
issueNewUrl(repo?)              -> plain GitHub new-issue URL
buildIssueReport(opts)          -> { type, label, title, body, copyText, url, fallbackUrl, tooLong }
                                (opts: repo, type, title, description, env/includeEnv,
                                 context/includeContext, backup/includeBackup, maxUrlLength)
parseVideoId(input)             -> 11-char YouTube id or null (bare id, watch/youtu.be/shorts/live/embed/music links)
fitBeat(times)                  -> { beat, beat0, bpm, rms, taps } | null (least-squares beat fit, 0.1–2 s slope)
videoTimeAt(video, g)           -> video seconds of song count g (0-based, negative = lead-in)
videoCountAt(t, video)          -> floor song count at a video time (can be negative)
cleanVideo(v)                   -> { id, anchor?, beat? } | null (validates untrusted imports; bad calibration
                                   keeps the id as a link-only video)
validState(d)                   -> true if d looks like a planner file (v1, v2 or v4 shapes)
normalize(d)                    -> migrated, validated v4 state (pure; used by load, import and tests)
cleanSections(arr)              -> [{ len, name? }] (drops legacy section `type`)
importKind(d)                   -> 'pattern' | 'patterns' | 'song' | 'choreography' | 'all' | null
readSaved(raw)                  -> normalized state, or null if the saved text can't be read
unreadableBackups(store, key)   -> sorted keys of kept unreadable saves (`<key>:unreadable:<time>`)
backupUnreadable(store, key, raw, now) -> key of the copy (reuses an identical one; throws if storage is full)
clampBpm(v)                     -> 40–220 integer (default 100)
uid(), PALETTE                  -> random id token, default pattern colors
```

The validation and migration code lives here (not in the UI scripts) so the Node tests cover legacy
file shapes. Keep it free of DOM access.

`logic.js` is loaded with a plain `<script>` tag (functions become globals) **and** `require`d by the tests via
a guarded `module.exports`. Keep it free of DOM access, `import`/`export` syntax and browser globals.

## App architecture (UI scripts)

- **Classic scripts, one shared global scope**: no `import`/`export`. Load order is set in `index.html`:
  `logic, defaults, state, theme, render, metronome, youtube, dialogs, app`. Functions may call into any file
  at run time, but code that runs *while loading* may only use earlier files. Top-level names must be unique
  across files. Each file starts with `'use strict'`.

- **One global `state`** (persisted) and **one global `ui`** (transient: tab, selection, armed confirmations, drag).
  `state.songs` holds the named song structures and `state.currentSong` picks the active one; always read
  sections through `curSong().sections` (and lengths through `songLen()`), never from a flat `state.song`.
- **Full re-render**: `render()` rebuilds `#app` via template strings on every change. After *any* state mutation,
  call **`changed()`**. It marks dirty, persists to localStorage and re-renders. Use `render()` alone for
  ui-only changes. `render()` carries over the sidebar's scroll position and the focus of a focused
  `<input data-a>` (so spinner/arrow steppers keep working); a tab switch resets the sidebar scroll
  and, on phones, scrolls the page so the sticky `.mnav` (the Views line) sits at the top of the
  viewport instead of jumping to the very top.
  `updateViewportMetrics()` sets `--header-h` / `--transport-h` (fractional measured heights) after each render
  and on resize; the sticky sidebar's max height and the body's bottom padding use them, together with
  `--layout-pad`, `--body-gap` and `--side-bottom-gap`, so the fixed transport never covers the sidebar and it
  ends flush with the main panels.
- **Narrow layout (≤900px)**: the sidebar and the main panels are never stacked. The `.mnav` tab bar
  (Timeline / Patterns / Song / Help) switches between them; `ui.tab === 'timeline'` is a narrow-only
  destination and `document.body` gets `m-view-main`, which the CSS uses to hide one column. On wide
  screens `main` is always visible and `ui.tab === 'timeline'` falls back to `patterns` (`const tab` in
  `render()`). The `isNarrow()` helper and the `matchMedia` change listener keep this in sync; the default
  tab on a narrow screen is Timeline. The header is static (scrolls away) below 900px, while `.mnav` sticks
  to the top. Choreography chips get ←/→ move buttons (`it-left` / `it-right`) where drag & drop is not
  available. `ui.opts` opens the metronome options group on phones.
- **Header burger menu**: Import, Export all, Report a bug and Reset live in `.menuwrap` / `.menu`, toggled by
  `data-a="menu"` (`ui.menu`); Report a bug is the last item. Outside clicks and Esc close it; the reset
  arm keeps it open for the second click.
- **Event delegation**: one `click` and one `change` listener on `document`. Interactive elements carry
  `data-a="<action>"` (plus `data-id`, `data-uid`, `data-i`, `data-v`). To add a feature, add markup with a new
  `data-a` and a `case` in the `switch`. Don't attach listeners inside render functions, except for drag & drop
  in `bindDnD()`, which is re-bound after each render.
- **Always escape user text** with `esc()` when interpolating into HTML (names, notes, choreography names).
- **Grid cell classes for hit points**: `hit` on every potential hit point (always dotted underline, maintainer's
  choice; don't make it depend on whether it lands on a target), plus `hit-<target>` when it lands on a target.
  A hit is shown **only by a shiny gold corner ribbon** (top left, `.ribbon`, text from `RIBBON`: PC / 1 / 5).
  While playing, the current cell's ribbon gets a short "winner" animation (pop, shine sweep, gold glow), which is
  CSS-only and keyed on `body.metro-playing .cell.now`. It must stay play-only and respect `prefers-reduced-motion`.
  Legend samples are tiny fake cells (`miniCell()` → `.msample`, `.rsample`) that mimic the real grid, not color swatches.
  Don't recolor the cell for hits (maintainer's choice). Extension counts get `ext` on the cell: a dashed
  colored border and a small `ext` label, with a matching legend entry. The legend has two rows: *Music* (target markers) and
  *Pattern* (dotted underline, ribbon and extension samples). UI wording: "Potential Hit Points" (pattern editor) and "Potential Hit Points of Pattern"
  (timeline legend).
- **Destructive actions** use a two-click "arm" pattern (`ui.delChoreoArm`, `ui.resetArm`, `ui.choreoClearArm`, `ui.fillArm`, `edit.delArm`),
  not `confirm()`. The first click arms (label becomes "Click again to …"), any other click disarms.
- The pattern editor modal works on a copy in `edit`. Call `syncEditFields()` before re-rendering it so typed text
  isn't lost.

### Metronome (`metronome.js`)

- Web Audio **lookahead scheduler**: `setInterval(metroSchedule, 25ms)` schedules clicks up to 120 ms ahead
  on `AudioContext.currentTime`; `requestAnimationFrame(metroFrame)` pops the queue when a click is heard and
  calls `applyNow()`. Don't time audio with `setTimeout`, and don't move the playhead from the scheduler.
- **The playhead must not trigger `render()`**. `applyNow()` only toggles the `.now` class on
  `.cell[data-g]` and `.playing` on chips, and updates `#mPos`. `render()` calls `applyNow(false)` at the end
  so the playhead survives re-renders. Keep `data-g` on grid cells.
- Range, tempo (`curSong().bpm`) and settings are re-read on every scheduler tick, so edits during playback take effect.
- `AudioContext` is created lazily inside the Play click (browser autoplay rules, iOS).
- Sounds are in `CLICK`. Every 1 must stay higher-pitched than regular beats (maintainer requirement).
- Transport is a fixed bar at the bottom (`renderTransport`). `body` has bottom padding for it.
  It can be hidden by hand (`state.settings.transportHidden`, the ▾ Hide button); then
  `renderTransport` renders the small fixed `.transport-show` handle instead, and
  `updateViewportMetrics()` measures `.transport, .transport-show` so `--transport-h` (sidebar
  height, body padding) follows whichever one is on screen. Space still plays/stops while hidden.
- **Press on a beat (`.cell[data-g]`)**: also handled on `pointerdown`, like Play/Tap. While playing it calls
  `metroSeek(g)` / `ytSeekG(g)`; stopped it seeks a calibrated paused video and toggles the pattern selection
  right away. The following `click` is swallowed (`lastCellPress`) so nothing fires twice; a synthetic click
  without a pointerdown still works through the click handler as a fallback. Playback always covers the whole
  song, so any beat before the end can be jumped to; beats at or after the end are refused. The scheduler only
  wraps when `g >= end`.
- **Count-in = Tap + Play** (`metroCountIn`, button `m-count`, key C, state in `ci`): the user taps
  **5, 6, 7, 8, 1** on the beat. Taps 1–4 each sound `playCountIn()` immediately and show the big number
  (`#ciPop`, outside `#app`); the start cell (`ci.target` = `countInTarget()` of the start point) gets `.ci-target`.
  The 5th tap (the "1") sets `bpm = clampBpm(countInBpm(taps))` and calls `metroStart({ fromG, immediate: true })`,
  so the 1 sounds on that press and playback continues at the measured tempo. Nothing is scheduled ahead during
  the count-in; it is driven by the user's presses. Pause > `COUNT_IN_TIMEOUT_MS` starts over, presses closer than
  `COUNT_IN_MIN_GAP_MS` are ignored, Esc cancels, Play/Space cancels and plays. First tap stops playback if running.
  Fires on `pointerdown` like Play/Tap. This is the maintainer's spec; don't turn it back into an automatic count-in.
- **Audio bus**: all clicks connect to `metro.bus`, not `metro.master`. `newBus()` fades out and disconnects
  the old bus so already-scheduled lookahead clicks are silenced on seek and stop. Connect new sounds to
  `metro.bus`.
- Space toggles play, except when focus is in a form field/button or a modal is open.
- **Play, Tap and beat cells fire on `pointerdown`** (`PRESS_ACTIONS`, plus the `.cell[data-g]` branch),
  not on click/release. Tap timing depends on it, and pressing a beat should feel as instant as Play.
  The `click` handler only runs them for keyboard activation (`ev.detail === 0`) and otherwise ignores clicks
  right after a press, so nothing fires twice. Touch browsers only allow audio after a release, so
  `unlockAudio()` resumes a suspended `AudioContext` on `pointerup`/`touchend`/click. Keep both parts.

### Theme (light / dark / system)

- `data-theme="system" | "light" | "dark"` on `<html>`. **System** follows `prefers-color-scheme`
  live (CSS does the colors; JS only keeps the `theme-color` meta in step with OS changes).
- The choice is a **per-device preference**, not app state: it lives in its own localStorage key
  (`wcs-musicality-planner:theme:v1`, `THEME_KEY`) and is never written into `state`, exported or
  imported. Don't move it into `state.settings`.
- A small inline script in `index.html` applies the stored value before the first paint, so a dark
  user never sees a light flash; `applyTheme()` in `theme.js` repeats it on load and on every change.
  Keep the key and the two background colors in sync in both places.
- The dark palette is written out twice in `styles.css` (`:root[data-theme="dark"]` and
  `:root[data-theme="system"]` inside the media query) instead of `light-dark()`, for older phone
  browsers. Add new tokens to both dark blocks and to the light `:root`.
- The control is the segmented `System · Light · Dark` in the header (`.themebar`; icons only on
  phones, on its own right-aligned row below 640px). Pattern colors, the navy header, the gold hit
  ribbon and the danger red stay identical in both themes on purpose; the old `#1d2330` accents now
  use `--solid` / `--hover-line` so they stay visible on dark.

### Persisted state shape (also the Import/Export JSON format)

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

**Backward compatibility matters**: users have exported JSON files and localStorage data.
- New fields must be optional, with defaults applied in `normalize()`.
- `validState()` must keep accepting old files. A v1 file has one flat `song: [...]` array; `normalize()`
  turns it into `songs: [{ name: 'Song 1', sections }]` and deletes `song`.
- Songs from older versions have section `type` fields. `cleanSections()` drops the type and keeps the length
  and optional name, so old break/half sections become ordinary phrases without losing their counts.
- v1/v2 files use `sequences` / `current`; `normalize()` migrates them to `choreographies` / `currentChoreo`
  and deletes the old keys. Old single-item files with `kind: 'sequence'` and a `sequence` object still import.
- The tempo belongs to the song (`songs[].bpm`, 40–220). Older files have one global `settings.bpm`; a song
  without its own `bpm` gets that legacy value. `setBpm()` edits `curSong().bpm`, and the transport re-reads it
  on every scheduler tick.
- `normalize()` also validates untrusted input from imported JSON and the embedded data: IDs and item UIDs
  must be safe tokens (they are used in `data-…` attributes), colors must be hex, lengths/start are clamped,
  malformed entries are dropped. A rejected ID is regenerated and the choreography items follow their pattern.
- For a breaking change, bump `version`, migrate in `normalize()`, and change `STORAGE_KEY` only if unavoidable.

### Single-item export & import

Besides the everything file (`wcs-musicality.json`), each item can be saved on its own:

```js
{ app: 'wcs-musicality-planner', kind: 'pattern',  version: 4, pattern: { ... } }
{ app: 'wcs-musicality-planner', kind: 'patterns', version: 4, patterns: [ ... ] }
{ app: 'wcs-musicality-planner', kind: 'song',     version: 4, song: { ... } }
{ app: 'wcs-musicality-planner', kind: 'choreography', version: 4, choreography: { ... },
  patterns: [ ...patterns used by the choreography... ] }
```

- `importKind()` detects the five shapes (`'sequence'` is accepted as the old name for a choreography); the
  same Import dialog accepts all of them.
- Single items go through `normalize()` too (wrapped in a state-shaped shell), so the hardening applies.
- Importing a pattern or a pattern library updates patterns with the same ID, otherwise they are added. A
  choreography file reuses patterns that already exist (by ID) and adds the missing ones; a choreography or
  song with a known ID gets a fresh ID. Choreography files are self-contained so they work on another device.
- Exports open the shared `exportPayload()` preview modal (download or copy), and `ui.exp` holds the
  filename/payload for the download button.

### Bug reports & feature requests

- Entry points: the header burger menu's “Report a bug” item (opens with Bug preselected) and
  the Help tab buttons for Bug / Feature request.
- The dialog works on a draft in `ui.report` (kept for the session, cleared after opening GitHub
  or on reload). Closing via Esc / overlay / × must call `syncReportFields()` first so typed
  text and checkbox choices survive. Switching type swaps the description template only while
  the description is still untouched.
- Diagnostics are opt-in checkboxes: Environment (on by default), current song/choreography
  names and settings, full data backup (`exportJSON()`). Title is required (inline error).
- `buildIssueReport()` in `logic.js` builds the markdown body, labels (`bug` / `enhancement`),
  copy text (title + blank line + body) and the pre-filled `issues/new` URL with `title`, `body`,
  `labels`. URLs over `ISSUE_URL_MAX` (~7500 chars) are never truncated or opened; the report is
  copied to the clipboard instead and a new-issue link is shown with the title and label
  pre-filled (`fallbackUrl`, without the body).
- Clipboard: `navigator.clipboard.writeText` with a hidden-textarea `execCommand('copy')`
  fallback (the app also works from `file://`).
- The GitHub link is opened with an `<a target="_blank" rel="noopener">` click only after the
  user presses **Open GitHub issue**.

### YouTube video songs (`youtube.js`)

- A song's optional `video` field is validated by `cleanVideo()` in `normalize()` (valid id alone is kept;
  bad calibration is dropped). It round-trips through autosave, all exports and single-song export/import;
  version stays 4. Sections remain authoritative for targets; the video supplies only `anchor` (video seconds
  of song count 1) and `beat` (seconds per count). `videoTimeAt` / `videoCountAt` map between `g` and video
  time. Never add the spike's `origin`/`phrase0` or a phrase-calibration button back.
- Network exception: when a video-backed song is active (including on startup if it is `currentSong`), the app
  loads `https://www.youtube.com/iframe_api` and mounts a YouTube iframe player. Non-video songs stay fully
  offline. Document this in Help/README when touching it. No other runtime requests are made (the issue link
  stays user-initiated).
- The player iframe must survive full `#app` re-renders: `ytHost` lives on `document.body` and is positioned
  absolutely over the visible `.yt-slot` (`positionYtHost`, also called from `updateViewportMetrics`). Desktop
  shows the slot at the top of the Timeline panel; on narrow screens the Song tab has its own `.yt-slot-side`
  so calibration controls and video can be on screen together. Never append the iframe into `#app`.
- Player lifecycle lives in `syncVideoMount()` (called at the start of `render()`): switching song/video id
  tears down and remounts; `window.onYouTubeIframeAPIReady` calls `render()`; callbacks guard with
  `yt.player !== player` so destroyed players' events are ignored. `mountYtPlayer` recreates a fresh
  `#ytMount` div. Errors 2/5/100/101/150 and script load failure set plain-text status; the song stays editable.
- Transport: `togglePlayback()` picks video vs metronome. Video-backed songs hide Count-in and click-only
  options (Hit sound, Accent 5s, Volume); BPM slider/number/Tap are replaced by read-only video tempo. Play
  starts the video from its beginning (video time 0, including any lead-in before `anchor`) unless a pattern is
  selected, in which case it starts at that pattern's count; uncalibrated Play also seeks to video time 0.
  While before song count 1 `applyNow` shows `Lead-in · first 1 at …`. `handleYtState` drives `yt.playing` and
  treats BUFFERING (state 3) as a clock stop: `yt.buffering` freezes the `ytNowTime` extrapolation so the
  playhead holds during a network stall instead of racing ahead on wall time (the media clock is frozen but
  `yt.playing` stays true) and snapping back on resume. `videoTick` (rAF) extrapolates `getCurrentTime()`
  between coarse reads (`ytNowTime`), updates `#ytVt`, moves
  the playhead/cell/chip via `applyNow`, loops by seeking back to video time 0 when `settings.loop` is on, and
  pauses at the timeline end otherwise. `ytSeek(t,false)` suppresses/re-pauses a cued player that starts on
  `seekTo`. Playback rate is forced back to 1×.
- Stopped cell click: selects the pattern as before and seeks the paused video when calibrated; while playing,
  pointerdown seeks immediately. `ytSeekG` keeps paused vs playing state.
- Calibration in the Song tab: link field (`Load`, `Remove` armed), `Tap the beat (T)` on pointerdown, `This is
  the song's first 1 (1)` exact video time (100 BPM placeholder beat 0.6 if no fit yet), Beat ±20/±10 ms shifts
  anchor, Length ±1/±0.1 ms changes beat. Taps (rolling 24, min gap 0.12 s, resets after 2 s gap) and fit
  result live in `yt.taps` / `yt.tapFit` only for the session; before anchoring they are kept transiently and
  `1` applies the fitted beat. Fitted tempo (from taps or later length nudges) writes rounded `song.bpm` via
  `clampBpm`; placeholder nudges do not. `T` and `1` shortcuts ignore form fields and open modals; no Back 4
  counts button (intentionally omitted).
- Any song/choreography switch, link change or video removal calls `stopAllPlayback()` (stops metronome and
  video, cancels count-in); editing sections/patterns/choreography while playing keeps video running. Removing
  the video clears `song.video` and leaves the last rounded `bpm` for metronome mode.

### Persistence & loading order (`loadInitial`)

1. JSON inside `<script id="embedded-data">` (legacy offline copies from the removed "Save app + data"
   button still load their data; new builds embed `null`),
2. localStorage key `STORAGE_KEY` (if storage is readable; the probe must not write, since a full storage still has data),
3. `defaultState()`: `DEFAULT_PATTERNS`, the curated `DEFAULT_SONGS` and `DEFAULT_CHOREOGRAPHIES`.

**Never lose saved data silently**: if the `STORAGE_KEY` entry can't be read, `loadInitial` copies it to its own
backup key before anything overwrites it. If the copy fails (storage full), `saving.unreadable` stays set and
`persist()` refuses to overwrite the original. `saving.failed` marks a failed save. Both show a notice in the
header (`renderNotices()` / `updateNotices()`).

`DEFAULT_PATTERNS`, `DEFAULT_SONGS` and `DEFAULT_CHOREOGRAPHIES` (`defaults.js`) are curated by the
maintainer: names, lengths, hit points/sections, tempos and **fixed IDs**. Don't change them on your own, since
exported files reference the IDs. `defaultState()` selects "Devil in a Dress - Teddy Swims" (`currentSong`)
and "Classic 6-6-6-8" (`currentChoreo`). All default songs are video-backed (`Dig Deep - Mazde`,
`Devil in a Dress - Teddy Swims`, `Sandman - Gaustad`, `The Way We Touch - Charlotte Cardin` and
`100 BPM Test Song`, the last one a 100 BPM metronome reference video for calibration checks). The logic tests mirror the pattern lengths/hits, so update them together.

The build produces **one self-contained file** so the app works offline from `file://`. Don't split the build
output into multiple files or load external resources (CDNs, fonts) at runtime.

## Build & versioning

- `build.mjs` replaces `<link rel="stylesheet" href="styles.css">` and every `<script src="name.js"></script>` tag in
  `src/index.html` (keep exactly that form). A new script only needs a tag there; the build fails if a
  `src/*.js` file isn't inlined.
- Inlined JS must not contain `</script` (the build checks for it).
- `__APP_VERSION__` in `state.js` is replaced with: `$APP_VERSION` → tag name from `GITHUB_REF_NAME` (on tag
  builds) → `package.json` version. A leading `v` is stripped. Unbuilt source shows `dev`.

## Releasing (maintainer workflow, don't do this unless asked)

The tag name is the app version; a change without a new tag is not a release. The full checklist is in
`README.md` ("Releasing"), summarized here:

1. User-facing changes get a line under `## [Unreleased]` in `CHANGELOG.md`.
2. On the default branch (`master`), with a clean tree, run `scripts/release.sh <version|patch|minor|major>` (also
   `npm run release -- X`, `npm run release:patch|minor|major`). It bumps `package.json` +
   `package-lock.json`, runs `npm test`, `npm run test:ui` and `npm run build`, dates the Unreleased entries, commits
   `release: vX.Y.Z` and creates the local tag. It never pushes and never edits code.
3. The maintainer reviews the commit and pushes `master` **and** the tag. Only a tag triggers
   `deploy.yml` (tags `v*`), or a manual `workflow_dispatch`; it verifies package/lock versions,
   runs `npm ci` + `npm run build` (version from the tag, or `package.json` on a manual run), and
   deploys `dist/` to `https://<user>.github.io/<repo>/`.
4. The workflow does **not** run the tests (step 2 does) and creates **no** GitHub Release.
5. Tags are never reused: for a bad release, cut a new patch version. Re-run a failed deploy from the
   Actions tab. The `github-pages` environment must allow tags `v*` (see README).

Don't bump `version`, commit release metadata or create tags unless the maintainer asks.

## Testing expectations

- Any change to `logic.js` needs tests in `test/logic.test.js`. Existing tests encode musically verified
  behavior (R&G counting, the 16- and 20-count cycles from the original table, target positions). Don't
  "fix" a failing reference test by changing its expected values. Fix the code, or ask.
- UI tests (`npm run test:ui`) run the built file in Chromium, on GitHub also in WebKit; `smoke.spec.js` also runs on a phone
  layout and on the unbuilt source. Import `test` from `fixtures.js`, not from Playwright: it blocks the internet,
  serves `fake-youtube.js` and fails a test when the page throws an error. Video tests use Playwright's simulated
  clock (`page.clock`); advance it with `run()` instead of waiting. When the app starts using another YouTube player
  method, add it to the fake.
- Add a UI test when you change behavior they cover. The metronome test is skipped in WebKit (no audio
  device), so check metronome changes on an iPhone. They can't judge real YouTube playback, how clicks sound,
  or touch feel. Before finishing, run `npm test && npm run test:ui` and, if you can, open
  `dist/index.html` and check what the tests don't cover: metronome play/stop/Space, click-to-seek while playing, playhead and follow, tempo changes while playing,
  add/reorder/delete patterns, R&G/Ext toggles, song sections, pattern editor,
  export → import round trip, reload (autosave), and a legacy "Save app + data" file still opens with its data.
  For video changes, check: load a link, auto-load on song switch/startup, anchor paused, tap (also before
  anchoring), phrase/section targets unchanged, nudges, click-to-seek paused and playing, Space, Loop/end,
  song/choreography switch stops playback, remove video returns to metronome, export/import round-trip of
  `video`, a legacy file without `video` still opens, narrow 390px layout with Song tab calibration, and a
  no-video song still uses the metronome unchanged.
  For theme changes, check System on a light and on a dark OS, a pinned Light/Dark on the opposite OS, the
  count-in and player bar in dark mode, and the phone header at 390px wide (the title must not be clipped).

## Conventions & guardrails

- UI text is **English**. Use dance terms consistently: *pattern*, *hit point*, *phrase change*, *small 1*,
  *Rock & Go (R&G)*, *extension (Ext)*, *8-count*, *anchor*.
- Keep the app accessible on phones (layout collapses at 900px, see the narrow-layout note above). Test
  narrow widths and, when touching the transport, both the stopped and playing/Options-open heights.
- No tracking or analytics. Network exceptions: (1) the bug-report dialog opens a pre-filled GitHub issue
  URL in a new tab when the user clicks **Open GitHub issue**; (2) video-backed songs load YouTube's
  `iframe_api` script and player automatically when the song is active (user-approved exception). Songs
  without a video make no runtime requests; do not add any other external scripts, fonts or resources.
- Small focused commits with clear messages. Update `README.md` (user-facing) and this file (architecture,
  conventions) when you change behavior or structure. User-facing changes get a line under
  `## [Unreleased]` in `CHANGELOG.md` (the release script dates that section).
- Licensed under MIT (`LICENSE`). Only add dependencies with MIT-compatible licenses, and only after asking.

## Ideas on the roadmap (not implemented)

- **Solver**: suggest pattern combinations for a chosen hit point on a chosen target count (`planChoreography` / "Fill for phrases" already targets every phrase change).
- Optional spoken/automatic count-in as a separate setting (recorded samples; speechSynthesis timing is too unreliable).
- **Real music**: load an audio file, tap or detect the beat grid and phrases, play along instead of the metronome
  (YouTube video-backed songs are implemented; `spikes/ytclock/` stays as the original design reference).
