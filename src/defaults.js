'use strict';

/* Default pattern library. IDs are fixed so exported choreographies that use the
   defaults stay linked to them across devices and versions. */
const DEFAULT_PATTERNS = [
  { id: '1kb3p9v4', name: "Sugar Push", len: 6, hits: [5], color: '#4f8cff', note: "" },
  { id: '63pax6o3', name: "Sugar Tuck", len: 6, hits: [5], color: '#ff7a59', note: "" },
  { id: '4f3i809e', name: "Left Side Pass", len: 6, hits: [5], color: '#2bb673', note: "Hit into double resistance" },
  { id: 'm7qys7ut', name: "Underarm Turn", len: 6, hits: [3], color: '#f5b700', note: "" },
  { id: '5e3mq5l3', name: "Inside Turn", len: 6, hits: [5], color: '#00a8a8', note: "" },
  { id: 'rh3fmgyc', name: "Free Spin", len: 6, hits: [3], color: '#e84393', note: "" },
  { id: 'mf7zi2kc', name: "Whip", len: 8, hits: [5], color: '#8d6e63', note: "" },
  { id: 'dceus75s', name: "Reverse Whip", len: 8, hits: [5], color: '#16a085', note: "" },
  { id: 'tctwnx1h', name: "Underarm Turn (Cutoff)", len: 4, hits: [3], color: '#546e7a', note: "" },
  { id: 'u4pvbt8i', name: "Back to Back", len: 6, hits: [3], color: '#7cb342', note: "" },
  { id: '88agilm8', name: "Showgirl", len: 6, hits: [3], color: '#4f8cff', note: "" },
  { id: '34dnddc2', name: "Slingshot", len: 6, hits: [3], color: '#ff7a59', note: "" },
  { id: 'r7hx2k9p', name: "Roll in Roll out into Hip Catch", len: 10, hits: [5], color: '#a463f2', note: "" },
  { id: 'w9cps4m1', name: "Whip into Closed Position then Slide", len: 8, hits: [5], color: '#c0392b', note: "" },
  { id: 's5pt2h8u', name: "Sugar Push Throw Both Hands Up", len: 6, hits: [5], color: '#6c5ce7', note: "" },
  { id: 'bbw4sh7o', name: "Behind the Back Whip into Shadow Position", len: 6, hits: [5], color: '#d35400', note: "" },
  { id: 'rit3cr6c', name: "RRH Inside Turn into Carousel", len: 6, hits: [5], color: '#4f8cff', note: "" },
  { id: 'rsg2ll5h', name: "RRH Sugar Tuck, LLH 3-&-4-&-Hit", len: 6, hits: [5], color: '#2bb673', note: "" },
  { id: 'swh8ot3l', name: "RRH Scissor Whip into Outside Turn LLH Hit", len: 8, hits: [7], color: '#f5b700', note: "" }
];

/* Curated default data. Fixed IDs keep exports, resets and shared files linked to the
   same patterns, songs and choreography across devices and versions. */
const DEFAULT_SONGS = [
  {
    id: 'hyoulnet', name: 'Dig Deep - Mazde', bpm: 98,
    sections: [
      { len: 32, name: 'Intro' },
      { len: 32, name: 'Verse 1-1' },
      { len: 32, name: 'Verse 1-2' },
      { len: 32, name: 'Bridge' },
      { len: 64, name: 'Chorus' },
      { len: 4, name: 'Break' },
      { len: 32, name: 'Verse 2-1' },
      { len: 32, name: 'Verse 2-2' },
      { len: 32, name: 'Bridge' },
      { len: 64, name: 'Chorus' },
      { len: 32, name: 'Break' },
      { len: 36, name: 'Outro' }
    ],
    video: { id: '-wiR7rslxVg', anchor: 1.241674, beat: 0.6121846961447663 }
  },
  {
    id: 'uu3tp81j', name: 'Devil in a Dress - Teddy Swims', bpm: 93,
    sections: [
      { len: 32, name: 'Verse' },
      { len: 16, name: 'Bridge' },
      { len: 48, name: 'Chorus' },
      { len: 14, name: 'Verse' },
      { len: 2, name: 'Mini Break' },
      { len: 16, name: 'Verse' },
      { len: 48, name: 'Chorus' },
      { len: 16, name: 'Bridge' },
      { len: 4, name: 'Break' },
      { len: 64, name: 'Chorus' },
      { len: 4, name: 'End Break' }
    ],
    video: { id: 'xCPbkpl1WDk', anchor: 2.696283, beat: 0.6451708987256192 }
  },
  {
    id: 'ge9ovnea', name: 'Sandman - Gaustad', bpm: 92,
    sections: [
      { len: 8, name: 'Intro' },
      { len: 48, name: 'Verse' },
      { len: 32, name: 'Chorus' },
      { len: 8, name: 'Break' },
      { len: 32, name: 'Verse' },
      { len: 32, name: 'Chorus' },
      { len: 48, name: 'Bridge' },
      { len: 32, name: 'Chorus' },
      { len: 32, name: 'Chorus' },
      { len: 16, name: 'End' }
    ],
    video: { id: 'ns0Wa6Zp2VE', anchor: 8.905949956130986, beat: 0.6520447626073888 }
  },
  {
    id: 'm2g0of4m', name: 'The Way We Touch - Charlotte Cardin', bpm: 109,
    sections: [
      { len: 32 },
      { len: 16, name: 'Bridge' },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 16, name: 'Break' },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 40, name: 'End' }
    ],
    video: { id: 'VbWEbv-lhRo', anchor: 9.019190007629398, beat: 0.5505130814597751 }
  },
  {
    id: '9svz2av8', name: '100 BPM Test Song', bpm: 100,
    sections: [
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 },
      { len: 32 }
    ],
    video: { id: '6oz0ivczNSY', anchor: 0, beat: 0.6 }
  }
];
const DEFAULT_CHOREOGRAPHIES = [
  { id: 'ynyib9gb', name: 'Classic 6-6-6-8', start: 1, items: [
    { uid: 'lxiwji0j', pid: '1kb3p9v4', rg: false, ext: 0 },
    { uid: '93br8e2j', pid: '4f3i809e', rg: false, ext: 0 },
    { uid: 't5m3uqhc', pid: 'm7qys7ut', rg: false, ext: 0 },
    { uid: '7cdkmnlq', pid: 'mf7zi2kc', rg: false, ext: 0 }
  ] }
];

function defaultState() {
  return JSON.parse(JSON.stringify({
    version: 4,
    patterns: DEFAULT_PATTERNS,
    settings: { showFives: false, onlyTargets: false, volume: 0, loop: true, follow: true, hitSound: false, accentFives: false, transportHidden: false },
    songs: DEFAULT_SONGS,
    currentSong: 'uu3tp81j',
    choreographies: DEFAULT_CHOREOGRAPHIES,
    currentChoreo: 'ynyib9gb'
  }));
}
