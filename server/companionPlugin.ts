import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { createRelay } from './companionRelay.ts'

const lanAddresses = () =>
  Object.values(networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .map((net) => net!.address)

// Dev only: serves the companion page on its own port and relays between it and the game.
export function companion(): Plugin {
  return {
    name: 'companion',
    apply: 'serve',
    configureServer(server) {
      const { httpServer } = server
      if (!httpServer || process.env.VITEST) return
      const relay = createRelay()
      const port = Number(process.env.COMPANION_PORT ?? 5174)
      server.middlewares.use('/api/companion/address', (_req, res) => {
        const addresses = lanAddresses()
        const address = addresses[0] ?? 'localhost'
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ url: `http://${address}:${port}` }))
      })
      server.middlewares.use(relay.tv)

      const phoneServer = createServer((req, res) => {
        if (req.url === '/' || req.url?.startsWith('/?')) {
          readFile(resolve(server.config.root, 'companion.html'), 'utf8')
            .then((html) => server.transformIndexHtml('/companion.html', html))
            .then((html) => {
              res.setHeader('Content-Type', 'text/html')
              res.end(html)
            })
            .catch((error: unknown) => {
              server.config.logger.error(String(error))
              res.statusCode = 500
              res.end()
            })
          return
        }
        relay.phone(req, res, () => server.middlewares(req, res))
      })
      // Vite's HMR websocket lives on the game server.
      phoneServer.on('upgrade', (req, socket, head) =>
        httpServer.emit('upgrade', req, socket, head),
      )
      let retry: ReturnType<typeof setTimeout> | undefined
      let warned = false
      phoneServer.on('error', (error: NodeJS.ErrnoException) => {
        // On a restart, Vite creates the new server before it closes the old one.
        if (error.code === 'EADDRINUSE') retry = setTimeout(() => phoneServer.listen(port), 250)
        if (!warned) server.config.logger.warn(`Companion: ${error.message}`)
        warned = true
      })
      phoneServer.on('listening', () => {
        const urls = ['localhost', ...lanAddresses()].map((host) => `http://${host}:${port}/`)
        server.config.logger.info(`  ➜  Companion: ${urls.join('  ')}`)
      })
      phoneServer.listen(port)
      httpServer.on('close', () => {
        clearTimeout(retry)
        phoneServer.close()
        // Open event streams would keep phones on the old relay.
        phoneServer.closeAllConnections()
      })
    },
  }
}
