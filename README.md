# PredilAction

PredilAction is a local-first task manager and forecasting app for macOS and the web. The personal workspace starts empty. Open **Explore the demo** to try fictional examples in a separate session.

## Manage projects

Click a project to filter the workspace. Right-click it or choose **•••** to rename or delete it. When deleting a project, choose where its tasks and predictions go. Inbox is the default and is protected. Links and deadlines stay intact. Past scores move with the records.

## Project layout

- `index.html`, `manifest.webmanifest` and `web/` contain the shared interface and icons.
- `macos/` contains the Apple silicon app, notification scheduler and migration utility.
- `scripts/` handles local hosting and static builds. `tests/` covers browser workflows and reminder timing.
- [Design notes](docs/DESIGN.md) cover the interaction model, scoring and planned features.

## Mac app

After building, copy `build/PredilAction.app` to your Applications folder and open it. This Apple silicon build targets macOS 15 and bundles the site in a Swift AppKit window with WebKit. It runs offline. Press Command-N for quick add and Command-E for JSON export. The personal workspace is stored separately from browser data in `~/Library/Application Support/PredilAction/workspace.json`. The demo resets on reload. The build is signed locally. Distribution would require separate signing and notarization.

Build with `bash macos/build.sh` on an Apple silicon Mac with Swift, Node and rsvg-convert. The output is `build/PredilAction.app`. For first-time migration only, before first launch, `node macos/import.mjs path/to/export.json` accepts a legacy task-only v1 export without prediction or estimate history and refuses to replace existing data.

**Accuracy → Follow-through** tracks first task estimates separately from prediction Brier. Check tasks off by the recorded due time. Moving the due date or editing live odds leaves the first estimate in the report. A task counts after its original deadline. Results depend on the time you mark work complete. Filter by project or tag to review a subset.

### Native Mac reminders

Open **PredilAction → Notifications…** (Command-comma) or **My workspace → Notifications…**. The sheet reads the pending count and next three times from macOS. Tasks default to 15 minutes before their current due time. Choose Off, 5, 10, 15, 30 or 60 minutes. A newly scheduled task inside the lead time gets a near-immediate reminder. Date-only tasks use the usual 11:59 pm Chicago deadline. Prediction reminders fire at the locked deadline and have their own switch.

Click a reminder to reveal the task or open the prediction resolution form. Moving a task changes its reminder while its Follow-through score keeps the original deadline. Checking off a task or resolving a prediction clears the corresponding reminder. Demo data never schedules notifications.

The Mac app schedules one-time local notifications with UserNotifications. No external service is involved. The system handles delivery after scheduling, including when the app is closed. macOS notification permissions, Focus and preview settings affect what you see. Titles can appear in previews. If needed, allow notifications under **System Settings → Notifications → PredilAction** and reopen the app. The web build has no native reminder support.

Run the scheduling tests with `swiftc macos/ReminderPlan.swift tests/Reminders.swift -o build/test-reminders && build/test-reminders` after building the Mac app.

## Run the web version locally

Use Node.js 20 or newer. No package installation is needed to run or build the app.

```sh
npm start
```

Open [the workspace](http://127.0.0.1:4173/) or [the demo](http://127.0.0.1:4173/?demo). Keep using the same origin and browser profile to see your saved workspace. Stop the server with Ctrl+C.

## Deploy to a domain

1. Run `npm run build` in the project directory.
2. Upload the contents of `dist/` to a static website host with HTTPS. To create an uploadable ZIP, run `(cd dist && zip -r ../build/predilaction-web.zip .)` after creating the `build/` directory. For a host that builds from source, set the build command to `npm run build` and publish directory to `dist`.
3. Add your domain in the host's settings and apply the DNS records it provides. Open the canonical HTTPS address and check the demo before adding personal data.

Publish only the contents of `dist/`. Keep personal data and exports outside the checkout. The development server and build both use the allowlist in `scripts/assets.mjs`. All web assets load via relative paths. The app has no server routes, database or API credentials.

## Web data and limits

- Tasks, projects, prediction history, links and resolutions are saved in local storage in the current browser profile. Each domain, port and installation path has its own workspace. A deployment does not copy localhost records to your domain. Use the final address before entering long-term records.
- **My workspace → Download JSON** exports saved records. There is no built-in restore flow yet. Clearing site data or losing the profile removes local records. Use a trusted browser profile and a dedicated domain or subdomain. Anyone using that profile can see the workspace.
- The demo resets on reload. Forecast drafts live in the current tab until saved or discarded. The workspace menu lists pending edits. A second tab with stale data will warn instead of overwriting newer changes.
- One checkoff shows only that task’s open forecasts. Save commits only the visible estimates. Keep odds discards edits for those forecasts. Escape or × hides the panel and keeps drafts. The minus button minimizes it.
- Chicago time is used for deadlines. The browser clock controls the cutoff. There are no accounts, cross-device synchronization or public sharing links. Sharing is a preview.

## Browser checks

With Google Chrome installed, use `npm ci`, then `npm test`. This test dependency is optional. The checks launch a loopback server on a temporary port and use an isolated browser profile.
