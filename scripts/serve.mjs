import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { assets, root } from './assets.mjs'

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const name = path === '/' ? 'index.html' : path.slice(1)
  if (!assets.has(name)) return res.writeHead(404).end()
  try {
    const file = await readFile(new URL(name, root))
    res.writeHead(200, {'Content-Type':assets.get(name),'Cache-Control':'no-store'}).end(file)
  } catch {
    res.writeHead(500).end()
  }
})
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port)
})
