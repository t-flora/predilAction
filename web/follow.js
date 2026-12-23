let taskReport = false

// Snapshot only on first assignment or migration of a pending task.
// Changing the live due date must never create a second scoring window.
function startEstimate(task, now = Date.now()) {
  if (task.estimate || task.done || task.p == null) return
  const end = instant(task.d, task.t)
  if (end > now) task.estimate = { p:task.p, d:task.d, t:task.t, end, at:now }
}

// Credit falls evenly from 1 at the deadline to 0 a full day later. A last run is a work block
// already under way at the deadline that ends with the task done, so only a quarter of its delay counts.
const lateWindow = 24 * 3600000
const lastRunWeight = 0.25

function onTimeCredit(delay, lastRun) {
  if (delay <= 0) return 1
  return Math.max(0, 1 - delay * (lastRun ? lastRunWeight : 1) / lateWindow)
}

function duration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000))
  const d = Math.floor(minutes / 1440), h = Math.floor(minutes % 1440 / 60), m = minutes % 60
  return [d && d+' d', h && h+' h', !d && m && m+' min'].filter(Boolean).join(' ')
}

// Checking a task off late does not mean it was finished late, so ask when its score depends on it.
// Closing the question keeps the time of the checkoff.
function askFinish(i) {
  const task = tasks[i], {end} = task.estimate
  const [d,t] = local(Math.max(task.completedAt, end)).split('T')
  popup('When did you finish?', `<form id=finishForm>
    <p>${esc(task.name)}<br><small>Due ${deadline(task.estimate)} CT</small></p>
    <button type=button id=onTime class=primary autofocus>✓ Finished on time</button>
    <hr>
    <div class=row><label class=grow>Finished on<input id=finishDate type=date required value="${d}"></label>
      <label class=grow>Chicago time<input id=finishTime type=time required value="${t}"></label></div>
    <label class=choice><input type=checkbox id=lastRun ${task.lastRun?'checked':''}><span class=grow>On its last run<br>
      <small>I was in a work block for this at the deadline and kept going until it was done.</small></span></label>
    <p class=muted id=finishNote role=status></p>
    <button id=saveFinish>Save finish time</button></form>`)
  const save = (at, lastRun) => {
    task.completedAt = at
    if (lastRun) task.lastRun = true
    else delete task.lastRun
    $('modal').close()
    render()
  }
  function check() {
    const at = instant($('finishDate').value, $('finishTime').value)
    const error = !isFinite(at) ? 'Choose an unambiguous Chicago time.' : at > Date.now() ? 'Choose a time that has passed.' : ''
    const delay = at - end
    $('saveFinish').disabled = Boolean(error)
    $('finishNote').textContent = error || (delay <= 0 ? 'On time. Full credit.'
      : duration(delay)+' late. Counts as '+Math.round(100*onTimeCredit(delay,$('lastRun').checked))+'% on time.')
    return {at, lastRun:delay > 0 && $('lastRun').checked}
  }
  check()
  $('finishForm').oninput = check
  $('onTime').onclick = () => save(end, false)
  $('finishForm').onsubmit = event => {
    event.preventDefault()
    const {at, lastRun} = check()
    if (!$('saveFinish').disabled) save(at, lastRun)
  }
}

function taskRows(now = Date.now()) {
  return tasks.filter(task => task.estimate).map(task => {
    const estimate = task.estimate
    const delay = task.done && task.completedAt != null ? task.completedAt - estimate.end : Infinity
    const finished = delay <= 0
    const credit = onTimeCredit(delay, task.lastRun)
    const closed = now >= estimate.end
    // An on-time finish or a skip settles the result, so neither waits for the deadline.
    const due = closed || finished || Boolean(task.skipped)
    const loss = due ? (estimate.p / 100 - credit) ** 2 : null
    return { task, estimate, finished, delay, credit, closed, due, loss, k:task.k, tags:task.tags }
  })
}

function accuracyPage() {
  return `<div class="segment reports">
    <button class="${taskReport?'':'on'}" onclick="taskReport=false;render()">Predictions</button>
    <button class="${taskReport?'on':''}" onclick="taskReport=true;render()">Follow-through</button>
    </div>${taskReport ? followThrough() : '<div>'+stats()+'</div>'}`
}

function followThrough() {
  const start = recentStart()
  const rows = taskRows().filter(match).sort((a,b)=>a.estimate.end-b.estimate.end)
  const pending = rows.filter(r=>!r.due)
  const scored = rows.filter(r=>r.due && (!recent || Date.parse(r.estimate.d)>=start))
  const total = scored.length
  const {estimate:expected, onTime:actual, credit, brier} = followSummary(scored)
  const delta = credit - expected
  const metric = (label,value) => `<div class=measure><small>${label}</small><div class=num>${total ? value() : '—'}</div></div>`
  const finishLabel = r => r.finished ? 'On time' : !isFinite(r.delay) ? 'Late'
    : duration(r.delay)+' late'+(r.task.lastRun?' · last run':'')+' · '+Math.round(r.credit*100)+'%'
  const detail = r => `<div class="row item result">
      <div class=grow><b>${esc(r.task.name)}</b>
      <div class=meta>${esc(projects[r.k])} · ${deadline(r.estimate)} CT</div>
      <div class=meta>${r.tags.map(tag=>'@'+esc(tag)).join(' ')}</div></div>
      <span class="chip odds">${r.estimate.p}%</span>
      ${r.closed&&r.task.done&&!r.task.skipped ? `<button class="chip ${r.finished?'when':'proj'}" title="Change finish time" onclick="askFinish(${tasks.indexOf(r.task)})">${finishLabel(r)}</button>`
        : `<span class="chip ${r.finished?'when':'proj'}">${r.finished?'On time':r.task.skipped?'Skipped':r.due?'Missed':'Open'}</span>`}
      ${r.due?'<span class=loss>'+r.loss.toFixed(4)+'</span>':''}</div>`
  const message = !total ? 'A task is scored when you finish it on time, or when its original deadline passes.'
    : Math.abs(delta)<0.05 ? 'Your average estimate matched your results.'
    : 'Your results came in '+Math.abs(delta).toFixed(1)+' percentage points '+(delta>0?'above':'below')+' your estimates, counting partial credit for late finishes.'
  return `<section>
    <div class=row><h2 class=grow>On-time completion</h2><div class=segment>
      <button class="${recent?'on':''}" onclick="recent=true;render()">Last 3 months</button>
      <button class="${!recent?'on':''}" onclick="recent=false;render()">All time</button>
    </div></div>
    <div class=measures>${metric('Average estimate',()=>expected.toFixed(1)+'%')}${metric('On time',()=>actual.toFixed(1)+'%')}${metric('With late credit',()=>credit.toFixed(1)+'%')}${metric('Task Brier',()=>brier.toFixed(4))}
    <div class=measure><small>Tasks scored</small><div class=num>${total}</div></div></div>
    <p>${message}</p>
    <p class=muted>Each task counts once. We score the first odds against the due time set then. Changing the date or odds keeps that original estimate. Late finishes lose credit evenly over 24 hours, and a last run counts a quarter of its delay. Select a finish to correct it. Lower Brier is better.</p>
    </section>
    ${pending.length?`<section><h2>Awaiting deadline · ${pending.length}</h2>
    <p class=muted>Based on your estimates, expect ${pending.reduce((n,r)=>n+r.estimate.p/100,0).toFixed(2)} of ${pending.length} on time.</p>
    ${pending.map(detail).join('')}</section>`:''}
    ${total?`<section><div class=row><h2 class=grow>Scored tasks</h2><small>Brier loss</small></div>${scored.reverse().map(detail).join('')}</section>`:''}
    ${!rows.length?'<section><h2>Give a task odds to start</h2><p>Try “Send draft tomorrow 8pm 80%” in Today. Use project and tag filters here to compare different kinds of work.</p></section>':''}`
}
