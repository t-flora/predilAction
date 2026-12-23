# PredilAction

The daily question is “What can I do today that would change my odds?” The weekly question is “Which estimates should I trust less next time?”

## A week in the app

On Monday, open AI safety and type “Will the evaluation report be public by Friday 8pm? 65% @research”. Confirm the highlighted Friday. The prediction inherits AI safety. Define public as “A reader can open the report at a public URL without signing in.” Link checking examples, sending results and writing methods. The methods task lives in Writing and also supports a second prediction about publishing two essays.

On Wednesday, the last example fails. Check off the review task. A floating panel asks **Did this change your odds?** Keep the estimate, change it, or dismiss the panel. Never infer odds from checklist progress. The next action might be asking for help. Allow a new task directly from the question.

On Friday, a colleague posts the report even though one task remains. Resolve Yes with the URL. Leave the unfinished task alone. Conversely, a completed checklist and a private report mean No at the deadline. A late publication never changes that No.

During weekly review, open the AI safety project’s Accuracy tab. Select the 70–80% bin and read the underlying questions, dated updates and reasons. Look for a recurring failure mode. Save a planning note such as “Check whether a reviewer is available before estimating publication.” Show it next time the user forecasts in this project.

## Information architecture

- Today combines due tasks, a small queue of forecasts needing review, and overdue resolutions. Keep a standalone task a single line. Show linked odds beside it. Ask for reviews on material changes or at user-chosen checkpoints. Show one task at a time.
- Predictions holds open, due, resolved and ambiguous questions. Resolved ones sit in a separate collapsible section, most recently resolved first. Closed but unresolved ones queue at the top of Today as Ready to resolve, oldest deadline first. Resolving can be undone for ten seconds. Filter by project, tags, deadline, probability and sharing status. Include unlinked questions and a bulk classification inbox. A question may have no tasks and a task may have no questions.
- Accuracy uses the same project and tag selector. Every project also has Work, Predictions and Accuracy tabs. Pin the projects that matter to the top of the global dashboard. Keep their scores visible even when overall accuracy improves. Each card includes sample size, base rate, change from the previous comparable period and missing outcomes.
- Quick add defaults to the current view. The explicit Task or Prediction switch determines what a percentage means. Highlight recognized text inline. Use # for a project and @ or a leading % for a tag. A trailing % marks odds. The first usable date, time, odds and project win, and later ones stay in the title. Every tag counts. Each recognized item has a × that leaves its words in the title, so the next usable one counts instead. A scheduled work date can move independently of the forecast deadline.
- A prediction has one primary project and any number of tags, independent of its tasks. Combine a project and tag by intersection. Count a question once in a combined view. Snapshot categories at first forecast for historical reports. Make corrections explicit and retain an edit log. Historical imports start as Unclassified with bulk tagging.
- Share a revocable, unlisted, read-only link. Preview exactly what others will see. Include the question, criteria, timezone, deadline, status and optionally a probability timeline. Keep tasks, project, tags, notes and private evidence out of the public response. Later, let guests forecast independently before revealing others’ odds.

## Planning across projects

**Project and tag filters.** The sidebar supports multiple choices. Selecting AI safety and Writing gives their union. Adding @research restricts both to research. Counts reflect the other filter group. Accuracy uses the same selections and counts each question once. A single selected project or tag becomes a capture default. With multiple choices, explicitly assign the destination.

**Timeline.** Each row spans one prediction’s forecast window. A square marks work due that day and a diamond marks the locked deadline. Selecting a square lets the user check off work or reschedule it. A task shared across forecasts appears in each row and moves everywhere at once. The app warns when a proposed date falls after a linked deadline. Today also shows tasks outside the visible predictions. The three-week window moves one week at a time. It shows only forecasts that were running during those weeks, plus unresolved ones with unfinished work due then. A task due in those weeks whose forecast isn’t shown appears under Other tasks on Today. A note counts the predictions outside the window.

**Why connect tasks?** The picker asks which work might change the odds. The selected tasks appear on the timeline and next to the forecast. Checking off a task offers a single optional review of all affected open predictions. Each checkoff replaces the panel with only the latest task’s open forecasts. An unlinked task clears it. A shared forecast has a single draft. Unrelated estimates stay in the workspace menu for this tab and are never submitted together. The floating panel leaves focus, task positions and scroll position unchanged. Keeping the same odds adds no history. Task progress never changes a forecast automatically. Finished tasks move to a collapsible Completed section at the next redraw, most recently finished first, and still count toward the day’s progress. Tasks can be edited or deleted, with undo for the latest change. Editing keeps the first estimate. Deleting removes a task’s links and Follow-through score, and leaves an empty slot because links and Mac reminders identify tasks by position.

## Capture and forecasting

**Task odds** answer “Will I complete this action by its due time?” Keep them optional, editable and private. A task can carry odds even when linked to several outcomes. Never propagate these odds to the linked predictions or include them in the Brier dashboard. Accuracy → Follow-through compares the first eligible estimate with the timestamp of completion. Freeze the odds and deadline when first assigned. Record the current estimate on migration for unfinished, future-dated tasks without history. Score each task once as (estimate − credit)², as soon as the result is settled: when it is finished on time, when it is skipped, or at that deadline. Early finishes arrive before misses, so recent averages can look slightly better until open deadlines pass. Credit is 1 when finished by the deadline and falls evenly to 0 over the next 24 hours. For a last run, a work block already under way at the deadline that ends with the task done, count a quarter of the delay. Ask for the finish time when a scored task is checked off late, with on time as the default. Store the finish time and last run, never the credit, so the rule can change without losing history. With partial credit, the best estimate is the credit you expect, so a low estimate followed by a slightly late finish scores as underconfident. Undoing completion clears the timestamp. Report average estimates, strict on-time rate, average credit, the gap and individual scores under the same project and tag filters. Simply comparing tagged and untagged tasks would confound motivation with which tasks people choose to tag.

**Repeating tasks** keep one open occurrence. Finishing it appends the next one on the first matching date after both its scheduled date and now, so missed dates never pile up. Rescheduling moves one occurrence and keeps the series on its rule. Tags carry over, and so do links to predictions that are still open on the next date. Odds don’t, because Follow-through should score only estimates the user made. Offer the last odds in one click. Unchecking a task takes back the next occurrence unless it was changed. Skipping a task that has an estimate keeps that estimate as missed, so skipping can’t improve the score. A prediction resolves once, so “every day” stays in its question.

**Priority and order** help choose what to do next and never affect odds or scores. P1 to P3 are explicit and everything else has none. Sorting applies within each group on Today. Manual order places a moved task beside its visible neighbor, even when a filter hides others. New tasks follow the placed ones. Steps are a plain checklist inside one task, so they stay out of the timeline, reminders and Follow-through.

**Search and shortcuts** stay inside the window. There is no system-wide shortcut, because triggering one by accident interrupts other work. No single key completes or deletes anything, and search never replaces an open form.

**Links** work from either side and during capture. Search across projects, check multiple rows, then save the selection together. The short name and color on each task match the selected prediction. The forecast owns its displayed probability. Task completion remains independent.

**Projects** answer “Would I review this set of outcomes separately?” Start with AI safety, Writing, Personal and a neutral Inbox. For an AI safety paper, use AI safety as the primary project if that is the accountability question, then @writing for cross-project analysis. Reserve Writing for independent writing goals. Keep project creation one click away, show existing choices, and offer a tag instead. Never silently create a project from a typo.

**Deadlines** use the entered time or 11:59 pm on the selected day. A time alone means today. Show the weekday, date, year, local time and timezone on review. Allow corrections without rebuilding the draft. Only the explicit confirmation commits the deadline and starts the first interval. Reject elapsed times, nonexistent spring-forward times and ambiguous fall-back times. The web app uses Chicago time and saves absolute deadlines locally. A future multi-user version would need server enforcement.

The personal workspace stores records in the browser. The demo resets on reload. The app accepts self-reported resolutions after the deadline and computes the score at the original cutoff. Verified early certainty and live shared links remain future work. The following sections describe the broader product design.

## Scoring contract

For a binary question fix the start S at the first forecast and the deadline D at commitment. Store timestamps in UTC and display the chosen local timezone. Keep an append-only history. Until the next update, carry the previous probability forward. For each interval use its duration divided by D − S as the weight. Sum weight × (probability − outcome)². Average question scores equally. A forecast made after the fact is ineligible.

Example with a Yes result over ten days

- Seven days at 60% contribute 0.7 × 0.16 = 0.112.
- Three days at 90% contribute 0.3 × 0.01 = 0.003.
- The question scores 0.115. Repeating the 90% update makes no difference.

For early certainty, lock updates at the independently verifiable time the result became determined. Treat the remaining scheduled time as known truth with zero loss. Keep the original denominator. Never backdate from an unsupported self-report. If independent timing is unavailable, use the scheduled close and flag self-reported results separately. Publication of an outcome and the date the user clicks Resolve can differ. Freeze at D even if adjudication takes weeks.

Dividing by a shorter realized duration can give early Yes outcomes more weight than later No outcomes, skewing the optimal report. With fixed weights and an outcome process independent of reports, expected squared loss at each uncertain instant is minimized at the true conditional probability. This is a claim about honest probability reports only. Personal actions can change the outcome, the time it becomes certain and the questions selected. Early certainty can reward quickly settling a question either way. Keep a separate success rate for desired outcomes, a first-forecast Brier score and lead-time bands. Never tie rewards to this score alone.

Lock wording, criteria and deadline after commitment. A forecast made without criteria can gain them once before it resolves, and shows the date they were added. An update can carry a reason. A reason needs a change in odds, so commentary goes in the notes. A changed target creates a linked successor. Preserve the original for resolution. Show unresolved, void and ambiguous counts with reasons. Exclude them from binary scores and mark incomplete cohorts provisional. Track forecast coverage for important projects, including work with no prediction. Avoid competitive rankings.

## Reports

Use deadlines in the prior three calendar months through the current cutoff in the user's timezone. Compare with the preceding non-overlapping three months. A delayed resolution fills in its original cohort. Offer all-time and rolling monthly views. Show raw Brier alongside a baseline based on information available at forecast time when enough history exists. Avoid interpreting differences in difficulty as differences in skill.

For calibration, group forecast intervals into ten probability bins. Plot the weighted mean forecast against the weighted Yes fraction using the same duration weights. Include known tails only in the scoring calculation, and label the calibration plot as uncertain intervals only. Display distinct question counts per bin. Selecting a bin lists its questions with the average odds held in that bin, the share of time spent there, the result and the reasons. Repeated updates are correlated. Estimate uncertainty by resampling whole questions if adding intervals. Allow first-forecast-only calibration for a cleaner planning view.

Activity uses local event dates independent of deadline cohorts. Count creations, meaningful updates and resolutions, with a separate task layer. Open any green square to see the day's events. Never include activity volume in accuracy.

**The public record** shows only whole-workspace totals, because a project name or a small per-project sample can reveal what someone is forecasting. It ignores the filters on screen and uses the same calculations as Accuracy. The app publishes finished numbers, so the page never receives a record it would have to hide. The page holds no numbers of its own once connected, so stopping publication empties it. Updates wait until Undo has passed.

## First release and validation

Start with one private workspace, quick capture, links, updates, resolution queue, project reports, activity and read-only sharing. Import Fatebook via a preview that groups forecasts by author, title, creation time and option, flags titles that already exist, and keeps original scores separate. The export uses UTC, and “resolve by” names a day, stored as midnight in Chicago or UTC, so each question closes at the end of that day. Forecasts after that are left out. Early resolutions still score to the scheduled close. Importing the same question again is refused, even if Fatebook has newer updates. Fatebook’s two-sided Brier is twice this one. Defer two-way task sync and group aggregation.

Test for two weeks. Can the user enter a question while planning without switching contexts? Do linked tasks trigger useful revisions? Can the user identify overconfidence in a difficult project even during a strong global month? Track unclassified questions, overdue resolutions and dismissed prompts. If review feels noisy, reduce prompts before adding more features.
