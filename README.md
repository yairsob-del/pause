# Pause

A small Hebrew web app for the iPhone Home Screen. It offers a short pause when an urge comes up: breathe, notice how strong it is, do something small, then decide.

- Plain HTML, CSS and JavaScript. No build step, no dependencies.
- No server, account, analytics or outside requests. Everything entered stays on the device.
- Works offline after the first visit.
- The numbers shown at first are invented sample data.

## Short and full stops

Opening a marked place starts a short stop: breathe, one question, decide. Any of these signs makes it a full one:

- The hour is inside the range the user marked as hard.
- It is the third stop within 30 minutes.
- An app store or browser is opened within 30 minutes after a stop somewhere else.
- The user came to the store for something they had deleted before.
- The hour or the feeling matches at least two lapses the user marked in the last 60 days.

"I have an urge now" is always a full stop. The rules are in `logic.js` and run only on the device.

## Install on iPhone

Open the site in Safari, tap Share, then Add to Home Screen, and keep "Open as Web App" on.

## Develop

Serve the folder with any static server, for example `python -m http.server`. Open `check.html` to run the checks. Raise `VERSION` in `sw.js` with every release.

## Known limits

- This is a self-help tool, not treatment.
- It is a nudge, not a blocker.
- Data lives only in the installed app. Safari and the Home Screen app do not share it, so keep a backup file.
- Stopping before other apps open needs an iOS Shortcuts automation that opens `#flow/app`, `#flow/store`, `#flow/site` or `#flow/browser`. `pause-stop.zip` holds a ready shortcut, and `install.html` explains how to add it.
- An app download itself cannot be detected. The closest option is a stop when the store opens.
