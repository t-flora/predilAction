// Restoring replaces the whole workspace. Check every field first, because other code trusts saved records.
function readBackup(text) {
  let data
  try { data = JSON.parse(text) } catch { throw new Error('This file isn’t valid JSON.') }
  if (data?.version !== 1 || ![data.projects,data.tasks,data.predictions].every(Array.isArray))
    throw new Error('This isn’t a PredilAction export.')
  const need = (ok, what) => { if (!ok) throw new Error(what+' isn’t valid, so nothing was restored.') }
  const text_ = x => typeof x === 'string'
  const odds = p => Number.isInteger(p) && p >= 0 && p <= 100
  const index = (i, list) => Number.isInteger(i) && i >= 0 && i < list.length
  const optional = (x, ok) => x == null || ok(x)
  const due = x => text_(x.d) && /^\d{4}-\d\d-\d\d$/.test(x.d) && validDay(x.d) && text_(x.t) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.t)
  const labels = x => Array.isArray(x) && x.every(t => text_(t) && /^[\p{L}\d_-]+$/u.test(t))
  const {projects:names, tasks:work, predictions, taskSort:sort} = data
  need(names.every(n => text_(n) && n.trim()) && names.includes('Inbox') && new Set(names).size === names.length, 'The project list')
  work.forEach((t,i) => {
    const what = 'Task '+(i+1)
    need(t && text_(t.name) && (t.name || t.deleted) && index(t.k,names) && due(t) && labels(t.tags), what)
    need(optional(t.p,odds) && optional(t.done,x=>typeof x==='boolean') && optional(t.completedAt,Number.isFinite), what)
    need(optional(t.pri,p=>[1,2,3].includes(p)) && optional(t.rank,Number.isFinite) && optional(t.notes,text_) && optional(t.hours,validHours), what)
    need(optional(t.steps,list=>Array.isArray(list) && list.every(s=>s && text_(s.name) && typeof s.done==='boolean')), 'The steps for task '+(i+1))
    need(optional(t.usual,odds) && optional(t.next,n=>index(n,work) && n!==i) && optional(t.nextDue,validDay), what)
    need(optional(t.repeat,r=>text_(r.from) && validDay(r.from) && Number.isInteger(r.n) && r.n>=1 && r.n<=99 && (r.unit==='day'
      || r.unit==='month' && Number.isInteger(r.on) && r.on>=1 && r.on<=31
      || r.unit==='year' && Number.isInteger(r.month) && r.month>=1 && r.month<=12 && Number.isInteger(r.on) && r.on>=1 && r.on<=31
      || r.unit==='week' && Array.isArray(r.days) && r.days.length && r.days.every(d=>Number.isInteger(d) && d>=0 && d<=6))), 'The repeat for task '+(i+1))
    need(optional(t.estimate,e=>odds(e.p) && due(e) && Number.isFinite(e.end) && Number.isFinite(e.at)), 'The estimate for task '+(i+1))
  })
  predictions.forEach((q,i) => {
    const what = 'Prediction '+(i+1)
    need(q && text_(q.name) && q.name && text_(q.label) && index(q.k,names) && due(q) && labels(q.tags) && odds(q.p) && Number.isFinite(q.end), what)
    need(Array.isArray(q.links) && q.links.every(n=>index(n,work) && !work[n].deleted), 'A task link in prediction '+(i+1))
    need(Array.isArray(q.history) && q.history.length && q.history.every((h,n)=>h && odds(h.p) && Number.isFinite(h.at) && h.at < q.end
      && (!n || h.at >= q.history[n-1].at) && optional(h.why,text_)), 'The history of prediction '+(i+1))
    need(optional(q.result,r=>['Yes','No','Ambiguous'].includes(r)) && (!q.result || Number.isFinite(q.resolvedAt))
      && optional(q.early,e=>e===true && !!q.result && q.resolvedAt < q.end && q.resolvedAt >= q.history.at(-1).at), 'The result of prediction '+(i+1))
    need(optional(q.criteria,text_) && optional(q.criteriaAt,Number.isFinite) && optional(q.notes,text_) && optional(q.hours,validHours)
      && optional(q.source,s=>s.site==='fatebook' && text_(s.id) && optional(s.score,Number.isFinite)), what)
  })
  const shared = data.publicRecord
  need(optional(shared,r=>typeof r==='object' && optional(r.name,x=>text_(x) && x.length<=60) && (r.gist == null
    || /^[0-9a-f]+$/.test(r.gist) && /^[\w-]+$/.test(r.owner) && text_(r.sent) && Number.isFinite(r.at))), 'The public record')
  return {version:1, projects:names, tasks:work, predictions, ...([1,2,3,4].includes(sort) && {taskSort:sort}), ...(shared && {publicRecord:shared})}
}

function chooseBackup() {
  const input = $('restoreFile')
  input.value = ''
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    try { confirmRestore(readBackup(await file.text()), file.name) }
    catch (error) { popup('Can’t restore this file', `<p role=alert>${esc(error.message)}</p><p class=muted>Your current workspace hasn’t changed.</p>`) }
  }
  input.click()
}

function confirmRestore(data, name) {
  const count = (n, word) => n+' '+word+(n === 1 ? '' : 's')
  const row = (title, {projects,tasks,predictions}) => {
    const live = tasks.filter(t=>!t.deleted)
    return `<div class=offer><b>${title}</b><br>${count(live.length,'task')} (${live.filter(t=>t.done).length} done) · ${count(predictions.length,'prediction')} (${predictions.filter(q=>q.result).length} resolved) · ${count(projects.length,'project')}</div>`
  }
  popup('Replace your workspace?', `<form id=restoreForm><p>${esc(name)}</p>${row('In this file',data)}
    ${blocked ? '' : row('In your workspace now',{projects,tasks,predictions:qs})}
    <p class=muted>This replaces everything in your workspace. ${desktop ? 'A backup of the current version is saved on this Mac first.' : 'A backup of the current version downloads first.'}${edits.size ? ' Unsaved estimates will be lost.' : ''}</p>
    <p id=restoreError role=alert class=error></p>
    <div class="row projectButtons"><button type=button autofocus class=plain onclick="$('modal').close()">Cancel</button><button class=danger>Replace workspace</button></div></form>`)
  $('restoreForm').onsubmit = event => {
    event.preventDefault()
    try { replaceWorkspace(data) }
    catch { $('restoreError').textContent = 'Couldn’t save the backup or the restored data. Nothing was replaced.' }
  }
}

function replaceWorkspace(data) {
  // An older backup shouldn't lose track of numbers that are already public.
  if (publicRecord?.gist) data = {...data, publicRecord}
  const next = JSON.stringify(data)
  if (desktop) {
    if (window.prompt('predil.backup','') !== 'saved' || window.prompt('predil.save',next) !== 'saved') throw new Error('Save failed')
  } else {
    // Back up what is stored, which may be newer than this tab or unreadable by it.
    const current = localStorage.getItem(storageKey)
    if (current) download(current, 'predilaction-before-restore-'+date(0)+'.json')
    localStorage.setItem(storageKey, next)
  }
  blocked = true // This page still holds the old records and must not save them again.
  setTimeout(() => location.reload(), desktop ? 0 : 300)
}
