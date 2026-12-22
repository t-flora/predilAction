import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { assets, root } from './assets.mjs'

const dist = new URL('dist/', root)
async function verifyOutput(prefix = '') {
  for (const entry of await readdir(new URL(prefix, dist), { withFileTypes: true })) {
    const name = prefix + entry.name
    if (entry.isDirectory() && name === 'web') {
      await verifyOutput('web/')
    } else if (!entry.isFile() || !assets.has(name)) {
      throw new Error('Unexpected output file: ' + name)
    }
  }
}

await mkdir(dist, { recursive: true })
await verifyOutput()
await mkdir(new URL('web/', dist), { recursive: true })
for (const file of assets.keys()) await copyFile(new URL(file,root), new URL(file,dist))
console.log('Static site ready in dist/')
