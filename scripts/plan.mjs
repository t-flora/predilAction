#!/usr/bin/env node
// Lets an assistant read what is open and how much work it needs. It never writes to the workspace.
//   node scripts/plan.mjs [workspace.json]        prints the plan as JSON
//   node scripts/plan.mjs --mcp [workspace.json]  serves it as an MCP tool over stdin and stdout
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const args = process.argv.slice(2), mcp = args.includes('--mcp')
const file = args.find(a => a !== '--mcp') ?? join(homedir(), 'Library/Application Support/PredilAction/workspace.json')
const workPlan = new Function(readFileSync(new URL('../web/effort.js', import.meta.url), 'utf8') + '\nreturn workPlan')()

function plan() {
  let text
  try { text = readFileSync(file, 'utf8') } catch { throw new Error('Can’t read ' + file + '. Open PredilAction once, or give the path to an exported workspace.') }
  const data = JSON.parse(text)
  if (data.version !== 1) throw new Error('This isn’t a PredilAction workspace.')
  return JSON.stringify(workPlan(data), null, 1)
}

const tool = {
  name: 'get_work_plan',
  description: 'Read the user’s open PredilAction tasks and predictions, with expected hours of work, hours left, days left and hours a day. Items needing the most work per day come first. Use it to plan a day or week, because a large item due in a few days can need more time today than a small one due tonight. Read-only.',
  inputSchema: {type: 'object', properties: {}, additionalProperties: false},
  annotations: {readOnlyHint: true, openWorldHint: false}
}

function answer({method, params}) {
  if (method === 'initialize') return {protocolVersion: params?.protocolVersion ?? '2025-06-18', capabilities: {tools: {}}, serverInfo: {name: 'predilaction', version: '1.0.0'}}
  if (method === 'ping') return {}
  if (method === 'tools/list') return {tools: [tool]}
  if (method === 'tools/call' && params?.name === tool.name) {
    try { return {content: [{type: 'text', text: plan()}]} }
    catch (error) { return {content: [{type: 'text', text: error.message}], isError: true} }
  }
}

if (mcp) {
  createInterface({input: process.stdin}).on('line', line => {
    let message
    try { message = JSON.parse(line) } catch { return }
    if (message.id === undefined) return // Notifications get no reply.
    const result = answer(message)
    console.log(JSON.stringify({jsonrpc: '2.0', id: message.id, ...(result ? {result} : {error: {code: -32601, message: 'Not supported'}})}))
  })
} else {
  try { console.log(plan()) } catch (error) { console.error(error.message); process.exitCode = 1 }
}
