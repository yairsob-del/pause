# Pause

A small Hebrew web app for the iPhone Home Screen. It offers a short pause when an urge comes up: breathe, notice how strong it is, do something small, then decide.

- Plain HTML, CSS and JavaScript. No build step, no dependencies. The only bundled asset is the Rubik font (SIL Open Font License, `rubik-OFL.txt`).
- No server, account, analytics or outside requests. Everything entered stays on the device.
- Works offline after the first visit.

## Short and full stops

Opening a marked place starts a short stop: breathe, one question, decide. Any of these signs makes it a full one:

- The hour is inside the range the user marked as hard.
- It is the third stop within 30 minutes.
- An app store or browser is opened within 30 minutes after a stop somewhere else.
- The user came to the store for something they had deleted before.
- The hour or the feeling matches at least two lapses the user marked in the last 60 days.

"I have an urge now" is always a full stop. The rules are in `logic.js` and run only on the device.

## What changes between stops

Two steps of a full stop take turns, and the one shown longest ago comes first:

- Something to think about: a card (some with a study behind them), an answer to an excuse, a picture for the urge, a good moment tomorrow, a line to a friend, or a line the user wrote after an earlier stop.
- Something to do: ride one wave with a finger on the sun, repeat an order of lights, name what can be seen, felt and heard, or a short task from the user's own list. After three finished tries the page Insights shows how far the urge fell after each one.

Every line is in `content.js`. The home page also offers one small step a day, and a lapse can be turned into an if-then plan with one tap.

## Install on iPhone

Open the site in Safari, tap Share, then Add to Home Screen, and keep "Open as Web App" on.

## Develop

| File | Holds |
| --- | --- |
| `content.js` | every text that changes |
| `logic.js` | pure rules, no page |
| `sea.js` | the drawn sea and sun |
| `ui.js` | saved state, small helpers, layouts |
| `flow.js` | the stop |
| `app.js` | the pages and routing |

Serve the folder with any static server, for example `python -m http.server`. Open `check.html` to run the checks. Raise `VERSION` in `sw.js` with every release.

## Known limits

- This is a self-help tool, not treatment.
- It is a nudge, not a blocker.
- Data lives only on the device. The browser and the Home Screen app do not share it, and shortcuts open the browser, so stops they start are saved there.
- Stopping before other apps open needs an iOS Shortcuts automation that opens `#flow/app`, `#flow/store`, `#flow/site` or `#flow/browser`. `pause-v5.zip` holds a ready shortcut, and `install.html` explains how to add it.
- An app download itself cannot be detected. The closest option is a stop when the store opens.
