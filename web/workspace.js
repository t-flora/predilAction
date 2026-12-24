// The Mac app keeps a separate workspace in Application Support.
const desktop = window.predilDesktop === true
const demo = new URLSearchParams(location.search).has('demo')
const storageKey = 'predilaction:v1:' + location.pathname.replace(/index\.html$/, '')
let previous = null
let blocked = false

function storageWarning(message) {
  blocked = true
  $('warningBar').textContent = message
  $('warningBar').hidden = false
}

function loadWorkspace() {
  $('workspaceName').textContent = demo ? 'Demo' : 'My workspace'
  $('demoBar').hidden = !demo
  if (demo) return
  tasks.length = qs.length = past.length = 0
  try {
    previous = desktop ? window.prompt('predil.read','') : localStorage.getItem(storageKey)
    if (desktop && previous === null) throw new Error('Cannot read workspace')
    if (!previous) return
    const data = JSON.parse(previous)
    if (data.version !== 1) throw new Error('Unsupported data')
    projects.splice(0, projects.length, ...data.projects)
    tasks.push(...data.tasks)
    qs.push(...data.predictions)
    taskSort = [1,2,3,4].includes(data.taskSort) ? data.taskSort : 0
    publicRecord = data.publicRecord ?? null
  } catch {
    storageWarning('Cannot load local data. Changes in this tab will not be saved.')
  }
}

function saveWorkspace() {
  if (demo || blocked) return
  scheduleRecord()
  try {
    const next = JSON.stringify({version: 1, projects, tasks, predictions: qs, ...(taskSort && {taskSort}), ...(publicRecord && {publicRecord})})
    if (next === previous) return
    if (desktop) {
      if (window.prompt('predil.save', next) !== 'saved') throw new Error('Save failed')
      previous = next
      return
    }
    if (localStorage.getItem(storageKey) !== previous) {
      storageWarning('Another tab changed this workspace. Reload to get its changes. Local edits here are unsaved.')
      return
    }
    localStorage.setItem(storageKey, next)
    previous = next
  } catch {
    storageWarning(desktop ? 'Unable to save to this Mac. Export your workspace before quitting.' : 'Browser storage unavailable. Changes in this tab are unsaved. Download a backup from My workspace.')
  }
}

function refreshScores() {
  // Derive relative days and scores from immutable timestamps, including after reload.
  while (past.at(-1)?.events) past.pop()
  for (const q of qs) {
    if (!['Yes', 'No'].includes(q.result) || hideImported && q.source) continue
    past.push({q, k:q.k, tags:q.tags, y:Number(q.result==='Yes'), parts:weightedParts(q),
      end:(Date.parse(q.d)-Date.parse(date(0)))/day, events:true})
  }
}

function exportData() {
  const data = JSON.stringify({version: 1, projects, tasks, predictions: qs, ...(taskSort && {taskSort}), ...(publicRecord && {publicRecord})}, null, 2)
  if (desktop) return window.prompt('predil.export', data)
  download(data, 'predilaction-' + date(0) + '.json')
}

function download(data, name, type = 'application/json') {
  const blob = new Blob([data], {type})
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

function workspaceMenu() {
  updateDraftCount()
  popup(demo ? 'Demo workspace' : 'My workspace', `
    <p class=muted>${demo ? 'Fictional examples reset when you reload. Your personal workspace stays separate.'
      : desktop ? 'Saved locally on this Mac. Your browser workspace is separate.' : 'Saved on this browser and domain only. Download your data before clearing browser storage.'}</p>
    ${edits.size ? '<h2>Unsaved estimates</h2><p class=muted>Open an estimate to finish it before reloading.</p>' : ''}
    ${[...edits].map(([q,p]) => `<button class="draftRow" onclick="showDraft(${qs.indexOf(q)})"><span class=grow>${esc(q.label)}</span>${q.p}% → ${esc(p || '…')}%</button>`).join('')}
    <hr><div class=row>
      ${desktop && !demo ? `<button onclick="$('modal').close();window.prompt('predil.notifications','')">Notifications…</button>` : ''}
      ${demo ? '' : `<button onclick="exportData()">${desktop ? 'Export JSON…' : 'Download JSON'}</button><button onclick="chooseBackup()">Restore from JSON…</button><button onclick="chooseFatebook()">Import from Fatebook…</button><button onclick="recordSetup()">Public record…</button><button onclick="planForAssistant()">Plan for an assistant…</button>`}
      <a class="workspaceLink" href="${demo ? './index.html' : '?demo'}">${demo ? 'My workspace' : 'Try demo'} ↗</a>
    </div>`)
}
