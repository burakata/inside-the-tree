# Engineering principles

Everyone who writes or reviews code here reads this first. It holds only what
goes wrong in practice. CLAUDE.md, docs/design.md and the skills cover the
rest; do not repeat them here.

Each principle says what to do and why, so you can judge cases it does not
name. When Burak corrects something, add the principle here. Remove anything
that no longer earns its place.

By their usual names: KISS and YAGNI are §1, DRY is §2, single responsibility,
one level of abstraction and composition over inheritance are §4.

## 1. Make the smallest, simplest change

Pick the simplest design that solves today's problem. No settings, hooks or
layers for something that may come later. When you notice a rare edge case,
name it in your report instead of building for it.

**Why:** a change that guards against everything is long to review and hides
the real change.

**In this game:** the world will grow, so a place is described as data and a
new one is a new file. That is enough. Do not build an editor, a plug-in
system or a general quest engine.

## 2. Reuse before you add

Before writing a helper, shape, material, token or string, look for one that
exists. Two similar pieces of code are fine. Extract a shared one on the third,
and only if all three change for the same reason.

**Why:** a second version of something doubles what has to be kept in step.
Premature abstraction is just as costly: it ties together code that would have
changed apart.

## 3. Stay inside the brief

Touch only the files the task needs. If you must change another file, say
which and why in your report. Never tidy unrelated code in the same change.

**Why:** unrelated edits are where regressions hide.

## 4. One job per piece, and the rules apart from the drawing

- What happens (moving, wishes, doors, saving) lives in `src/rules/`. It never
  imports Three.js, the page or the sound. It takes a state and returns or
  changes a state.
- What it looks and sounds like lives in `src/draw/` and `src/sound/`. It reads
  the state and never decides anything.
- A function either tells the story in steps or does one step. It does not mix
  "the wish has come true" with vertex positions.
- Build residents and objects from small parts, such as something that waves
  and something that gives a wish. No class families.

**Why:** rules without drawing can be tested in a second, without a browser.
In the trial everything lived in one loop, and only playing it through could
show that the garland could not be reached.

## 5. Meet the intent, not only the wording

Check the result against why the task exists. A finished place must feel good
to walk in, not only build.

**Why:** "technically correct" work passes every check and is still no fun.

## 6. Verify by playing

Report something as done only after seeing it: the tests for rules, the running
game for everything else, played with real keys. Look at each screenshot
yourself. Say plainly what you did not check.

**Why:** a passing build hides black screens, a star that is stuck and a slow
picture.

**Seen before:** the trial ran well in one browser and never left its loading
screen in another.

## 7. Check data only where it comes in

Saved progress is the only data that comes from outside. Check it when it is
read, and start afresh if it makes no sense. Inside the game, trust the types.

**Why:** checks everywhere add code without catching more.

## 8. One door to saved progress

Only one module reads or writes the browser's storage.

**Why:** otherwise any change to what is saved touches every part of the game.

## 9. Test the rules, not the picture

Test what fails silently: edges that must hold, wishes that must stay
reachable, saving and loading, both languages having every string. Do not test
how things look; pictures and design-review cover that.

A new test must fail when the behaviour it covers breaks. Check it: break the
behaviour for a moment, or show why the test cannot pass without it.

**Why:** those rules are cheap to test and invisible when broken.

## 10. Never weaken a test to make it pass

Do not loosen an assertion, skip a case or change an expected value to match
what the code produces, unless the brief asks for it. Name every change to an
existing test in your report, with the reason.

**Why:** a weakened test passes every check and protects nothing.

## 11. One place knows the languages

Text lives in one strings file per language, with the same keys. Only one
module knows which languages exist and which is the default.

**Why:** a language check copied into many places breaks silently.

## 12. Take extra care here

Name it in your report whenever a change touches one of these. Breaking them
does not break the build:
- moving and edges: the star outside the tree or stuck;
- the order of wishes: something the player needs can no longer be reached;
- saved progress from an earlier version;
- the speed: anything drawn in every frame.
