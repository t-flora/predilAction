const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { spawn, spawnSync } = require('node:child_process')
const { once } = require('node:events')
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

async function run() {
  const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: {...process.env, PORT:'0'}, stdio:['ignore','pipe','inherit'] })
  const folder = mkdtempSync(join(tmpdir(),'predil-effort-'))
  let browser
  try {
    const base = (await once(server.stdout,'data'))[0].toString().trim() + '/'
    browser = await chromium.launch({channel:'chrome',headless:true})
    const page = await browser.newPage({viewport:{width:1360,height:940}})
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.setDefaultTimeout(3000)
    await page.clock.setFixedTime(new Date('2026-12-18T18:00:00Z')) // Friday noon in Chicago
    const click = selector => page.locator(selector).first().click()
    const add = async text => { await page.fill('#quick',text); await click('#submit') }
    const plan = () => page.evaluate(() => workPlan({projects,tasks,predictions:qs}))
    await page.goto(base)

    // Hours need a ~, so ordinary words about time stay in the title.
    for (const [text,name,hours,error] of [
      ['Draft intro ~3h tomorrow','Draft intro',3,''],
      ['Draft intro ~1.5 hours','Draft intro',1.5,''],
      ['Reply ~45m','Reply',.75,''],
      ['Reply ~30 min @x','Reply',.5,''],
      ['Sleep 8 hours','Sleep 8 hours',null,''],
      ['Run 3h','Run 3h',null,''],
      ['Read ~3 papers','Read ~3 papers',null,''],
      ['Nap ~0h','Nap',0,'Use up to 1000 hours of work.']
    ]) {
      await page.fill('#quick',text)
      assert.deepEqual(await page.evaluate(()=>{const x=parse();return [x.name,x.hours??null,x.error]}),[name,hours,error],text)
      assert.equal(await page.locator('#mirror').textContent(),text)
    }

    // A large prediction due in days needs more of today than a small one due tonight.
    await add('Fix typo today 8pm ~30m')
    await add('Write results tuesday ~4h')
    await add('Buy milk today')
    await click('#qMode')
    await add('Will I reply to Mira by 9pm? 90% ~1h')
    assert.equal(await page.inputValue('#workHours'),'1')
    await click('#commit')
    await add('Will the paper be submitted by tuesday? 60% ~20h')
    await click('#commit')
    await add('Will I skip dessert today? 20%')
    assert.equal(await page.inputValue('#workHours'),'')
    await click('#commit')
    await page.evaluate(()=>{qs[1].links=[1];render()})
    const rows = () => page.locator('.forecasts:not(.resolved) .title').evaluateAll(els=>els.map(el=>el.firstChild.textContent))
    assert.equal((await rows())[0],'Will I reply to Mira?')
    await page.selectOption('[aria-label="Sort predictions"]','Most work a day')
    assert.deepEqual(await rows(),['Will the paper be submitted?','Will I reply to Mira?','Will I skip dessert?'])
    assert.match(await page.locator('.forecasts .meta').first().innerText(),/20 h · 4 h a day/)

    // Linked hours count once toward today: .5 + 4/5 + 1 + 16/5.
    let now = await plan()
    assert.equal(now.suggestedHoursToday,5.5)
    assert.deepEqual(now.items.map(x=>[x.title,x.daysLeft,x.hoursPerDay]),[['Will the paper be submitted?',5,4],['Will I reply to Mira?',1,1],
      ['Write results',5,.8],['Fix typo',1,.5],['Buy milk',1,null],['Will I skip dessert?',1,null]])
    assert.deepEqual(now.items[0].openLinkedTasks,['Write results'])
    // Finishing the linked task takes its hours off the prediction.
    await page.evaluate(()=>complete(1,true))
    now = await plan()
    assert.deepEqual([now.items[0].expectedHours,now.items[0].hoursLeft,now.suggestedHoursToday],[20,16,4.7])
    await page.evaluate(()=>complete(1,false))

    // Edit, undo and clear.
    await page.evaluate(()=>navigate(0))
    await page.selectOption('[aria-label="Sort tasks"]','Most work')
    assert.deepEqual(await page.locator('.task .taskname').allInnerTexts(),['Fix typo','Buy milk','Write results'])
    await click('[data-task="0"] [title="Change expected hours"]')
    await page.fill('#hoursInput','2')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(()=>tasks[0].hours),2)
    await click('#undoBar button')
    assert.equal(await page.evaluate(()=>tasks[0].hours),.5)
    await page.evaluate(()=>{sel=2;navigate(1)})
    await click('#detail button:has-text("Add expected hours")')
    await page.fill('#hoursInput','1001')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(()=>qs[2].hours??null),null)
    await page.fill('#hoursInput','6')
    await page.keyboard.press('Enter')
    await click('#detail button:has-text("6 h")')
    await page.fill('#hoursInput','')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(()=>'hours' in JSON.parse(JSON.stringify(qs[2]))),false)
    // Saving an edit form leaves 20 minutes exact.
    await page.evaluate(()=>{tasks[0].hours=1/3;navigate(0);editTask(0)})
    await page.fill('#taskTitle','Fix typos')
    await click('#editTask .primary')
    assert.deepEqual(await page.evaluate(()=>[tasks[0].name,tasks[0].hours===1/3]),['Fix typos',true])

    // Hours and the sort survive a reload and a restore check. A repeat keeps its hours.
    await page.reload()
    assert.deepEqual(await page.evaluate(()=>[tasks[1].hours,qs[1].hours,taskSort]),[4,20,3])
    assert.deepEqual(await page.evaluate(()=>{
      const text=JSON.stringify({version:1,projects,tasks,predictions:qs,taskSort}),ok=readBackup(text).taskSort
      const bad=JSON.parse(text);bad.predictions[1].hours=-1
      try{readBackup(JSON.stringify(bad))}catch(e){return [ok,/prediction 2/i.test(e.message)]}}),[3,true])
    await page.evaluate(()=>{setMode(0)})
    await add('Water plants daily ~1h')
    await page.evaluate(()=>complete(3,true))
    assert.deepEqual(await page.evaluate(()=>[tasks[4].name,tasks[4].hours]),['Water plants',1])

    // The assistant copy leaves out notes and criteria.
    await page.evaluate(()=>{tasks[0].notes='PrivateNote';qs[0].criteria='PrivateCriteria';render()})
    await click('#account')
    await click('#modal button:has-text("Plan for an assistant")')
    const copied = await page.inputValue('#planText')
    assert.doesNotMatch(copied,/Private/)
    assert.deepEqual(JSON.parse(copied),await plan())
    await click('#modal button:has-text("Copy")')
    assert.equal(await page.innerText('#planStatus'),'Copied')
    await page.setViewportSize({width:375,height:820})
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)

    // The script and its MCP tool read the same file and never change it.
    const file = join(folder,'workspace.json')
    const saved = await page.evaluate(()=>localStorage.getItem(storageKey))
    writeFileSync(file,saved)
    const node = (args,input) => spawnSync(process.execPath,['scripts/plan.mjs',...args],{input,encoding:'utf8'})
    const direct = JSON.parse(node([file]).stdout)
    assert.equal(direct.items.find(x=>x.title==='Write results').expectedHours,4)
    const call = (id,method,params) => JSON.stringify({jsonrpc:'2.0',...(id&&{id}),method,params})
    const replies = node(['--mcp',file],[call(1,'initialize',{protocolVersion:'2025-06-18'}),call(0,'notifications/initialized'),call(2,'tools/list'),
      call(3,'tools/call',{name:'get_work_plan',arguments:{}}),call(4,'nope')].join('\n')+'\n').stdout.trim().split('\n').map(JSON.parse)
    assert.deepEqual(replies.map(r=>r.id),[1,2,3,4])
    assert.equal(replies[1].result.tools[0].name,'get_work_plan')
    assert.deepEqual(JSON.parse(replies[2].result.content[0].text),direct)
    assert.equal(replies[3].error.code,-32601)
    assert.match(node([join(folder,'missing.json')]).stderr,/Can’t read/)
    assert.equal(readFileSync(file,'utf8'),saved)

    await page.setViewportSize({width:1360,height:940})
    await page.goto(base+'?demo')
    await page.evaluate(()=>{sortOrder=4;page=1;sel=0;render()})
    if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/hours.png'})
    await click('#detail button:has-text("a day")')
    if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/edit.png'})
    assert.deepEqual(errors,[])
    console.log('Passed expected hours, work sorting and assistant plan checks')
  } finally {
    await browser?.close()
    server.kill()
    rmSync(folder,{recursive:true,force:true})
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
