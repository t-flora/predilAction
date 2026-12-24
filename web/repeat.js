// A repeating task has one open occurrence at a time. Finishing it appends the next one, because
// links and Mac reminders identify tasks by position. repeat.from is the date the rule gave this
// occurrence, so rescheduling one occurrence never shifts the rest of the series.
const dayWord = '(?:mon(?:days?)?|tue(?:s(?:days?)?)?|wed(?:nesdays?)?|thu(?:r(?:s(?:days?)?)?)?|fri(?:days?)?|sat(?:urdays?)?|sun(?:days?)?)'
const dayWords = dayWord+'(?:(?:\\s*[,/&]\\s*(?:and\\s+)?|\\s+and\\s+)'+dayWord+')*'
const nth = '\\d{1,2}(?:st|nd|rd|th)'
const onDays = '(?:\\s+on\\s+'+dayWords+')?', onNth = '(?:\\s+on\\s+(?:the\\s+)?'+nth+')?'
const monthNames = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const onDate = '(?:\\s+on\\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\s+\\d{1,2})?'
const repeatPattern = '(?:every\\s+(?:weekdays?|(?:(?:\\d{1,2}|other)\\s+)?(?:days?|weeks?'+onDays+'|months?'+onNth+'|years?'+onDate+')|(?:other\\s+)?'+dayWords+'|'+nth+')'
  + '|daily|(?:weekly|bi-?weekly|fortnightly)'+onDays+'|(?:monthly|quarterly)'+onNth+'|(?:yearly|annually)'+onDate+')'
// Single words are shorthand for the longer rules.
const shorthand = {daily:'every day', weekly:'every week', biweekly:'every 2 weeks', 'bi-weekly':'every 2 weeks', fortnightly:'every 2 weeks',
  monthly:'every month', quarterly:'every 3 months', yearly:'every year', annually:'every year'}

const dayNumber = d => Math.round(Date.parse(d) / day)
const isoDay = n => new Date(n * day).toISOString().slice(0,10)

// start supplies the weekday, day of the month or date when the text leaves it out.
function parseRepeat(text, start) {
  const typed = text.toLowerCase().trim()
  if (!new RegExp('^'+repeatPattern+'$').test(typed)) return null
  const s = typed.replace(/^[a-z-]+/, word => shorthand[word] ?? word)
  const n = /^every\s+other\b/.test(s) ? 2 : Number(s.match(/^every\s+(\d+)\s/)?.[1] ?? 1)
  if (n < 1) return null
  if (/^every\s+weekday/.test(s)) return {unit:'week', n, days:[1,2,3,4,5]}
  if (/\bdays?$/.test(s)) return {unit:'day', n}
  if (/\byears?\b/.test(s)) {
    const [, name, date] = s.match(/ on ([a-z]{3})[a-z]* (\d+)$/) ?? []
    const month = name ? monthNames.indexOf(name) + 1 : Number(start.slice(5,7)), on = Number(date ?? start.slice(8))
    // 2024 is a leap year, so February 29 is allowed and falls back to the 28th in other years.
    return validDay(`2024-${String(month).padStart(2,'0')}-${String(on).padStart(2,'0')}`) ? {unit:'year', n, month, on} : null
  }
  const on = s.match(/(\d{1,2})(?:st|nd|rd|th)$/)
  if (on || /\bmonths?$/.test(s)) {
    const date = on ? Number(on[1]) : Number(start.slice(8))
    return date >= 1 && date <= 31 ? {unit:'month', n, on:date} : null
  }
  const named = [...s.matchAll(new RegExp('\\b'+dayWord+'\\b','g'))].map(m => weekdays.findIndex(w => w.startsWith(m[0].slice(0,3))))
  return {unit:'week', n, days:named.length ? [...new Set(named)].sort() : [new Date(start).getUTCDay()]}
}

function describeRepeat({unit, n, days, on, month}) {
  if (unit === 'day') return n === 1 ? 'daily' : `every ${n} days`
  if (unit === 'year') return `${n === 1 ? 'yearly' : `every ${n} years`} on ${monthNames[month-1][0].toUpperCase()}${monthNames[month-1].slice(1)} ${on}`
  if (unit === 'month') {
    const suffix = on > 3 && on < 21 ? 'th' : ['th','st','nd','rd'][on % 10] ?? 'th'
    return `${n === 1 ? 'monthly' : `every ${n} months`} on the ${on}${suffix}`
  }
  if (n === 1 && days.join() === '1,2,3,4,5') return 'every weekday'
  const names = [1,2,3,4,5,6,0].filter(d => days.includes(d)).map(d => weekdays[d][0].toUpperCase()+weekdays[d].slice(1,3)).join(', ')
  if (n === 1 && days.length === 1) return 'weekly on '+names
  return n === 1 ? 'every '+names : `every ${n} weeks on ${names}`
}

function occursOn(rule, d) {
  const now = dayNumber(d), from = dayNumber(rule.from)
  if (rule.unit === 'day') return (now - from) % rule.n === 0
  if (rule.unit === 'week') {
    const week = x => Math.floor((x + 3) / 7) // Weeks start on Monday.
    return rule.days.includes(new Date(d).getUTCDay()) && (week(now) - week(from)) % rule.n === 0
  }
  const month = x => Number(x.slice(0,4)) * 12 + Number(x.slice(5,7))
  const last = new Date(Date.UTC(+d.slice(0,4), +d.slice(5,7), 0)).getUTCDate()
  if (Number(d.slice(8)) !== Math.min(rule.on, last)) return false
  if (rule.unit === 'year') return Number(d.slice(5,7)) === rule.month && (d.slice(0,4) - rule.from.slice(0,4)) % rule.n === 0
  return (month(d) - month(rule.from)) % rule.n === 0
}

// First matching date from start onward. A time that a clock change removes or repeats is passed over.
function firstDate(rule, start, clock, after = -Infinity) {
  for (let n = dayNumber(start), end = n + 3200 + (rule.unit === 'year' ? 366 * rule.n : 0); n < end; n++) {
    const d = isoDay(n)
    if (occursOn(rule, d) && instant(d, clock) > after) return d
  }
  return null
}

// Used while adding a task. The interval counts from the first occurrence.
function startRepeat(rule, start, clock, explicit) {
  const d = firstDate({...rule, n:1, from:start}, start, clock, explicit ? -Infinity : Date.now())
  return d && {d, repeat:{...rule, from:d}}
}

// Missed dates are passed over, so a neglected task comes back once and not once per missed day.
function nextDate(t) {
  const latest = t.d > t.repeat.from ? t.d : t.repeat.from
  return firstDate(t.repeat, isoDay(dayNumber(latest) + 1), t.t, Date.now())
}

const liveNext = t => t.next != null && tasks[t.next] && !tasks[t.next].deleted
const repeats = t => Boolean(t.repeat && !t.done && !liveNext(t))
const emptySlot = t => ({name:'', k:t.k, d:t.d, t:t.t, tags:[], done:true, deleted:true})

function addNext(i) {
  const t = tasks[i]
  if (!t.repeat || liveNext(t)) return
  const d = nextDate(t)
  if (!d) return
  const usual = t.p ?? t.usual
  const next = {name:t.name, k:t.k, d, t:t.t, p:null, tags:[...t.tags], repeat:{...t.repeat, from:d}, ...(usual != null && {usual}), ...carried(t)}
  // Rechecking a task reuses the slot that unchecking emptied.
  if (t.next == null) t.next = tasks.length
  tasks[t.next] = next
  t.nextDue = d
  const end = instant(d, t.t)
  for (const q of qs) if (!q.result && q.end >= end && q.links.includes(i) && !q.links.includes(t.next)) q.links = [...q.links, t.next]
  offerUndo('Next “'+t.name+'” is '+pretty(d), () => { if (tasks[i] === t) complete(i, false) })
}

// Unchecking takes back the next occurrence unless it has been changed since. Says whether it did.
function removeNext(i) {
  const t = tasks[i]
  if (!t.repeat || !liveNext(t)) return false
  const n = tasks[t.next]
  const same = !n.done && n.p == null && !n.estimate && n.d === t.nextDue && ['name','k','t','tags'].every(key => JSON.stringify(n[key]) === JSON.stringify(t[key]))
  // Its place in the list is not a change worth keeping it for.
  const extras = x => JSON.stringify([x.pri, x.hours, x.notes, x.steps])
  if (!same || extras(carried(t)) !== extras(n)) return false
  tasks[t.next] = emptySlot(n)
  for (const q of qs) if (q.links.includes(t.next)) q.links = q.links.filter(x => x !== t.next)
  if (mode === 1) draftLinks = draftLinks.filter(x => x !== t.next)
  clearUndo()
  return true
}

function sameOdds(i) {
  const t = tasks[i]
  t.p = t.usual
  startEstimate(t)
  render()
}

function repeatMenu(i) {
  const t = tasks[i], d = nextDate(t)
  popup('Repeating task', `<p>${esc(t.name)}<br><small>${icon('repeat')} Repeats ${describeRepeat(t.repeat)}</small></p>
    <p class=muted>Checking it off creates the next one. Rescheduling moves only this one.${t.estimate ? ' Skipping it counts your '+t.estimate.p+'% as missed in Follow-through.' : ''}</p>
    <div class=row>${d ? `<button id=skipRepeat class=primary>Skip to ${pretty(d)}</button>` : ''}
      <button id=changeRepeat>Change…</button><button id=stopRepeat class="plain dangerText">Stop repeating</button></div>`)
  if (d) $('skipRepeat').onclick = () => skipOccurrence(i)
  $('changeRepeat').onclick = () => { editTask(i); $('taskRepeat').focus() }
  $('stopRepeat').onclick = () => changeTask(t, {repeat:undefined}, 'Stopped repeating')
}

function skipOccurrence(i) {
  const t = tasks[i], d = repeats(t) && nextDate(t)
  if (!d) return
  const before = {...t}
  let record = -1
  // A scored estimate stays in Follow-through as its own record, and this slot moves on.
  if (t.estimate) record = tasks.push({...emptySlot(t), name:t.name, tags:[...t.tags], skipped:true, estimate:t.estimate}) - 1
  const usual = t.p ?? t.usual
  delete t.estimate
  Object.assign(t, carried(t), {d, p:null, repeat:{...t.repeat, from:d}, ...(usual != null && {usual})})
  $('modal').close()
  offerUndo('Skipped “'+t.name+'” to '+pretty(d), () => {
    for (const key of Object.keys(t)) delete t[key]
    Object.assign(t, before)
    if (record >= 0) tasks[record] = emptySlot(t)
  })
  refreshTasks()
}
