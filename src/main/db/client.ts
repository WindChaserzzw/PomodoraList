import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { app } from 'electron'
import log from 'electron-log/main'
import { DEFAULT_SETTINGS } from '../../shared/contracts'
import * as schema from './schema'
import { lists, settings } from './schema'

export interface DbHandle {
  db: BetterSQLite3Database<typeof schema>
  sqlite: Database.Database
  path: string
  migrationsFolder: string
}

const INBOX_ID = 'inbox'

function nowIso(): string {
  return new Date().toISOString()
}

function resolveMigrationsFolder(): string {
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'migrations')]
    : [
        path.join(app.getAppPath(), 'src/main/db/migrations'),
        path.join(process.cwd(), 'src/main/db/migrations'),
      ]

  const folder = candidates.find((candidate) =>
    fs.existsSync(path.join(candidate, 'meta', '_journal.json')),
  )

  if (!folder) {
    throw new Error(
      `找不到数据库迁移目录。已检查：\n${candidates.join('\n')}\n请先执行 pnpm db:generate`,
    )
  }

  return folder
}

function seed(db: BetterSQLite3Database<typeof schema>): void {
  const now = nowIso()

  db.insert(lists)
    .values({
      id: INBOX_ID,
      name: '收件箱',
      color: '#EA615A',
      icon: 'tray',
      sortKey: 'a0',
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .run()

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    db.insert(settings)
      .values({
        key,
        valueJson: JSON.stringify(value),
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run()
  }
}

export function createDatabase(): DbHandle {
  const dataDir = path.join(app.getPath('userData'), 'data')
  fs.mkdirSync(dataDir, { recursive: true })

  const dbPath = path.join(dataDir, 'app.db')
  const migrationsFolder = resolveMigrationsFolder()
  const sqlite = new Database(dbPath)

  try {
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')
    sqlite.pragma('busy_timeout = 5000')
    sqlite.pragma('synchronous = NORMAL')

    const db = drizzle(sqlite, { schema })
    migrate(db, { migrationsFolder })
    seed(db)

    log.info('[db] ready', { dbPath, migrationsFolder })

    return { db, sqlite, path: dbPath, migrationsFolder }
  } catch (error) {
    sqlite.close()
    throw error
  }
}

export { INBOX_ID }
