---
name: ui-copy
description: Write or review text that users see in the app, including buttons, labels, hints, empty states, error messages, emails and the language switch. Use whenever adding or changing user-facing text.
---

# User-facing text

Users may not be technical. Text must be understood at a glance.

## Writing rules
- Plain, everyday words. No technical terms, no abbreviations.
- Buttons: one or two words. Labels: as short as possible.
- Say what happens, not how the system works.
  Good: "Your message was sent."
  Not: "Request processed successfully."
- Error messages say what to do next.
  Good: "Connection lost. Check your internet and try again."
- No exclamation marks except in a greeting.
- Do not describe the user's own work with words they have not used.
- Anything unconfirmed says so: "may", "we think", "needs confirmation".
- English uses British spelling (organise, colour, cancelled).

## If the app has more than one language
- English is the default and the source. Every other language is written in
  the same change, never left for later.
- Every string exists in every language. No key may exist in only one.
- Translations are natural, not word for word. <Note the register for each
  language, for example the polite "siz" form in Turkish.>
- Use the correct characters (for Turkish: ç, ğ, ı, İ, ö, ş, ü; check
  capital İ and lowercase ı in particular). Longer languages must fit at both
  screen sizes.
- Never show two languages on the same screen, except the language switch
  and a translation shown beneath an original.
- The language switch labels each language in its own language ("English",
  "Türkçe", or "EN" and "TR" where space is tight). No flags. Visible on
  every screen without opening a menu; takes effect immediately; remembered
  for that person.

## Where text lives
Interface strings live in strings files, one per language, with identical
keys. Project content lives in data. Email texts live in template files.
Never hardcode user-facing text inside components.

## Word list
Use these consistently. <Fill in as the app's words settle.>

| Meaning | English | <Other language> | Avoid |
|---|---|---|---|
| | | | |

Admin-only screens may be in English only; record that in docs/decisions.md
if so.

## When reviewing
List each string that breaks a rule, with a suggested replacement in every
language. Flag any key missing from a strings file and any screen that mixes
languages.
