// Everything that explains a forecast: criteria, notes, reasons for updates, and what each score came from.
let showHistory = false
let openBin = null

const stamp = ms => { const [d,t] = local(ms).split('T'); return pretty(d)+' · '+time(t)+' CT' }
const prose = text => `<p class=prose>${esc(text)}</p>`

function criteriaBlock(q) {
  if (q.criteria) return `<div class=criteria><div class=kicker>Counts as Yes if</div>${prose(q.criteria)}
    ${q.criteriaAt ? `<small>Added ${stamp(q.criteriaAt)}</small>` : ''}</div>`
  return ''
}

// Criteria are part of the commitment, so they can be written once and never changed.
function addCriteria(j) {
  const q = qs[j]
  if (q.criteria || q.result) return
  popup('What counts as Yes?', `<form id=criteriaForm><p>${esc(q.name)}</p>
    <label>Resolution criteria<textarea id=criteriaText rows=4 required autofocus></textarea></label>
    <p class=muted>${icon('lock')} You can’t change these after saving. They’ll show today’s date, because the forecast started without them.</p>
    <div class="row projectButtons"><button type=button class=plain onclick="$('modal').close()">Cancel</button><button class=primary>Save & lock</button></div></form>`)
  $('criteriaForm').onsubmit = event => {
    event.preventDefault()
    const text = $('criteriaText').value.trim()
    if (!text || q.criteria || q.result) return
    q.criteria = text
    q.criteriaAt = Date.now()
    $('modal').close()
    render()
  }
}

function editNotes(j) {
  const q = qs[j]
  popup('Notes', `<form id=notesForm><p>${esc(q.name)}</p>
    <label>Private notes<textarea id=notesText rows=7 autofocus>${esc(q.notes ?? '')}</textarea></label>
    <div class="row projectButtons"><button type=button class=plain onclick="$('modal').close()">Cancel</button><button class=primary>Save</button></div></form>`)
  $('notesForm').onsubmit = event => {
    event.preventDefault()
    const text = $('notesText').value.trim()
    if (text) q.notes = text
    else delete q.notes
    $('modal').close()
    render()
  }
}

function notesBlock(q, j) {
  return `<div class=row><h2 class=grow>Notes</h2><button class="link plain" onclick="editNotes(${j})">${q.notes ? 'Edit' : '＋ Add notes'}</button></div>${q.notes ? prose(q.notes) : ''}`
}

// Odds hold until the next update, exactly as they are scored, so the line moves in steps.
const oddsPlot = {width:360, top:8, height:120}

function oddsChart(q) {
  const first = q.history[0]
  if (q.history.every(h => h.p === first.p)) return ''
  const open = !q.result && Date.now() < q.end
  const to = Math.min(Date.now(), closesAt(q))
  const span = Math.max(1, to - first.at)
  const {width, top, height} = oddsPlot
  const x = at => Math.min(width, (at-first.at) / span * width).toFixed(1)
  const y = p => (top + height * (1 - p/100)).toFixed(1)
  const line = q.history.map((h,i) => i ? `H${x(h.at)}V${y(h.p)}` : `M0 ${y(h.p)}`).join('') + `H${width}`
  const change = q.p - first.p
  const summary = `${change ? (change > 0 ? '▲ ' : '▼ ')+Math.abs(change)+' points' : 'No net change'} since ${shortDate(local(first.at).slice(0,10))}`
  const label = at => span < day ? time(local(at).slice(11)) : shortDate(local(at).slice(0,10))
  return `<figure class=oddsChart data-from=${first.at} data-span=${span} data-odds="${esc(JSON.stringify(q.history.map(h => [h.at,h.p])))}">
    <figcaption><b>${q.p}%</b> <small data-rest="${summary}">${summary}</small></figcaption>
    <svg viewBox="0 0 400 152" role=img aria-label="Odds went from ${first.p}% to ${q.p}% in ${q.history.length - 1} update${q.history.length === 2 ? '' : 's'}. Each one is listed below." onpointermove="readOdds(event,this)" onpointerdown="readOdds(event,this)" onpointerleave="readOdds(null,this)">
      <rect width=400 height=152 fill=transparent />
      ${[0,50,100].map(p => `<path class=grid d="M0 ${y(p)}H${width}"/><text x=${width+8} y=${Number(y(p))+4}>${p}%</text>`).join('')}
      <path class=under d="${line}V${y(0)}H0Z"/><path class=line d="${line}"/>
      <path class=cross d="M0 ${top}V${top+height}" visibility=hidden />
      <circle data-x=${width} data-y=${y(q.p)} cx=${width} cy=${y(q.p)} r=4.5 />
      <text x=0 y=148>${label(first.at)}</text><text x=${width} y=148 text-anchor=end>${open ? 'Now' : label(to)}</text>
    </svg></figure>`
}

// Pointing at the line shows the odds held then. Leaving returns to the latest odds.
function readOdds(event, svg) {
  const figure = svg.parentElement, dot = svg.querySelector('circle'), cross = svg.querySelector('.cross')
  const odds = JSON.parse(figure.dataset.odds), note = figure.querySelector('small')
  let p = odds.at(-1)[1], x = dot.dataset.x, y = dot.dataset.y
  note.textContent = note.dataset.rest
  if (event) {
    const {width, top, height} = oddsPlot, box = svg.getBoundingClientRect()
    x = Math.max(0, Math.min(width, (event.clientX-box.left) / box.width * 400))
    const at = Number(figure.dataset.from) + x / width * Number(figure.dataset.span)
    p = (odds.findLast(h => h[0] <= at) ?? odds[0])[1]
    y = top + height * (1 - p/100)
    note.textContent = stamp(at)
  }
  figure.querySelector('b').textContent = p+'%'
  dot.setAttribute('cx',x)
  dot.setAttribute('cy',y)
  cross.setAttribute('d',`M${x} ${oddsPlot.top}v${oddsPlot.height}`)
  cross.setAttribute('visibility',event ? 'visible' : 'hidden')
}

function historyList(q) {
  return `${oddsChart(q)}<div class=history>${[...q.history].reverse().map(h => `<div class=historyRow><b>${h.p}%</b>
    <div><small>${stamp(h.at)}</small>${h.why ? prose(h.why) : ''}</div></div>`).join('')}</div>`
}

function readyList(ready) {
  if (!ready.length) return ''
  return `<section class=ready><h2>Ready to resolve · ${ready.length}</h2>${ready.map(q => {
    const j = qs.indexOf(q)
    return `<div class=item><div class=row><i class=dot style="--accent:${color(j)}"></i><button class="title grow" onclick="pick(${j})">${esc(q.name)}</button><b>${q.p}%</b></div>
      <div class=meta>Closed ${deadline(q)} CT</div>${criteriaBlock(q)}
      <div class="row outcomes">${['Yes','No','Ambiguous'].map(r => `<button class=mini aria-label="Resolve ${esc(q.label)} as ${r}" onclick="resolveQ('${r}',${j})">${r}</button>`).join('')}</div></div>`
  }).join('')}</section>`
}

function toggleBin(i) {
  openBin = openBin === i ? null : i
  render()
  $('bin'+i)?.focus({preventScroll:true})
  if (openBin !== null) $('binQuestions')?.scrollIntoView({block:'nearest'})
}

const binOf = p => Math.min(9, Math.floor(p * 10))

function binQuestions(bin) {
  if (openBin === null || !bin?.[2]) return ''
  const rows = [...bin[3]].sort((a,b) => b.end - a.end).map(x => {
    const parts = x.parts.filter(([p,,known]) => !known && binOf(p) === openBin)
    const weight = parts.reduce((n,[,w]) => n + w, 0)
    const held = weight ? parts.reduce((n,[p,w]) => n + p*w, 0) / weight : parts[0][0]
    const loss = x.parts.reduce((n,[p,w]) => n + w*(p-x.y)**2, 0)
    const j = x.q ? qs.indexOf(x.q) : -1
    return `<details class=item><summary><div class="row result"><span class=grow><b>${esc(x.q?.name ?? x.name)}</b>
        <span class=meta>${esc(projects[x.k])} · ${shortDate(date(x.end))}</span></span>
        <small>${Math.round(held*100)}% for ${Math.round(weight*100)}% of the time</small>
        <span class="chip ${x.y ? 'when' : 'proj'}">${x.y ? 'Yes' : 'No'}</span><span class=loss>${loss.toFixed(3)}</span></div></summary>
      ${x.q ? criteriaBlock(x.q)+historyList(x.q)+(x.q.notes ? '<div class=kicker>Notes</div>'+prose(x.q.notes) : '')
        +`<button class="link plain" onclick="page=1;pick(${j})">Open prediction →</button>`
        : '<p class=muted>A fictional result, without a saved history.</p>'}</details>`
  })
  return `<section id=binQuestions class=fold><div class=row><h2 class=grow>Forecasts from ${openBin*10}% to ${openBin === 9 ? 100 : openBin*10+9}% · ${rows.length}</h2>
    <small>Brier</small><button class="plain mini" aria-label="Close questions" onclick="toggleBin(${openBin})">✕</button></div>${rows.join('')}</section>`
}
