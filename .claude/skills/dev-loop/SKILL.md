---
name: dev-loop
description: The single entry point for any change to the game. Runs understand, plan, build, review, fix, play, report and learn. Use whenever Burak asks for something new, a fix or a change to the world.
---

# Dev loop

Burak's way of working, written down once so he does not have to repeat it.
The lead is the main session. Rules live in CLAUDE.md and docs/design.md;
principles in docs/engineering.md.

## 1. Understand
- Read the documents the request touches: `docs/prd.md`, docs/design.md,
  docs/decisions.md. They change between sessions.
- Look at what already exists before thinking about what to add.
- If a requirement is unclear, ask Burak. Do not assume.

## 2. Plan
- Plan the smallest change that works. Name the files, what is reused, what is
  out of scope and how we will know it is done.
- Compare it with the scope document yourself. What is not in there goes to
  its future feature register, or to Burak as a question.
- Show Burak the plan and wait for his yes. A plan may span several pull
  requests: once he approves it, start each next one as soon as the previous
  one is merged, without asking again.
- When Burak names exactly what to fix from something he has seen, his request
  is the approval. State the plan in one line and go.
- Record the decisions the plan makes in docs/decisions.md.

## 3. Build
Each pull request gets its own branch from an up-to-date `main`, named
`<type>/<short-name>`, where the type is `feature`, `fix`, `docs` or `setup`.
Never commit to `main`.

- **Drawing, light, movement feel, sound:** the lead writes it, looking at the
  running game after every change.
- **Rules of the game and their tests:** the implementer subagent. It starts
  with no context, so its brief must stand on its own:

  ```
  Goal: <what and why, in two sentences>
  Files: <files to change>
  Reuse: <what exists already>
  Do not touch: <what is out of scope>
  Extra care: <from docs/engineering.md §12, or "none">
  Done when: <checks the implementer can run itself>
  ```

**Acceptance tests first.** When a pull request settles one of the points A1 to
A9 in the scope document and a test can check it, that test is written and
committed before the code, from the wording of the point alone, and seen to
fail. The code that follows does not change it.

The implementer never commits; the lead does, with a message that says why.
Two writers never work on the same files at once.

## 4. Review
- Every pull request: the code-reviewer subagent, once, with the brief or plan
  and the range `main...HEAD`.
- Changes to a screen or to how a place looks: the design-review skill.

Fix what must be fixed and what you agree with, without waiting for Burak. Drop
the rest and say why. Ask him only about real product decisions, one at a time,
with a recommendation. After the fixes, one check of the fixes, then stop. New
polish goes into a "Follow-ups" list in the pull request.

## 5. Play
- Run the commands in CLAUDE.md for what changed.
- Play the change in the running game with real keys, and measure the speed if
  anything drawn has changed.
- Look at every screenshot before using it.

## 6. Report
Push the branch and open a pull request into `main`. Merging is always
Burak's. The pull request and the message to him say:
- what changed, and what he can try;
- what was checked, and what was not;
- which decisions were recorded;
- what is left.

Never push to `main` directly and never force-push. The checks on the pull
request must be green before you call it done.

README.md is the first thing anyone sees, and Burak wants it kept up to date as
the game grows. A pull request that changes what a player sees or does also
changes what README.md says about it: where the game stands, the keys, how it is
made. Retake a picture that no longer shows the game as it is.

## 7. Learn
If Burak corrected anything, write the principle and its why into
docs/engineering.md. Cut any rule that no longer earns its place.
