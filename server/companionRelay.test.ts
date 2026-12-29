// @vitest-environment node
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { COMMAND_PATH, EVENTS_PATH, STATE_PATH } from '../src/companion/protocol.ts'
import { createRelay, type Handler } from './companionRelay.ts'

const servers: Server[] = []
const streams: AbortController[] = []

async function listen(handler: Handler): Promise<string> {
  const server = createServer((req, res) =>
    handler(req, res, () => {
      res.statusCode = 418
      res.end()
    }),
  )
  servers.push(server)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

// Opens an SSE stream and returns a function that waits for the next `data:` message.
async function subscribe(url: string) {
  const abort = new AbortController()
  streams.push(abort)
  const response = await fetch(url, { signal: abort.signal })
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  return async (): Promise<unknown> => {
    for (;;) {
      const match = /^data: (.*)$/m.exec(buffer)
      if (match) {
        buffer = buffer.slice(match.index + match[0].length)
        return JSON.parse(match[1])
      }
      const { value, done } = await reader.read()
      if (done) throw new Error('stream closed')
      buffer += value
    }
  }
}

const post = (url: string, body: unknown) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

afterEach(() => {
  streams.splice(0).forEach((abort) => abort.abort())
  servers.splice(0).forEach((server) => server.close())
})

describe('companion relay', () => {
  it('forwards a valid command from the phone to the tv', async () => {
    const relay = createRelay()
    const game = await listen(relay.tv)
    const phone = await listen(relay.phone)
    const tvMessage = await subscribe(game + EVENTS_PATH)

    const response = await post(phone + COMMAND_PATH, { type: 'extendBoard' })

    expect(response.status).toBe(204)
    expect(await tvMessage()).toEqual({ type: 'extendBoard' })
  })

  it('rejects invalid commands, oversized bodies and commands without a tv', async () => {
    const relay = createRelay()
    const phone = await listen(relay.phone)

    expect((await post(phone + COMMAND_PATH, { type: 'extendBoard' })).status).toBe(503)
    expect((await post(phone + COMMAND_PATH, { type: 'deleteEverything' })).status).toBe(400)
    expect((await post(phone + COMMAND_PATH, 'not json')).status).toBe(400)
    expect((await post(phone + COMMAND_PATH, 'x'.repeat(5000))).status).toBe(413)
    const plain = await fetch(phone + COMMAND_PATH, {
      method: 'POST',
      body: JSON.stringify({ type: 'extendBoard' }),
    })
    expect(plain.status).toBe(415)
  })

  it('sends the tv snapshot and connection state to the phone', async () => {
    const relay = createRelay()
    const game = await listen(relay.tv)
    const phone = await listen(relay.phone)
    const phoneMessage = await subscribe(phone + EVENTS_PATH)
    expect(await phoneMessage()).toEqual({ tvConnected: false })

    await subscribe(game + EVENTS_PATH)
    expect(await phoneMessage()).toEqual({ tvConnected: true })

    expect((await post(game + STATE_PATH, { phase: 'playing' })).status).toBe(204)
    expect(await phoneMessage()).toEqual({ tvConnected: true, snapshot: { phase: 'playing' } })
    expect((await post(game + STATE_PATH, [1, 2])).status).toBe(400)
    const drawing = { drawingStrokes: ' L123,234'.repeat(3600) }
    expect((await post(game + STATE_PATH, drawing)).status).toBe(204)
  })

  it('keeps the routes on their own port', async () => {
    const relay = createRelay()
    const game = await listen(relay.tv)
    const phone = await listen(relay.phone)

    expect((await fetch(game + '/companion.html')).status).toBe(404)
    expect((await post(game + COMMAND_PATH, { type: 'extendBoard' })).status).toBe(418)
    expect((await post(phone + STATE_PATH, {})).status).toBe(418)
  })
})
