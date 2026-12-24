# What changed in the working rules, and why

On 24 December 2026 the rules copied into this project (CLAUDE.md, `.claude/`
and docs/engineering.md) were cut from about 6,600 words to 3,200. This page is
for the next project that starts from the same rules: what was changed, why, and
when the old rule is the right one.

The originals, unchanged, are in [archive/old-rules](archive/old-rules/README.md).
The rules in force are the files themselves; this page is not updated with them.

## How to decide, in a new project
1. **Does the project have the thing the rule protects?** No server means no
   rules about endpoints. Remove the rule, do not leave it "just in case": every
   rule is read each time and pulls attention from the ones that matter.
2. **Can a tool enforce it?** Then let a test, a check on the pull request or a
   blocked command do it, and keep one plain sentence. A written rule is a
   request. A check or a test holds; a blocked command catches only the ways of
   writing it that you thought of.
3. **Does it say why?** A reason also tells where the rule does not apply. A rule
   nobody can give a reason for can go.
4. **Is it a goal or a recipe?** Prefer the goal. Keep a recipe only for things
   that must happen in one order, such as a release.
5. **Is there still a `<...>` left?** An unfilled template is worse than no rule.
6. **Keep the original.** Two of the files removed here existed nowhere else.

## Removed

| Rule | Why here | Keep it when |
|---|---|---|
| `security-reviewer` agent | No server, sign-in, private data or secret keys | The app has any of those. It is then one of the most valuable |
| Deny by default, scope every query (engineering §12, §13) | No endpoints and no database | There is a server that knows more than one user |
| Security and "Content and prompts" in CLAUDE.md: secrets stay on the server and are never committed, prompts live in files | No secrets and no prompts | There is a server, a key or an AI. Never drop the first one then |
| `main` only accepts a pull request whose required checks pass (dev-loop) | GitHub enforces that for a private repository only on a paid plan. What is left is "the checks must be green before you call it done" | GitHub can enforce it. That is better than any rule |
| Configure what varies (engineering §11) | No providers and one way to run it | There is an AI, email or hosting provider |
| `ai-prompt` skill | No AI in the game | The app sends prompts to a model |
| `ship-check` skill | Made for a deployed service with users and an administrator | Real users sign in to something you run |
| `user-tester` agent | It can only read files. The game has almost no text, so it had nothing to judge | The app is mostly words, or an AI talks to people |
| `scope-guard` agent | It needed its own copy of the scope, which goes out of date. The lead compares the plan with the scope document and `code-reviewer` checks the change | Many people ask for features, or the scope is large |

## Changed

| Before | Now | Why |
|---|---|---|
| The main session never writes app code; the implementer writes all of it | The main session writes drawing, light and sound. The implementer writes the rules of the game and their tests | How something looks can only be judged by whoever is looking while changing it. Keep the old rule for forms and data, where a brief can say everything |
| A pull request that closes an acceptance-test issue follows four steps with separate runs | The acceptance test is written and committed first, from the wording of the scope, and seen to fail. `code-reviewer` checks that the code did not change it | Less ceremony, and **less protection**: the same writer may now write the test and the code, so the test can share the writer's mistake. Fair for a game. Keep separate runs where a mistake costs someone money, data or access |
| Design review reports, then waits for Burak before fixing | It fixes, then brings the pictures and any matter of taste | Waiting to fix something plainly broken helps nobody |
| Verify "signed in as each role" | Play the change with real keys and measure the speed. The verify skill, in the first playable step, adds trying to break it | In the trial the worst faults showed only when it was played |
| Reviewers by area: up to five | One reviewer for every pull request, plus a design review when the look changes | Only two of the areas exist here |
| KISS, DRY and YAGNI present but unnamed; no rule on structure | Named at the top of docs/engineering.md, and §4 added: one job per piece, rules apart from drawing, small parts and not class families | §4 is single responsibility, one level of abstraction and composition, written for this game with an example. A general slogan changes little |
| Core rules as a bare list | Most carry their reason | See point 3 above |
| High-risk areas (engineering §4) were access, seed data and prompts | "Take extra care here" (§12) names moving, wishes, saving and speed | These break without breaking the build. Every project needs its own list |
| Agents and skills full of web-app wording | Rewritten for a game | An instruction about things that do not exist confuses |

## Added

| Rule | Why |
|---|---|
| Blocked commands in `.claude/settings.json`: merging, force-pushing, pushing to `main`, throwing away work | They cannot be undone or are Burak's to do. **This is a reminder, not a wall:** it stops the usual spelling, but not every other way of writing the same command. Branch protection on GitHub is the real thing, where the plan allows it |
| Automatic checks for hard rules: what may import what, where storage is used, no requests to other sites | So that nobody has to remember them |
| A `verify` skill, with the first playable step | It says how to run and try the real thing, for every later session |

## Kept on purpose
These may look like limits, but they catch mistakes early and cost little:
- one small pull request at a time, and merging is Burak's;
- a separate reader for the code;
- never weaken a test to make it pass;
- only what the scope document lists is built;
- decisions are written down, with their reason.

## Where the ideas came from
- [Rethinking Claude Code best practices](https://claude.dev/blog/rethinking-claude-code-best-practices/),
  shared by Burak. **Taken:** remove what is not needed, give reasons, enforce
  hard rules with tools, acceptance tests first, a verify skill. **Not taken:**
  cloud sessions and splitting work over parallel sessions, too much for a game
  of this size; the sandbox, which does not run directly on Windows; the hook that
  runs checks whenever Claude stops, because the checks on the pull request
  cover it.
- A post by Boris Cherny on giving Claude a way to check its work, shared by
  Burak: the verify skill.
- Burak's list of core principles: KISS, DRY, YAGNI, single responsibility and
  composition.
