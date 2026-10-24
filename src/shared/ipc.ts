export const IPC_CHANNELS = {
  systemGetInfo: 'system:get-info',
  listsList: 'lists:list',
  listsCreate: 'lists:create',
  listsUpdate: 'lists:update',
  listsRemove: 'lists:remove',
  listsEnsureDaily: 'lists:ensure-daily',
  tasksList: 'tasks:list',
  tasksCreate: 'tasks:create',
  tasksUpdate: 'tasks:update',
  tasksSetDone: 'tasks:set-done',
  tasksRemove: 'tasks:remove',
  statsDashboard: 'stats:dashboard',
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  timerGet: 'timer:get',
  timerLoadTask: 'timer:load-task',
  timerDetach: 'timer:detach',
  timerStart: 'timer:start',
  timerPause: 'timer:pause',
  timerToggle: 'timer:toggle',
  timerReset: 'timer:reset',
  timerSeek: 'timer:seek',
  timerCompleteTask: 'timer:complete-task',
  timerStop: 'timer:stop',
  statsFocusToday: 'stats:focus-today',
  statsOverview: 'stats:overview',
  focusTaskSessions: 'focus:task-sessions',
  tagsList: 'tags:list',
  tagsCreate: 'tags:create',
  tagsRemove: 'tags:remove',
  tasksReorder: 'tasks:reorder',
  listsReorder: 'lists:reorder',
  windowToggleFullscreen: 'window:toggle-fullscreen',
  dataExport: 'data:export',
  dataBackup: 'data:backup',
  dataOpenFolder: 'data:open-folder',
} as const

export const IPC_EVENTS = {
  timerChanged: 'timer:changed',
  timerMilestone: 'timer:milestone',
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]

export type IpcError = {
  code: string
  message: string
}

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: IpcError }
