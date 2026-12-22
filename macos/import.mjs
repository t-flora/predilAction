// Offline transfer of a task-only, v1 export to a new Mac installation.
// Refuse to replace any existing workspace, including an empty saved one.
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import assert from 'node:assert/strict'
const {version, tasks, predictions, projects} = JSON.parse(readFileSync(process.argv[2],'utf8'))
assert.equal(version,1)
assert.deepEqual(predictions,[])
assert(Array.isArray(projects) && projects.includes('Inbox') && projects.every(p=>typeof p==='string' && /^[\p{L}\d _-]+$/u.test(p)))
assert(Array.isArray(tasks) && tasks.length>0)
const cleaned = tasks.map(({name,k,d,t,p,tags,done,completedAt,estimate}) => {
  assert(!estimate, 'Import expects original unscored task records')
  assert(typeof name==='string' && Number.isInteger(k) && projects[k])
  assert(/^\d{4}-\d{2}-\d{2}$/.test(d) && /^([01]\d|2[0-3]):[0-5]\d$/.test(t))
  assert(p==null || (Number.isInteger(p) && p>=0 && p<=100))
  assert(Array.isArray(tags) && tags.every(tag=>typeof tag==='string' && /^[\p{L}\d_-]+$/u.test(tag)))
  assert(done==null || typeof done==='boolean')
  assert(completedAt==null || Number.isFinite(completedAt))
  return {name,k,d,t,p,tags,done,completedAt}
})
const dir = join(homedir(),'Library','Application Support','PredilAction')
mkdirSync(dir,{recursive:true,mode:0o700})
writeFileSync(join(dir,'workspace.json'),JSON.stringify({version,projects,tasks:cleaned,predictions}),{flag:'wx',mode:0o600})
console.log('Imported',tasks.length,'tasks')
