# Inside the Tree (Ağacın İçi)

## What this is
A Christmas adventure in the browser for two people side by side: the star that
fell off the tree climbs back up through the world inside it. Sweet, calm and
fun, with short bursts of excitement. It is not a competition and has no
server.

Read before planning: `docs/prd.md` (the single source of scope) and
@docs/design.md

## Users
- A child of about 7 to 9 and an adult at one computer, or one person alone.
  Nobody has to read to play.
- Burak: decides what is built and merges it.

## Core rules
- Nobody can lose, fall out of the tree or get stuck, because the game is for
  being calm together. No timers, lives or scores.
- No words during play, because one of the players may not read yet.
- Nothing leaves the computer, because a child plays it: no accounts and no
  requests to other sites.
- Beautiful and fast: at least 45 frames a second at 1920x1080 on Burak's
  computer (Intel Iris Plus).
- All shapes, pictures and sounds are made in code, so the game stays one file
  and nothing in it belongs to someone else. The one exception is the font.
- Build only what the scope document lists. Anything else goes to its future
  feature register, not into code.

## Language
- The title, pause and ending screens are in English and Turkish, both in the
  same change.
- English uses British spelling. Turkish uses "sen".
- Code, comments, commits and docs are English.

## Design
- Follow docs/design.md.
- Every screen is designed and checked at phone width (390px) and desktop
  width (1280px).
- Run the design-review skill before calling any screen finished.

## Stack
- TypeScript and Three.js, built into one `index.html` that also opens with a
  double click.
- No server. Progress is kept in the browser.
- `spike/` is a throwaway trial. Learn from it, never import from it.

## Working style
- Every change runs through the dev-loop skill. Principles for anyone writing
  or reviewing code: docs/engineering.md.
- The main session leads. It writes the drawing code itself, because that is
  look, adjust, look again. The implementer subagent writes the rules of the
  game with their tests. The code-reviewer subagent reviews both.
- Work in small steps, one pull request each. Burak approves each plan; once
  he has, move on to the plan's next pull request without asking. New plans,
  product decisions and every merge still wait for his yes.
- Ask Burak when a requirement is unclear instead of assuming. Put decisions
  to him one at a time, with a recommendation.
- Record every product or technical decision in docs/decisions.md.

## Commands
- Install: `npm ci --ignore-scripts`
- Build into `dist/index.html`: `npm run build`
- Type-check: `npm run check`
- Tests: `npm test`
- Play tests in Chrome (builds first): `npm run test:play`
- Play the whole way with real keys, pictures in `tmp/`: `npm run play`
- Measure the speed at 1920x1080 on Burak's computer: `npm run speed`
- Check links in the docs: `powershell -File tools/check-doc-links.ps1`
