# Spike: YouTube phrase clock (`spikes/ytclock`)

Status: **working spike, not wired into the app.** It proves that a real YouTube track can drive
the planner's grid using only the video player's clock — no audio download, no waveform, no beat
detection. Read this before integrating; the "Integration into the main app" section at the bottom
is the hand-off for a later agent.

## Run it

```bash
node scripts/serve.mjs spikes/ytclock 8099   # open http://localhost:8099
node --test spikes/ytclock/clock.test.js     # 8 timing-math checks, no browser needed
```

Needs a network connection (YouTube's player script + the video). Use the dev server, not `file://`,
so the iframe has a real origin. The spike is deliberately outside `test/`, so `npm test` is unchanged.

## What it does

1. Paste a YouTube link (`watch`, `youtu.be`, `shorts`, `live`, `embed`, `music.youtube`, bare id) → **Load**.
2. Seek to the song's first 1 (or leave it at 0) and press **1** → the grid is anchored *exactly* at
   the current video time. Works while paused, no tapping needed; tempo starts as a 120 BPM
   placeholder so the grid is visible immediately.
3. Press **Play** and tap **T** on every beat for 8–16 beats (no skipping) → tempo locks in from a
   least-squares fit. **The anchor does not move.**
4. Press **P** on a phrase change → snaps to the nearest beat and makes that the 32-count start.
5. Nudge if a ribbon sits early/late (see below). Click any cell to seek the video to that beat.
6. Reload the page: the last video reopens, paused, with its sync already applied.

Keyboard: `T` tap, `1` anchor, `P` phrase change, `Space` play/pause. Ignored while the URL input has focus.

### Controls and readouts

| control | effect |
|---|---|
| **Play / Pause** | video playback (click required for autoplay rules) |
| **⟲ Back 4 counts** | seeks back 4 beats |
| **Tap the beat** (`T`) | records `getCurrentTime()`; 2+ taps give a tempo, the anchor (if set) stays where it is |
| **This is the 1** (`1`) | anchors the grid at the current clock time; re-anchors if pressed again |
| **This is a phrase change** (`P`) | snaps to the nearest beat and sets it as count 1 of a phrase; needs a known tempo |
| **Beat −20 ms / +20 ms** | shifts the anchor (phase) — the whole grid moves earlier/later |
| **Length −1 ms / +1 ms / −0.1 ms / +0.1 ms** | changes the beat interval (tempo) by 1 ms / 0.1 ms; the grid pivots around the anchored 1 |
| **1 anchored at** | time of the 1 (`beat0`) as `m:ss.cc` and integer ms from video start |
| **Beat length / Tempo (tuned)** | current beat length in ms and BPM from it — follows the Length buttons |
| **Tune vs taps** | how far the Length trim is from the raw tap fit (0.1 ms resolution); `—` after a reload |
| **Tap fit error** | RMS residual of the tap fit; `—` after a reload |
| **Video time** | live smoothed video clock |
| timeline header | current phrase / count-in-phrase, and `← phrase change` on the 1 |

The timeline draws 96 rows (24 phrases, one phrase of lead-in before the anchored phrase) with the
app's `PC` / `1` / `5` ribbons. The current cell gets `.now`; the playhead follows the video.

## Timing model (the part to carry over)

Everything is on the **video clock**: `t` = seconds from the start of the video. It is absolute and
stable across reloads, so a saved sync stays valid.

```js
cal = { beat, beat0, origin, phrase0 }
```

- `beat` — seconds per beat (includes any Length trim)
- `beat0` — time in seconds of beat index 0; when anchored, **`beat0 === anchor`**
- `origin` — beat index that is a count 1 of an 8-count
- `phrase0` — beat index that is count 1 of a phrase (always count-1 aligned)

Mapping a clock time to the grid (`clock.js`):

```js
nb             = floor((t - beat0) / beat)          // integer beat index, can be negative (lead-in)
countInEight   = mod(nb - origin, 8) + 1
countInPhrase  = mod(nb - phrase0, 32) + 1
eightFromPhrase = floor((nb - phrase0) / 8)
target         = phrase  if countInPhrase === 1
                 small1  if countInEight  === 1
                 five    if countInEight  === 5
```

Those target names and the 1/5/PC rules mirror `src/logic.js` (`buildMusic`, `targetOf`); the only
difference is the time base (video seconds instead of song count `g`).

### Calibration math (`clock.js`, pure, no DOM)

- `parseVideoId(input)` → 11-char id or `null`. Accepts bare ids, `watch?v=`, `youtu.be/`, `embed/`,
  `shorts/`, `live/`, `v/`, `e/`, `m.` / `music.` hosts and URLs without a scheme.
- `fitBeat(times)` → least-squares fit of consecutive beats (`t_k = beat0 + k·beat`):
  `{ beat, beat0, bpm, rms, taps }`, or `null` if fewer than 2 taps or the slope is outside
  0.1–2 s. The **slope** is the tempo; when an anchor is set the page ignores the fitted intercept
  and uses the anchor as `beat0`. Jitter is averaged out (8 taps ≈ ±6–14 ms residual in tests).
- `beatIndexAt`, `beatTime`, `beatIndexNear` — time ↔ beat index; `beatIndexNear` is `round` (used by `P`).
- `countInfoAtBeat(nb, cal)` / `countInfo(t, cal)` — the mapping above, plus `phrase` number.
- `markOne(cal, t)` / `markPhrase(cal, t)` — the older snap-to-nearest-beat anchors. The page now
  uses `markPhrase` for `P` and anchors with `doAnchor` (exact clock time, no snap). Keep `markOne`
  unless you replace it with tests.

### Clock smoothing

`getCurrentTime()` updates coarsely (in chunks, tens–hundreds of ms depending on browser). While
playing, `nowTime()` returns `lastRead + (performance.now() - lastWall) / 1000`, clamped to duration;
when paused it returns the raw clock. That keeps the playhead smooth without moving the audio.
Consequence: anchor precision is realistically a few tens of ms, not sample-accurate. **Don't add a
frame counter**: the player doesn't expose the video's fps (24/25/30/60 differ per upload), so frames
would be false precision. If ever needed, let the user type the fps and compute `floor(t * fps)`.

### Half-time songs

Calibration counts *danced beats* (taps). A song felt half-time simply means one 8-count spans more
music beats — the dancer taps the pulse they dance to, everything still works. Don't derive tempo
from the song's `bpm` field in the app; use the fitted `beat`.

## Persistence (localStorage, spike only)

Key `wcs-yt-poc:v1`:

```json
{
  "lastVideoId": "dQw4w9WgXcQ",
  "lastUrl": "https://youtu.be/dQw4w9WgXcQ",
  "songs": {
    "dQw4w9WgXcQ": { "anchor": 2.214, "beat": 0.5338, "origin": 9, "phrase0": 9, "savedAt": 1797442373704 }
  }
}
```

- Saved on every calibration change: `1`, `T`, `P`, Beat ±20 ms, Length ±1 / ±0.1 ms.
- `anchor` = `beat0` (seconds); `beat` = seconds per beat; `origin` / `phrase0` = integer beat indices.
  Raw taps are **not** saved — they only produced `beat`; `Tune vs taps` and `Tap fit error` show `—`
  after reload, the grid itself is exact.
- `savedCal(id)` validates on read: finite numbers, `anchor ≥ 0`, `0.1 ≤ beat ≤ 2`, integer phases;
  anything else is ignored. Storage access is wrapped in try/catch (private mode).
- On boot `bootSaved()` auto-loads `lastVideoId` when `onYouTubeIframeAPIReady` fires and prefills the
  input with `lastUrl` even before that.
- One record per video id; a different link gets its own sync. Re-syncing = press `1` or tap `T`
  again, which overwrites the record.
- A video is identified by its id: a re-upload or another video of the same song is a different id.

## Files

- `clock.js` — pure timing math + video-id parsing. No DOM, no network. Loaded via plain `<script>`
  (globals) and `require()`d by tests, same pattern as `src/logic.js` (guarded `module.exports`).
- `clock.test.js` — `node:test` checks for `parseVideoId`, `fitBeat`, target mapping, anchoring.
- `index.html` — everything else, single file: styles, YouTube mount, calibration UI, timeline,
  playhead, localStorage.
- `README.md` — this file.

## Verified

Automated with Playwright Chromium against a real YouTube video (plus the pure tests):

- player mounts, plays, clock advances; 8 taps ~500 ms apart → beat 514–533 ms, 112–117 BPM,
  fit error ±6–14 ms; anchor stayed exactly equal to `beat0` through all taps
- `1` pressed while paused sets `beat0` exactly to the clock time (to the float), grid renders
  (768 cells / 96 rows / 24 PC rows) before any tap
- `P` snaps the phrase change to a count 1 and keeps both anchors aligned
- playhead `.now` cell matched `countInfo()` on every sampled frame while playing, before and after reload
- clicking a cell seeks the video to that beat; `Back 4 counts` seeks back 4 beats
- nudge: Beat +20 ms moved anchor and `beat0` together; Length +1 ms / +0.1 ms changed `beatMs`,
  BPM and `Tune vs taps` and the values persisted
- reload: video auto-loads, `cal` object identical to before, playhead still in sync; a second
  reload does too
- sticky top keeps video + panel pinned while the timeline scrolls (top y = 0 at scrollY 2200 on
  1280×900; panel fits without internal scroll: clientHeight 459 = scrollHeight 459)

Not automatic / worth re-checking by ear: actual audio-visual feel of the playhead (the clock is the
player's, the sound comes from the same player, so they should agree; no manual check was possible
headless).

## Bugs already hit (don't repeat them)

- A page handler named `markOne` shadowed the global `markOne()` and recursed forever. Handler names
  are `doAnchor`, `doMarkPhrase`, `tapBeat`.
- `Math.min(t, api.duration)` with `duration` unset → `NaN`. `duration` defaults to `Infinity`.
- Reusing `YT.Player` across video switches left stale ready state. `mountPlayer` destroys the old
  player and recreates the `#player` div each time.
- `player.seekTo(x, true)` on a **cued** player starts playback (a paused-seek becomes playing).
  Tests must pause before pressing `1` if they seek first.
- Duplicate `const s` in `ensureApi` killed the whole inline script on reload (font-size bug class:
  check for pageerror after adding boot code).
- The YouTube player has its own speed menu; speed is forced back to 1× every second or the grid
  desyncs.
- `getCurrentTime()` must be extrapolated between reads or the playhead steps.
- At 96 rows rebuilding all cells on every nudge was slow (~85 ms). Cell/ribbon layout depends only
  on `origin` / `phrase0` mod 8/32, so Beat and Length nudges only call `renderStats()`; cell times
  are read live on click.
- Sticky `.top` was 705 px tall on 900 px viewports (panel too tall). Keep it compact (video ≤50vh,
  panel ≤58vh, reduced paddings); keep the how-to text outside the panel.

## Known limitations / open decisions

- **Network exception.** The app promises "no network calls / works offline / single file". Embedding
  YouTube loads YouTube's script and player at runtime. The spike treats this as user-initiated (like
  the GitHub issue link) but it is a deliberate product exception the maintainer must approve. Local
  audio files remain the offline path; this spike does not touch them.
- **Adverts** interrupt a drill (clock still resumes correctly); **region blocks / removed videos /
  embedding disabled** surface YouTube error codes 2, 5, 100, 101, 150 as text and leave the player
  disabled. Auto-load of a now-broken video shows that error.
- **Constant tempo assumed.** One `anchor` + `beat` is a single linear segment. Live recordings, DJ
  edits with tempo changes, or drift need multiple re-sync segments — extend `cal` to a list of
  `{ beat0, beat, startBeat }` and pick the segment by time; re-anchor mid-song already works by
  seeking and pressing `1` (it replaces the segment, not adds one).
- **Snapping limits.** `P` snaps to the nearest beat of the *current* grid; if the fitted tempo is off
  by more than half a beat at that point it will snap to the wrong beat. `1` never snaps (it's exact).
- **Ads/skip UI inside the iframe**: seeking via the video's own controls is allowed and the grid
  follows the clock; the grid does not know about ads.
- **No count-in, no click audio, no metronome** in the spike. The main app has these; when a video is
  playing the metronome must be silenced and the playhead driven by the video clock (see below).
- **Playhead visibility**: `.now` only exists within the 96 rendered rows; if the track is longer
  the playhead just leaves the grid. Rendering is a fixed window from `phrase0 - 1 phrase`.
- **Narrow screens**: sticky is disabled at ≤860 px (single column, sticky would cover the page).
  Not tested on a phone. Accessibility not audited.
- `markOne` in `clock.js` is unused by the page now (kept, tested). `#log` in the HTML is an unused
  empty div. Even the 12th tap beyond 24 drops the oldest (rolling window).
- Persistence is global (`localStorage`), not part of export/import or the song record.

## Integration into the main app — suggested path

Goal: a **song** can optionally be backed by a YouTube video. When it is, playback is the video and
the timeline follows its clock; otherwise everything works as today (metronome).

1. **Move the pure math into `src/logic.js`** (or a new pure file loaded the same way and added to
   the build's script list): `parseVideoId`, `fitBeat`, `beatIndexAt/Near/Time`, `countInfoAtBeat`,
   `countInfo`, `markOne`, `markPhrase`. Port the `clock.test.js` cases into `test/logic.test.js`.
   Keep them free of DOM/imports, same export guard. `npm test` covers them after that.
2. **Song state** (`src/app.js` `normalize()` + `DEFAULT_SONGS` shape): add optional
   `video: { id, anchor, beat, origin, phrase0 }` on a song. Validate exactly like `savedCal`
   (finite numbers, `anchor ≥ 0`, `0.1 ≤ beat ≤ 2`, integer phases, id via `parseVideoId`) and drop
   / default invalid ones. It is optional so `version` stays 4 and old imports still pass; it will
   round-trip through export/import because `normalize()` keeps unknown-but-valid fields on the song
   (verify when you get there; `cleanSections` strips section fields, not song fields). `bpm` stays
   the song's fallback/tempo display (`60 / beat` is the video-derived tempo; do not silently
   overwrite `bpm` unless the maintainer wants that).
   In the spike the grid's count 0 is the *anchored 1*; in the app song counts start at `g = 0`
   (song start). Decide the mapping: simplest is `g = nb - phrase0` so the anchored phrase start is
   `g = 0`, phrase changes every 32 from there, and `choreo.start` (1-based) still shifts the dance.
   That makes the video's phrase grid line up with the song's virtual sections; document it.
3. **YouTube player module in `app.js`** (or a new `src/youtube.js` inlined by the build):
   - lazy-load `https://www.youtube.com/iframe_api` only when a video-backed song is played/opened
     (user gesture), never at page load; add it to the network-exception documentation in
     `AGENTS.md` and the Help text;
   - state: `{ player, ready, playing, duration, lastTime, lastWall }`; mount destroys/recreates the
     `#player` div (the spike's `mountPlayer` is the reference); playerVars as in the spike
     (`controls: 1`, `playsinline: 1`, `rel: 0`, `origin`); errors mapped to plain text;
   - `nowTime()` smoothed with `performance.now()` as in the spike; force `setPlaybackRate(1)`.
4. **Transport integration** (`renderTransport`, `metro*` in `app.js`):
   - when the active song has `video`, hide/disable the Web Audio metronome scheduler and its
     lookahead; the video is the audio. **Space, play/stop, seek and the playhead must drive the
     video** (`player.playVideo()/pauseVideo()/seekTo(t, true)`), and the playhead comes from the
     video clock in a `requestAnimationFrame` loop (same class as `metroFrame`, but a separate loop
     because there is no `setInterval` scheduling when the video plays). Don't schedule clicks with
     `setTimeout`/lookahead against video time; read the clock instead.
   - `playRange`/`loop`/`follow`: map `g → t = beat0 + (g + phrase0) * beat` and back; loop seeks the
     video; follow scrolls to the `.now` cell. When playback reaches the song's end the video just
     keeps going — decide whether to pause at `displayEnd`.
   - Count-in (`metroCountIn`, taps 5-6-7-8-1) is metronome-only. With a video, Play starts the video
     immediately (or keep count-in as a pre-roll by seeking the video to the 1 and starting there).
     Document the choice; the spike has none.
   - If the user edits tempo/settings while playing, re-read the song's `video` fields each frame.
   - Keep the existing metronome path untouched for songs without `video`.
5. **UI**:
   - Song tab: per song, a video link field + **Load** + status/error, and the calibration controls
     from the spike panel (Anchor `1`, `P`, Beat ±20 ms, Length ±1/±0.1 ms) with the same readouts
     (1 anchored at, beat length, tempo, tune vs taps, fit error). Persist straight into the song
     record (`changed()`), no per-video localStorage map — the song record replaces
     `wcs-yt-poc:v1`.
   - Timeline `.now` and ribbons already exist; map count → cell via `countInfoAtBeat`.
   - Wide layout can copy the compact sticky-top treatment (The app's own sidebar is already sticky;
     don't fight it — the video sits in the main panel).
6. **Tests/checks before merging** (from AGENTS.md): `npm test && npm run build`; then the manual
   list: load a video, anchor paused, tap, phrase, nudges, click-to-seek while playing, Space,
   reload (autosave restores video-backed song + sync), export → import round trip including the
   new `video` field, a legacy file without `video` still opens, narrow 390 px layout, and a
   no-video song still uses the metronome unchanged.
7. **Then delete this spike** or leave it as reference; the README here is the design record.

### Smallest possible first PR

Just: `parseVideoId` + `fitBeat` + `countInfo` in `logic.js` with tests, and a `video` field on
songs accepted by `normalize()` (stored, exported, validated) without any playback yet. That locks
in the data model and the math while keeping the network/player work for a second PR.
