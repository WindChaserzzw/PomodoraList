import fs from 'node:fs/promises'
import path from 'node:path'
import { app, dialog, shell } from 'electron'
import log from 'electron-log/main'
import type { BackupResult, ExportResult } from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { localDateKey } from './dateUtils'
import { getMainWindow } from '../windows/mainWindow'

export async function exportData(handle: DbHandle): Promise<ExportResult | null> {
  const window = getMainWindow()
  const options = {
    title: '导出番茄清单数据',
    defaultPath: path.join(
      app.getPath('documents'),
      `番茄清单-${localDateKey()}.json`,
    ),
    filters: [{ name: 'JSON', extensions: ['json'] }],
  }
  const result = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options)

  if (result.canceled || !result.filePath) return null

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    appVersion: app.getVersion(),
    lists: handle.sqlite.prepare('SELECT * FROM lists').all(),
    tasks: handle.sqlite.prepare('SELECT * FROM tasks').all(),
    tags: handle.sqlite.prepare('SELECT * FROM tags').all(),
    taskTags: handle.sqlite.prepare('SELECT * FROM task_tags').all(),
    focusSessions: handle.sqlite.prepare('SELECT * FROM focus_sessions').all(),
    settings: handle.sqlite.prepare('SELECT * FROM settings').all(),
  }

  await fs.writeFile(result.filePath, JSON.stringify(payload, null, 2), 'utf8')
  log.info('[data] exported', result.filePath)
  return { path: result.filePath }
}

export async function backupDatabase(handle: DbHandle): Promise<BackupResult> {
  const backupDir = path.join(app.getPath('userData'), 'backups')
  await fs.mkdir(backupDir, { recursive: true })
  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19)
  const destination = path.join(backupDir, `app-${stamp}.db`)
  await handle.sqlite.backup(destination)
  log.info('[data] backup created', destination)
  return { path: destination }
}

export async function openDataFolder(handle: DbHandle): Promise<void> {
  const result = await shell.openPath(path.dirname(handle.path))
  if (result) {
    throw new Error(result)
  }
}
