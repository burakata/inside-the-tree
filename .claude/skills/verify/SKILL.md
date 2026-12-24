---
name: verify
description: Check a change by playing the built game. Use after every change to the game, before a pull request and before saying that something works.
---

# Verify

Tests check the rules. Playing finds the rest: the worst faults so far only
showed when the game was played.

1. Build, then play what changed with real keys in the real game
   (`dist/index.html`). `npm run play` walks the whole way and saves pictures to
   `tmp/`.
2. Try to break it: opposite keys together, leave halfway, do the same thing
   twice, turn round in the middle, make the window small and large, hide the
   tab and come back, walk away for a minute.
3. If anything drawn has changed: `npm run speed`. No whole second under 45
   frames at 1920x1080, and open within 10 seconds. Let nothing else heavy run
   meanwhile, and run it again before believing one bad result.
4. Look at every picture you took, at full size.
5. Say what was run, what was seen, and what was not checked.

A fault found by playing becomes a test first, and is mended after that test
has failed.
