import path from 'node:path'
import { app, Menu, nativeImage, Tray } from 'electron'
import log from 'electron-log/main'
import type { TimerSnapshot } from '../../shared/contracts'
import type { TimerService } from '../services/timerService'

export interface TrayController {
  destroy: () => void
}

function formatTime(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function iconPath(): string {
  const name = process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png'
  return app.isPackaged
    ? path.join(process.resourcesPath, name)
    : path.join(app.getAppPath(), 'resources', name)
}

function buildMenu(
  timer: TimerService,
  snapshot: TimerSnapshot,
  showWindow: () => void,
): Menu {
  const running = snapshot.status === 'running'
  const paused = snapshot.status === 'paused'
  const hasTask = Boolean(snapshot.taskId)
  const canToggle =
    snapshot.status === 'running' ||
    snapshot.status === 'paused' ||
    (hasTask ? snapshot.status !== 'finished' : true)

  return Menu.buildFromTemplate([
    {
      label: '打开番茄清单',
      click: showWindow,
    },
    {
      label:
        snapshot.taskTitle ??
        (snapshot.status === 'idle'
          ? '独立专注（未绑定任务）'
          : '独立专注'),
      enabled: false,
    },
    { type: 'separator' },
    {
      label: running ? '暂停专注' : paused ? '继续专注' : '开始专注',
      enabled: canToggle,
      click: () => {
        try {
          timer.toggle()
        } catch (error) {
          log.warn('[tray] toggle failed', error)
          showWindow()
        }
      },
    },
    {
      label: '结束本次专注',
      enabled: running || paused,
      click: () => {
        try {
          timer.stop()
        } catch (error) {
          log.warn('[tray] stop failed', error)
        }
      },
    },
    {
      label: '重置倒计时',
      enabled: hasTask,
      click: () => {
        try {
          timer.reset()
        } catch (error) {
          log.warn('[tray] reset failed', error)
        }
      },
    },
    { type: 'separator' },
    {
      label: '退出番茄清单',
      click: () => app.quit(),
    },
  ])
}

export function createTray(
  timer: TimerService,
  showWindow: () => void,
): TrayController | null {
  const image = nativeImage.createFromPath(iconPath())
  if (image.isEmpty()) {
    log.warn('[tray] icon is empty, tray disabled')
    return null
  }
  if (process.platform === 'darwin') {
    image.setTemplateImage(true)
  }

  const tray = new Tray(image)
  tray.setToolTip('番茄清单')

  const update = (): void => {
    const snapshot = timer.getSnapshot()
    const time = formatTime(snapshot.remainingMs)
    const task = snapshot.taskTitle ? ` · ${snapshot.taskTitle}` : ''
    tray.setToolTip(`番茄清单 · ${time}${task}`)
    if (process.platform === 'darwin') {
      tray.setTitle(time, { fontType: 'monospacedDigit' })
    }
  }

  update()
  const unsubscribe = timer.onChange(update)

  tray.on('click', showWindow)
  tray.on('right-click', () => {
    tray.popUpContextMenu(buildMenu(timer, timer.getSnapshot(), showWindow))
  })

  log.info('[tray] ready')

  return {
    destroy: () => {
      unsubscribe()
      tray.destroy()
    },
  }
}
