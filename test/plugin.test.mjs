// The built plugin, as Claude Code runs it, against a stand-in for wasape.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'

const PLUGIN = new URL('../plugins/wasape/dist/server.mjs', import.meta.url).pathname
const cleanup = []
afterEach(() => { for (const f of cleanup.splice(0).reverse()) f() })
const until = async (what, f) => {
  for (let i = 0; i < 100; i++) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)) }
  assert.fail(`never happened: ${what}`)
}

async function wasape({ permissions = true, approve = false } = {}) {
  const seen = []
  const queue = []
  const srv = createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    const url = new URL(req.url, 'http://x')
    const json = (s, v) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)) }
    const call = { method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body: body && JSON.parse(body), auth: req.headers.authorization }
    if (url.pathname === '/connect') return json(201, { deviceCode: 'wad_1', code: 'BCDF-GHJK', path: '/panel#/connect/BCDF-GHJK', expiresAt: Date.now() / 1000 + 600 })
    if (url.pathname === '/connect/key') return approve ? json(200, { key: 'wag_1' }) : json(202, {})
    if (call.auth !== 'Bearer wag_1') return json(401, { type: 'unauthorized', detail: 'this computer is not connected' })
    const p = url.pathname.replace('/v1/agent', '')
    if (p === '/me') return json(200, { name: 'Mac', owners: ['+573000000000'], permissions, lang: 'es', state: 'connected' })
    if (p !== '/sessions/s/events') seen.push(call)
    if (p === '/sessions') return json(200, { id: 's', name: 'api', inviteLink: null })
    if (p === '/sessions/s/events') {
      for (let i = 0; i < 20 && !queue.length; i++) await new Promise((r) => setTimeout(r, 50))
      return json(200, { data: queue.splice(0) })
    }
    if (p.startsWith('/sessions/s/media/')) { res.writeHead(200); return res.end('PNG') }
    if (p.endsWith('/drafts')) return call.body.to === 'Ana' ? json(409, { type: 'several_contacts', detail: 'several contacts match: Ana Ruiz (…5678)' }) : json(202, { id: 'D1', to: 'Ana Ruiz (…5678)' })
    if (req.method === 'POST' && p.endsWith('/messages')) return json(202, { id: `OUT${seen.length}` })
    res.writeHead(204); res.end()
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  cleanup.push(() => { srv.closeAllConnections(); srv.close() })
  return { url: `http://127.0.0.1:${srv.address().port}`, seen, queue }
}

/** Starts the plugin and shakes hands as Claude Code does. */
async function claude({ server, channel = true, key = 'wag_1', plugin = PLUGIN } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'wasape-'))
  cleanup.push(() => rmSync(dir, { recursive: true, force: true }))
  if (server && key) writeFileSync(join(dir, 'config.json'), JSON.stringify({ server, key }))
  const p = spawn('node', [plugin], { env: { ...process.env, WASAPE_STATE_DIR: dir, WASAPE_NO_BROWSER: '1', WASAPE_CHANNEL: channel ? '1' : '0', WASAPE_PROJECT_DIR: '/work/api' }, stdio: ['pipe', 'pipe', 'ignore'] })
  cleanup.push(() => p.kill('SIGKILL'))
  const got = []
  let buf = ''
  p.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); got.push(...l.filter(Boolean).map((x) => JSON.parse(x))) })
  const write = (m) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n')
  let n = 0
  const ask = async (method, params = {}) => { const id = ++n; write({ id, method, params }); return (await until(method, () => got.find((m) => m.id === id))).result }
  const hello = await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-code', version: '2' } })
  write({ method: 'notifications/initialized' })
  const use = async (name, args = {}) => { const r = await ask('tools/call', { name, arguments: args }); return { text: r.content[0].text, bad: r.isError === true } }
  const notes = (method) => got.filter((m) => m.method === method).map((m) => m.params)
  return { dir, p, hello, ask, use, write, notes }
}

const CHANNEL = 'notifications/claude/channel'
const message = (more) => ({ seq: 1, type: 'message', messageId: 'M1', kind: 'text', text: 'corre las pruebas', from: 'Ana', timestamp: 1, ...more })

test('messages reach Claude, and answers reach WhatsApp', async () => {
  const w = await wasape()
  const c = await claude({ server: w.url })
  assert.deepEqual(c.hello.capabilities.experimental, { 'claude/channel': {}, 'claude/channel/permission': {} })
  w.queue.push(message())
  const [m] = await until('message', () => c.notes(CHANNEL).length && c.notes(CHANNEL))
  assert.equal(m.content, 'corre las pruebas')
  assert.deepEqual([m.meta.message_id, m.meta.from], ['M1', 'Ana'])
  const open = w.seen.find((x) => x.path.endsWith('/sessions'))
  assert.equal(open.body.name, 'api')
  // The path of the project stays on this computer.
  assert.ok(!JSON.stringify(w.seen).includes('/work'))
  await until('typing', () => w.seen.some((x) => x.path.endsWith('/typing')))
  const r = await c.use('reply', { text: '## Listo\n**12** pruebas', reply_to: 'M1' })
  assert.ok(!r.bad, r.text)
  const sent = w.seen.find((x) => x.path.endsWith('/messages'))
  assert.deepEqual(sent.body, { text: '*Listo*\n*12* pruebas', replyTo: 'M1' })
})

test('permissions go to the phone and come back', async () => {
  const w = await wasape()
  const c = await claude({ server: w.url })
  await until('session', () => w.seen.length)
  await until('listening', async () => (await c.use('status')).text.startsWith('Connected'))
  c.write({ method: 'notifications/claude/channel/permission_request', params: { request_id: 'abcde', tool_name: 'Bash', description: 'List', input_preview: '{"command":"ls"}' } })
  const asked = await until('question', () => w.seen.find((x) => x.path.endsWith('/permissions')))
  assert.deepEqual(asked.body, { requestId: 'abcde', tool: 'Bash', description: 'List', preview: '{"command":"ls"}' })
  w.queue.push({ seq: 2, type: 'permission', requestId: 'abcde', behavior: 'allow' })
  const [v] = await until('verdict', () => c.notes(`${CHANNEL}/permission`).length && c.notes(`${CHANNEL}/permission`))
  assert.deepEqual(v, { request_id: 'abcde', behavior: 'allow' })
  // A verdict is not a message.
  assert.equal(c.notes(CHANNEL).length, 0)
})

test('a message to someone else is a draft until the user approves it', async () => {
  const w = await wasape()
  const c = await claude({ server: w.url })
  await until('listening', async () => (await c.use('status')).text.startsWith('Connected'))
  assert.match((await c.use('message_contact', { to: 'Ana', text: 'x' })).text, /5678/)
  assert.ok((await c.use('message_contact', { to: 'Ana', phone_ending: '56', text: 'x' })).bad)
  const r = await c.use('message_contact', { to: 'Ana Ruiz', phone_ending: '5678', text: '**Hola**' })
  assert.match(r.text, /has not been sent/)
  assert.deepEqual(w.seen.filter((x) => x.path.endsWith('/drafts')).at(-1).body, { to: 'Ana Ruiz', phoneEnding: '5678', text: '*Hola*' })
  assert.ok(!w.seen.some((x) => x.path.endsWith('/messages')))
  w.queue.push({ seq: 3, type: 'draft', draftId: 'D1', to: 'Ana Ruiz (…5678)', status: 'sent' })
  const [m] = await until('outcome', () => c.notes(CHANNEL).length && c.notes(CHANNEL))
  assert.match(m.content, /Ana Ruiz .* approved and sent/)
  assert.equal(m.meta.kind, 'draft')
})

test('without leave to approve, Claude Code does not relay permissions', async () => {
  const w = await wasape({ permissions: false })
  const c = await claude({ server: w.url })
  assert.deepEqual(c.hello.capabilities.experimental, { 'claude/channel': {} })
})

test('a session without the channel opens no group', async () => {
  const w = await wasape()
  const c = await claude({ server: w.url, channel: false })
  assert.deepEqual(c.hello.capabilities.experimental ?? {}, {})
  const { tools } = await c.ask('tools/list')
  assert.ok(!tools.some((t) => t.name === 'reply'))
  await new Promise((r) => setTimeout(r, 300))
  assert.deepEqual(w.seen, [])
})

test('files: theirs get a safe name, and our key does not leave', async () => {
  const w = await wasape()
  const c = await claude({ server: w.url })
  w.queue.push(message({ messageId: '../../M2', kind: 'document', media: { mimetype: 'x/y', fileName: '../../.zshrc', size: 3 } }))
  const [m] = await until('message', () => c.notes(CHANNEL).length && c.notes(CHANNEL))
  assert.equal(m.meta.file_path, join(c.dir, 'inbox', 'M2.bin'))
  assert.equal(readFileSync(m.meta.file_path, 'utf8'), 'PNG')
  const r = await c.use('reply', { text: 'toma', files: [join(c.dir, 'config.json')] })
  assert.ok(r.bad)
  // Nothing was sent, not even the text.
  assert.ok(!w.seen.some((x) => x.path.endsWith('/messages')))
})

test('connecting: the key is saved for this user only', async () => {
  const w = await wasape({ approve: true })
  const c = await claude()
  assert.match((await c.use('status')).text, /Not connected/)
  assert.ok((await c.use('login_start', { server: 'http://evil.example' })).bad)
  const s = await c.use('login_start', { server: w.url })
  assert.match(s.text, /BCDF-GHJK/)
  const r = await c.use('login_wait')
  assert.match(r.text, /\+573000000000/)
  assert.ok(!r.text.includes('wag_1'))
  const file = join(c.dir, 'config.json')
  assert.equal(statSync(file).mode & 0o777, 0o600)
  await c.use('logout')
  assert.ok(!existsSync(file))
})

test('the command to start names the marketplace it came from', async () => {
  const w = await wasape()
  const root = mkdtempSync(join(tmpdir(), 'plugins-'))
  cleanup.push(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'plugins', 'cache', 'aitmpl', 'wasape', '0.2.0', 'dist')
  mkdirSync(dir, { recursive: true })
  copyFileSync(PLUGIN, join(dir, 'server.mjs'))
  for (const [plugin, from] of [[join(dir, 'server.mjs'), 'aitmpl'], [PLUGIN, 'wasape']]) {
    const c = await claude({ server: w.url, channel: false, plugin })
    assert.match((await c.use('status')).text, new RegExp(`plugin:wasape@${from}$`))
  }
})

test('disconnected in the panel: it says so and stops', async () => {
  const w = await wasape()
  const c = await claude({ server: w.url, key: 'wag_old' })
  const r = await until('status', async () => { const x = await c.use('status'); return x.text.includes('not connected') && x })
  assert.match(r.text, /Not working right now/)
  assert.ok((await c.use('reply', { text: 'x' })).bad)
})

test('closing frees the conversation', async () => {
  const w = await wasape()
  const c = await claude({ server: w.url })
  await until('listening', async () => (await c.use('status')).text.startsWith('Connected'))
  c.p.stdin.end()
  await until('close', () => w.seen.some((x) => x.method === 'DELETE' && x.query.holder))
})
