---
name: ship-check
description: Pre-release checklist, from the scope document's definition of done and release blockers. Run on the deployed environment before inviting real users.
disable-model-invocation: true
---

# Ship check

Run it against the deployed environment, not a local build. Go through every
item. Report each as PASS, FAIL or NOT CHECKED with one line of evidence. Do
not fix anything unless asked; report first. Scope document: `docs/prd.md`.

## Build and tests
- [ ] `main` is green: every required CI check passes on its latest commit.
- [ ] The acceptance tests pass, or each failing one is named with the reason
      it does not block this release.
- [ ] Development-only and demo-only switches do not work.

## Secrets
- [ ] No API key, password or token anywhere in the repository or its
      history.
- [ ] Provider keys and model IDs are read from configuration on the server
      only.
- [ ] No request from the browser goes directly to a provider that needs a
      secret key.

## Access
- [ ] Sign-in links or tokens are bound to their user, expire and can be
      revoked; a forwarded link opens nothing for anyone else.
- [ ] A signed-in user sees only what they may see, including by typing
      addresses or ids directly.
- [ ] Admin-only data never reaches other users, through any screen,
      address, error message or email.
- [ ] User text is shown as text, never run as HTML.

## The release works
- [ ] <The main flows from the scope document's definition of done, one line
      each.>

## Language (if the app has more than one)
- [ ] The switch is visible on every user screen without opening a menu.
- [ ] Switching changes all interface text and content, and the choice is
      remembered for that person only.

## User experience (390px and 1280px)
- [ ] A new user reaches the main screen quickly from the first link.
- [ ] The main screen explains what this is for without help.
- [ ] The design-review skill has been run with no unresolved problems.
- [ ] Keyboard use, labelled icons and contrast are checked.

## Data and operations
- [ ] Data survives a server restart.
- [ ] Backups run, a restore has been tried, and they roll off as decided.
- [ ] The privacy notice is published and matches the retention decision in
      docs/decisions.md.
- [ ] A provider failure (AI, email) loses no user data, and a retry does not
      act twice.

## Prompts and scope
- [ ] All prompts are loaded from `prompts/`, not duplicated in code.
- [ ] user-tester has been run since the last prompt or text change, with no
      unresolved findings.
- [ ] security-reviewer has reviewed every change to access, sign-in, AI
      calls and configuration, with no unresolved must-fixes.
- [ ] Nothing from the future feature register has been built.
- [ ] docs/decisions.md is up to date, and the open questions that block the
      release are answered.

Finish with a one-line verdict: ready to invite users, or not, and the
blocking items.
