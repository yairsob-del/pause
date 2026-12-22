# Pause

A small Hebrew web app for the iPhone Home Screen. It offers a short pause when an urge comes up: breathe, notice how strong it is, do something small, then decide.

- Plain HTML, CSS and JavaScript. No build step, no dependencies.
- No server, account, analytics or outside requests. Everything entered stays on the device.
- Works offline after the first visit.
- The numbers shown at first are invented sample data.

## Install on iPhone

Open the site in Safari, tap Share, then Add to Home Screen, and keep "Open as Web App" on.

## Develop

Serve the folder with any static server, for example `python -m http.server`. Open `check.html` to run the checks. Raise `VERSION` in `sw.js` with every release.

## Known limits

- This is a self-help tool, not treatment.
- It is a nudge, not a blocker.
- Data lives only in the installed app. Safari and the Home Screen app do not share it, so keep a backup file.
- Stopping before other apps open needs iOS Shortcuts and is not connected yet.
