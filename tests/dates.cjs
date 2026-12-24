const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { once } = require('node:events')

// Date expressions in quick add. The clock is Friday, December 18, 2026 unless a case says otherwise.
async function run() {
  const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: {...process.env, PORT:'0'}, stdio:['ignore','pipe','inherit'] })
  let browser
  try {
    const [stdout] = await Promise.race([once(server.stdout,'data'),once(server,'exit').then(() => {throw Error('server failed')})])
    browser = await chromium.launch({channel:'chrome',headless:true})
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror',err => errors.push(err.message))
    page.setDefaultTimeout(3000)
    await page.clock.setFixedTime(new Date('2026-12-18T18:00:00Z'))
    await page.goto(stdout.toString().trim()+'/?demo')
    await page.click('#qMode')
    const read = text => page.evaluate(text => {
      document.getElementById('quick').value = text; preview()
      const x = parse(); return [x.name,x.d,x.error,!!x.view.when]
    },text)

    for (const [text, name, d] of [
      ['Will it ship on the 24th? 70%','Will it ship?','2026-12-24'],
      ['Will it ship on the 24th without bugs?','Will it ship without bugs?','2026-12-24'],
      ['Will it ship by the 5th?','Will it ship?','2027-01-05'],
      ['Will it ship by 24th 5pm?','Will it ship?','2026-12-24'],
      ['Will it ship on the 18th?','Will it ship?','2026-12-18'],
      ['Dinner the 24th at 7pm','Dinner','2026-12-24'],
      ['Dinner the 24th @home','Dinner','2026-12-24'],
      ['Dinner on Thursday the 24th','Dinner','2026-12-24'],
      ['Dinner Thursday, Dec 24','Dinner','2026-12-24'],
      ['Dinner Dec 24th','Dinner','2026-12-24'],
      ['Dinner December 24th, 2027','Dinner','2027-12-24'],
      ['Dinner on the 24th of December','Dinner','2026-12-24'],
      ['Dinner 24 Dec 7pm','Dinner','2026-12-24'],
      ['Dinner 3 Jan 2028','Dinner','2028-01-03'],
      ['Dinner by 5 may','Dinner','2027-05-05'],
      ['Dinner on the 5th of next month','Dinner','2027-01-05'],
      ['Dinner 12/24','Dinner','2026-12-24'],
      ['Dinner by 1/5','Dinner','2027-01-05'],
      ['Dinner 1/5/27','Dinner','2027-01-05'],
      ['Dinner 01/05/2028','Dinner','2028-01-05'],
      ['Will I finish in 3 days?','Will I finish?','2026-12-21'],
      ['Will I finish within two weeks?','Will I finish?','2027-01-01'],
      ['Will I finish a month from now?','Will I finish?','2027-01-18'],
      ['Will I finish by the end of the month?','Will I finish?','2026-12-31'],
      ['Will I finish by end of next month?','Will I finish?','2027-01-31'],
      ['Will I finish by the end of February?','Will I finish?','2027-02-28'],
      ['Will I finish by end of week?','Will I finish?','2026-12-20'],
      ['Will I finish by EOY?','Will I finish?','2026-12-31'],
      ['Call the day after tomorrow','Call','2026-12-20'],
      ['Call this tuesday','Call','2026-12-22'],
      ['Call next friday','Call','2026-12-25'],
      ['Call next monday','Call','2026-12-21'],
      ['Finish chapter 3 dec 28','Finish chapter 3','2026-12-28']
    ]) assert.deepEqual(await read(text),[name,d,'',true],text)

    // Numbers that aren't dates stay in the title and leave today as the deadline.
    for (const text of ['Will she finish 3rd?','Write the 2nd draft','Pass on the 1st try?','Meet on the 24th floor','Be the 1st to finish',
      'Read 1/2 of the book','Support 24/7','Will 24 may be enough?','Will the 1st may be late','Move the 45th box','Finish on the 2nd of three attempts',
      'Win in 3 days of play','Rank 10/10','Focus on the 5 tasks'])
      assert.deepEqual(await read(text),[text,'2026-12-18','',false],text)

    assert.match((await read('Pay feb 30'))[2],/date/)
    assert.match((await read('Pay on 2/30'))[2],/date/)
    // A chip still puts the words back in the title.
    await page.fill('#quick','Will it ship on the 24th?')
    assert.equal(await page.locator('#mirror mark').textContent(),'on the 24th')
    await page.click('[aria-label="Ignore “on the 24th”"]')
    assert.equal(await page.evaluate(() => parse().name),'Will it ship on the 24th?')
    // A repeating task keeps its own "on the 15th".
    await page.click('#taskMode')
    await page.fill('#quick','Pay rent monthly on the 15th')
    assert.deepEqual(await page.evaluate(() => [parse().name,parse().d,parse().repeat.on]),['Pay rent','2027-01-15',15])

    // Short months: the next 31st skips February, and a month after January 31 is its last day.
    await page.clock.setFixedTime(new Date('2027-02-10T18:00:00Z'))
    assert.equal((await read('Pay on the 31st'))[1],'2027-03-31')
    await page.clock.setFixedTime(new Date('2027-01-31T18:00:00Z'))
    assert.equal((await read('Pay in a month'))[1],'2027-02-28')
    assert.match((await read('Pay on the 30th of next month'))[2],/date/)
    await page.clock.setFixedTime(new Date('2026-12-20T18:00:00Z'))
    assert.equal((await read('Pay end of week'))[1],'2026-12-20')
    assert.deepEqual(errors,[])
    console.log('Passed date expression checks')
  } finally {
    await browser?.close()
    server.kill()
  }
}
run().catch(err => {console.error(err);process.exitCode=1})
