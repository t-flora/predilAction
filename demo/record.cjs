// Renders docs/demo.mp4 with fictional data. Run `npm run demo` on a Mac with Google Chrome installed.
// The page is shot one frame at a time, so the video never depends on how fast this machine is.
const { chromium } = require('playwright-core')
const { spawn, execFileSync } = require('node:child_process')
const { once } = require('node:events')
const { copyFileSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

const fps = 30, root = join(__dirname, '..')

async function run() {
  const folder = mkdtempSync(join(tmpdir(), 'predil-demo-'))
  const server = spawn(process.execPath, ['scripts/serve.mjs'], {cwd:root, env:{...process.env, PORT:'0'}, stdio:['ignore','pipe','inherit']})
  let browser
  try {
    const base = (await once(server.stdout, 'data'))[0].toString().trim() + '/'
    browser = await chromium.launch({channel:'chrome'})
    const page = await browser.newPage({viewport:{width:1280,height:720}, deviceScaleFactor:1.5})
    page.setDefaultTimeout(5000)
    page.on('pageerror', err => { throw err })
    await page.route('**/stage.html', route => route.fulfill({path:join(__dirname, 'stage.html')}))
    await page.clock.setFixedTime(new Date('2027-01-12T16:00:00Z'))
    await page.goto(base + 'stage.html')

    const frames = []
    const hold = async seconds => {
      const path = join(folder, frames.length + '.jpg')
      await page.screenshot({path, type:'jpeg', quality:95})
      frames.push(Math.max(1, Math.round(seconds * fps)) + ' ' + path)
    }
    const show = (id, visible) => page.evaluate(([id, visible]) => { document.getElementById(id).toggleAttribute('hidden', !visible) }, [id, visible])
    const caption = text => page.evaluate(text => { document.getElementById('caption').textContent = text }, text)
    const card = async (title, text, seconds) => {
      await page.evaluate(([title, text]) => {
        document.querySelector('#card h1').textContent = title
        document.querySelector('#card p').textContent = text
      }, [title, text])
      await show('card', true)
      await hold(seconds)
      await show('card', false)
    }

    // The camera zooms the app inside its window. x and y are the app point at the top left.
    let camera = {x:0, y:0, z:1}, pointer = {x:900, y:560}
    const place = () => page.evaluate(([c, p]) => {
      document.querySelector('iframe').style.transform = `scale(${c.z}) translate(${-c.x}px,${-c.y}px)`
      document.getElementById('cursor').style.transform = `translate(${p.x - 5}px,${p.y - 3}px)`
    }, [camera, pointer])
    const glide = async (seconds, from, to, apply) => {
      const n = Math.round(seconds * fps)
      for (let i = 1; i <= n; i++) {
        const t = i / n, ease = t * t * (3 - 2 * t)
        apply(Object.fromEntries(Object.keys(to).map(k => [k, from[k] + (to[k] - from[k]) * ease])))
        await place()
        await hold(0)
      }
    }
    const zoom = (x, y, z) => glide(.5, camera, {x, y, z}, c => { camera = c })
    const app = page.frameLocator('iframe')
    const click = async selector => {
      const box = await app.locator(selector).first().evaluate(el => {
        const r = el.getBoundingClientRect()
        return {x:r.x + Math.min(r.width / 2, 60), y:r.y + r.height / 2}
      })
      const to = {x:75 + (box.x - camera.x) * camera.z, y:122 + (box.y - camera.y) * camera.z}
      if (to.x < 75 || to.x > 1205 || to.y < 122 || to.y > 692) throw Error(selector + ' is out of view')
      await glide(.4, pointer, to, p => { pointer = p })
      await page.mouse.move(to.x, to.y)
      await hold(.1)
      await page.mouse.click(to.x, to.y)
      await page.waitForTimeout(150)
      await hold(.2)
    }
    const type = async (text, seconds = .034) => {
      for (const letter of text) {
        await page.keyboard.type(letter)
        await hold(seconds)
      }
    }

    await card('PredilAction', 'Do the work. Forecast the outcome. See how right you were.', 2.2)

    await show('app', false)
    await show('terminal', true)
    await caption('Build it once on your Mac')
    let shell = ''
    const print = text => page.evaluate(text => { document.querySelector('#terminal pre').textContent = text }, text)
    for (const line of ['brew install node librsvg', 'git clone https://github.com/t-flora/predilAction', 'cd predilAction && bash macos/build.sh', 'cp -R build/PredilAction.app /Applications/', 'open /Applications/PredilAction.app']) {
      for (let i = 0; i <= line.length; i += 3) {
        await print(shell + '$ ' + line.slice(0, i) + '▌')
        await hold(0)
      }
      shell += '$ ' + line + '\n'
      await print(shell + '▌')
      await hold(.4)
    }
    await hold(.7)

    await page.evaluate(url => new Promise(done => {
      const frame = document.querySelector('iframe')
      frame.onload = done
      frame.src = url
    }), base)
    await show('terminal', false)
    await show('app', true)
    await show('cursor', true)
    await place()
    await caption('Your workspace starts empty')
    await hold(1)

    await caption('1. Add a task in plain words')
    await zoom(240, 75, 1.27)
    await click('#quick')
    await glide(.25, pointer, {x:pointer.x + 40, y:pointer.y + 190}, p => { pointer = p })
    await type('Send draft to Maya today 5pm #Writing')
    await hold(.8)
    await click('#submit')
    await hold(1)

    await caption('2. Predict what it will lead to')
    await click('#qMode')
    await click('#quick')
    await glide(.25, pointer, {x:pointer.x + 40, y:pointer.y + 190}, p => { pointer = p })
    await type('Will Maya approve the draft by 8pm? 70% #Writing')
    await hold(.8)
    await zoom(0, 0, 1)
    await caption('3. Link the task to the prediction')
    await click('#draftButton')
    await click('#choices input')
    await hold(.3)
    await click('#saveLinks')
    await click('#submit')
    await caption('The deadline locks. Your odds can still change.')
    await hold(1.4)
    await click('#commit')
    await hold(.7)

    await click('nav button:nth-child(1)')
    await caption('4. Finish the task, then update your odds')
    await hold(.5)
    await click('.task [data-task-check="0"]')
    await hold(1)
    await click('#reviewOdds input')
    await page.keyboard.press('Meta+A')
    await type('85', .2)
    await hold(.4)
    await show('play', true)
    await page.screenshot({path:join(root, 'docs/demo.jpg'), type:'jpeg', quality:85})
    await show('play', false)
    await click('#reviewOdds .primary')
    await hold(.8)

    await page.clock.setFixedTime(new Date('2027-01-13T02:30:00Z'))
    await app.locator('body').evaluate(() => render())
    await caption('5. That evening, record what happened')
    await zoom(240, 75, 1.27)
    await hold(1.3)
    await click('.ready .outcomes button')
    await hold(.8)
    await zoom(0, 0, 1)
    await caption('6. See how accurate you are')
    await click('nav button:nth-child(3)')
    await hold(.4)
    await app.locator('body').evaluate(() => clearUndo())
    await zoom(240, 75, 1.27)
    await hold(2)

    await show('cursor', false)
    await card('PredilAction', 'github.com/t-flora/predilAction', 2.4)

    writeFileSync(join(folder, 'frames.txt'), frames.join('\n'))
    execFileSync('swift', [join(__dirname, 'encode.swift'), join(folder, 'frames.txt'), join(folder, 'demo.mp4'), String(fps)], {stdio:'inherit'})
    copyFileSync(join(folder, 'demo.mp4'), join(root, 'docs/demo.mp4'))
  } finally {
    await browser?.close()
    server.kill()
    rmSync(folder, {recursive:true, force:true})
  }
}
run().catch(err => { console.error(err); process.exitCode = 1 })
