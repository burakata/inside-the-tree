---
name: ai-prompt
description: Edit or review the AI prompts in prompts/. Use when changing what the app's AI says, how it behaves, or what it produces. Delete this skill if the app has no AI.
---

# Editing the AI prompts

<List each prompt file, what it is used for, and who sees its output:>

| File | Used for | Who sees the output |
|---|---|---|
| `prompts/<name>.md` | | |

## Before editing
1. Read the prompt file in full.
2. State in one sentence what behaviour should change and why.

## Rules every user-facing prompt must keep
- <The core rules from CLAUDE.md that concern the AI, for example: it never
  states anything unconfirmed as fact; it never decides for the user.>
- Each person is addressed in their language, one language per message.
- One question per message, if it asks questions.
- Short, everyday language, no jargon.
- User-facing examples in a prompt exist in every language the app has.
  Change them together.
- The AI is honest about what it is and how its messages reach people.

## When editing
- Change the smallest part that fixes the behaviour.
- Prefer one clear instruction over several overlapping ones.
- Detail that belongs to one project or customer goes in its own context
  file, never in the shared prompts.
- Keep each prompt under 200 lines.

## After editing
1. Run the user-tester subagent.
2. Write three short sample exchanges to `docs/prompt-samples.md`, replacing
   the previous ones, in each language the app has.
3. If the change alters what the AI covers or how it behaves, add a row to
   `docs/decisions.md`.
