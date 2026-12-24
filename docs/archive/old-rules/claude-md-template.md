# <Project name>

> **Template.** This file and `.claude/` were copied from an earlier project
> with its specific parts removed. Replace every `<...>` placeholder once the
> project is decided, delete the sections that do not apply, and then delete
> this note.

## What this is
<Two or three sentences: who uses it, what problem it solves, and what it is
not.>

Read before planning: the scope document, `docs/prd.md` (the single source
of scope), and @docs/design.md

## Users
- <Main user group: who they are, how technical, which devices, which
  languages.>
- Burak: <his role in this app, for example the only admin>.
- <AI assistants, if any: what each does and who sees its output. Their
  prompts live in `prompts/`.>

## Core rules
<The product's promises that must never break and that the build cannot
catch. Each one short. For example:>
- <Who approves what before others see it.>
- <What stays private, and that the server enforces it, not the screens.>
- <Nothing unconfirmed is shown as fact.>
- Build only what the scope document lists. Anything else goes to its future
  feature register, not into code.

## Language
- <Languages of the app. If more than one: English first, a per-person
  switch, every user-facing string in every language in the same change.>
- English uses British spelling.
- Code, comments, commits and docs are English.

## Design
- Follow docs/design.md.
- Every screen is designed and checked at phone width (390px) and desktop
  width (1280px). Neither is an afterthought.
- Run the design-review skill before calling any screen finished.

## Content and prompts
- Project-specific text is data, not code: nothing user-facing is hardcoded
  in components.
- AI prompts (if any) live in `prompts/` and are loaded from the files at
  runtime. Never inline or duplicate them in code.

## Security
- API keys and secrets stay on the server. Never in the browser, never
  committed.
- Read providers (AI model, email service) and their settings from
  configuration.
- <Sign-in method and who can see what.>

## Stack
- <Client.>
- <Server and database.>
- <Hosting.>

## Working style
- Every change runs through the dev-loop skill: it says when to plan, which
  subagents and skills to run, and how to verify and report. Principles for
  anyone writing or reviewing code: docs/engineering.md.
- The main session leads and does not write app code; the implementer
  subagent does, and the code-reviewer subagent reviews it.
- Work in small steps, one pull request each. Burak approves each plan; once
  he has, move on to the plan's next pull request without asking. New plans,
  product decisions and every merge still wait for his yes.
- Ask Burak when a requirement is unclear instead of assuming. Put decisions
  to him one at a time, with a recommendation.
- Record every product or technical decision in docs/decisions.md.

## Commands
- Install: `<command>`
- Run: `<command>` (<address>)
- Build and type-check: `<command>`
- Tests: `<command>`
- Check links in the docs: `powershell -File tools/check-doc-links.ps1`
- CI (`.github/workflows/ci.yml`) runs all of these on every pull request.
