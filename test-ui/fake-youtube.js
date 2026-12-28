// Stand-in for https://www.youtube.com/iframe_api, served by fixtures.js. It runs in the page.
// Its clock is performance.now(), so tests that use page.clock control the video as well.
// It copies two habits of the real player that the app has to deal with: getCurrentTime() only
// updates every 200 ms, and seekTo() on a video that was never played starts playback.
(() => {
  const STEP = 0.2;
  class Player {
    constructor(mountId, opts) {
      this.opts = opts; this.videoId = opts.videoId;
      this.state = 5; this.base = 0; this.since = 0; this.rate = 1; this.duration = 600; this.destroyed = false;
      const el = document.createElement('iframe'); el.id = mountId; el.title = 'Fake YouTube player';
      document.getElementById(mountId).replaceWith(el);
      window.fakeYT.player = this; window.fakeYT.created.push(this.videoId);
      const error = window.fakeYT.errors[this.videoId];
      setTimeout(() => this.emit(error ? 'onError' : 'onReady', error));
    }
    // Real players that were destroyed can still deliver a late event, so this does not check for it.
    emit(name, data) { this.opts.events[name]({ target: this, data }); }
    exact() { return this.state === 1 ? this.base + (performance.now() - this.since) / 1000 : this.base; }
    set(state, at) {
      this.base = at === undefined ? this.exact() : at; this.since = performance.now(); this.state = state;
      setTimeout(() => this.emit('onStateChange', state));
    }
    getCurrentTime() { return this.base + Math.floor((this.exact() - this.base) / STEP + 1e-9) * STEP; }
    getDuration() { return this.duration; }
    getPlaybackRate() { return this.rate; }
    setPlaybackRate(r) { this.rate = r; }
    playVideo() { if (this.state !== 1) this.set(1); }
    pauseVideo() { if (this.state !== 2) this.set(2); }
    seekTo(t) { if (this.state === 1 || this.state === 5) this.set(1, t); else this.base = t; }
    destroy() { this.destroyed = true; this.state = 2; }
  }
  window.fakeYT = { player: null, created: [], errors: { errorVideo1: 101 } };
  window.YT = { Player };
  setTimeout(() => window.onYouTubeIframeAPIReady());
})();
