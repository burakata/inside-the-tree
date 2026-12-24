# Inside the Tree (Ağacın İçi)

A Christmas adventure for two people at one computer. The star has fallen off
the tree. It climbs back up through the world inside it, helps who lives there
and lights the tree again on the way.

**Status:** being built. In the first neighbourhood, Cookie Bough, a gingerbread
child has lost its three buttons. Find them, give them back and see what happens.
A map shows where you are and where to go.

## Try it
- **The trial** that chose the world: open `spike/inside-tree/index.html` with a
  double click. It is thrown away in the end.
- **The game:** needs [Node](https://nodejs.org) 24 or newer.

  ```
  npm ci --ignore-scripts
  npm run build
  ```

  Then open `dist/index.html` with a double click.

  | Keys | |
  |---|---|
  | W A S D or the arrows | Walk. Holding only forward follows the way |
  | Space | Jump. Keep it held to float |
  | E or Enter | Shine. Beside the child, with all three buttons: give them back |
  | Drag with the mouse | Look round |
  | M, or the button at the top right | The map. The same again closes it, and so does Escape |

## What is where
| | |
|---|---|
| [docs/prd.md](docs/prd.md) | What the game is, and what it is not |
| [docs/design.md](docs/design.md) | How it looks |
| [docs/decisions.md](docs/decisions.md) | What was decided, and why |
| [The plan for Part 1](docs/superpowers/plans/2026-12-24-part-1-cookie-bough.md) | The steps |
| [docs/engineering.md](docs/engineering.md) | How the code is written |
| [docs/rule-changes.md](docs/rule-changes.md) | What changed in the working rules, for the next project |
