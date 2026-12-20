import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'

function createWindow(): void {
  const window = new BrowserWindow({
    width: 320,
    height: 200,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true }
  })
  window.once('ready-to-show', () => window.show())

  // `npm run dev` serves the page from a local server; a built app reads it from disk.
  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  if (!app.isPackaged && devServerUrl) void window.loadURL(devServerUrl)
  else void window.loadFile(join(import.meta.dirname, '../renderer/index.html'))
}

void app.whenReady().then(createWindow)
