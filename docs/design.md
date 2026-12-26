# Design direction

Status: **approved** by Burak on 24 December 2026 with [the scope](prd.md).

The world is the inside of a real Christmas tree, seen by something very
small: snowy boughs as wide as roads, bulbs as tall as you are, a town in the
trunk, and a big dark living room beyond.

## Feel
Warm, handmade, full of small lights in the dark. Mostly quiet, with short
moments that take your breath away.

- **Light is the reward.** Every place starts dark and blue and ends glowing.
- **The world is full.** From any point you see something near, something in
  the middle and something far away, and at least one thing you want to walk to.
- **Everything is made of something:** biscuit, icing, wood, wool, glass, brass,
  paper, cotton. No plain plastic surfaces.
- **Small against big.** A bulb is as tall as the star. The cat is as big as a
  hill.
- **Faces are simple:** two dots and a small mouth. Residents show feelings with
  their whole body.
- **The reason comes before the answer.** What a resident wants, and what keeps
  it from it, can be read from as far away as the star comes, before anything
  shows what to do about it. Nobody has to explain it: Burak had to ask what the
  wish was, what the robin was for and why the mouse was there.
- **The star wears a small red hat,** because it is mostly seen from behind.

## Light and colour of each neighbourhood
Night is the same blue everywhere. The colour of the lamps changes, so you know
where you are from the light alone.

| | Lamps | Air | Sound |
|---|---|---|---|
| Cookie Bough | Honey, candle | Steam from the bakery, crumbs in the snow | Wooden taps, a crackling oven |
| Toy Market | Red, brass | Lanterns, sawdust in the light | Ticking, small drums, a train whistle |
| Wool Wood | Cream, moss | Low mist, slow fluff | Almost silence, a soft flute |
| Glass Garden | Violet, ice | Glints and reflections everywhere | Bells, ringing glass |
| High Bough | Moonlight, then rose | Wind, long rays | Strings, wind |

## Better than the trial
Burak expects the pictures to improve. In this order, because each is seen
more often than the next:

1. **Close things:** finer needles near the star, snow that keeps footprints
   and falls off boughs, soft shadows from the star's own light.
2. **Life:** steam, flickering windows with someone moving behind them,
   residents at work, swinging baubles.
3. **Whatever stands in front of the star** fades smoothly. In the trial it
   turns to dots.
4. **Materials:** biscuit that looks baked, wool with fluff, glass that bends
   what is behind it.
5. **The room outside:** a fire that flickers, snow falling past the window,
   the cat breathing.

The speed limit in the scope document comes before all of these.

## Tokens
Defined once and used everywhere. Values are a starting point and are settled
when the first screen is approved.

| Name | Value | Used for |
|---|---|---|
| night | `#141d38` | The room, screen backgrounds |
| dusk | `#2b3a63` | Distance, sleeping neighbourhoods |
| fir | `#23543f` | Needles |
| fir-dark | `#12302a` | Needles in shadow |
| cotton | `#f4eee0` | Snow, text on night |
| lamp | `#ffc65c` | Bulbs, the star, the main button |
| berry | `#c23b32` | Baubles, the hat, the robin |
| biscuit | `#b9733c` | Gingerbread, wood |
| icing | `#f3c1bd` | Sweets |
| glass | `#7fb4c4` | Glass, moonlight |

- **Type:** one family with a hand-lettered look, like writing on a gift tag.
  First choice Playpen Sans, a free font, once its Turkish letters (ğ, ş, ı, İ)
  have been looked at. Body 18px, at least 16px on phones.
- **Shape:** buttons are gift tags with a small hole and generous round
  corners.
- One set of line icons. No emoji.

## Two sizes, both first-class
Check every screen at 390px and 1280px.

| | Phone (390px) | Desktop (1280px) |
|---|---|---|
| Title | The star's bough fills the height, name at the top, buttons below | The same view, wider. Name and buttons on the left, the trunk town on the right |
| Play | Star in the lower middle, more height above it. Round buttons at the lower right | Star in the lower middle |
| While playing | Nothing on screen but the pause button at the top right and the map button beside it. The star's own points show how far you are | The same |
| Map | Full screen, the way from bottom to top | A large card in the middle, the game dimmed behind |
| Pause | Full screen | A card in the middle, the game dimmed behind |
| Ending | The whole tree in the room, buttons below | The whole tree in the room, buttons at the side |

Touch targets at least 44px. The language switch is on the title, pause and
ending screens. It is not shown during play, because play has no words. Check
buttons and cards in both languages at both sizes.

## Components to build once and reuse
Tag button (main, second, quiet), round touch button, picture bubble, card
(pause, map).

## Approved pictures
From the trial, 23 December 2026, liked by Burak. New work is held beside
these:
[the first look](mockups/inside/1-start.jpg),
[the town in the trunk](mockups/inside/2-houses.jpg),
[the whole tree alight](mockups/inside/3-lights.jpg),
[the garland slide](mockups/inside/4-slide.jpg).

The [first flat sketches](mockups/README.md) are out of date.

## Prototype labelling
While anything is simulated, say so plainly on screen. Never present
simulated behaviour as real.
