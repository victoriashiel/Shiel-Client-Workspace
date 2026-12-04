# Shiel Client Workspace
Snapshot of the published source (3 December 2026; commit e77ac0b).
## Run locally
Open a terminal in this folder and run:
    python3 -m http.server 8080
Open http://localhost:8080 in your browser. No build tools are needed.
## Source
index.html: application shell
app.css: styles and responsive layouts
app.js: interactions, navigation, sample records and browser-local storage
logo.png: branding
## Important
This is a demo, not a secure accounting ledger. Do not enter real client financial records, bank credentials or identity documents. Live banking and production authentication require a secure backend and approved provider. This standalone copy does not automatically deploy to the existing hosted Site.

## Changes since the published snapshot
- Home: account setup checklist, year-end progress tracker, "Shiel needs from you" document requests, countdowns on dates.
- Annual accounts: locked until records are sent; sign by name, or ask for changes; versions and an approval history.
- Messages (was Requests): two-way conversations, quotes accepted inside the conversation.
- Company page: engagement letter, identity check (simulated), Revenue agent link, company details.
- Calendar: "Add to my calendar" downloads an .ics file with 7-day reminders.
- Phones: five-tab bar with a More menu. Dark mode follows the device setting. Installable (manifest.webmanifest, icon.svg).
- Demo data is saved under a new browser key (shiel-client-demo-2), so data from the old version isn't carried over.
- The Inter font loads from Google Fonts; without it the system font is used.
