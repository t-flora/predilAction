// Only one checkoff owns the floating review. Drafts belong to forecasts,
// so two tasks that share a forecast can never submit conflicting drafts.
let activeReview = null
let minimized = false
let reviewWhy = ''
const edits = new Map()

function linkedOpen(taskId) {
  return qs.filter(q => q.links.includes(taskId) && q.end > Date.now() && !q.result)
}

function complete(i, done, checkbox) {
  const task = tasks[i]
  task.done = done
  task.completedAt = done ? Date.now() : null
  delete task.lastRun
  if (done) addNext(i)
  const tookBack = !done && removeNext(i)
  if (done) {
    activeReview = linkedOpen(i).length ? i : null
    minimized = false
    reviewWhy = ''
    const rect = checkbox?.getBoundingClientRect()
    const dock = $('reviewDock')
    dock.classList.toggle('left', Boolean(rect && rect.left > innerWidth / 2))
    dock.classList.toggle('above', Boolean(rect && rect.top > innerHeight / 2))
  } else if (activeReview === i) {
    activeReview = null
  }

  // Leave the task list, its focus, and the viewport in place.
  document.querySelectorAll('[data-task-check]').forEach(input => {
    if (Number(input.dataset.taskCheck) === i) {
      input.checked = done
      input.closest('.task, .choice').querySelector('.taskname').classList.toggle('done', done)
    }
  })
  document.querySelectorAll('[data-task-count]').forEach(el => {
    const rows = [...el.closest('section').querySelectorAll('[data-task-check]')]
    const earlier = Number(el.dataset.taskCount)
    el.textContent = rows.filter(x => x.checked).length + earlier + ' of ' + (rows.length + earlier) + ' done'
  })
  if ($('supportProgress')) $('supportProgress').innerHTML = progress(qs[sel])
  if ($('laneBoard')) {
    const scroller = document.querySelector('.calendar')
    const x = scroller.scrollLeft
    $('laneBoard').outerHTML = drawTimeline(qs.filter(match).sort(order))
    document.querySelector('.calendar').scrollLeft = x
  }
  // A finished task stays put until the next redraw. Reopening one returns it to the open list at once.
  if (tookBack || !done && document.querySelector('.completed [data-task-check="'+i+'"]')) return render()
  renderReview()
  saveWorkspace()
  if (done && task.estimate && task.completedAt > task.estimate.end) askFinish(i)
}

function progress(q) {
  const n = q.links.length
  const done = q.links.filter(i => tasks[i].done).length
  if (!n) return '<p class=muted>Which steps could change this forecast? Choose existing work or add a next step.</p>'
  const suffix = q.result || Date.now() >= q.end ? 'Forecast closed' : 'Check off a task to review your odds.'
  return `<p class=muted>${done} of ${n} done · ${suffix}</p>
    <div class=track><i style="width:${100 * done / n}%"></i></div>`
}

function editReview(el) {
  const q = qs[el.dataset.q]
  if (el.valueAsNumber === q.p) edits.delete(q)
  else edits.set(q, el.value)
  updateDraftCount()
}

function updateDraftCount() {
  for (const q of edits.keys()) if (q.result || q.end <= Date.now()) edits.delete(q)
  $('draftCount').textContent = edits.size ? ' · ' + edits.size + ' draft' + (edits.size === 1 ? '' : 's') : ''
}

function showDraft(j) {
  $('modal').close()
  page = 1
  activeReview = null
  pick(j)
  $('oddsInput').value = edits.get(qs[j])
  if ($('oddsInput').validity.valid) $('slider').value = $('oddsInput').value
  $('oddsInput').focus()
}

function closeReview(keepOdds = false) {
  if (keepOdds) for (const q of linkedOpen(activeReview)) edits.delete(q)
  activeReview = null
  renderReview()
}

function renderReview() {
  updateDraftCount()
  const dock = $('reviewDock')
  const affected = activeReview === null ? [] : linkedOpen(activeReview)
  if (!affected.length) activeReview = null
  dock.hidden = activeReview === null || page === 2
  if (dock.hidden) {
    dock.replaceChildren()
    return
  }
  const title = esc(tasks[activeReview].name)
  if (minimized) {
    dock.innerHTML = `<button class="primary reopen" onclick="minimized=false;renderReview()">✓ Review odds · ${affected.length} ↑</button>`
    return
  }
  dock.innerHTML = `<form id="reviewOdds" aria-labelledby="reviewTitle" onsubmit="event.preventDefault();saveReview()">
    <div class="reviewHead">
      <div class=row><span class="kicker grow">✓ Task complete</span>
        <button type=button class=plain aria-label="Minimize review" onclick="minimized=true;renderReview()">−</button>
        <button type=button class=plain aria-label="Close review" onclick="closeReview()">✕</button>
      </div>
      <h2 id="reviewTitle">Did this change your odds?</h2>
      <div class="muted reviewTask" title="${title}">${title}</div>
    </div>
    <div class="reviewFields">${affected.map(q => {
      const j = qs.indexOf(q)
      return `<label class=estimate>
        <i class=dot style="--accent:${color(j)}"></i>
        <span>${esc(q.name)}</span>
        <small>${q.p}% →</small>
        <span class=editPercent><input required type=number min=0 max=100
          aria-label="New odds for ${esc(q.label)}" data-q="${j}"
          oninput="editReview(this)" value="${esc(edits.get(q) ?? q.p)}">%</span>
      </label>`
    }).join('')}<input class=why aria-label="Reason for the change" placeholder="Why? (optional)" value="${esc(reviewWhy)}" oninput="reviewWhy=this.value"></div>
    <div class="reviewActions row">
      <button type=button class=plain onclick="closeReview(true)">Keep odds</button>
      <button class=primary>Save estimates</button>
    </div>
  </form>`
}

function saveReview() {
  const now = Date.now()
  for (const el of $('reviewOdds').querySelectorAll('[data-q]')) {
    const q = qs[el.dataset.q]
    if (q.links.includes(activeReview)) record(q, el.valueAsNumber, now, reviewWhy)
    edits.delete(q)
  }
  activeReview = null
  render()
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('modal').open && !$('reviewDock').hidden) closeReview()
})
