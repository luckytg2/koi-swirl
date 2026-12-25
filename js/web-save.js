'use strict';
/* Only in the copy for playing on the web. It is NOT part of the YouTube upload.
   It stands in for YouTube's Playables SDK, so that progress is kept in this browser
   and the game pauses when the tab is hidden. */
(() => {
  const KEY = 'koi-swirl-save';
  let pause = () => {}, resume = () => {};
  window.ytgame = {
    IN_PLAYABLES_ENV: true,
    game: {
      firstFrameReady() {}, gameReady() {},
      async loadData() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } },
      async saveData(data) { try { localStorage.setItem(KEY, data); } catch (e) { /* private browsing: play without saving */ } },
    },
    engagement: { async sendScore() {} },
    health: { logError() {}, logWarning() {} },
    system: {
      isAudioEnabled: () => true,
      onAudioEnabledChange() {},
      onPause(f) { pause = f; },
      onResume(f) { resume = f; },
    },
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? pause : resume)());
})();
