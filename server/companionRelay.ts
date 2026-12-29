import type { IncomingMessage, ServerResponse } from 'node:http'
import { COMMAND_PATH, EVENTS_PATH, parseCommand, STATE_PATH } from '../src/companion/protocol.ts'

export type Handler = (req: IncomingMessage, res: ServerResponse, next: () => void) => void

const COMMAND_LIMIT = 1024
const STATE_LIMIT = 128 * 1024

class HttpError extends Error {
  status: number
  constructor(status: number) {
    super(`HTTP ${status}`)
    this.status = status
  }
}

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  // JSON needs a CORS preflight, which the relay never grants: other sites cannot post here.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415)
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > limit) throw new HttpError(413)
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400)
  }
}

function reply(res: ServerResponse, status: number) {
  if (res.headersSent) return
  res.statusCode = status
  res.end()
}

const fail = (res: ServerResponse) => (error: unknown) =>
  reply(res, error instanceof HttpError ? error.status : 500)

const send = (res: ServerResponse, data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`)

function openStream(
  req: IncomingMessage,
  res: ServerResponse,
  clients: Set<ServerResponse>,
  onClose: () => void,
) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })
  res.write('retry: 1000\n\n')
  clients.add(res)
  req.on('close', () => {
    clients.delete(res)
    onClose()
  })
}

const pathOf = (req: IncomingMessage) => req.url?.split('?')[0]

// Passes commands from the phone to the TV and game snapshots from the TV to the phone.
// `tv` belongs on the game port, `phone` on the companion port.
export function createRelay() {
  const tvs = new Set<ServerResponse>()
  const phones = new Set<ServerResponse>()
  let snapshot: unknown
  const status = () => ({ tvConnected: tvs.size > 0, snapshot })
  const broadcastStatus = () => phones.forEach((client) => send(client, status()))

  const tv: Handler = (req, res, next) => {
    const path = pathOf(req)
    // The companion page is only served on its own port.
    if (path === '/companion.html') return reply(res, 404)
    if (path === EVENTS_PATH && req.method === 'GET') {
      openStream(req, res, tvs, broadcastStatus)
      broadcastStatus()
      return
    }
    if (path === STATE_PATH && req.method === 'POST') {
      readJson(req, STATE_LIMIT)
        .then((body) => {
          if (typeof body !== 'object' || body === null || Array.isArray(body)) {
            throw new HttpError(400)
          }
          snapshot = body
          broadcastStatus()
          reply(res, 204)
        })
        .catch(fail(res))
      return
    }
    next()
  }

  const phone: Handler = (req, res, next) => {
    const path = pathOf(req)
    if (path === EVENTS_PATH && req.method === 'GET') {
      openStream(req, res, phones, () => {})
      send(res, status())
      return
    }
    if (path === COMMAND_PATH && req.method === 'POST') {
      readJson(req, COMMAND_LIMIT)
        .then((body) => {
          const command = parseCommand(body)
          if (!command) throw new HttpError(400)
          if (tvs.size === 0) throw new HttpError(503)
          tvs.forEach((client) => send(client, command))
          reply(res, 204)
        })
        .catch(fail(res))
      return
    }
    next()
  }

  return { tv, phone }
}
