import express from 'express'
import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { config, requestSchema, run } from './crew.ts'

if (existsSync('.env')) loadEnvFile()
const app = express()
app.disable('x-powered-by')
app.get('/api/config', (_req, res) => res.json(config()))
let busy = 0
app.post('/api/run', express.json({ limit: '48kb' }), async (req, res) => {
  if (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site')
    return res.sendStatus(403)
  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success) return res.sendStatus(400)
  if (busy >= 3) return res.status(429).end()
  busy++
  const controller = new AbortController()
  res.on('close', () => controller.abort())
  res.set({
    'Content-Type': 'application/x-ndjson',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  })
  try {
    await run(parsed.data, (event) => res.write(JSON.stringify(event) + '\n'), controller.signal)
  } finally {
    busy--
    res.end()
  }
})
const handleError: express.ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) {
    res.end()
    return
  }
  res
    .status(err.status === 413 ? 413 : err.status === 400 ? 400 : 500)
    .json({ error: 'Unable to process the request.' })
}
app.use(handleError)
if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, allowedHosts: ['.preview.chatgpt.site'] },
  })
  app.use(vite.middlewares)
} else {
  app.use(express.static('dist'))
}
const port = Number(process.env.PORT || 3000)
app.listen(port, process.env.HOST || '127.0.0.1', () =>
  console.log('CrewForge listening on port ' + port),
)
