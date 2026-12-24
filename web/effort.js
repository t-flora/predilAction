// Optional expected hours of work. They never affect odds or scores.
// scripts/plan.mjs also loads this file, so workPlan and its helpers can't use the page.
const validHours = h => Number.isFinite(h) && h > 0 && h <= 1000
const hoursText = h => h < 1 ? Math.round(h*60)+' min' : Number(h.toFixed(2))+' h'
const paceText = h => h < 1 ? hoursText(h) : Number(h.toFixed(1))+' h'

function parseHours(text) {
  const n = Number(text.match(/\d+(?:\.\d+)?/)[0])
  return /\d\s*m/i.test(text) ? n / 60 : n
}

// Today counts as a day, and so does the deadline. Overdue work is all for today.
const daysLeft = (x, today) => Math.max(1, Math.round((Date.parse(x.d) - Date.parse(today)) / 864e5) + 1)

const linkedHours = (q, work, done) => q.links.reduce((sum,i) => sum + (!work[i].deleted && !!work[i].done === done && work[i].hours || 0), 0)

// Finishing a linked task takes its hours off the prediction.
const hoursLeft = (x, work) => x.hours == null || x.done ? 0 : Math.max(0, x.hours - (x.links ? linkedHours(x, work, true) : 0))

const hoursPerDay = (x, work, today) => hoursLeft(x, work) / daysLeft(x, today)

function workPlan({projects:names, tasks:work, predictions}, now = Date.now()) {
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Chicago', year:'numeric', month:'2-digit', day:'2-digit'}).format(now)
  const round = n => Math.round(n * 100) / 100
  let hoursToday = 0
  const item = (kind, x) => {
    const pace = hoursPerDay(x, work, today)
    // Open linked tasks are listed on their own, so only the rest of the prediction adds to today.
    const own = x.links ? Math.max(0, hoursLeft(x, work) - linkedHours(x, work, false)) / daysLeft(x, today) : pace
    hoursToday += own
    return {kind, title:x.name, project:names[x.k], tags:x.tags, due:x.d+' '+x.t, daysLeft:daysLeft(x, today), oddsPercent:x.p ?? null,
      ...(!x.links && {priority:x.pri ? 'P'+x.pri : null}),
      expectedHours:x.hours == null ? null : round(x.hours), hoursLeft:x.hours == null ? null : round(hoursLeft(x, work)),
      hoursPerDay:x.hours == null ? null : round(pace),
      ...(x.links && {hoursPerDayOutsideLinkedTasks:x.hours == null ? null : round(own),
        openLinkedTasks:x.links.filter(i => !work[i].deleted && !work[i].done).map(i => work[i].name)})}
  }
  const items = [...work.filter(t => !t.deleted && !t.done).map(t => item('task', t)),
    ...predictions.filter(q => !q.result && q.end > now).map(q => item('prediction', q))]
    .sort((a,b) => (b.hoursPerDay ?? -1) - (a.hoursPerDay ?? -1) || a.due.localeCompare(b.due))
  return {today, timeZone:'America/Chicago',
    howToRead:'hoursPerDay is hoursLeft spread evenly over daysLeft, counting today and the due date. A prediction’s hours include its linked tasks. suggestedHoursToday counts those only once. A null means no estimate, not zero work. oddsPercent is the user’s own forecast.',
    suggestedHoursToday:round(hoursToday), items}
}

// The rest runs only in the page.
const workOrder = daily => (a,b) => {
  const size = x => daily ? hoursPerDay(x, tasks, date(0)) : hoursLeft(x, tasks)
  return size(b) - size(a)
}

function hoursLabel(x) {
  const left = hoursLeft(x, tasks), open = !x.done && !x.result && !(x.end <= Date.now())
  if (!open || !left) return hoursText(x.hours)
  return (left < x.hours ? hoursText(left)+' of '+hoursText(x.hours)+' left' : hoursText(x.hours))
    + (daysLeft(x, date(0)) > 1 ? ' · '+paceText(hoursPerDay(x, tasks, date(0)))+' a day' : '')
}

function hoursField(id, value, short = false) {
  return `<label ${short ? 'style="width:110px"' : ''}>${short ? 'Work (hours)' : 'Expected hours of work (optional)'}<input id=${id} type=number min=0.01 max=1000 step=any inputmode=decimal
    placeholder="${short ? 'Optional' : 'Leave empty if hours don’t apply'}" value="${value == null ? '' : Number(value.toFixed(2))}"></label>`
}
// An untouched field keeps the exact value, because 20 minutes shows as 0.33.
function readHours(id, before) {
  const input = $(id)
  return input.value === input.defaultValue ? before : input.value === '' ? undefined : input.valueAsNumber
}

function editHours(prediction, i) {
  const x = (prediction ? qs : tasks)[i]
  popup('Expected work', `<form id=hoursForm><p>${esc(x.name)}</p>${hoursField('hoursInput', x.hours)}
    <p class=muted>${prediction ? 'Include the linked tasks. Finishing one takes its hours off.' : 'Lower this as you make progress, so the daily pace stays right.'} Hours never affect your scores.</p>
    <div class="row projectButtons"><button type=button class=plain onclick="$('modal').close()">Cancel</button><button class=primary>Save</button></div></form>`)
  $('hoursInput').focus()
  $('hoursForm').onsubmit = event => {
    event.preventDefault()
    changeTask(x, {hours:readHours('hoursInput', x.hours)}, 'Saved')
  }
}

function hoursLine(q, j) {
  if (q.result) return q.hours == null ? '' : `<p class=muted>${icon('clock')} ${hoursLabel(q)} of expected work</p>`
  return `<button class="link plain" onclick="editHours(true,${j})">${q.hours == null ? '＋ Add expected hours' : icon('clock')+' '+hoursLabel(q)}</button>`
}

function planForAssistant() {
  const plan = workPlan({projects, tasks, predictions:qs})
  popup('Plan for an assistant', `<p>Paste this into ChatGPT, Claude or another assistant and ask how to spend today.</p>
    <textarea id=planText rows=9 readonly aria-label="Plan">${esc(JSON.stringify(plan, null, 1))}</textarea>
    <p class=muted>It holds the titles, projects, tags, due times, odds and hours of your open items. Notes and criteria stay out.</p>
    <div class=row><button class=primary onclick="copyPlan()">Copy</button><small id=planStatus role=status></small></div>`)
}
function copyPlan() {
  $('planText').select()
  // The Mac app's page has no async clipboard, and this works in both.
  $('planStatus').textContent = document.execCommand('copy') ? 'Copied' : 'Press Command-C to copy.'
}
