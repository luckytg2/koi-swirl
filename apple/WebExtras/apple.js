'use strict';
/* Only in the iPhone and iPad app. It takes the place of YouTube's Playables SDK and talks to the app
   (iOS/GameHost.swift), which keeps the saved game, makes the taps, and says when to pause. */
(() => {
  const app = message => window.webkit.messageHandlers.koi.postMessage(message);
  let pause = () => {}, resume = () => {}, active = true;
  window.koiSetActive = now => { if (now !== active) { active = now; (now ? resume : pause)(); } };
  window.ytgame = {
    IN_PLAYABLES_ENV: true,
    game: {
      firstFrameReady() {}, gameReady() {},
      loadData: () => app({ do: 'load' }),
      saveData: data => app({ do: 'save', data }),
    },
    engagement: { async sendScore() {} },
    health: { logError() {}, logWarning() {} },
    system: { isAudioEnabled: () => true, onAudioEnabledChange() {}, onPause(f) { pause = f; }, onResume(f) { resume = f; } },
  };
  // The game asks for a vibration the way web pages do. In the app that becomes a tap from the Taptic Engine.
  if (window.koiHasTaps) Object.defineProperty(navigator, 'vibrate', { configurable: true, value: ms => { app({ do: 'tap', ms }).catch(() => {}); return true; } });
})();
