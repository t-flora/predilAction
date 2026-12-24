// Each file starts its own server and browser, so they can run at the same time.
// Chrome can hang when several copies launch at the same moment, so the starts are spread out.
import { spawn } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
const codes = await Promise.all(['browser.cjs','record.cjs','effort.cjs','dates.cjs'].map(async (file, i) => {
  await wait(i * 2000)
  return new Promise(done => spawn(process.execPath, ['tests/'+file], {stdio:'inherit'}).on('exit', code => done(code ?? 1)))
}))
process.exitCode = Math.max(...codes)
