# Koi Swirl

A one-tap game. Your koi circles a lily pad. Tap to let it swim off and catch the next one.

Play an endless swim or 50 levels in five ponds, with three stars each. Collect lotus, finish daily missions, buy eight koi with special abilities, and upgrade them in the shop.

## Play

Open `index.html` in a browser, or use the play link in the "About" box of this repository once GitHub Pages is switched on.

Works with touch, mouse, or the Space key. Progress is kept in your browser.

## What is in here

| File | What it is |
| --- | --- |
| `index.html`, `style.css` | the page and how the menus look |
| `js/config.js` | every price, reward, duration and cooldown in one place |
| `js/game.js` | the rules of the pond and how it is drawn |
| `js/ui.js` | menus and screens: levels, shop, koi details, missions, awards, chest, controls |
| `js/meta.js` | lotus, buying, missions, achievements, daily reward, stars |
| `js/art.js` | the koi, the dragon, the pads and everything that floats |
| `js/water.js` | the moving water |
| `js/audio.js`, `js/sounds.js` | sounds and music |
| `js/platform.js` | saving, scores, pause |
| `js/web-save.js` | web copy only: keeps progress in the browser |
| `audio/` | recordings of real instruments and real water |

This is the web copy. The copy made for YouTube Playables is the same game, but it loads YouTube's SDK in place of `js/web-save.js`.

## Credits

Sounds are public-domain (CC0) recordings. See `audio/credits.txt`.
Lettering is Lilita One, under the SIL Open Font License. See `lilita-one-license.txt`.
