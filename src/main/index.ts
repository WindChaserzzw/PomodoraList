import { app, BrowserWindow, dialog, Notification, powerMonitor } from 'electron'
import log from 'electron-log/main'
import { IPC_EVENTS } from '../shared/ipc'
import type { DbHandle } from './db/client'
import { createDatabase } from './db/client'
import { registerIpcHandlers } from './ipc/register'
import { createTray, type TrayController } from './platform/tray'
import { migrateLegacyInbox } from './services/listService'
import { getAppSettings } from './services/settingsService'
import { TimerService } from './services/timerService'
import { createMainWindow, getMainWindow } from './windows/mainWindow'

app.setName('PomodoroList')
if (process.env.POMODORO_USER_DATA) {
  app.setPath('userData', process.env.POMODORO_USER_DATA)
}
if (process.platform === 'win32') {
  app.setAppUserModelId('com.pomodorolist.app')
}

log.transports.file.level = 'info'
log.transports.console.level = 'info'

let dbHandle: DbHandle | null = null
let timerService: TimerService | null = null
let trayController: TrayController | null = null

function showMainWindow(): void {
  const window = getMainWindow()
  if (!window) {
    if (dbHandle) createMainWindow(dbHandle)
    return
  }
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

function broadcastTimer(): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) {
      window.webContents.send(IPC_EVENTS.timerChanged, timerService?.getSnapshot())
    }
  }
}

function broadcastMilestone(payload: unknown): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) {
      window.webContents.send(IPC_EVENTS.timerMilestone, payload)
    }
  }
}

function bootstrap(): void {
  try {
    dbHandle = createDatabase()
    // 旧版本的系统「收件箱」在启动时并入当天日期清单。
    migrateLegacyInbox(dbHandle)
    const settings = getAppSettings(dbHandle)
    timerService = new TimerService(
      dbHandle,
      settings.focusMinutes * 60_000,
      settings.milestoneReminder,
    )
    timerService.onChange(() => broadcastTimer())
    timerService.onMilestone((event) => broadcastMilestone(event))
    timerService.onFinished((snapshot) => {
      if (!Notification.isSupported()) return
      new Notification({
        title: '专注完成',
        body: snapshot.taskTitle
          ? `${snapshot.taskTitle} · 本次专注完成`
          : '本次专注完成',
      }).show()
    })
    registerIpcHandlers(dbHandle, timerService)
    createMainWindow(dbHandle)
    trayController = createTray(timerService, showMainWindow)
    log.info('[app] ready', {
      version: app.getVersion(),
      database: dbHandle.path,
      focusMinutes: settings.focusMinutes,
    })
  } catch (error) {
    timerService?.dispose()
    log.error('[app] bootstrap failed', error)
    dialog.showErrorBox(
      '番茄清单启动失败',
      error instanceof Error ? error.message : '数据库初始化失败',
    )
    app.quit()
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showMainWindow()
  })

  app.whenReady().then(() => {
    bootstrap()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0 && dbHandle) {
        createMainWindow(dbHandle)
      }
    })

    powerMonitor.on('suspend', () => {
      timerService?.pause()
      log.info('[power] suspended; timer paused')
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !trayController) {
      app.quit()
    }
  })

  app.on('will-quit', () => {
    trayController?.destroy()
    trayController = null
    timerService?.shutdown()
    timerService?.dispose()
    timerService = null
    if (dbHandle) {
      dbHandle.sqlite.close()
      dbHandle = null
      log.info('[db] closed')
    }
  })
}

process.on('uncaughtException', (error) => {
  log.error('[app] uncaught exception', error)
})

process.on('unhandledRejection', (reason) => {
  log.error('[app] unhandled rejection', reason)
})
