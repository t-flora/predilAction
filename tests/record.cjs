const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { once } = require('node:events')

async function run() {
  const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: {...process.env, PORT:'0'}, stdio:['ignore','pipe','inherit'] })
  let browser
  try {
    const [stdout] = await Promise.race([once(server.stdout,'data'),once(server,'exit').then(() => {throw Error('server failed')})])
    const base = stdout.toString().trim() + '/'
    browser = await chromium.launch({channel:'chrome',headless:true})
    const errors = []
    // History charts the odds only once they have changed.
    const odds = await browser.newPage({viewport:{width:1360,height:940}})
    odds.on('pageerror', err => errors.push(err.message))
    odds.setDefaultTimeout(3000)
    await odds.clock.setFixedTime(new Date('2026-12-18T18:00:00Z'))
    await odds.goto(base+'?demo')
    await odds.evaluate(() => { showHistory = true; page = 1; sel = 0; render() })
    assert.equal(await odds.locator('.oddsChart').count(),0)
    await odds.evaluate(() => {
      const at = Date.now()
      qs[0].history = [[40,10],[55,7],[30,4],[72,1]].map(([p,ago]) => ({p,at:at-ago*day}))
      qs[0].p = 72
      render()
    })
    assert.match(await odds.innerText('.oddsChart figcaption'),/72%\s+▲ 32 points since/)
    assert.equal(await odds.getAttribute('.oddsChart .line','d'),'M0 80.0H108.0V62.0H216.0V92.0H324.0V41.6H360')
    await odds.locator('.oddsChart').scrollIntoViewIfNeeded()
    const plot = await odds.locator('.oddsChart svg').boundingBox()
    await odds.mouse.move(plot.x+plot.width*.675,plot.y+30)
    assert.match(await odds.innerText('.oddsChart figcaption'),/30%[\s\S]*CT/)
    if(process.env.CAPTURE)await odds.screenshot({path:process.env.CAPTURE+'/odds-hover.png'})
    await odds.mouse.move(2,2)
    assert.match(await odds.innerText('.oddsChart figcaption'),/72%\s+▲ 32/)
    assert.equal(await odds.locator('.oddsChart .cross').getAttribute('visibility'),'hidden')
    // A closed forecast ends at its deadline, and a change moments ago still draws.
    await odds.evaluate(() => {
      qs[0].end = Date.now()-day/2; qs[0].result = 'Yes'
      qs[1].history.push({p:90,at:Date.now()}); qs[1].p = 90
      render()
    })
    assert.doesNotMatch(await odds.locator('.oddsChart svg').textContent(),/Now/)
    await odds.setViewportSize({width:375,height:820})
    await odds.evaluate(() => pick(1))
    assert.doesNotMatch(await odds.getAttribute('.oddsChart .line','d'),/NaN/)
    assert.equal(await odds.evaluate(() => document.documentElement.scrollWidth),375)
    if(process.env.CAPTURE)await odds.screenshot({path:process.env.CAPTURE+'/odds-phone.png'})
    await odds.close()
    // The public record holds only overall numbers, and stopping removes them.
    const pub = await browser.newPage()
    pub.on('pageerror', err => errors.push(err.message))
    pub.setDefaultTimeout(3000)
    await pub.clock.setFixedTime(new Date('2026-12-18T18:00:00Z'))
    let gist = null, reply = 200
    const calls = []
    const cors = {'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,DELETE'}
    await pub.route('https://api.github.com/gists**', async route => {
      const request = route.request(), method = request.method()
      if (method === 'OPTIONS') return route.fulfill({status:204,headers:cors})
      calls.push(method)
      assert.equal(request.headers().authorization,'Bearer test-token')
      if (reply !== 200) return route.fulfill({status:reply,headers:cors,json:{}})
      if (method === 'DELETE') { gist = null; return route.fulfill({status:204,headers:cors}) }
      const body = request.postDataJSON()
      if (method === 'POST') assert.equal(body.public,false)
      gist = body.files['predilaction-record.json'].content
      return route.fulfill({status:200,headers:cors,json:{id:'abc123',owner:{login:'someone'}}})
    })
    await pub.route('https://gist.githubusercontent.com/**', route => gist
      ? route.fulfill({headers:cors,contentType:'text/plain',body:gist}) : route.fulfill({status:404,headers:cors}))
    await pub.goto(base)
    await pub.evaluate(() => {
      const at = Date.parse('2026-01-01T12:00Z')
      projects.push('SecretProject')
      const k = projects.length-1
      const q = (d,p,result) => ({name:'SecretQuestion',label:'SecretLabel',k,tags:['secrettag'],d,t:'12:00',end:instant(d,'12:00'),p,
        history:[{p,at}],links:[],result,resolvedAt:Date.now(),notes:'SecretNote',criteria:'SecretCriteria'})
      qs.push(q('2026-02-01',50,'Yes'),q('2026-12-01',80,'Yes'),q('2026-12-02',80,'Ambiguous'),{...q('2026-12-03',10),result:undefined})
      const t = (d,p,late) => ({name:'SecretTask',k,tags:['secrettag'],d,t:'12:00',p,done:late!==null,completedAt:late===null?null:instant(d,'12:00')+late*3600000,
        estimate:{p,d,t:'12:00',end:instant(d,'12:00'),at}})
      tasks.push(t('2026-02-01',50,0),t('2026-12-01',100,12),t('2026-12-02',50,null))
      selectedProjects = ['Inbox']
      render()
    })
    await pub.click('#account')
    await pub.click('text=Public record…')
    assert.equal(calls.length,0)
    const cell = (at, on = pub) => on.locator('[data-at="'+at+'"]').innerText()
    assert.equal(await cell('predictions.all.brier'),'0.145')
    assert.equal(await cell('predictions.recent.brier'),'0.040')
    assert.equal(await cell('predictions.all.n'),'2')
    assert.equal(await cell('followThrough.all.n'),'3')
    assert.equal(await cell('followThrough.recent.credit'),'25.0%')
    if(process.env.CAPTURE){await pub.setViewportSize({width:1280,height:1250});await pub.screenshot({path:process.env.CAPTURE+'/guide-1.png'})}
    await pub.fill('#recordName','</script><b>Ana')
    await pub.fill('#recordToken','test-token')
    reply = 401
    await pub.click('#recordSave')
    await pub.waitForFunction(() => /accept the token/.test($('recordError').textContent))
    assert.equal(await pub.evaluate(() => localStorage.getItem(tokenKey)),null)
    reply = 200
    await pub.click('#recordSave')
    await pub.waitForSelector('#recordStop')
    assert.doesNotMatch(gist,/secret/i)
    // The guide links straight to this account's pages.
    await pub.click('.guide summary')
    assert.deepEqual(await pub.locator('.guide a').evaluateAll(links => links.map(a => a.href)),
      ['https://github.com/new?name=predictions&visibility=public','https://github.com/someone/predictions/upload',
        'https://github.com/someone/predictions/settings/pages','https://someone.github.io/predictions/'])
    if(process.env.CAPTURE){await pub.setViewportSize({width:1280,height:1250});await pub.screenshot({path:process.env.CAPTURE+'/guide-2.png'})}
    assert.deepEqual(Object.keys(JSON.parse(gist)),['version','name','date','predictions','followThrough'])
    assert.deepEqual(JSON.parse(gist).followThrough.recent,{n:2,estimate:75,onTime:0,credit:25,brier:0.25})
    assert.equal(await pub.evaluate(() => /test-token/.test(localStorage.getItem(storageKey))),false)
    assert.equal(await pub.evaluate(() => readBackup(localStorage.getItem(storageKey)).publicRecord.gist),'abc123')
    // The saved page has no numbers of its own and treats the feed as text.
    const recordHtml = await pub.evaluate(() => recordPage(recordData(),recordFeed()))
    assert.doesNotMatch(recordHtml,/0\.145|test-token|secret/i)
    const visitor = await browser.newPage()
    visitor.on('pageerror', err => errors.push(err.message))
    await visitor.route('https://gist.githubusercontent.com/**', route => gist
      ? route.fulfill({headers:cors,contentType:'text/plain',body:gist}) : route.fulfill({status:404,headers:cors}))
    await visitor.route('https://record.example/', route => route.fulfill({contentType:'text/html',body:recordHtml}))
    await visitor.goto('https://record.example/')
    await visitor.waitForFunction(() => /As of December 18, 2026/.test(document.getElementById('status').textContent))
    assert.equal(await cell('predictions.all.brier',visitor),'0.145')
    assert.equal(await visitor.locator('h1 b').count(),0)
    if(process.env.CAPTURE){await visitor.screenshot({path:process.env.CAPTURE+'/record-page.png'});await pub.screenshot({path:process.env.CAPTURE+'/record-setup.png'})}
    // A new result publishes by itself. A rejected token is reported and not retried.
    await pub.keyboard.press('Escape')
    await pub.evaluate(() => { qs[3].result = 'No'; saveWorkspace(); scheduleRecord(0) })
    await pub.waitForFunction(() => JSON.parse(publicRecord.sent).predictions.all.n === 3)
    assert.equal(JSON.parse(gist).predictions.all.n,3)
    reply = 401
    await pub.evaluate(() => { qs[2].result = 'No'; saveWorkspace(); scheduleRecord(0) })
    await pub.waitForSelector('#warningBar:not([hidden])')
    assert.match(await pub.innerText('#warningBar'),/stopped updating/)
    reply = 200
    await pub.evaluate(() => recordSetup())
    assert.equal(await pub.isVisible('#recordToken'),true)
    await pub.fill('#recordToken','test-token')
    await pub.click('#recordSave')
    await pub.waitForFunction(() => $('warningBar').hidden && !$('recordToken'))
    assert.equal(calls.at(-1),'PATCH')
    await pub.click('#recordStop')
    assert.notEqual(gist,null)
    await pub.click('#recordStop')
    await pub.waitForSelector('#recordSnapshot')
    assert.equal(gist,null)
    assert.equal(await pub.evaluate(() => localStorage.getItem(tokenKey)),null)
    await visitor.reload()
    await visitor.waitForFunction(() => /isn’t available/.test(document.getElementById('status').textContent))
    assert.equal(await cell('predictions.all.brier',visitor),'—')
    await visitor.close()
    await pub.close()
    // A settled prediction can be resolved early. The odds count until then and the rest is certain.
    const early = await browser.newPage({viewport:{width:1360,height:940}})
    early.on('pageerror', err => errors.push(err.message))
    early.setDefaultTimeout(3000)
    await early.clock.setFixedTime(new Date('2026-12-18T18:00:00Z'))
    await early.goto(base)
    await early.evaluate(() => {
      const at = Date.now(), end = instant('2026-12-22','12:00')
      for (const name of ['Alpha','Bravo','Charlie']) qs.push({name,label:name,k:0,d:'2026-12-22',t:'12:00',end,p:60,tags:[],links:[],history:[{p:60,at}]})
      page = 1; sel = 0; render()
    })
    await early.clock.setFixedTime(new Date('2026-12-19T18:00:00Z'))
    await early.click('#detail button:has-text("Resolve…")')
    assert.match(await early.innerText('#modal'),/Already decided[\s\S]*counts as certain/)
    await early.click('#modal button:text-is("Yes")')
    assert.match(await early.innerText('#detail'),/Resolved early[\s\S]*Forecast closed/)
    assert.equal(await early.isDisabled('#oddsInput'),true)
    // One day of four at 60%, then certain: .25 × .16.
    assert.deepEqual(await early.evaluate(() => [weightedParts(qs[0]),Number(predictionBrier(past).toFixed(4)),recordData().predictions.all]),
      [[[.6,.25],[1,.75,true]],.04,{n:1,brier:.04}])
    await early.evaluate(() => { record(qs[0],99,Date.now()); navigate(2) })
    assert.equal(await early.evaluate(() => qs[0].p),60)
    // Calibration shows only the odds that were really held.
    assert.equal(await early.locator('.bin').count(),1)
    assert.match(await early.getAttribute('.bin','aria-label'),/^60% predicted/)
    await early.click('.bin')
    assert.match(await early.innerText('#binQuestions'),/60% for 25% of the time[\s\S]*0\.040/)
    await early.click('#undoBar button:has-text("Undo")')
    assert.deepEqual(await early.evaluate(() => [Object.keys(qs[0]).filter(k => ['result','resolvedAt','early'].includes(k)),past.length]),[[],0])
    // No and Ambiguous work too, a late result is not early, and backups check the new field.
    await early.evaluate(() => { resolveQ('No',0); resolveQ('Ambiguous',1) })
    assert.deepEqual(await early.evaluate(() => [Number(predictionBrier(past).toFixed(4)),past.length]),[.09,1])
    await early.clock.setFixedTime(new Date('2026-12-22T19:00:00Z'))
    assert.deepEqual(await early.evaluate(() => {
      resolveQ('Yes',2)
      const text = JSON.stringify({version:1,projects,tasks,predictions:qs}), bad = JSON.parse(text)
      readBackup(text)
      bad.predictions[0].resolvedAt = bad.predictions[0].end
      let refused = false
      try { readBackup(JSON.stringify(bad)) } catch { refused = true }
      return [weightedParts(qs[2]),qs[2].early ?? null,refused]
    }),[[[.6,1]],null,true])
    await early.reload()
    assert.equal(await early.evaluate(() => Number(predictionBrier(past).toFixed(4))),.125)
    if (process.env.CAPTURE) {
      await early.goto(base+'?demo')
      await early.evaluate(() => { page = 1; sel = 0; render(); resolvePreview() })
      await early.screenshot({path:process.env.CAPTURE+'/early.png'})
    }
    assert.deepEqual(errors,[])
    console.log('Passed odds chart, public record and early result checks')
  } finally {
    await browser?.close()
    server.kill()
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
