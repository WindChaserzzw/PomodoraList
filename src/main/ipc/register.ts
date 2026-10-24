import { BrowserWindow, ipcMain } from 'electron'
import log from 'electron-log/main'
import { ZodError, type ZodType } from 'zod'
import {
  createListInputSchema,
  createTaskInputSchema,
  ensureDailyListInputSchema,
  setTaskDoneInputSchema,
  taskIdInputSchema,
  taskSessionsInputSchema,
  createTagInputSchema,
  tagIdInputSchema,
  reorderInputSchema,
  taskListInputSchema,
  updateListInputSchema,
  updateSettingsInputSchema,
  updateTaskInputSchema,
  timerLoadTaskInputSchema,
  timerSeekInputSchema,
} from '../../shared/contracts'
import { IPC_CHANNELS, type IpcResult } from '../../shared/ipc'
import type { DbHandle } from '../db/client'
import { backupDatabase, exportData, openDataFolder } from '../services/dataService'
import { getDashboardStats } from '../services/dashboardService'
import {
  getFocusToday,
  getTaskFocusSessions,
} from '../services/focusService'
import { getStatsOverview } from '../services/statsService'
import { ServiceError } from '../services/errors'
import {
  createList,
  ensureDailyList,
  listListSummaries,
  removeList,
  updateList,
  reorderList,
} from '../services/listService'
import {
  getAppSettings,
  updateAppSettings,
} from '../services/settingsService'
import { getSystemInfo } from '../services/systemService'
import { createTag, listTags, removeTag } from '../services/tagService'
import {
  createTask,
  listTasks,
  reorderTask,
  removeTask,
  setTaskDone,
  updateTask,
} from '../services/taskService'
import type { TimerService } from '../services/timerService'

type Handler<I, O> = (input: I) => O | Promise<O>

function registerHandler<I, O>(
  channel: string,
  schema: ZodType<I> | undefined,
  handler: Handler<I, O>,
): void {
  ipcMain.removeHandler(channel)
  ipcMain.handle(channel, async (_event, rawInput): Promise<IpcResult<O>> => {
    try {
      const input = (schema ? schema.parse(rawInput) : (undefined as I))
      return { ok: true, data: await handler(input) }
    } catch (error) {
      if (error instanceof ZodError) {
        const message = error.issues[0]?.message ?? '参数不合法'
        log.warn(`[ipc] ${channel} validation failed`, message)
        return {
          ok: false,
          error: { code: 'VALIDATION', message },
        }
      }

      if (error instanceof ServiceError) {
        log.warn(`[ipc] ${channel} rejected`, error.message)
        return {
          ok: false,
          error: { code: error.code, message: error.message },
        }
      }

      log.error(`[ipc] ${channel} failed`, error)
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '操作失败，请稍后重试',
        },
      }
    }
  })
}

export function registerIpcHandlers(
  handle: DbHandle,
  timerService: TimerService,
): void {
  registerHandler(IPC_CHANNELS.systemGetInfo, undefined, () => getSystemInfo(handle))
  registerHandler(IPC_CHANNELS.listsList, undefined, () => listListSummaries(handle))
  registerHandler(IPC_CHANNELS.listsCreate, createListInputSchema, (input) =>
    createList(handle, input),
  )
  registerHandler(IPC_CHANNELS.listsUpdate, updateListInputSchema, (input) =>
    updateList(handle, input),
  )
  registerHandler(IPC_CHANNELS.listsRemove, taskIdInputSchema, (input) =>
    removeList(handle, input.id),
  )
  registerHandler(IPC_CHANNELS.listsReorder, reorderInputSchema, (input) =>
    reorderList(handle, input),
  )
  registerHandler(
    IPC_CHANNELS.listsEnsureDaily,
    ensureDailyListInputSchema,
    (input) => ensureDailyList(handle, input.date),
  )

  registerHandler(IPC_CHANNELS.tasksList, taskListInputSchema, (input) =>
    listTasks(handle, input),
  )
  registerHandler(IPC_CHANNELS.tasksCreate, createTaskInputSchema, (input) =>
    createTask(handle, input),
  )
  registerHandler(IPC_CHANNELS.tasksUpdate, updateTaskInputSchema, (input) =>
    updateTask(handle, input),
  )
  registerHandler(IPC_CHANNELS.tasksSetDone, setTaskDoneInputSchema, (input) =>
    setTaskDone(handle, input),
  )
  registerHandler(IPC_CHANNELS.tasksRemove, taskIdInputSchema, (input) => {
    removeTask(handle, input.id)
  })
  registerHandler(IPC_CHANNELS.tasksReorder, reorderInputSchema, (input) =>
    reorderTask(handle, input),
  )

  registerHandler(IPC_CHANNELS.statsDashboard, undefined, () =>
    getDashboardStats(handle),
  )
  registerHandler(IPC_CHANNELS.statsFocusToday, undefined, () =>
    getFocusToday(handle),
  )
  registerHandler(IPC_CHANNELS.statsOverview, undefined, () =>
    getStatsOverview(handle),
  )
  registerHandler(
    IPC_CHANNELS.focusTaskSessions,
    taskSessionsInputSchema,
    (input) => getTaskFocusSessions(handle, input.taskId),
  )

  registerHandler(IPC_CHANNELS.tagsList, undefined, () => listTags(handle))
  registerHandler(IPC_CHANNELS.tagsCreate, createTagInputSchema, (input) =>
    createTag(handle, input),
  )
  registerHandler(IPC_CHANNELS.tagsRemove, tagIdInputSchema, (input) =>
    removeTag(handle, input.id),
  )

  registerHandler(IPC_CHANNELS.dataExport, undefined, () => exportData(handle))
  registerHandler(IPC_CHANNELS.dataBackup, undefined, () => backupDatabase(handle))
  registerHandler(IPC_CHANNELS.dataOpenFolder, undefined, () =>
    openDataFolder(handle),
  )

  ipcMain.handle(
    IPC_CHANNELS.windowToggleFullscreen,
    (event): IpcResult<boolean> => {
      const window = BrowserWindow.fromWebContents(event.sender)
      if (!window) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: '窗口不存在' },
        }
      }
      const next = !window.isFullScreen()
      window.setFullScreen(next)
      return { ok: true, data: next }
    },
  )

  registerHandler(IPC_CHANNELS.settingsGet, undefined, () =>
    getAppSettings(handle),
  )
  registerHandler(IPC_CHANNELS.settingsUpdate, updateSettingsInputSchema, (input) => {
    const next = updateAppSettings(handle, input)
    timerService.setDefaultDuration(next.focusMinutes * 60_000)
    timerService.setMilestoneMode(next.milestoneReminder)
    return next
  })

  registerHandler(IPC_CHANNELS.timerGet, undefined, () =>
    timerService.getSnapshot(),
  )
  registerHandler(IPC_CHANNELS.timerLoadTask, timerLoadTaskInputSchema, (input) =>
    timerService.loadTask(input.taskId),
  )
  registerHandler(IPC_CHANNELS.timerDetach, undefined, () =>
    timerService.detachTask(),
  )
  registerHandler(IPC_CHANNELS.timerStart, undefined, () => timerService.start())
  registerHandler(IPC_CHANNELS.timerPause, undefined, () => timerService.pause())
  registerHandler(IPC_CHANNELS.timerToggle, undefined, () => timerService.toggle())
  registerHandler(IPC_CHANNELS.timerReset, undefined, () => timerService.reset())
  registerHandler(IPC_CHANNELS.timerSeek, timerSeekInputSchema, (input) =>
    timerService.seek(input.remainingMs),
  )
  registerHandler(IPC_CHANNELS.timerCompleteTask, undefined, () =>
    timerService.completeTask(),
  )
  registerHandler(IPC_CHANNELS.timerStop, undefined, () => timerService.stop())

  log.info('[ipc] handlers registered')
}
