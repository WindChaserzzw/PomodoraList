import { app } from 'electron'
import type { SystemInfo } from '../../shared/contracts'
import type { DbHandle } from '../db/client'

export function getSystemInfo(handle: DbHandle): SystemInfo {
  const versionRow = handle.sqlite
    .prepare('SELECT sqlite_version() AS version')
    .get() as { version: string }

  let migrationsApplied = 0
  try {
    const migrationRow = handle.sqlite
      .prepare('SELECT COUNT(*) AS count FROM __drizzle_migrations')
      .get() as { count: number }
    migrationsApplied = migrationRow.count
  } catch {
    migrationsApplied = 0
  }

  const listRow = handle.sqlite
    .prepare('SELECT COUNT(*) AS count FROM lists WHERE deleted_at IS NULL')
    .get() as { count: number }

  return {
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron ?? '',
    chromeVersion: process.versions.chrome ?? '',
    nodeVersion: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    isPackaged: app.isPackaged,
    database: {
      path: handle.path,
      sqliteVersion: versionRow.version,
      migrationsApplied,
      lists: listRow.count,
    },
  }
}
