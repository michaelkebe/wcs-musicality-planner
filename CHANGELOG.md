# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.12.0] - 2026-12-28

### Added

- The timeline of a calibrated video song shows the lead-in: the beats before the song's first 1. The playhead runs
  through them, and a click on one jumps there. Song counts don't change.

### Fixed

- On phones, the Patterns tab is no longer highlighted together with Timeline.

## [2.11.0] - 2026-12-28

### Added

- A notice at the top of the app when changes can't be saved (for example because the browser storage
  is full), with a shortcut to **Export all**.

### Fixed

- Saved data that can't be read is no longer overwritten by the defaults. The app keeps a copy and offers
  to download or discard it.
- With a full browser storage, the app no longer starts with the defaults instead of your saved work.
- A delete, clear or replace button that waits for its second click now goes back to normal on any other
  click and when you pick another song or choreography. Before, the second click could delete the wrong one.
- Decimals in "Start at count", section lengths and pattern lengths are rounded. A decimal start made the app
  stop updating until it was reloaded.
- Tapping the tempo of a video works again after the video was rewound or restarted.
- Duplicating a choreography, or deleting the selected pattern, no longer leaves the whole timeline dimmed.
- "Counts to next phrase change" no longer shows "null" when the choreography ends in the last section of the song.
- The badges in the pattern library also show hits that would land just after the end of the song.
- **Fill for phrases** gives the right reason when the choreography starts after the end of the song.
- After an import or a reset, the metronome plays at the volume the slider shows.
- The tempo in the Song tab follows changes made in the player bar.
- Holding down Space no longer starts and stops playback over and over.
- An open rename field closes when you add, duplicate, delete or import a choreography or song. Before, it
  stayed open and renamed the other one.
- Deleting the only choreography also resets its "Start at count".
- On phones, renaming a choreography switches to the Timeline view, where the name field is. Before, nothing
  seemed to happen in the other views.
- Editing an imported pattern longer than 32 counts no longer cuts it to 32 counts and drops its later hit points.
- After a card was dragged and dropped outside the choreography, dropping something else there (such as a file)
  no longer moves a card.
- In a file with duplicate pattern IDs, choreographies keep using the first pattern with that ID.
- "Start at count" keeps the focus while you step it with the arrow keys.
- The first click on a button after typing into a field (section name, section length, "Start at count") works.
  Before, it only took over the typed value and had to be repeated.
- Text you are typing into a field no longer disappears when the timeline updates in the meantime, for example
  when the video starts or the metronome reaches the end.
- Setting a video's first 1 again keeps the beat length you fine-tuned with the **Length** buttons.
- **Loop** also restarts a video that ends before the song structure does, or that is not calibrated yet.
- The export dialog no longer says "Copied" when the browser refused to copy.
- With **Loop** off, playback stops instead of starting over when you shorten the song to before the playhead.
- Files with numeric IDs open with the right song and choreography selected.

## [2.10.0] - 2026-12-20

### Changed

- Selecting a pattern by clicking or tapping a beat cell in the timeline now reacts on press, like
  Play and Tap, instead of waiting for the click to finish.

## [2.9.0] - 2026-12-20

### Added

- New default song: the video-backed "100 BPM Test Song" — a 100 BPM metronome reference video
  (26 phrases) calibrated at exactly 0.6 s per beat, handy for checking that video playback
  and the playhead stay in sync with an audible click.

## [2.8.1] - 2026-12-20

### Fixed

- Video playback: the timeline cell no longer races ahead and snaps back during YouTube
  buffering stalls. The BUFFERING player state is now treated as a clock stop, so the
  playhead holds its position while the video buffers and resumes in sync.

## [2.8.0] - 2026-12-20

### Added

- Video calibration: finer **Beat −10 ms / +10 ms** grid-shift buttons next to the ±20 ms ones.

### Fixed

- Default song "Devil in a Dress - Teddy Swims": video anchor corrected to 2.696 s (50 ms earlier),
  so the grid lines up with the video. If you already have this song saved, nudge the anchor in the
  Song tab or reset to defaults to pick up the fix.

## [2.7.0] - 2026-12-17

### Added

- New default songs: the video-backed "Sandman - Gaustad" and "The Way We Touch - Charlotte Cardin".

## [2.6.0] - 2026-12-16

### Added

- YouTube video songs: link a YouTube video to a song in the Song tab. The video id and its
  calibration (video time of the song's first 1 plus beat length) are saved with the song and
  included in exports/imports. The player loads automatically when a video-backed song is opened
  (this one feature needs an internet connection; songs without video stay offline).
- Song-tab video calibration with the full clock panel: Tap the beat (T), This is the song's first
  1 (1), Beat ±20 ms, Length ±1/±0.1 ms, and readouts for anchor, taps, beat length, tempo, tune vs
  taps, tap fit error and live video time. Taps before anchoring are held in memory; the first 1
  starts with a 100 BPM placeholder grid, and a fitted tempo overwrites the song BPM.
- For video-backed songs the player bar drives the video instead of the metronome: Play/Space
  starts the video from its beginning (lead-in included) or from the selected pattern, click-to-seek
  works while stopped and playing, Loop restarts from the video beginning, Follow and the grid
  playhead follow the video clock. Count-in, click-only options and the BPM controls are hidden or
  disabled for those songs. A video player sits at the top of the Timeline panel (and in the Song
  tab on phones while calibrating).

### Changed

- Switching songs or choreographies now stops playback (and stops any playing video).
- Default songs are now the video-backed "Dig Deep - Mazde" and "Devil in a Dress - Teddy Swims"
  with their sections, tempos and calibrated YouTube videos.
- The Song and Choreography selectors in the header are wider, so longer names are no longer
  truncated on desktop.

## [2.5.0] - 2026-12-15

### Changed

- Header actions (Import, Export all, Reset, Report a bug) now live in a burger menu, with Report a bug last.

## [2.4.0] - 2026-12-15

### Added

- Report a bug or request a feature from the app: the bug button in the header (a 🐞 icon on
  phones) and the buttons in the Help tab open a dialog that builds a pre-filled GitHub issue.
  You can include environment details, the current song/choreography names and settings, or a full
  data backup; **Open GitHub issue** opens the pre-filled issue in a new tab and **Copy report**
  copies it for manual filing. If the report is too long to fit in a link, it is copied instead.
  The app itself still makes no network requests.

## [2.3.1] - 2026-12-13

### Fixed

- On phones, switching between the views (Timeline, Patterns, Song, Help) now scrolls to the Views
  bar instead of jumping to the very top, so the whole header no longer shows up again.

## [2.3.0] - 2026-12-13

### Added

- A theme switch in the top bar: **System** follows your device, **Light** and **Dark** pin one theme.
  The choice is remembered on this device only and is not part of exported files.
- Dark mode now also covers the count-in control, its big count numbers and the player bar, and the
  phone's browser bar follows the effective theme.

## [2.2.2] - 2026-12-13

### Fixed

- The default pattern "Underarm Turn (Cutoff)" now has the correct length of 4 counts instead of 3.

## [2.2.1] - 2026-12-13

### Fixed

- The page no longer grows wider than a phone screen when a pattern, choreography, song or section
  has a long name. Long names wrap (or truncate in the grid and cards) instead of widening the layout.

## [2.2.0] - 2026-12-13

### Added

- The metronome bar can be hidden by hand (▾ Hide) to give the timeline more room. A small
  "Player" handle in the bottom-left corner brings it back, and the setting is remembered.

## [2.1.0] - 2026-12-13

### Added

- On phones and narrow tablets the app switches between the library and the timeline with a tab bar instead of stacking them, and choreography cards get move-left/move-right buttons (drag & drop does not work on touch screens).
- A compact "Options" toggle in the metronome bar on phones reveals loop, follow, hit sound, accent 5s and volume only when you need them.

### Changed

- Phone layout: the header scrolls away instead of staying pinned, touch controls are larger, choreography cards are full width, and the metronome bar is reduced to two rows.
- Icon-only buttons now carry accessible labels for screen readers and touch devices.

### Fixed

- The down/up beat badge keeps a fixed width in the status line and on the timeline playhead, so the content next to it no longer shifts when the beat feel changes.
- Safe-area insets keep the header and metronome bar clear of the notch and home indicator, and form fields use 16px text on phones so iOS Safari no longer zooms in when they get focus.

## [2.0.0] - 2026-12-13

### Added

- Every song section can be given a free name (intro, verse, chorus, break, …). Unnamed sections are labelled Phrase 1, Phrase 2, … automatically.

### Changed

- Song sections are now plain phrases: every section's count 1 is a phrase change. A section only has a length and an optional name, without a separate type or kind.
- Pattern library cards are more compact and follow the choreography card style, with their action buttons in a row at the bottom.

### Removed

- The break section type, its break hit target, the BRK ribbon/legend entry and its own metronome click. A break is now just a section you can name "Break".

### Fixed

- The sticky sidebar no longer scrolls behind the transport bar or shifts before sticking, and it ends flush with the main panels (the hit points box) at the bottom of the page.

## [1.3.1] - 2026-12-12

### Added

- Seven more default patterns: Roll in Roll out into Hip Catch, Whip into Closed Position then Slide, Sugar Push Throw Both Hands Up, Behind the Back Whip into Shadow Position, RRH Inside Turn into Carousel, RRH Sugar Tuck, LLH 3-&-4-&-Hit and RRH Scissor Whip into Outside Turn LLH Hit.

## [1.3.0] - 2026-12-12

### Added

- **Fill for phrases** builds a choreography from the pattern library that puts a hit point on every phrase change after the start, preferring solutions that also hit small 1s and mix pattern lengths instead of repeating one pattern. It uses 2-4 R&Gs and 2-4 extensions (mostly +2/+4) at random places in the song.
- A duplicate button (⧉) on each pattern card copies the pattern (with its length, hit points, color and note) into the library right below the original.

### Changed

- Removed the "R&amp;G rock count" entry from the timeline legend.
- Extension counts in the timeline now have a dashed border and a small **ext** label, explained by a new legend entry.
- The **Ext** button now cycles through +2, +4, +6 and +8 counts.
- Choreography cards all have the same fixed size. Long pattern names and meta lines end with "…", and toggling **Ext** no longer changes a card's size.

### Removed

- The ◀ ▶ reorder buttons on choreography cards; drag the cards to reorder them.

## [1.2.0] - 2026-12-12

### Added

- The version number in the header links to the changelog.

### Changed

- The default choreography is now called "Classic 6-6-6-8", matching its four patterns (6-6-6-8).

### Removed

- The **Save app + data** button and the duplicate `wcs-musicality-planner.html` build output. **Export all** (and the single-item exports) already carries your data, and the app itself is the deployed page. Files saved earlier with the button still open with their data intact.

## [1.1.1] - 2026-12-12

### Changed

- New default data: the songs "4 phrases" and "Devil in a Dress" and the choreography "Classic 6-6-6-6-8". New installs and **Reset** start with "Devil in a Dress" selected and the metronome volume at 0.

## [1.1.0] - 2026-12-12

### Added

- **Export library** saves the whole pattern library as one JSON file (`wcs-patterns.json`). Importing it adds new patterns and updates patterns with a matching ID, so choreographies stay linked.
- Several named song structures, managed from the top bar next to the choreography picker: create, duplicate, rename and delete. Each song keeps its own sections.
- Per-item save and share: every pattern card has an export button, and the song and choreography panels export the current song or choreography. A choreography file carries the patterns it uses, so it imports on another device.
- Import recognizes an everything file or a single pattern, song structure or choreography. An imported pattern with a known ID is updated, missing patterns from a choreography file are added, and a song or choreography with a known ID gets a fresh ID.

### Changed

- Dance sequences are now called **choreographies** everywhere: top bar, panels, exports, file names and documentation. Old files still work; their `sequences` / `current` keys and `kind: 'sequence'` files are migrated on import.
- The metronome always plays the whole song. The playback-mode switch in the bottom bar was removed; the Choreography picker at the top still chooses which choreography is shown.
- The tempo now belongs to the song structure: switching songs switches the BPM, and exported song files include it. Older files carry their global tempo over to the migrated song(s).

### Security

- Import: IDs, item UIDs, colors and numeric fields from imported or embedded JSON are validated. Unsafe or duplicate IDs are replaced (choreography items follow their pattern) and malformed entries are dropped, so a crafted export can no longer inject markup or CSS.

## [1.0.4] - 2026-12-11

### Fixed

- Timeline and Song mode: a choreography ending exactly on a section boundary no longer draws an extra 32-count virtual phrase, so playback stops at the choreography end instead of running 32 counts past it.

## [1.0.3] - 2026-12-11

### Fixed

- Song structure and pattern library: editing a value keeps the sidebar scrolled where it was instead of jumping to the top; a focused length input keeps focus while stepping with the spinner or arrow keys.

## [1.0.2] - 2026-12-11

### Fixed

- Pattern editor: typing a custom length no longer swallows the next click (Save, a length preset or a hit point).

## [1.0.1] - 2026-12-11

### Added

- `scripts/release.sh` and a `CHANGELOG.md`; the release process is documented in the README.

## [1.0.0] - 2026-12-11

### Added

- Pattern library with name, length, hit points, color and note.
- Choreographies with Rock & Go (R&G) and extensions.
- Song structure with phrases, half phrases, extra 8s and breaks.
- Timeline grid with gold hit ribbons for phrase changes, small 1s and breaks.
- Metronome with a moving playhead, tap tempo, tapped count-in, loop, follow and optional hit sound.
- Autosave in the browser, JSON import/export and a standalone offline HTML file.
