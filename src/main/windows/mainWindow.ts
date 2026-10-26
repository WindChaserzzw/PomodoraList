import path from 'node:path'
import { BrowserWindow } from 'electron'
import log from 'electron-log/main'
import type { DbHandle } from '../db/client'
import { todayDateKey } from '../services/dateUtils'
import { ensureDailyList } from '../services/listService'

let mainWindow: BrowserWindow | null = null

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

export function createMainWindow(dbHandle: DbHandle): BrowserWindow {
  const window = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 980,
    minHeight: 680,
    show: false,
    title: '番茄清单',
    backgroundColor: '#F7F7FA',
    autoHideMenuBar: process.platform !== 'darwin',
    ...(process.platform === 'darwin'
      ? {
          titleBarStyle: 'hiddenInset' as const,
          trafficLightPosition: { x: 18, y: 18 },
        }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  })

  mainWindow = window

  window.once('ready-to-show', () => {
    window.show()
  })

  window.on('closed', () => {
    if (mainWindow === window) {
      mainWindow = null
    }
  })

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  window.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    log.error('[window] renderer failed to load', { errorCode, errorDescription })
  })

  // 每次新开窗口都直接进入当天日期清单，而不是先停在「未完成」。
  const todayList = ensureDailyList(dbHandle, todayDateKey())
  const startHash = `/list/${todayList.id}`
  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    const url = new URL(rendererUrl)
    url.hash = startHash
    void window.loadURL(url.toString())
  } else {
    void window.loadFile(path.join(__dirname, '../renderer/index.html'), {
      hash: startHash,
    })
  }

  if (process.env['OPEN_DEVTOOLS'] === '1') {
    window.webContents.openDevTools({ mode: 'detach' })
  }

  return window
}
