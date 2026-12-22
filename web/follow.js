let taskReport = false

// Snapshot only on first assignment or migration of a pending task.
// Changing the live due date must never create a second scoring window.
function startEstimate(task, now = Date.now()) {
  if (task.estimate || task.done || task.p == null) return
  const end = instant(task.d, task.t)
  if (end > now) task.estimate = { p:task.p, d:task.d, t:task.t, end, at:now }
}

function taskRows(now = Date.now()) {
  return tasks.filter(task => task.estimate).map(task => {
    const estimate = task.estimate
    const finished = Boolean(task.done) && task.completedAt != null && task.completedAt <= estimate.end
    const due = now >= estimate.end
    const loss = due ? (estimate.p / 100 - Number(finished)) ** 2 : null
    return { task, estimate, finished, due, loss, k:task.k, tags:task.tags }
  })
}

function accuracyPage() {
  return `<div class="segment reports">
    <button class="${taskReport?'':'on'}" onclick="taskReport=false;render()">Predictions</button>
    <button class="${taskReport?'on':''}" onclick="taskReport=true;render()">Follow-through</button>
    </div>${taskReport ? followThrough() : '<div>'+stats()+'</div>'}`
}

function followThrough() {
  const today = new Date(date(0))
  const m = today.getUTCMonth()-3, year = today.getUTCFullYear()
  const start = Date.UTC(year,m,Math.min(today.getUTCDate(),new Date(Date.UTC(year,m+1,0)).getUTCDate()))
  const rows = taskRows().filter(match).sort((a,b)=>a.estimate.end-b.estimate.end)
  const pending = rows.filter(r=>!r.due)
  const scored = rows.filter(r=>r.due && (!recent || Date.parse(r.estimate.d)>=start))
  const total = scored.length
  const mean = fn => total ? scored.reduce((s,r)=>s+fn(r),0)/total : 0
  const expected = mean(r=>r.estimate.p)
  const actual = mean(r=>Number(r.finished)*100)
  const delta = actual - expected
  const metric = (label,value) => `<div class=measure><small>${label}</small><div class=num>${total ? value : '—'}</div></div>`
  const detail = r => `<div class="row item result">
      <div class=grow><b>${esc(r.task.name)}</b>
      <div class=meta>${esc(projects[r.k])} · ${deadline(r.estimate)} CT</div>
      <div class=meta>${r.tags.map(tag=>'@'+esc(tag)).join(' ')}</div></div>
      <span class="chip odds">${r.estimate.p}%</span>
      <span class="chip ${r.finished?'when':'proj'}">${r.finished?'On time':r.due?(r.task.done?'Late':'Missed'):'Open'}</span>
      ${r.due?'<span class=loss>'+r.loss.toFixed(4)+'</span>':''}</div>`
  const message = !total ? 'Scores appear when original deadlines pass, even if you finish early.'
    : Math.abs(delta)<0.05 ? 'Your average estimate matched your on-time rate.'
    : 'You finished on time '+Math.abs(delta).toFixed(1)+' percentage points '+(delta>0?'more':'less')+' often than estimated.'
  return `<section>
    <div class=row><h2 class=grow>On-time completion</h2><div class=segment>
      <button class="${recent?'on':''}" onclick="recent=true;render()">Last 3 months</button>
      <button class="${!recent?'on':''}" onclick="recent=false;render()">All time</button>
    </div></div>
    <div class=measures>${metric('Average estimate',expected.toFixed(1)+'%')}${metric('On time',actual.toFixed(1)+'%')}${metric('Task Brier',mean(r=>r.loss).toFixed(4))}
    <div class=measure><small>Tasks scored</small><div class=num>${total}</div></div></div>
    <p>${message}</p>
    <p class=muted>Each task counts once. We score the first odds against the due time set then. Changing the date or odds keeps that original estimate. Lower Brier is better.</p>
    </section>
    ${pending.length?`<section><h2>Awaiting deadline · ${pending.length}</h2>
    <p class=muted>Based on your estimates, expect ${pending.reduce((n,r)=>n+r.estimate.p/100,0).toFixed(2)} of ${pending.length} on time.</p>
    ${pending.map(detail).join('')}</section>`:''}
    ${total?`<section><div class=row><h2 class=grow>Scored tasks</h2><small>Brier loss</small></div>${scored.reverse().map(detail).join('')}</section>`:''}
    ${!rows.length?'<section><h2>Give a task odds to start</h2><p>Try “Send draft tomorrow 8pm 80%” in Today. Use project and tag filters here to compare different kinds of work.</p></section>':''}`
}
