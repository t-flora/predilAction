// Import a Fatebook CSV export. Each row is one forecast. Times are in UTC.
let hideImported = false

function parseCsv(text) {
  const rows = [[]]
  let cell = '', quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (s[i+1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',') { rows.at(-1).push(cell); cell = '' }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]) }
    else if (c !== '\r') cell += c
  }
  if (quoted) throw new Error('This CSV ends in the middle of a quoted value.')
  rows.at(-1).push(cell)
  return rows.filter(r => r.length > 1 || r[0])
}

// Fatebook writes seconds without padding, as in 2026-12-10 06:00:0.
function utc(value) {
  const m = value?.match(/^(\d{4})-(\d\d?)-(\d\d?) (\d\d?):(\d\d?):(\d\d?)$/)
  return m ? Date.UTC(m[1], m[2]-1, m[3], m[4], m[5], m[6]) : NaN
}

// “Resolve by” names a day, stored as midnight in the user's timezone or in UTC. The forecast stays open through that day.
function closingDay(ms) {
  const iso = new Date(ms).toISOString()
  return iso.slice(11,19) === '00:00:00' ? iso.slice(0,10) : local(ms).slice(0,10)
}

const shortLabel = name => name.replace(/^will (i |the )?/i,'').replace(/\?$/,'').slice(0,32).trim()

function readFatebook(text) {
  const [head, ...rows] = parseCsv(text)
  const needed = ['Question title','Forecast created by','Forecast (scale = 0-1)','Forecast created at','Question created at','Question resolve by','Resolution','Resolved at']
  const missing = needed.filter(name => !head?.includes(name))
  if (missing.length) throw new Error('This isn’t a Fatebook forecast export. Missing: '+missing.join(', ')+'.')
  const records = rows.map(r => Object.fromEntries(head.map((name,i) => [name, r[i] ?? ''])))
  const people = {}
  for (const r of records) people[r['Forecast created by']] = (people[r['Forecast created by']] ?? 0) + 1
  return {records, people:Object.keys(people).sort((a,b) => people[b] - people[a])}
}

// Returns one item per question. A reason means it cannot be imported.
function fatebookQuestions(records, person) {
  const groups = new Map()
  for (const r of records) {
    if (r['Forecast created by'] !== person) continue
    const id = JSON.stringify([r['Question title'], r['Question created at'], r['Multiple choice option'] ?? ''])
    groups.set(id, [...(groups.get(id) ?? []), r])
  }
  const known = new Set(qs.map(q => q.source?.id).filter(Boolean))
  const titles = new Set(qs.map(q => q.name.toLowerCase()))
  return [...groups].map(([id, list]) => {
    const r = list[0], option = r['Multiple choice option']
    const name = (r['Question title'] + (option ? ' · '+option : '')).replace(/\s+/g,' ').trim()
    const closes = utc(r['Question resolve by'])
    const d = isFinite(closes) ? closingDay(closes) : '', end = instant(d, '23:59')
    const all = list.map(x => ({p:Math.round(Number(x['Forecast (scale = 0-1)'] || NaN) * 100), at:utc(x['Forecast created at'])})).sort((a,b) => a.at - b.at)
    const history = all.filter(h => h.at < end)
    const result = {YES:'Yes', NO:'No', AMBIGUOUS:'Ambiguous', '':undefined}[r.Resolution]
    const reason = known.has(id) ? 'Already imported'
      : !name || !isFinite(end) || all.some(h => !isFinite(h.at) || !(h.p >= 0 && h.p <= 100)) ? 'Unreadable date or forecast'
      : r.Resolution && !result ? 'Unsupported resolution'
      : !history.length ? 'First forecast came after the deadline' : ''
    if (reason) return {name, reason}
    const resolved = utc(r['Resolved at']), score = r['Your Brier score for this question']
    const notes = [r['Question notes'], r['Question comments'] && 'Fatebook comments: '+r['Question comments']].filter(Boolean).join('\n\n')
    return {name, reason:'', twin:titles.has(name.toLowerCase()), late:all.length - history.length, q:{
      name, label:shortLabel(name) || name.slice(0,32), k:0, p:history.at(-1).p, d, t:'23:59', end, links:[],
      tags:[...new Set((r['Question tags'] ?? '').split(';').map(t => t.trim().replace(/[^\p{L}\d_-]+/gu,'_')).filter(Boolean))],
      history, ...(notes && {notes}), ...(result && {result, resolvedAt:isFinite(resolved) ? resolved : end}),
      source:{site:'fatebook', id, score:score && isFinite(score) ? Number(score) : null}}}
  })
}

function chooseFatebook() {
  const input = $('importFile')
  input.value = ''
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    try {
      const data = readFatebook(await file.text())
      previewFatebook(data, data.people[0])
    } catch (error) {
      popup('Can’t import this file', `<p role=alert>${esc(error.message)}</p><p class=muted>Nothing was imported. In Fatebook, export your forecasts as CSV and choose that file.</p>`)
    }
  }
  input.click()
}

function previewFatebook(data, person) {
  const items = fatebookQuestions(data.records, person)
  const ready = items.filter(x => !x.reason), blockedItems = items.filter(x => x.reason)
  const count = (n, word) => n+' '+word+(n === 1 ? '' : 's')
  const home = selectedProjects.length === 1 ? selectedProjects[0] : 'Inbox'
  const late = ready.reduce((n,x) => n + x.late, 0), twins = ready.filter(x => x.twin).length
  popup('Import from Fatebook', `<form id=fatebookForm>
    ${data.people.length > 1 ? `<label>Your name on Fatebook<select id=fatebookPerson>${options(data.people, person)}</select></label>` : ''}
    <p>${count(ready.length,'question')} to import · ${ready.filter(x => x.q.result).length} resolved, ${ready.filter(x => !x.q.result).length} open</p>
    <p class=muted>Each closes at 11:59 pm Chicago time on its Fatebook “resolve by” day. PredilAction rescores them and keeps the original score alongside.${late ? ' Left out because they came later: '+count(late,'update')+'.' : ''}${twins ? ' Unselected because the title already exists: '+twins+'.' : ''}</p>
    ${blockedItems.length ? `<details><summary>${count(blockedItems.length,'question')} can’t be imported</summary>${blockedItems.map(x => `<p class=muted>${esc(x.name)}<br>${x.reason}</p>`).join('')}</details>` : ''}
    ${ready.length ? `<div class=row><input type=search id=fatebookFilter class=grow placeholder="Filter by title" aria-label="Filter questions" autocomplete=off>
      <select id=fatebookAll aria-label="Project for the questions shown"><option value="">Move shown to…</option>${options(projects)}</select></div>
    <div id=fatebookList>${ready.map((x,n) => `<div class="row fatebookRow"><label class="row grow"><input type=checkbox data-n=${n} ${x.twin ? '' : 'checked'}>
      <span class=grow>${esc(x.name)}<br><small>${x.q.history.map(h => h.p+'%').join(' → ')} · ${shortDate(x.q.d)} · ${x.q.result ?? 'Open'}${x.twin ? ' · Same title exists' : ''}</small></span></label>
      <select data-project=${n} aria-label="Project for ${esc(x.name)}">${options(projects, home)}</select></div>`).join('')}</div>
    <label>Tag them all (optional)<input id=fatebookTag value="fatebook" autocomplete=off pattern="[\\p{L}\\d_\\-]*" title="Letters, numbers, dashes and underscores"></label>` : ''}
    <p id=fatebookError role=alert class=error></p>
    <div class="row projectButtons"><button type=button class=plain onclick="$('modal').close()">Cancel</button><button class=primary id=fatebookSave ${ready.length ? '' : 'disabled'}></button></div></form>`)
  const chosen = () => [...document.querySelectorAll('#fatebookList [data-n]:checked')].map(box => Number(box.dataset.n))
  const update = () => {
    const n = ready.length ? chosen().length : 0
    $('fatebookSave').textContent = 'Import '+count(n,'question')
    $('fatebookSave').disabled = !n
  }
  update()
  if ($('fatebookPerson')) $('fatebookPerson').onchange = e => previewFatebook(data, e.target.value)
  if (ready.length) {
    const rows = [...document.querySelectorAll('.fatebookRow')]
    $('fatebookList').onchange = update
    $('fatebookFilter').oninput = e => rows.forEach((row,n) => { row.hidden = !ready[n].name.toLowerCase().includes(e.target.value.toLowerCase()) })
    $('fatebookFilter').onkeydown = e => { if (e.key === 'Enter') e.preventDefault() }
    $('fatebookAll').onchange = e => {
      for (const row of rows) if (!row.hidden) row.querySelector('select').value = e.target.value
      e.target.selectedIndex = 0
    }
  }
  $('fatebookForm').onsubmit = event => {
    event.preventDefault()
    const tag = $('fatebookTag').value.trim()
    const added = chosen().map(n => ({...ready[n].q, k:projects.indexOf($('fatebookList').querySelector('[data-project="'+n+'"]').value),
      tags:[...new Set([...ready[n].q.tags, ...(tag ? [tag] : [])])]}))
    if (added.length) importFatebook(added)
  }
}

function importFatebook(added) {
  if (blocked || desktop && window.prompt('predil.backup','') !== 'saved') {
    $('fatebookError').textContent = blocked ? 'This workspace can’t be saved right now. Reload first.' : 'Couldn’t save a backup, so nothing was imported.'
    return
  }
  qs.push(...added)
  $('modal').close()
  offerUndo('Imported '+added.length+' question'+(added.length === 1 ? '' : 's')+' from Fatebook', () => {
    const current = qs[sel]
    qs.splice(0, qs.length, ...qs.filter(q => !added.includes(q)))
    sel = Math.max(0, qs.indexOf(current))
  })
  page = 1
  filterTo([], [])
}

function sourceLine(q) {
  return q.source ? `<p class=muted>Imported from Fatebook${q.source.score == null ? '' : ' · Original Brier '+q.source.score.toFixed(3)+' on its 0–2 scale'}</p>` : ''
}

function importedToggle() {
  return qs.some(q => q.source) ? `<label class="row importedToggle"><input type=checkbox ${hideImported ? '' : 'checked'} onchange="hideImported=!this.checked;render()">Include Fatebook imports</label>` : ''
}
