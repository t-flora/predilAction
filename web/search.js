// Search and shortcuts work only inside the window. None of them completes or deletes anything.
let hits = [], hit = 0
const macKeys = /mac/i.test(navigator.platform)
const searchOpen = () => $('modal').open && $('searchBox')

const commands = () => [
  ['Go to Today', () => navigate(0)], ['Go to Predictions', () => navigate(1)], ['Go to Accuracy', () => navigate(2)],
  ['Add a task', () => startCapture(0)], ['Add a prediction', () => startCapture(1)],
  [showTimeline ? 'Show list' : 'Show timeline', toggleTimeline],
  ['Keyboard shortcuts', shortcutHelp], ['Workspace, export and backup', workspaceMenu],
  ...(demo ? [] : [['Import from Fatebook', chooseFatebook]])
]

function startCapture(kind) {
  if (page === 2) navigate(0)
  if (mode !== kind) setMode(kind)
  $('quick').focus()
  $('quick').scrollIntoView({block:'nearest'})
}

function toggleTimeline() {
  if (page === 2) page = 0
  showTimeline = !showTimeline
  render()
}

// Every word must appear somewhere in the item. Title matches come first, then open items.
function findAll(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return commands().map(([name,run]) => ({kind:'Action', name, run}))
  const found = []
  const add = (kind, name, extra, settled, note, run) => {
    const title = name.toLowerCase(), all = (name+' '+extra.filter(Boolean).join(' ')).toLowerCase()
    if (!words.every(w => all.includes(w))) return
    const inTitle = words.every(w => title.includes(w))
    found.push({kind, name, note, run, score:(inTitle ? 0 : 4) + (settled ? 2 : 0) + (title.startsWith(words[0]) ? 0 : 1)})
  }
  const place = x => [projects[x.k], ...x.tags.map(t => '@'+t)]
  tasks.forEach((t,i) => t.deleted || add('Task', t.name, [...place(t), t.notes, ...(t.steps ?? []).map(s => s.name)], t.done,
    (t.done ? 'Done' : pretty(t.d))+' · '+projects[t.k], () => showTask(i)))
  qs.forEach((q,j) => add('Prediction', q.name, [q.label, ...place(q), q.criteria, q.notes, ...q.history.map(h => h.why)], q.result,
    (q.result ? 'Resolved '+q.result : q.p+'% · '+pretty(q.d))+' · '+projects[q.k], () => showPrediction(j)))
  projects.forEach(name => add('Project', name, [], false, 'Filter', () => filterTo([name], [])))
  tags().forEach(tag => add('Tag', '@'+tag, [], false, 'Filter', () => filterTo([], [tag])))
  commands().forEach(([name,run]) => add('Action', name, [], false, '', run))
  return found.sort((a,b) => a.score - b.score).slice(0, 40)
}

function filterTo(names, labels) {
  selectedProjects = names
  selectedTags = labels
  filterChange()
}

function showTask(i) {
  const t = tasks[i]
  if (!match(t)) filterTo([], [])
  if (t.done) showCompleted = true
  navigate(0)
  const box = document.querySelector('.task [data-task-check="'+i+'"]')
  box?.scrollIntoView({block:'center'})
  box?.focus({preventScroll:true})
  box?.closest('.task').animate([{background:'#d9f1db'}, {background:'transparent'}], 2000)
}

function showPrediction(j) {
  if (qs[j].result) showResolved = true
  page = 1
  pick(j)
}

function openSearch() {
  if (searchOpen()) return $('searchBox').select()
  if ($('modal').open) return // Never replace a form that is being filled in.
  popup('Search', `<input type=search id=searchBox autofocus autocomplete=off spellcheck=false placeholder="Tasks, predictions, projects, tags, actions"
    role=combobox aria-label="Search everything" aria-expanded=true aria-controls=hits oninput="drawHits()" onkeydown="searchKey(event)">
    <div id=hits role=listbox aria-label="Results"></div>`)
  drawHits()
}

function drawHits() {
  hits = findAll($('searchBox').value)
  hit = 0
  $('hits').innerHTML = hits.map((h,n) => `<button type=button class=hit role=option tabindex=-1 id=hit${n} onclick="runHit(${n})">
    <small class=hitKind>${h.kind}</small><span class=grow>${esc(h.name)}</span><small>${esc(h.note ?? '')}</small></button>`).join('') || '<p class=muted>No matches.</p>'
  markHit()
}

function markHit() {
  hits.forEach((_,n) => $('hit'+n).setAttribute('aria-selected', n === hit))
  if (hits.length) $('searchBox').setAttribute('aria-activedescendant', 'hit'+hit)
  else $('searchBox').removeAttribute('aria-activedescendant')
  $('hit'+hit)?.scrollIntoView({block:'nearest'})
}

function searchKey(event) {
  if (event.isComposing) return
  const step = {ArrowDown:1, ArrowUp:-1}[event.key]
  if (step && hits.length) {
    event.preventDefault()
    hit = (hit + step + hits.length) % hits.length
    markHit()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    runHit(hit)
  } else if (event.key === 'Escape') {
    event.preventDefault() // Otherwise the first Escape only clears the field.
    $('modal').close()
  }
}

function runHit(n) {
  const run = hits[n]?.run
  if (!run) return
  $('modal').close()
  run()
}

function shortcutHelp() {
  const command = macKeys ? '⌘' : 'Ctrl+'
  popup('Keyboard shortcuts', `<div class=keys>${[[command+'K or /','Search'],['N','New task'],['P','New prediction'],['1, 2, 3','Today, Predictions, Accuracy'],
    ['T','List or timeline'],['J, K','Next or previous task'],['Space','Check off the selected task'],['E','Edit the selected task'],
    [command+'Z','Undo the latest change'],['?','This list']].map(([k,what]) => `<kbd>${k}</kbd><span>${what}</span>`).join('')}</div>
    <p class=muted>These work only in PredilAction. Single keys are off while you type.</p>`)
}

function moveFocus(step) {
  const boxes = [...document.querySelectorAll('.task [data-task-check]')].filter(b => b.checkVisibility())
  const row = document.activeElement.closest?.('.task')
  const at = boxes.findIndex(b => b.closest('.task') === row)
  const next = boxes[at < 0 ? (step > 0 ? 0 : boxes.length - 1) : Math.max(0, Math.min(boxes.length - 1, at + step))]
  next?.focus({preventScroll:true})
  next?.scrollIntoView({block:'nearest'})
}

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.altKey) return
  const command = macKeys ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  const key = event.key.toLowerCase()
  const typing = event.target.matches?.('input:not([type=checkbox],[type=range]),textarea,select')
  if (command && !event.shiftKey && key === 'k') {
    event.preventDefault()
    return openSearch()
  }
  if (typing || $('modal').open) return
  if (command && !event.shiftKey && key === 'z' && undoAction) {
    event.preventDefault()
    return undo()
  }
  if (event.metaKey || event.ctrlKey || event.repeat && !'jk'.includes(key)) return
  const row = event.target.closest?.('.task')
  const run = {'/':openSearch, '?':shortcutHelp, n:() => startCapture(0), p:() => startCapture(1), t:toggleTimeline,
    1:() => navigate(0), 2:() => navigate(1), 3:() => navigate(2), j:() => moveFocus(1), k:() => moveFocus(-1),
    e:row && (() => editTask(Number(row.dataset.task)))}[key]
  if (!run) return
  event.preventDefault()
  run()
})
