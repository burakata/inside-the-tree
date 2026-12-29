# Inside the Tree (Ağacın İçi)

![The star and the robin in front of the gingerbread gate, at the start of the way](docs/mockups/cookie-bough/1-start.jpg)

A Christmas adventure in the browser, for two people at one computer or one
person alone. The star has fallen off the tree. It climbs back up through the
world inside it, helps who lives there and lights the tree again on the way.

- **Sweet, calm and fun.** Nobody can lose, fall out of the tree or get stuck. No
  timers, lives or scores.
- **Nobody has to read.** Residents ask with pictures, and the robin shows the
  way.
- **It stays on your computer.** One file that opens with a double click: no
  account, no server, and no requests to other sites.

## Where it stands
The game is being built, one neighbourhood after the other. The first one,
Cookie Bough, can be played from the gate to the clearing at the top, and back down
in a walnut shell.

| | |
|---|---|
| ![The gingerbread child asks for its three buttons](docs/mockups/cookie-bough/4-child.jpg) | ![The bakery lights up and the gingerbread people come out](docs/mockups/cookie-bough/5-lights.jpg) |
| **Somebody needs help,** right behind the gate: a gingerbread child has lost its three sugar buttons. One lies on the way, one under snow, one in the dark. | **Light is the reward.** With its buttons back, the child runs to light the oven, and the whole neighbourhood lights up. |
| ![The robin leads on towards the town with a trail of sparks](docs/mockups/cookie-bough/9-robin-leads.jpg) | ![The map, drawn on a biscuit with icing](docs/mockups/cookie-bough/7-map.jpg) |
| **The robin** shows what comes next. The key that helps is shown to whoever stands there and waits. With two players the second one flies it. | **The map** shows where you are and where to go. The game waits while it is open. |
| ![With two players: strings of lights hang across the way, and the robin has woken some of them](docs/mockups/cookie-bough/13-robin-lights.jpg) | ![The third button lies on a high bough, and a red Enter key is shown beside the robin](docs/mockups/cookie-bough/14-high-button.jpg) |
| **Two players:** lights hang high above the whole way. They ring and light up when the robin flies into them. | **Only the robin** gets to the third button then: it lies on a high bough, out of the star's reach. The key that fetches it is shown beside the robin. |
| ![A mouse in half a walnut shell at the start of a golden garland asks the star to come along](docs/mockups/cookie-bough/19-mouse.jpg) | ![The star and the mouse slide down the garland, through a wreath of lights](docs/mockups/cookie-bough/20-ride.jpg) |
| **A mouse at the top** would love to slide down the garland. It leans out, takes fright and hides: it does not dare to go alone. | **Hop in,** and it goes round the whole tree, half a minute long. Lean left and right to light the bulbs: each one is a note of the carol. |
| ![Three small houses with dark windows and a heap of snow on each chimney, and the people inside are cold](docs/mockups/cookie-bough/24-chimneys.jpg) | ![The star bounces in front of a house, snow flies off its chimney and the window is lit](docs/mockups/cookie-bough/25-bounce.jpg) |
| **Three chimneys** are full of snow, and the people below them sit in the cold and dark. The houses stand at the end of a twig that leaves the stair above the bakery. | **Bounce** in front of a window, and the snow flies off: smoke rises, the light goes on and somebody waves. Go on bouncing for as long as you like. |
| ![A small red door with the number 3 in a hollow log beside the way, open a crack](docs/mockups/cookie-bough/28-door.jpg) | ![Behind the open door three beetles play cards at a cotton reel](docs/mockups/cookie-bough/29-door-open.jpg) |
| **Five little doors** with numbers are hidden beside the ways, like those of an Advent calendar. Light shows round the edges, and somebody inside peeps out. | **Look in:** behind each somebody else is busy. Nobody needs the doors to go on, and one that is open stays open. |
| ![The star pushes a blue bauble aside in front of the gate](docs/mockups/cookie-bough/33-bauble.jpg) | ![Snow flies off a fir branch that the star has run into](docs/mockups/cookie-bough/34-snow.jpg) |
| **Things to touch** hang and lean in along the whole way. A bauble swings and rings, a large one lower than a small one, and the needles bend aside. | **Shake a branch,** and its snow comes down in soft lumps. It is just for fun: it gives nothing, and a little later there is snow on it again. |

**Still to come in Part 1:** the star's fall and the ending; title and pause screens in English and Turkish; saving; phones. Four more neighbourhoods follow in later
parts: [what the game is](docs/prd.md).

## Play it
You need [Node](https://nodejs.org) 24 or newer to build it, and a keyboard, a game
controller or both. It is tried in Chrome.

```
npm ci --ignore-scripts
npm run build
```

Then open `dist/index.html` with a double click. For two players, until the
title screen asks: add `?players=2` to the end of the address and press Enter.

| Keys | One player | Two players |
|---|---|---|
| W A S D | Walk. Holding only forward follows the way, up to the shell at the top. On the ride, A and D lean | The star walks, and leans on the ride |
| The arrows | Walk, and lean | The robin flies, and lights what it touches high above the way and beside the garland. It opens the door that hangs beside the roofs. They are shown beside it until it has been flown a little |
| Space | Jump. Keep it held to float. Onto the snow in front of the three small houses, and the star goes on bouncing until it walks away. A bounce to the right of the right one opens the door that hangs there | The same |
| E | Shine, which melts snow and lights the dark. Beside the child, with all three buttons: give them back. Beside the walnut shell: hop in, as walking into it does. In front of a little door: open it | The same |
| Enter, also the one beside the numbers | The same as E | The robin fetches the small thing near it, or knocks the snow off it. The key is shown beside it then. Where there is nothing near, it shows the way |
| Drag with the mouse | Look round | The same |
| M, or the button at the top right | The map. The same again closes it, and so does Escape | The same |

**With game controllers** nothing has to be set up: press a button on it, and it
plays. Alone, any controller moves the star. With two players the first one used is
the star's, the second the robin's, and with only one the robin stays on the
keyboard. The keys above always go on working. The pictures in the game show the
stick and the buttons to whoever holds a controller.

![The robin beside the gate, with a small picture of a controller whose stick is lit](docs/mockups/cookie-bough/17-controller.jpg)

| On the controller | The star | The robin |
|---|---|---|
| Left stick, or the cross | Walks. A little tilt walks slowly, and leans a little on the ride | Flies |
| The lowest of the four round buttons | Jumps. Keep it held to float | Fetches, like Enter |
| The other three | Shine, give the buttons back, open a door and hop into the shell, like E | Fetch, like Enter |
| Right stick | Looks round | |
| The menu button, on the right in the middle | The map | The map |

## How it is made
- **TypeScript and [Three.js](https://threejs.org)**, built by esbuild into one
  `index.html` of less than a megabyte.
- **Everything is made in code:** every shape, picture, note and sound. There
  are no model, picture or sound files in the game.
- **The rules know nothing of the drawing.** What can happen is in `src/rules/`
  and `src/places/`, how it looks in `src/draw/`. A test keeps them apart.
- **It is made to stay fast:** the goal is 45 frames in every second at
  1920x1080 on a computer without a graphics card of its own (Intel Iris Plus).
  Sharpness goes down and up by itself to hold it.
- **It is tested by playing.** Quick tests check the rules, and a script plays the
  built game in Chrome, alone and as two players, with real keys and with made-up
  controllers. Both run on every pull request.

| Folder | What is in it |
|---|---|
| `src/rules/` | What can happen: walking, wishes, hints, the robin, the ride |
| `src/places/` | The neighbourhoods as data: ways, things, residents |
| `src/draw/` | Shapes, light, the view |
| `src/sound/` | The carol and the sounds |
| `src/screens/` | The map, and the words in English and Turkish |
| `tests/` | The tests. `tests/acceptance/` checks the promises of the scope document |
| `tools/` | Build, play through, measure the speed, check the links |
| `spike/` | The trial that chose the world. Never imported, and thrown away in the end |

| Command | What it does |
|---|---|
| `npm run check` | Checks the types |
| `npm test` | The quick tests |
| `npm run test:play` | Builds and plays the tests in Chrome |
| `npm run play` | Plays the whole way with real keys and then with made-up controllers, and saves pictures in `tmp/` |
| `npm run speed` | Measures the frames a second on the way, on the ride, in front of the chimneys and when the wish comes true. `npm run speed two` does so for two players, with all the high lights on, and `npm run speed ride` or `roofs` only on the ride or in front of the chimneys |

## Read more
| | |
|---|---|
| [docs/prd.md](docs/prd.md) | What the game is, and what it is not |
| [docs/design.md](docs/design.md) | How it looks |
| [docs/mockups](docs/mockups/README.md) | More pictures |
| [docs/decisions.md](docs/decisions.md) | What was decided, and why |
| [The plan for Part 1](docs/superpowers/plans/2026-12-24-part-1-cookie-bough.md) | The steps |
| [docs/engineering.md](docs/engineering.md) | How the code is written |
| [docs/rule-changes.md](docs/rule-changes.md) | What changed in the working rules, for the next project |
