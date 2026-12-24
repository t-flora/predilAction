// Priorities, manual order, steps and notes. None of these affect odds or scores.
let taskSort = 0 // 0 time, 1 priority, 2 manual, 3 most work, 4 most work a day. Saved with the workspace.
const expanded = new Set() // Task objects, so a deleted slot never opens another task.

const byTime = (a,b) => (a.d+a.t).localeCompare(b.d+b.t)
// Tasks without a place in the manual order follow the placed ones, by time.
const taskOrder = (a,b) => taskSort > 2 ? workOrder(taskSort === 4)(a,b) || byTime(a,b)
  : taskSort === 1 ? (a.pri ?? 4) - (b.pri ?? 4) || byTime(a,b)
  : taskSort === 2 ? (a.rank ?? 1e9) - (b.rank ?? 1e9) || byTime(a,b) : byTime(a,b)

function taskSortMenu() {
  return `<select class=sort aria-label="Sort tasks" onchange="taskSort=this.selectedIndex;render()">${['By time','By priority','Manual','Most work','Most work a day'].map((s,i) => `<option ${taskSort === i ? 'selected' : ''}>${s}</option>`).join('')}</select>`
}

function grip(t, i) {
  return taskSort === 2 && !t.done ? `<button class="plain mini grip" data-grip=${i} title="Drag, or press ↑ or ↓" aria-label="Move ${esc(t.name)}. Press up or down arrow."
    onpointerdown="dragTask(event,${i})" onkeydown="nudgeTask(event,${i})">⠿</button>` : ''
}

// Filters can hide part of a group. Place the task beside its visible neighbour within the whole group.
function commitOrder(i, section) {
  const ids = [...section.querySelectorAll('.task')].map(row => Number(row.dataset.task)).filter(n => !tasks[n].done)
  const at = ids.indexOf(i), t = tasks[i], isDue = x => x.d <= date(0)
  const group = tasks.filter(x => !x.deleted && !x.done && x !== t && isDue(x) === isDue(t)).sort(taskOrder)
  const next = group.indexOf(tasks[ids[at+1]]), before = group.indexOf(tasks[ids[at-1]])
  group.splice(next >= 0 ? next : before + 1, 0, t)
  group.forEach((x,n) => { x.rank = n })
  render()
}

function dragTask(event, i) {
  if (event.button) return
  event.preventDefault()
  const handle = event.currentTarget, row = handle.closest('.task'), section = row.closest('section')
  let moved = false
  handle.focus({preventScroll:true})
  handle.setPointerCapture(event.pointerId)
  row.classList.add('dragging')
  handle.onpointermove = e => {
    if (e.clientY < 60) scrollBy(0,-14)
    else if (e.clientY > innerHeight - 60) scrollBy(0,14)
    for (const other of section.querySelectorAll('.task')) {
      if (other === row) continue
      const box = other.getBoundingClientRect()
      if (e.clientY < box.top || e.clientY > box.bottom) continue
      const after = e.clientY > box.top + box.height / 2
      const place = after ? other.nextElementSibling : other
      if (place !== row && place !== row.nextElementSibling) {
        section.insertBefore(row, place)
        moved = true
        // Moving a node in the document releases its capture.
        if (!handle.hasPointerCapture(e.pointerId)) handle.setPointerCapture(e.pointerId)
      }
      break
    }
  }
  const end = () => {
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    handle.onpointermove = null
    row.classList.remove('dragging')
    if (moved && row.isConnected) commitOrder(i, section)
  }
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
}

function nudgeTask(event, i) {
  const down = event.key === 'ArrowDown'
  if (!down && event.key !== 'ArrowUp') return
  event.preventDefault()
  const row = event.currentTarget.closest('.task'), section = row.closest('section')
  const other = down ? row.nextElementSibling : row.previousElementSibling
  if (!other?.matches('.task')) return
  section.insertBefore(row, down ? other.nextElementSibling : other)
  commitOrder(i, section)
  document.querySelector('[data-grip="'+i+'"]')?.focus()
}

// Redraw one row, so finished tasks elsewhere in the list keep their places.
function refreshRow(i) {
  document.querySelectorAll('.task[data-task="'+i+'"]').forEach(row => { row.outerHTML = task(tasks[i], i) })
  saveWorkspace()
}

// An icon until there is something to show, so plain tasks stay compact.
function detailsIcon(t, i) {
  return t.steps?.length || t.notes ? '' : `<button class="plain mini" id="details${i}" title="Steps & notes" aria-label="Steps and notes for ${esc(t.name)}" aria-expanded=${expanded.has(t)} onclick="toggleDetails(${i})">${icon('list')}</button>`
}

function detailsButton(t, i) {
  if (!t.steps?.length && !t.notes) return ''
  const n = t.steps?.length ?? 0
  const label = [n && t.steps.filter(s => s.done).length+' of '+n+' steps', t.notes && 'Notes'].filter(Boolean).join(' · ')
  return `<button class="plain link mini" id="details${i}" aria-expanded=${expanded.has(t)} onclick="toggleDetails(${i})">${expanded.has(t) ? '▾' : '▸'} ${label}</button>`
}

function toggleDetails(i) {
  const t = tasks[i]
  if (!expanded.delete(t)) expanded.add(t)
  refreshRow(i)
  $(expanded.has(t) && !t.steps?.length ? 'newStep'+i : 'details'+i)?.focus({preventScroll:true})
}

function taskDetails(t, i) {
  if (!expanded.has(t)) return ''
  return `<div class=details>${(t.steps ?? []).map((s,n) => `<div class=step><input type=checkbox id="step${i}-${n}" aria-label="Complete step ${esc(s.name)}" ${s.done ? 'checked' : ''} onchange="checkStep(${i},${n},this.checked)">
      <input class="stepName ${s.done ? 'done' : ''}" aria-label="Step ${n+1}" value="${esc(s.name)}" onchange="renameStep(${i},${n},this.value)" onkeydown="if(event.key==='Enter')this.blur()">
      <button class="plain mini" aria-label="Delete step ${esc(s.name)}" onclick="removeStep(${i},${n})">✕</button></div>`).join('')}
    <form class=step onsubmit="event.preventDefault();addStep(${i})"><span aria-hidden=true>＋</span><input class=stepName id="newStep${i}" aria-label="New step for ${esc(t.name)}" placeholder="Add a step" autocomplete=off></form>
    <textarea rows=2 aria-label="Notes for ${esc(t.name)}" placeholder="Notes" oninput="writeNotes(${i},this.value)" onblur="flushNotes()">${esc(t.notes ?? '')}</textarea></div>`
}

function addStep(i) {
  const name = $('newStep'+i).value.trim()
  if (!name) return
  tasks[i].steps = [...(tasks[i].steps ?? []), {name, done:false}]
  refreshRow(i)
  $('newStep'+i).focus({preventScroll:true})
}

function checkStep(i, n, done) {
  tasks[i].steps = tasks[i].steps.map((s,m) => m === n ? {...s, done} : s)
  refreshRow(i)
  $('step'+i+'-'+n)?.focus({preventScroll:true})
}

function renameStep(i, n, value) {
  const name = value.trim()
  if (!name) return removeStep(i, n)
  tasks[i].steps = tasks[i].steps.map((s,m) => m === n ? {...s, name} : s)
  saveWorkspace() // Leave the row alone, so moving to the next field keeps focus.
}

function removeStep(i, n) {
  const t = tasks[i], before = t.steps
  const left = before.filter((_,m) => m !== n)
  if (left.length) t.steps = left
  else delete t.steps
  offerUndo('Deleted step “'+before[n].name+'”', () => { t.steps = before })
  refreshRow(i)
}

let notesTimer
function writeNotes(i, value) {
  if (value.trim()) tasks[i].notes = value
  else delete tasks[i].notes
  clearTimeout(notesTimer)
  notesTimer = setTimeout(flushNotes, 500)
}
function flushNotes() {
  clearTimeout(notesTimer)
  saveWorkspace()
}

// What a repeating task hands to its next occurrence.
function carried(t) {
  return {...(t.pri && {pri:t.pri}), ...(t.rank != null && {rank:t.rank}), ...(t.hours != null && {hours:t.hours}), ...(t.notes && {notes:t.notes}),
    ...(t.steps && {steps:t.steps.map(s => ({name:s.name, done:false}))})}
}
