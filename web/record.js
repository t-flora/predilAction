// The public record: overall accuracy numbers that anyone may see. Titles, projects, tags, dates of
// individual items and per-project scores never enter recordData, so they can't be published.
// The numbers live in a secret GitHub gist. A page uploaded once reads them from there.
const recordFile = 'predilaction-record.json'
const tokenKey = storageKey + ':record-token'
const tokenPage = 'https://github.com/settings/tokens/new?scopes=gist&description=PredilAction%20public%20record'
const recordRows = [
  ['Predictions', 'predictions', [['Brier score','brier',3,''], ['Resolved predictions','n',0,'']]],
  ['Follow-through', 'followThrough', [['Average estimate','estimate',1,'%'], ['Finished on time','onTime',1,'%'],
    ['With credit for late finishes','credit',1,'%'], ['Task Brier score','brier',3,''], ['Tasks scored','n',0,'']]]
]
const recordNote = 'Brier scores run from 0 to 1, and lower is better. Always answering 50% scores 0.25. Predictions are weighted by how long each estimate was held. Follow-through compares the first estimate of finishing a task on time with what happened. Results are self-reported.'

let publicRecord = null // {name, gist, owner, sent, at}, saved with the workspace. The token never is.
let recordTimer = 0
let recordProblem = ''
let recordQueue = Promise.resolve()

// The same three calendar months everywhere in Accuracy, as a UTC day.
function recentStart() {
  const today = new Date(date(0)), month = today.getUTCMonth()-3, year = today.getUTCFullYear()
  return Date.UTC(year, month, Math.min(today.getUTCDate(), new Date(Date.UTC(year,month+1,0)).getUTCDate()))
}
const average = (rows, fn) => rows.length ? rows.reduce((sum,x) => sum + fn(x), 0) / rows.length : null
const predictionBrier = rows => average(rows, x => x.parts.reduce((sum,[p,w]) => sum + w*(p-x.y)**2, 0))
const followSummary = rows => ({
  n: rows.length,
  estimate: average(rows, r => r.estimate.p),
  onTime: average(rows, r => Number(r.finished)*100),
  credit: average(rows, r => r.credit*100),
  brier: average(rows, r => r.loss)
})

// Always the whole workspace, whatever filters are on screen.
function recordData() {
  const start = recentStart()
  const answered = qs.filter(q => ['Yes','No'].includes(q.result)).map(q => ({d:q.d, y:Number(q.result==='Yes'), parts:weightedParts(q)}))
  const scored = taskRows().filter(r => r.due && !r.task.deleted)
  const round = summary => Object.fromEntries(Object.entries(summary).map(([key,x]) =>
    [key, x === null ? null : Number(x.toFixed(key === 'brier' ? 3 : 1))]))
  const forecasts = rows => round({n:rows.length, brier:predictionBrier(rows)})
  const follow = rows => round(followSummary(rows))
  return {
    version: 1, name: publicRecord?.name ?? '', date: date(0),
    predictions: {all:forecasts(answered), recent:forecasts(answered.filter(x => Date.parse(x.d) >= start))},
    followThrough: {all:follow(scored), recent:follow(scored.filter(r => Date.parse(r.estimate.d) >= start))}
  }
}

function recordTable(data) {
  const cell = (group, period, [,key,digits,unit]) => {
    const value = data?.[group][period][key]
    return `<td data-at="${group}.${period}.${key}" data-digits=${digits} data-unit="${unit}">${value == null ? '—' : value.toFixed(digits)+unit}</td>`
  }
  return `<table class=record><thead><tr><td></td><th scope=col>All time</th><th scope=col>Last 3 months</th></tr></thead>
    ${recordRows.map(([title,group,rows]) => `<tbody><tr><th colspan=3 scope=rowgroup>${title}</th></tr>
      ${rows.map(row => `<tr><th scope=row>${row[0]}</th>${cell(group,'all',row)}${cell(group,'recent',row)}</tr>`).join('')}</tbody>`).join('')}</table>`
}

// Runs on the published page, so it can't use anything from the app.
function readFeed(feed) {
  const status = document.getElementById('status')
  fetch(feed).then(r => { if (!r.ok) throw Error(r.status); return r.json() }).then(data => {
    if (data.version !== 1) throw Error('version')
    document.querySelectorAll('[data-at]').forEach(cell => {
      const value = cell.dataset.at.split('.').reduce((x,key) => x?.[key], data)
      cell.textContent = Number.isFinite(value) ? value.toFixed(Number(cell.dataset.digits)) + cell.dataset.unit : '—'
    })
    document.getElementById('who').textContent = data.name ? data.name + '’s forecasting record' : 'Forecasting record'
    document.title = document.getElementById('who').textContent
    status.textContent = 'As of ' + new Date(data.date + 'T00:00Z').toLocaleDateString('en-US', {dateStyle:'long',timeZone:'UTC'})
  }).catch(() => { status.textContent = 'This record isn’t available right now.' })
}

// With a feed, the page holds no numbers of its own, so stopping publication really empties it.
function recordPage(data, feed) {
  const title = data.name ? esc(data.name)+'’s forecasting record' : 'Forecasting record'
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
:root{color-scheme:light dark;--ink:#193830;--muted:#586861;--line:#dfe5df;--paper:#f7f8f4}
@media(prefers-color-scheme:dark){:root{--ink:#e3ebe6;--muted:#9cafa6;--line:#33433c;--paper:#141d19}}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:620px;margin:auto;padding:56px 20px}
h1{font:36px/1.2 Georgia,serif;margin:0 0 6px;overflow-wrap:anywhere}
p{color:var(--muted);margin:0}
table{border-collapse:collapse;width:100%;margin:28px 0;font-variant-numeric:tabular-nums}
th{text-align:left;font-weight:400}
td,thead th{text-align:right}
thead th{color:var(--muted);font-size:14px}
th,td{padding:9px 0 9px 12px;border-bottom:1px solid var(--line)}
th:first-child{padding-left:0}
td{font-weight:600}
th[scope=rowgroup]{font-weight:650;padding-top:26px}
.note{font-size:14px}
</style>
</head>
<body>
<main>
<h1 id="who">${title}</h1>
<p id="status" role="status">${feed ? 'Loading…' : 'As of '+new Date(data.date+'T00:00Z').toLocaleDateString('en-US',{dateStyle:'long',timeZone:'UTC'})}</p>
${recordTable(feed ? null : data)}
<p class="note">${recordNote}</p>
</main>
${feed ? `<script>(${readFeed})(${JSON.stringify(feed).replaceAll('<','\\u003c')})</script>` : ''}
</body>
</html>
`
}

const recordFeed = () => publicRecord?.gist
  ? `https://gist.githubusercontent.com/${publicRecord.owner}/${publicRecord.gist}/raw/${recordFile}` : ''

// The Mac app keeps the token in Keychain. A browser has only this site's storage.
function readToken() {
  if (desktop) return window.prompt('predil.token.read','') || ''
  try { return localStorage.getItem(tokenKey) || '' } catch { return '' }
}
function writeToken(token) {
  if (desktop) {
    if (window.prompt('predil.token.save',token) !== 'saved') throw new Error('Couldn’t save the token in Keychain.')
  } else if (token) localStorage.setItem(tokenKey, token)
  else localStorage.removeItem(tokenKey)
}

async function github(token, method, path, body) {
  let response
  try {
    response = await fetch('https://api.github.com/gists'+path, {method, cache:'no-store',
      headers:{Authorization:'Bearer '+token, Accept:'application/vnd.github+json', ...(body && {'Content-Type':'application/json'})},
      ...(body && {body:JSON.stringify(body)})})
  } catch {
    throw Object.assign(new Error('Couldn’t reach GitHub.'), {retry:true})
  }
  if (response.ok || response.status === 404) return response
  if (response.status === 401) throw new Error('GitHub didn’t accept the token. It may have expired.')
  throw Object.assign(new Error('GitHub refused the update ('+response.status+').'), {retry:response.status === 429 || response.status >= 500})
}

// One request at a time, so an older update can never land after a newer one.
function inTurn(job) {
  const result = recordQueue.then(job)
  recordQueue = result.catch(() => {})
  return result
}

const sendRecord = (token, connecting = false) => inTurn(async () => {
  if (blocked || !connecting && !publicRecord?.gist) return
  // Another tab may hold newer records than this one.
  if (!desktop && localStorage.getItem(storageKey) !== previous) throw new Error('Another tab changed this workspace. Reload to publish.')
  token ||= readToken()
  if (!token) throw new Error('There’s no GitHub token on this device.')
  const data = recordData()
  const body = {description:'PredilAction public record', files:{[recordFile]:{content:JSON.stringify(data,null,2)+'\n'}}}
  let response = publicRecord?.gist ? await github(token,'PATCH','/'+publicRecord.gist,body) : null
  // A gist deleted on GitHub comes back only if the user connects again.
  if (connecting && (!response || response.status === 404)) response = await github(token,'POST','',{...body,public:false})
  if (response.status === 404) throw new Error(connecting ? 'This token can’t write gists. Create one with the gist permission.' : 'GitHub can’t find the published record, or the token can’t change it.')
  const gist = await response.json()
  if (connecting) {
    try { writeToken(token) }
    catch (error) {
      if (!publicRecord?.gist) await github(token,'DELETE','/'+gist.id)
      throw error
    }
  }
  publicRecord = {...publicRecord, gist:gist.id, owner:gist.owner.login, sent:JSON.stringify(data), at:Date.now()}
  recordProblem = ''
  saveWorkspace()
})

// Waits longer than Undo stays up, so a mistaken result isn't published.
function scheduleRecord(wait = 15000) {
  if (demo || blocked || !publicRecord?.gist || recordProblem && wait === 15000) return
  clearTimeout(recordTimer)
  if (JSON.stringify(recordData()) === publicRecord.sent) {
    recordProblem = ''
    return
  }
  recordTimer = setTimeout(() => sendRecord().catch(error => {
    recordProblem = error.message
    if (error.retry) return scheduleRecord(600000)
    if (blocked) return
    $('warningBar').textContent = 'Your public record has stopped updating. '+error.message+' Open My workspace → Public record.'
    $('warningBar').hidden = false
  }), wait)
}

function savePage() {
  const html = recordPage(recordData(), recordFeed())
  if (desktop) return window.prompt('predil.exportPage', html)
  download(html, 'index.html', 'text/html')
}

const outside = (url, text) => `<a href="${esc(url)}" target=_blank rel=noopener>${text} ↗</a>`

const tokenSteps = () => `<ol class=steps>
  <li>${outside(tokenPage,'Open GitHub’s token page')} and sign in if it asks. The name is filled in and <b>gist</b> is already ticked. Leave everything else unticked.</li>
  <li>Under <b>Expiration</b>, choose how long it should last. When it runs out, PredilAction will ask you for a new one.</li>
  <li>Scroll down and select <b>Generate token</b>.</li>
  <li>Copy the code that starts with <b>ghp_</b> before you close that page. GitHub won’t show it again.</li>
  <li>Come back here and paste it below.</li></ol>`

// The account name is known once connected, so every link can go straight to the right page.
function pageSteps() {
  const repo = `https://github.com/${publicRecord.owner}/predictions`
  const site = `https://${publicRecord.owner.toLowerCase()}.github.io/predictions/`
  return `<details class=guide><summary>I don’t have a website</summary><p class=muted>GitHub can host the page for free.</p><ol class=steps>
      <li>Select <b>Save page…</b> below. Keep the name <b>index.html</b>.</li>
      <li>${outside('https://github.com/new?name=predictions&visibility=public','Create a repository')}, which is a folder on GitHub. Keep the name <b>predictions</b> and leave it <b>Public</b>, then select <b>Create repository</b>.</li>
      <li>${outside(repo+'/upload','Open its upload page')}, drag in <b>index.html</b> and select the green button at the bottom.</li>
      <li>${outside(repo+'/settings/pages','Open its Pages settings')}. Under <b>Branch</b>, change <b>None</b> to <b>main</b>, then select <b>Save</b>.</li>
      <li>Wait a few minutes, then open ${outside(site,esc(site.slice(8)))}. That’s the address to share.</li></ol></details>
    <details class=guide><summary>I already have a website</summary><ol class=steps>
      <li>Select <b>Save page…</b> below.</li>
      <li>In your site’s files, make a folder called <b>predictions</b> and put <b>index.html</b> in it. If your site is built with a tool such as Astro, Next.js or Vite, put the folder inside <b>public</b>. For Hugo, use <b>static</b>.</li>
      <li>Publish your site as you normally do, then open <b>your-site.com/predictions/</b>.</li></ol></details>
    <details class=guide><summary>I want to design my own page</summary>
      <p class=muted>Have your page load this address. It returns the numbers as JSON and works from any website.</p>
      <label>Data address<input readonly id=recordAddress value="${esc(recordFeed())}" onfocus="this.select()"></label></details>`
}

function recordSetup() {
  const connected = Boolean(publicRecord?.gist)
  const updated = connected ? 'Last updated '+stamp(publicRecord.at) : ''
  popup('Public record', `<form id=recordForm>
    <p class=muted>Only these numbers become public. Your predictions, tasks, projects and tags stay private.</p>
    ${recordTable(recordData())}
    <label>Name on the page (optional)<input id=recordName maxlength=60 value="${esc(publicRecord?.name ?? '')}"></label>
    ${connected ? `<p id=recordStatus role=status>${esc(recordProblem || updated)}</p>
      ${recordProblem ? '' : `<h2>Step 2 of 2 · Put the page online</h2>
      <p class=muted>You only do this once. The page loads your latest numbers by itself, and PredilAction updates them while it’s open.</p>
      ${pageSteps()}`}
      ${recordProblem ? `<h2>Reconnect GitHub</h2><p class=muted>If the token expired or was deleted, make a new one. Your page stays where it is.</p>${tokenSteps()}
        <label>New GitHub token<input id=recordToken type=password autocomplete=off placeholder="ghp_…"></label>` : ''}
      <p id=recordError role=alert class=error></p>
      <div class="row projectButtons"><button type=button class="plain dangerText" id=recordStop>Stop publishing</button>
        <button id=recordSave>Update now</button><button type=button class=primary onclick="savePage()">Save page…</button></div>`
    : `<h2>Step 1 of 2 · Connect GitHub</h2>
      <p class=muted>GitHub stores the numbers, so your page can show the latest ones. It’s free. You’ll need an account: ${outside('https://github.com/signup','create one')} if you don’t have one.</p>
      ${tokenSteps()}
      <label>GitHub token<input id=recordToken type=password autocomplete=off required placeholder="ghp_…"></label>
      <p class=muted>A token is a password that lets PredilAction save this one kind of file, called a gist. It’s kept ${desktop ? 'in this Mac’s Keychain' : 'in this browser’s storage for this site'} and left out of exports. The gist is unlisted, but anyone with its address can read it.</p>
      <p id=recordError role=alert class=error></p>
      <div class="row projectButtons"><button type=button class=plain id=recordSnapshot>Save today’s numbers as a page</button><button id=recordSave class=primary>Connect & publish</button></div>`}
    </form>`)
  const setName = () => {
    const name = $('recordName').value.trim()
    if (name !== (publicRecord?.name ?? '')) publicRecord = {...publicRecord, name}
  }
  const run = async job => {
    $('recordForm').querySelectorAll('button').forEach(b => b.disabled = true)
    const form = $('recordForm')
    try {
      await job()
      $('warningBar').hidden = !blocked
      if (form.isConnected && $('modal').open) recordSetup()
    } catch (error) {
      if (!form.isConnected) return
      $('recordError').textContent = error.message
      form.querySelectorAll('button').forEach(b => b.disabled = false)
    }
  }
  $('recordForm').onsubmit = event => {
    event.preventDefault()
    const token = $('recordToken')?.value.trim()
    setName()
    run(() => sendRecord(token, Boolean(token)))
  }
  if (!connected) $('recordSnapshot').onclick = () => { setName(); saveWorkspace(); savePage() }
  else $('recordStop').onclick = event => {
    const button = event.currentTarget
    if (!button.dataset.sure) {
      button.dataset.sure = 'yes'
      button.textContent = 'Delete the public numbers?'
      return
    }
    run(() => inTurn(async () => {
      clearTimeout(recordTimer)
      const token = readToken()
      if (!token) throw new Error('There’s no GitHub token on this device. Delete the gist on GitHub instead.')
      const gone = await github(token,'DELETE','/'+publicRecord.gist)
      // GitHub answers 404 both for a gist that's gone and for one this token can't delete.
      if (gone.status === 404 && (await github(token,'GET','/'+publicRecord.gist)).ok)
        throw new Error('This token can’t delete the gist. Delete it on GitHub instead.')
      writeToken('')
      publicRecord = publicRecord.name ? {name:publicRecord.name} : null
      recordProblem = ''
      saveWorkspace()
    }))
  }
}
