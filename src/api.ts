// The part of wasape's API that agents have.
import type { Config } from './config.js'

export class ApiError extends Error {
  constructor(readonly status: number, readonly type: string, detail: string) {
    super(detail)
  }
}

export type Incoming =
  | {
      seq: number
      type: 'message'
      messageId: string
      kind: string
      text: string | null
      from: string | null
      timestamp: number
      replyTo?: { id: string; text: string | null }
      media?: { mimetype: string | null; fileName: string | null; size: number | null }
    }
  | { seq: number; type: 'permission'; requestId: string; behavior: 'allow' | 'deny' }
  | { seq: number; type: 'draft'; draftId: string; to: string; status: 'sent' | 'denied' | 'failed'; error?: string }

export type Me = { name: string; owners: string[]; permissions: boolean; contacts?: boolean; lang: 'es' | 'en'; state: string }
export type Session = { id: string; name: string; inviteLink: string | null }

async function request(url: string, init: RequestInit, ms: number): Promise<Response> {
  let r: Response
  try {
    // A redirect could take the key elsewhere.
    r = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(ms) })
  } catch (e) {
    throw new ApiError(0, 'unreachable', `cannot reach wasape: ${e instanceof Error ? e.message : e}`)
  }
  if (!r.ok) {
    const b = (await r.json().catch(() => ({}))) as { type?: string; detail?: string }
    throw new ApiError(r.status, b.type ?? 'error', b.detail ?? `HTTP ${r.status}`)
  }
  return r
}

const JSON_HEADERS = { 'content-type': 'application/json', 'user-agent': 'wasape-claude/0.2.0' }

/** Asking to be connected needs no key. */
export async function start(server: string, name: string): Promise<{ deviceCode: string; code: string; path: string; expiresAt: number }> {
  const r = await request(`${server}/connect`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ name }) }, 15_000)
  return (await r.json()) as never
}

/** The key, or null while nobody has approved. */
export async function pickUp(server: string, deviceCode: string): Promise<string | null> {
  const r = await request(`${server}/connect/key`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ deviceCode }) }, 15_000)
  return r.status === 202 ? null : ((await r.json()) as { key: string }).key
}

export class Agent {
  constructor(private readonly config: Config) {}

  private call(method: string, path: string, body?: unknown, ms = 30_000): Promise<Response> {
    return request(
      `${this.config.server}/v1/agent${path}`,
      {
        method,
        headers: { ...JSON_HEADERS, authorization: `Bearer ${this.config.key}` },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      },
      ms,
    )
  }

  async me(ms = 5_000): Promise<Me> {
    return (await (await this.call('GET', '/me', undefined, ms)).json()) as Me
  }
  async open(project: string, name: string, holder: string): Promise<Session> {
    return (await (await this.call('POST', '/sessions', { project, name, holder }, 60_000)).json()) as Session
  }
  async close(session: string, holder: string): Promise<void> {
    await this.call('DELETE', `/sessions/${session}?holder=${holder}`, undefined, 3_000)
  }
  async events(session: string, holder: string, after: number): Promise<Incoming[]> {
    const r = await this.call('GET', `/sessions/${session}/events?holder=${holder}&after=${after}`, undefined, 45_000)
    return ((await r.json()) as { data: Incoming[] }).data
  }
  async send(session: string, message: { text?: string; replyTo?: string; file?: { data: string }; fileName?: string; mimetype?: string }): Promise<string> {
    return ((await (await this.call('POST', `/sessions/${session}/messages`, message, 60_000)).json()) as { id: string }).id
  }
  async edit(session: string, messageId: string, text: string): Promise<void> {
    await this.call('PATCH', `/sessions/${session}/messages`, { messageId, text })
  }
  async react(session: string, messageId: string, emoji: string): Promise<void> {
    await this.call('POST', `/sessions/${session}/reactions`, { messageId, emoji })
  }
  async typing(session: string): Promise<void> {
    await this.call('POST', `/sessions/${session}/typing`)
  }
  async ask(session: string, p: { requestId: string; tool: string; description: string; preview: string }): Promise<void> {
    await this.call('POST', `/sessions/${session}/permissions`, p)
  }
  /** Asks the owner to let a message to someone else go out. */
  async draft(session: string, d: { to: string; phoneEnding?: string; text: string }): Promise<{ id: string; to: string }> {
    return (await (await this.call('POST', `/sessions/${session}/drafts`, d)).json()) as { id: string; to: string }
  }
  async file(session: string, messageId: string): Promise<Buffer> {
    const r = await this.call('GET', `/sessions/${session}/media/${encodeURIComponent(messageId)}`, undefined, 60_000)
    return Buffer.from(await r.arrayBuffer())
  }
}
