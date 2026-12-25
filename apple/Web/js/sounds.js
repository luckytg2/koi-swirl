'use strict';
// Where each recording sits inside the audio files: name: [start in seconds, length in seconds].
// Written by the sound preparation step. The recordings are public domain (CC0), see audio/credits.txt.
const SOUND_FILES = {
 zither: { file: "audio/zither.mp3", clips: { B2: [0.25, 2.6], Cs3: [3.1, 2.6], Ds3: [5.95, 2.6], Fs3: [8.8, 2.4], Gs3: [11.45, 2.4], B3: [14.1, 2.3], Cs4: [16.65, 2.2], Ds4: [19.1, 2.2], Fs4: [21.55, 2.0], Gs4: [23.8, 1.9], B4: [25.95, 1.6] } },
 harp: { file: "audio/harp.mp3", clips: { E1: [0.25, 4.5], Fs1: [5.0, 4.5], Gs1: [9.75, 4.5], As1: [14.5, 4.5], E2: [19.25, 4.0], Gs2: [23.5, 4.0], As2: [27.75, 3.8], D3: [31.8, 3.6], E3: [35.65, 3.6], Fs3: [39.5, 3.4], Gs3: [43.15, 3.2], As3: [46.6, 3.0], C4: [49.85, 2.8], D4: [52.9, 2.8], E4: [55.95, 2.6], Fs4: [58.8, 2.4], Gs4: [61.45, 1.9] } },
 bells: { file: "audio/bells.mp3", clips: { chime_Fs4: [0.25, 3.2], chime_Gs4: [3.7, 3.2], chime_As4: [7.15, 3.0], chime_C5: [10.4, 3.0], chime_D5: [13.65, 3.0], chime_Fs5: [16.9, 2.6], chime_Gs5: [19.75, 2.4], tree0: [22.4, 3.2], tree1: [25.85, 3.2], gong: [29.3, 7.0], gong_soft: [36.55, 5.0], bell: [41.8, 2.6], gliss_up: [44.65, 3.8], gliss_down: [48.7, 4.2], gliss_swell: [53.15, 5.0] } },
 water: { file: "audio/water.mp3", clips: { swish0: [0.25, 0.567], swish1: [1.0665, 0.6], splash: [1.9166, 2.276], bubbles: [4.4428, 4.378], gulp: [9.0709, 0.261], frog0: [9.582, 0.822], frog1: [10.6539, 1.1], swim: [12.0039, 0.986], pop0: [13.2396, 0.08], pop1: [13.5695, 0.125], pop2: [13.9448, 0.207], drip0: [14.4021, 0.366], drip1: [15.0181, 0.316], drip2: [15.5839, 0.386], drip3: [16.2199, 0.334], knock: [16.8042, 0.35], clack: [17.4042, 0.4] } },
 birds: { file: "audio/bg_birds.mp3", clips: { birds: [0.25, 14.87] } },
 stream: { file: "audio/bg_stream.mp3", clips: { stream: [0.25, 3.411] } },
 rain: { file: "audio/bg_rain.mp3", clips: { rain: [0.25, 10.736] } },
 crickets: { file: "audio/bg_crickets.mp3", clips: { crickets: [0.25, 14.87] } },
 wind: { file: "audio/bg_wind.mp3", clips: { wind: [0.25, 14.87] } }
};
