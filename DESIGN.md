# DHIVE landing page: ocean editorial (current)

`index.html` is generated from `.claude/ref/build_index.py`; styles in `dhive.css`, motion in `dhive.js`.
Earlier versions: `.claude/backup/` (v6 = the reef painting hero before this one).

- Look: deep navy to abyss blue, surface light, Inter Display for headlines, Inter for reading text. App pages share it through `theme.css`: square corners, no pills, one aqua accent.
- The tech: a live school of drawn fish (the hive) simulated on canvas, with wagging tails. It circles the headline, parts around the pointer, locks into
  a hexagon now and then, and takes a project's shape on coral hover (VoicePal sound wave, HerbaLens leaf,
  Vrikshmitra sensor network, 45+ builds many small clusters). A second school circles the community line.
- Coral hover cards: kept as they were; cards dock bottom-right on desktop.
- Removed on purpose: diver, jellyfish, depth gauge, diver photos and illustrations. It must not read as a dive shop.
- Reduced motion: the school draws one still frame.

## Landing page structure
Hero, overview (numbers and three ways in), then four chapters with a sticky sub-menu: Learn, Build,
Community, About; then FAQ, Join, footer. The top menu has the same four categories as dropdowns.
Member quotes are plain HTML (the Spline embed is gone).

## Mascot
Round eyes and a smile. Outfit per section, reacts to each project coral, click for quick links,
drag to carry it, shake it to make it dizzy. Code: the MASCOT block in `dhive.js`.

## The dive (current backdrop, replaces the drawn-fish hero)
`dive.js` draws four still photographs as one long ocean in WebGL: reef, whale, jellyfish, shipwreck.
Motion is computed (surface ripple, light rays, coral sway, jellyfish pulse); the turtle and fish are photo
cut-outs bent in code. No video. Photos were generated with Gemini; originals are in `.claude/ref/gemini/`,
rebuilt into `images/dhive/` by `.claude/ref/make_assets.py`.

Update: the hero was put back to the painted reef with the drawn fish ring. `dive.js` now only paints the
backdrop below the hero (whale, jellyfish, wreck) and the swimming fish there. The photo hero (turtle, reef
photo) is saved in `.claude/backup/v14/` if it is wanted again.

## The diver (diver.js)
A photographed scuba diver with a head-mounted lamp swims beside the page. His lamp sweeps one block at a time
(headings first, then the items beneath), the rest of the page dims slightly, and he leans, kicks and turns his
head toward it. He looks at whatever the pointer rests on, changes sides only when he would block what he lights,
and has a line for each section. Light layer is drawn at low resolution; the diver has his own small canvas.
Hero reef photo: `hero-reef-2560.webp` / `hero-reef-3840.webp` (Gemini, upscaled). Reference originals in `.claude/ref/gemini/`.

## Hero: dive through the type (current)
`hero-dive.js`. DHIVE is cut out of a navy water layer (SVG mask), so the letters are windows onto the reef image.
The hero is pinned for about 2.3 screens of scroll: the copy fades, the camera zooms into the "I" (about 11x, then the
water layer dissolves because Chrome stops drawing very large mask text), and you land on the reef, where the coral
project buttons and cards turn on. The diver joins after you leave the reef. Fish ring hero removed (backup v16).
Reef screen: title on the left ("The reef we built."), a shelf of three project cards on the right; hovering a card or a
coral lights both and draws a dotted line between them. The scuba diver was removed (backup v17).

## Hero: the explainer (hero-octo.js)
- Order: DHIVE letters, dive through the "I", mascot explains (6 lines), ink cloud, which clears straight onto the overview section.
- The mascot is real-time 3D (three.js, no video). 250 fish stand for the 250 members; they form a ring, `< />`, two speech bubbles, a ship and a hive cell. The orange one is the visitor.
- Lines live in `.say` in `.claude/ref/build_index.py`; timings are `FROM` in `hero-dive.js`, in screens scrolled.
- Stage photo: Gemini original `.claude/ref/gemini/stage.png`, exported by `.claude/ref/make_stage.py`.
- Mascot look (approved from the user's screenshot): pale-blue dome fading to royal blue, small flat dots on the arms, painted black eyes. Do not restyle it; only HS (head size) and LEN (arm length) in hero-octo.js set the ratio.
- The mascot's name is Octavian (octo + Davian). Page order: hero, overview, Learn, About (left aligned, large student portraits), Build, Community, FAQ, Join, shipwreck footer.
- `og:image` uses the live address https://davhacklab.github.io/. Change it in build_index.py if the domain changes.
- Logo: the user's supplied one-shape mark, traced to vector (`.claude/logo/trace.py`, viewBox 0 0 270.4 89.1) in `images/dhive/mark.svg`, `favicon.svg`, `images/logo.png`; 4K PNGs `images/dhive/logo-white-4k.png` and `logo-navy-4k.png`. Earlier marks in `.claude/backup/logo-v1` and `logo-v2`.
- Cursor: the normal system cursor everywhere. No custom cursors.
