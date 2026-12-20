// Starts the built app and checks from the outside that its window loaded the page.
// Pass the path of a packaged executable to check that one instead.
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electronPath from 'electron'

const TIMEOUT_MS = 60_000
const EXPECTED_TITLE = 'Claude Usage Widget'

const profile = mkdtempSync(join(tmpdir(), 'claude-usage-smoke-'))
const packagedApp = process.argv[2]
const args = ['--remote-debugging-port=0', `--user-data-dir=${profile}`]
if (!packagedApp) args.unshift('.')
// Linux CI runners do not allow the Chromium sandbox helper.
if (process.platform === 'linux' && process.env.CI) args.push('--no-sandbox')

const child = spawn(packagedApp ?? electronPath, args, { stdio: ['ignore', 'ignore', 'pipe'] })
let log = ''

function finish(ok, message) {
  console.log(message)
  if (!ok) console.log(log)
  child.kill()
  process.exit(ok ? 0 : 1)
}

setTimeout(() => finish(false, `No window titled "${EXPECTED_TITLE}" after ${TIMEOUT_MS / 1000}s`), TIMEOUT_MS)
child.on('error', (error) => finish(false, `Could not start Electron: ${error.message}`))
child.on('exit', (code) => finish(false, `The app exited early with code ${code}`))

const port = await new Promise((resolve) => {
  child.stderr.on('data', (chunk) => {
    log += chunk
    const match = log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//)
    if (match) resolve(match[1])
  })
})

for (;;) {
  const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json())
  if (pages.some((page) => page.title === EXPECTED_TITLE)) finish(true, `Window loaded: ${EXPECTED_TITLE}`)
  await new Promise((resolve) => setTimeout(resolve, 200))
}
