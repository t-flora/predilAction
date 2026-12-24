# PredilAction

PredilAction is a local-first task manager and forecasting app for macOS and the web. The personal workspace starts empty. Open **Explore the demo** to try fictional examples in a separate session.

[![Demo: add a task, link it to a prediction, finish it, update the odds and see your accuracy](docs/demo.webp)](docs/demo.mp4)

## Get started on a Mac

You need an Apple silicon Mac with macOS 15 or newer, [Homebrew](https://brew.sh) and Apple’s command line tools (`xcode-select --install`).

```sh
brew install node librsvg
git clone https://github.com/t-flora/predilAction
cd predilAction && bash macos/build.sh
bash macos/install.sh
```

Then type a task such as `Send draft to Maya today 5pm #Writing`. Switch to **Prediction** to forecast what it will lead to, and link the two. Check off the task to update your odds. After the deadline, record what happened and see your score under **Accuracy**.

## Manage projects

Click a project to filter the workspace. Right-click it or choose **•••** to rename or delete it. When deleting a project, choose where its tasks and predictions go. Inbox is the default and is protected. Links and deadlines stay intact. Past scores move with the records.

## Edit and delete tasks

Click the pencil on a task to change its title, project, tags or due time. The trash icon removes the task, its prediction links and any Follow-through score. An **Undo** button stays up for ten seconds after an edit, reschedule or deletion.

## Explain and resolve predictions

Write what counts as Yes when you confirm a prediction. Criteria lock with the deadline. A prediction without criteria can gain them once, marked with the date. Notes stay editable. Add an optional reason whenever you change your odds, and read them under **History**. Once your odds have changed, History also charts them over time. Point at the line to see the odds you held at that moment.

Predictions past their deadline wait under **Ready to resolve** on Today. Choose Yes, No or Ambiguous there, with ten seconds to undo. If the answer is settled sooner, open the prediction and select **Resolve…**. Your odds are scored up to that moment, and the time left until the deadline counts as certain. In **Accuracy**, select a calibration dot to see the questions, odds and reasons behind it.

## Restore a backup

Open **My workspace → Restore from JSON…** and choose an export. The app checks the file and compares it with your workspace before you confirm. On the Mac, the replaced version is saved in `~/Library/Application Support/PredilAction/Backups/`.

## Repeat tasks

Type a rule while adding a task, such as `daily`, `every weekday`, `every mon, thu`, `every other friday`, `every 2 weeks` or `monthly on the 15th`. `weekly`, `biweekly`, `monthly`, `quarterly` and `yearly` use the task’s own weekday or date, which is today unless you type another. Months without that day use their last one. Checking off a task creates the next one. Missed dates are passed over. Select the rule on a task to skip once, change it or stop. Each occurrence needs its own odds. **Same odds** reuses the last ones.

Quick add reads dates, times, odds, projects and tags as you type. Dates can look like `friday`, `on the 24th`, `Dec 24th`, `24 December`, `12/24` (month first), `in 3 days`, `in two weeks`, `end of the month` or `the 5th of next month`. A day without a month means the next one, counting today. Weeks end on Sunday. Select **×** on a chip to keep that word in the title, or **Detect** to bring it back.

## Organize and find

Add `p1`, `p2` or `p3` to a task, or set its priority in Edit. Sort Today by time, by priority or manually. In Manual, drag the handle or focus it and press the up or down arrow. The list icon on a task opens a checklist and notes inside a task. Steps have no dates or odds, and finishing them all leaves the task open. Repeating tasks carry priority, notes and unchecked steps forward.

Press Command-K (Ctrl-K outside macOS) to search tasks, predictions, projects, tags and actions. Press `?` for the other shortcuts. They work only while PredilAction is in front, and single keys are off while you type.

## Plan by hours of work

Give a task or prediction its expected hours when they make sense. Type `~3h` or `~45m` while adding it, or fill in the hours when you edit a task or confirm a prediction. The `~` is needed, so “Will I sleep 8 hours?” stays as written. Hours are optional and never affect odds or scores.

PredilAction spreads the hours left over the days left, counting today and the due date. Sort by **Most work** or **Most work a day** to see that 20 hours due in five days needs more of today than one hour due tonight. A prediction’s hours include its linked tasks, and finishing a linked task takes its hours off. Lower the hours yourself as you make other progress.

### Let an assistant plan your day

Any assistant can use **My workspace → Plan for an assistant…**. Copy the plan, paste it in and ask how to spend today.

Assistants on your Mac can fetch the plan themselves. This needs Node and a copy of this repository. To connect Claude Code, run this in the repository folder:

```sh
claude mcp add --scope user predilaction -- node "$PWD/scripts/plan.mjs" --mcp
```

Other apps that run local MCP servers can use the same `node …/scripts/plan.mjs --mcp` command with the full path. An agent with a terminal can run `node scripts/plan.mjs`. For a web workspace, add the path to a downloaded JSON file.

Assistants can only read the plan. It holds the titles, projects, tags, due times, odds and hours of open items, and leaves out notes and criteria. Whatever an assistant reads goes to the company that runs it.

## Import from Fatebook

Export your forecasts from Fatebook as CSV, then open **My workspace → Import from Fatebook…**. The preview lists each question with its odds and result, and lets you leave some out or choose a project for each. Only your own forecasts are imported. Questions already imported are skipped, and the Mac app saves a backup first. In **Accuracy**, clear **Include Fatebook imports** to see only predictions made here.

Each question closes at 11:59 pm Chicago time on its Fatebook “resolve by” day. PredilAction rescores it and shows Fatebook’s original score, which runs from 0 to 2, beside the prediction.

## Publish your record

Anyone can see your overall accuracy at a URL you choose, while your predictions stay private. The page shows all-time and three-month Brier scores, Follow-through results and the number of items scored. It has no titles, dates of individual items, projects, tags or per-project scores. Fatebook imports count toward the totals.

Open **My workspace → Public record…** to start. The app shows the exact numbers that will be public, then these same steps with links to the right GitHub pages.

### Step 1: Connect GitHub

GitHub stores the numbers so your page can always show the latest ones. You need a free [GitHub account](https://github.com/signup).

1. In the app, select **Open GitHub’s token page** and sign in if it asks. The name is filled in and **gist** is already ticked. Leave everything else unticked.
2. Under **Expiration**, choose how long the token should last. When it runs out, the app will ask you for a new one.
3. Scroll down and select **Generate token**.
4. Copy the code that starts with `ghp_` before you close the page. GitHub won’t show it again.
5. Paste it into the app and select **Connect & publish**.

### Step 2: Put the page online

You do this once. The page loads your latest numbers by itself.

**If you don’t have a website**, GitHub can host the page for free:

1. In the app, select **Save page…** and keep the name `index.html`.
2. [Create a repository](https://github.com/new?name=predictions&visibility=public), which is a folder on GitHub. Keep the name `predictions` and leave it **Public**, then select **Create repository**.
3. On the new repository’s page, select **uploading an existing file**, drag in `index.html` and select the green button at the bottom.
4. In the repository, open **Settings → Pages**. Under **Branch**, change **None** to **main**, then select **Save**.
5. Wait a few minutes, then open `https://YOUR-NAME.github.io/predictions/`. That’s the address to share.

**If you already have a website**, select **Save page…**, put `index.html` in a folder called `predictions` and publish your site as usual. For Astro, Next.js or Vite, that folder goes inside `public`. For Hugo, it goes inside `static`. The page appears at `your-site.com/predictions/`.

**To design your own page**, load the **Data address** shown in the app. It returns the numbers as JSON and works from any website.

### If something goes wrong

- **“GitHub didn’t accept the token.”** It was copied incompletely, expired or was deleted. Make a new one with step 1. Your page stays where it is.
- **“This token can’t write gists.”** The gist box wasn’t ticked. Make a new token with it ticked.
- **The page says 404.** Wait a few minutes. Then check that the file is named exactly `index.html` and that **Settings → Pages** shows the **main** branch.
- **“This record isn’t available right now.”** The page is online but can’t find the numbers. Check that the app still shows you as connected.

### How it works

PredilAction updates the gist about 15 seconds after a score changes, and once a day while it’s open. Visitors can see an older version for about five minutes. If the token expires, the app says so and asks for a new one. **Stop publishing** deletes the gist and forgets the token. To publish without GitHub, choose **Save today’s numbers as a page** and replace the file whenever you like.

A secret gist is unlisted, but anyone with its address can read it and its past versions. Comparing versions shows when an item was scored and roughly how well, never what it was. The Mac app keeps the token in Keychain and may ask for access again after you rebuild it. The web app keeps it in local storage for that site, so use a domain you control.

## Project layout

- `index.html`, `manifest.webmanifest` and `web/` contain the shared interface and icons.
- `macos/` contains the Apple silicon app, notification scheduler and migration utility.
- `scripts/` handles local hosting, static builds and the assistant plan. `tests/` covers browser workflows and reminder timing.
- `demo/` renders the demo video from the real interface with fictional data. Run `brew install webp` and `npm ci`, then `npm run demo`, on a Mac with Google Chrome.
- [Design notes](docs/DESIGN.md) cover the interaction model, scoring and planned features.

## Mac app

After building, run `bash macos/install.sh`. It quits PredilAction if it’s open, copies the new build to your Applications folder and opens it. Use it for updates too, instead of copying the app yourself. macOS keeps the reminders an old build scheduled, and only that build can cancel them, so the script clears them before replacing it. The previous version is kept as `build/PredilAction-previous.zip`. This Apple silicon build targets macOS 15 and bundles the site in a Swift AppKit window with WebKit. It runs offline, and only a public record uses the network. Press Command-N for quick add and Command-E for JSON export. The personal workspace is stored separately from browser data in `~/Library/Application Support/PredilAction/workspace.json`. The demo resets on reload. The build is signed locally. Distribution would require separate signing and notarization.

Build with `bash macos/build.sh` on an Apple silicon Mac with Swift, Node and rsvg-convert. The output is `build/PredilAction.app`. For first-time migration only, before first launch, `node macos/import.mjs path/to/export.json` accepts a legacy task-only v1 export without prediction or estimate history and refuses to replace existing data.

**Accuracy → Follow-through** tracks first task estimates separately from prediction Brier. If you check off a task after its recorded due time, the app asks when you finished. **Finished on time** gives full credit. A late finish loses credit evenly over 24 hours. Tick **On its last run** if you were already in a work block at the deadline and kept going until it was done, and only a quarter of the delay counts. Select a finish in the report to correct it. Moving the due date or editing live odds leaves the first estimate in the report. A task counts as soon as you finish it on time or skip it. Otherwise it counts after its original deadline. A task you never check off counts as missed. Filter by project or tag to review a subset.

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

Publish only the contents of `dist/`. Keep personal data and exports outside the checkout. The development server and build both use the allowlist in `scripts/assets.mjs`. All web assets load via relative paths. The app has no server routes or database. It contacts GitHub only if you publish a record.

## Web data and limits

- Tasks, projects, prediction history, links and resolutions are saved in local storage in the current browser profile. Each domain, port and installation path has its own workspace. A deployment does not copy localhost records to your domain. Use the final address before entering long-term records.
- **My workspace → Download JSON** exports saved records. **Restore from JSON** checks an export, downloads a backup of the current workspace, then replaces everything. It never merges. Clearing site data or losing the profile removes local records. Use a trusted browser profile and a dedicated domain or subdomain. Anyone using that profile can see the workspace.
- The demo resets on reload. Forecast drafts live in the current tab until saved or discarded. The workspace menu lists pending edits. A second tab with stale data will warn instead of overwriting newer changes.
- One checkoff shows only that task’s open forecasts. Save commits only the visible estimates. Keep odds discards edits for those forecasts. Escape or × hides the panel and keeps drafts. The minus button minimizes it.
- Chicago time is used for deadlines. The browser clock controls the cutoff. There are no accounts, cross-device synchronization or links to single predictions. Sharing a prediction is a preview.

## Browser checks

With Google Chrome installed, use `npm ci`, then `npm test`. This test dependency is optional. The checks launch a loopback server on a temporary port and use an isolated browser profile.
