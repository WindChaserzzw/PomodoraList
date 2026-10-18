import log from 'electron-log/main'
import {
  appSettingsSchema,
  DEFAULT_SETTINGS,
  type AppSettings,
  type UpdateSettingsInput,
} from '../../shared/contracts'
import type { DbHandle } from '../db/client'
import { settings } from '../db/schema'

export function getAppSettings(handle: DbHandle): AppSettings {
  const rows = handle.db.select().from(settings).all()
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS }

  for (const row of rows) {
    if (!(row.key in merged)) continue
    try {
      merged[row.key] = JSON.parse(row.valueJson)
    } catch {
      log.warn('[settings] invalid JSON, ignored', { key: row.key })
    }
  }

  const parsed = appSettingsSchema.safeParse(merged)
  if (!parsed.success) {
    log.warn('[settings] invalid shape, falling back to defaults', parsed.error)
    return DEFAULT_SETTINGS
  }

  return parsed.data
}

export function updateAppSettings(
  handle: DbHandle,
  patch: UpdateSettingsInput,
): AppSettings {
  const current = getAppSettings(handle)
  appSettingsSchema.parse({ ...current, ...patch })
  const now = new Date().toISOString()

  const apply = handle.sqlite.transaction(() => {
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) continue
      handle.db
        .insert(settings)
        .values({
          key,
          valueJson: JSON.stringify(value),
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: settings.key,
          set: {
            valueJson: JSON.stringify(value),
            updatedAt: now,
          },
        })
        .run()
    }
  })

  apply()
  return getAppSettings(handle)
}
