// Each file starts its own server and browser, so they can run at the same time.
import { spawn } from 'node:child_process'
const codes = await Promise.all(['browser.cjs','record.cjs'].map(file => new Promise(done =>
  spawn(process.execPath, ['tests/'+file], {stdio:'inherit'}).on('exit', code => done(code ?? 1)))))
process.exitCode = Math.max(...codes)
