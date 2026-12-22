// What this computer keeps: the address of wasape and a key that opens
// nothing but the conversations of this agent.
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const STATE_DIR = process.env.WASAPE_STATE_DIR || join(homedir(), '.claude', 'channels', 'wasape')
const FILE = join(STATE_DIR, 'config.json')
export const DEFAULT_SERVER = 'https://app.wasape.com'

export type Config = { server: string; key: string }

export function load(): Config | null {
  try {
    const c = JSON.parse(readFileSync(FILE, 'utf8'))
    return typeof c.server === 'string' && typeof c.key === 'string' ? { server: checkServer(c.server), key: c.key } : null
  } catch {
    return null
  }
}

export function save(c: Config): void {
  mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 })
  // Written aside and moved, so that it is never there with other permissions.
  const tmp = `${FILE}.${process.pid}`
  writeFileSync(tmp, JSON.stringify(c, null, 2) + '\n', { mode: 0o600 })
  chmodSync(tmp, 0o600)
  renameSync(tmp, FILE)
}

export function forget(): void {
  rmSync(FILE, { force: true })
}

/** The key travels in every request: only over HTTPS, or within this computer. */
export function checkServer(address: string): string {
  const u = new URL(address)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) {
    throw new Error('the address of wasape must start with https://')
  }
  return u.origin
}
