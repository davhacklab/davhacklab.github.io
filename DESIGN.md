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

## Member pages (after sign-in)
Idea: half above the water, half below. Above is the one thing to do now, below is what is coming. One screen, one answer.
Colours, type and water follow the landing page; the menu on the left makes it an app (the user found a top bar too much like a landing page). Sign-in and the 404 page lie on the same sea.

- `theme.css` is linked last and wins: tokens, the menu, the tabs on phones, page heads, buttons, forms, windows, lists.
  Page stylesheets hold only what is special to a page. To override a shared rule there, start the selector with `body `.
- Colour: night water (`--abyss`), white type, one light blue (`--accent`) that only means "here" or "now". Coral (`--coral`) only marks what is late, deleting and errors.
  No other hues, no coloured pills, no dots, no labels in capitals. Corners 4px, windows 8px.
- Buttons: one solid white button per view (`.btn-primary`), it does the main thing. The rest are quiet (`.btn`) or bare (`.btn-ghost`).
  The label says what happens ("Join session", "Hand in"). In a window the main button comes first, on the left. Targets are at least 44px on phones.
- Type: Inter Display for headings (the size switches Inter to it), Inter for text. Smallest text 13px, only the tab names on phones are smaller.
- Student home (`dashboard.html`, `home-items.js`, `tide.js`): the headline is the most urgent item. `rank` in `home-items.js` decides, and `scripts/check-home.mjs` checks it.
  Seven days lie under the wave; picking one changes the headline and the DHIVE mark swims there. Busy days lift the water and glow, plankton lights up where it is stirred.
  The user chose this wave over a mascot banner, and turned down a dashboard made of cards.
- Teacher home (`teacher-dashboard.html`, `teacher-items.js`): the same sea. Above is the work to check, below is every student at their own depth.
- Depth Meter (`depth-meter.js`, asked for by the user): the level in the profile is a depth. Sunlight zone 0 m Beginner, Twilight 200 m Intermediate,
  Midnight 1,000 m Advanced, the abyss 4,000 m Expert. What earns metres is in `course-content.js`. The number also stands under the name in the menu.
  This is the one dive instrument. The rule that the site must not read as a dive shop still holds.
- Other pages: title above the same water, main button on the right, then plain rows with thin lines between them. No boxes around everything.
- Menu (`.site-bar`, its width is `--side`): 236px or 88px with small words, switched by the button at its top (`menu.js`, remembered on the device). Between 901 and 1280px it starts slim and opens over the page. Tabs at the bottom below that. Search on top, account at the bottom. Sign-in and 404 have none.
- Breakpoints: 900px and 1100px (one column). A long word breaks instead of widening the page.
- Every list has a friendly empty text. A failed load shows one notice, and saving over a list that did not load is refused (`saveContent`).
- Motion: 160 to 300 ms, on what was touched. With reduced motion the sea is a still picture. Without WebGL the page shows plain dark water. It stops drawing when it is off screen.
