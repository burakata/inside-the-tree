# Engineering principles

Every agent reads this before working on the app. It holds only what agents
get wrong. CLAUDE.md, docs/design.md and the skills cover the rest; do not
repeat them here.

Each principle says what to do and why, so you can judge cases it does not
name. When Burak corrects something, add the principle here. Remove anything
that no longer earns its place. These were carried over from an earlier
project; delete any that do not fit this one.

## 1. Make the smallest, sharpest change

Change only what the task needs. Prefer one more parameter or line in
existing code over a new component, hook or file. When you notice a rare edge
case, name it in your report instead of building for it.

**Why:** a change that guards against everything is long to review and hides
the real change. A fix that works in the normal case is already valuable.

**Seen before:** a "fix everything" pass turned every fixed size into a
design token, though the design only asked for tokens for colours, spacing,
radii, shadows and type sizes.

## 2. Reuse before you add

Before writing a component, hook, helper, token or string, look for one that
exists: <list where components, tokens, strings and data actions live once
the stack is set up>.

Two similar pieces of code are fine. Extract a shared one on the third, and
only if all three change for the same reason.

**Why:** agents lean towards writing new code. A second version of something
that exists doubles what has to be kept in step. Premature abstraction is
just as costly: it ties together code that would have changed apart.

## 3. Stay inside the brief

Touch only the files the task needs. If you must change another file, say
which and why in your report. Never tidy unrelated code in the same change.

**Why:** unrelated edits are where regressions hide, and a reviewer cannot
tell an intended change from an accidental one.

## 4. Take extra care in the high-risk areas

Name it in your report whenever a change touches:
- <the app's core rules from CLAUDE.md that the build cannot catch>;
- `prompts/`, if the app has an AI: user-tester must run afterwards;
- seed data shown as real users' words;
- who can see or change what: sign-in, roles and the scoping of queries
  (§12, §13).

**Why:** these are the product's core promises, and breaking them does not
break the build. Nothing fails; users are simply misled.

## 5. Meet the intent, not only the wording

Check the result against why the task exists. A finished screen must look
right, not only build. Generated or seeded content must say no more than its
source.

**Why:** "technically correct" work passes every check and still misleads
users or embarrasses Burak in front of them.

## 6. Verify by looking at the result

Report something as done only after seeing the outcome: the build and tests
for code, the screen or a screenshot for anything visible. Say plainly what
you did not check.

**Why:** a passing build or a zero exit code hides blank pages, wrong data
and broken layouts.

**Seen before:** blank screenshots were nearly reported as taken.

## 7. Check data only where it comes in

Validate and handle errors where data enters the app: saved data, address
parameters, API responses, AI responses, file parsing. Inside the app, trust
the types.

**Why:** checks everywhere add code without catching more. Real failures come
from the edges.

## 8. Keep one door to the data

Screens read and change data only through one data layer (a store or
service). Only that layer talks to storage or the server.

**Why:** if knowledge of where data lives spreads into screens, any change to
storage touches every screen instead of one file.

## 9. Test the rules, not the markup

Test the rules that fail silently: access and scoping, approval rules,
parsers, language fallbacks. Do not snapshot components; screenshots and
design-review cover how things look.

**Why:** those rules are cheap to test and invisible when broken. Markup
changes often and its tests mostly break for no reason.

A new test must fail when the behaviour it covers breaks. Check it: break
the behaviour for a moment, or show why the test cannot pass without it.

## 10. Never weaken a test to make it pass

Do not remove or loosen an assertion, skip or delete a case, or change an
expected value to match what the code produces, unless the brief asks for
it. Name every change to an existing test's assertions, cases or expected
values in your report, with the reason.

**Why:** the implementer writes both the code and its tests, so a green run
can mean the code and the tests simply agree with each other. A weakened test
passes every check and protects nothing.

**Seen before:** an open-endpoints test could pass while seeing no endpoints
at all. Reviewers caught it; this rule makes catching it routine.

## 11. Configure what varies, not everything

Read from configuration what differs between deployments or providers: the
email service, the AI provider and model, hosting settings and secrets. A
setting that switches off a safety rule (for example a development-only email
sender or sign-in shortcut) is refused outside Development. Do not add a
setting for behaviour that never varies; that is §1.

**Why:** providers can change without code changes. A setting nobody changes
is untested code.

## 12. Deny by default

Every API endpoint needs a signed-in user, and checks on the server that the
user may do this, before it reads or changes anything. Access comes from an
explicit rule, never from a missing one: an endpoint without a rule refuses.
Hiding a button in the client is not a check. Each endpoint gets a test that
a user without access is refused.

**Why:** a missing check breaks nothing visible. Someone simply sees data
that is not theirs.

## 13. Scope every query

Every query that reads or changes data filters by what the user may see,
using the ids the access check approved. Never trust an id from the request
body on its own. The same holds for what is sent to an AI: only material this
user may see.

**Why:** one unscoped query puts one user's data in front of another.

## 14. One place knows the languages; text lives in files

If the app has more than one language: only one module knows which languages
exist, the default and the fallback. No other code compares language codes or
picks a field by language. User-facing text lives in files, not in code:
strings files, prompt files, email templates. Adding a language means adding
files and one entry in the list.

Prefer a data-driven lookup to a class per language: languages differ in
text, not in behaviour.

**Why:** a language check copied into many places breaks silently when a
language is added.
