import { contextBridge, ipcRenderer } from 'electron'
import type { Api, MilestoneEvent, TimerSnapshot } from '../shared/contracts'
import { IPC_CHANNELS, IPC_EVENTS, type IpcResult } from '../shared/ipc'

class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const result = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>
  if (!result.ok) {
    throw new ApiError(result.error.code, result.error.message)
  }
  return result.data
}

const api: Api = {
  system: {
    getInfo: () => invoke(IPC_CHANNELS.systemGetInfo),
  },
  lists: {
    list: () => invoke(IPC_CHANNELS.listsList),
    create: (input) => invoke(IPC_CHANNELS.listsCreate, input),
    update: (input) => invoke(IPC_CHANNELS.listsUpdate, input),
    remove: (input) => invoke(IPC_CHANNELS.listsRemove, input),
    reorder: (input) => invoke(IPC_CHANNELS.listsReorder, input),
    ensureDaily: (input) => invoke(IPC_CHANNELS.listsEnsureDaily, input),
  },
  tasks: {
    list: (input) => invoke(IPC_CHANNELS.tasksList, input),
    create: (input) => invoke(IPC_CHANNELS.tasksCreate, input),
    update: (input) => invoke(IPC_CHANNELS.tasksUpdate, input),
    setDone: (input) => invoke(IPC_CHANNELS.tasksSetDone, input),
    remove: (input) => invoke(IPC_CHANNELS.tasksRemove, input),
    reorder: (input) => invoke(IPC_CHANNELS.tasksReorder, input),
  },
  stats: {
    dashboard: () => invoke(IPC_CHANNELS.statsDashboard),
    focusToday: () => invoke(IPC_CHANNELS.statsFocusToday),
    overview: () => invoke(IPC_CHANNELS.statsOverview),
  },
  window: {
    toggleFullscreen: () => invoke(IPC_CHANNELS.windowToggleFullscreen),
  },
  tags: {
    list: () => invoke(IPC_CHANNELS.tagsList),
    create: (input) => invoke(IPC_CHANNELS.tagsCreate, input),
    remove: (input) => invoke(IPC_CHANNELS.tagsRemove, input),
  },
  focus: {
    taskSessions: (input) => invoke(IPC_CHANNELS.focusTaskSessions, input),
  },
  data: {
    exportJson: () => invoke(IPC_CHANNELS.dataExport),
    backup: () => invoke(IPC_CHANNELS.dataBackup),
    openFolder: () => invoke(IPC_CHANNELS.dataOpenFolder),
  },
  settings: {
    get: () => invoke(IPC_CHANNELS.settingsGet),
    update: (input) => invoke(IPC_CHANNELS.settingsUpdate, input),
  },
  timer: {
    get: () => invoke(IPC_CHANNELS.timerGet),
    loadTask: (input) => invoke(IPC_CHANNELS.timerLoadTask, input),
    detach: () => invoke(IPC_CHANNELS.timerDetach),
    start: () => invoke(IPC_CHANNELS.timerStart),
    pause: () => invoke(IPC_CHANNELS.timerPause),
    toggle: () => invoke(IPC_CHANNELS.timerToggle),
    reset: () => invoke(IPC_CHANNELS.timerReset),
    seek: (input) => invoke(IPC_CHANNELS.timerSeek, input),
    completeTask: () => invoke(IPC_CHANNELS.timerCompleteTask),
    stop: () => invoke(IPC_CHANNELS.timerStop),
    onChanged: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, snapshot: TimerSnapshot) => {
        callback(snapshot)
      }
      ipcRenderer.on(IPC_EVENTS.timerChanged, listener)
      return () => {
        ipcRenderer.removeListener(IPC_EVENTS.timerChanged, listener)
      }
    },
    onMilestone: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: MilestoneEvent) => {
        callback(payload)
      }
      ipcRenderer.on(IPC_EVENTS.timerMilestone, listener)
      return () => {
        ipcRenderer.removeListener(IPC_EVENTS.timerMilestone, listener)
      }
    },
  },
}

contextBridge.exposeInMainWorld('api', api)
