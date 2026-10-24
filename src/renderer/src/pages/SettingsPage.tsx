import { useEffect, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Database,
  DownloadSimple,
  FolderOpen,
  Gear,
} from '@phosphor-icons/react'
import { PageHeader } from '@renderer/components/layout/PageHeader'
import { useAppInfo, useSettings } from '@renderer/lib/queries'
import {
  FOCUS_BACKGROUNDS,
  type FocusBackground,
} from '@renderer/lib/focusBackgrounds'

export function SettingsPage() {
  const queryClient = useQueryClient()
  const settingsQuery = useSettings()
  const infoQuery = useAppInfo()
  const settings = settingsQuery.data
  const info = infoQuery.data

  const [focusMinutes, setFocusMinutes] = useState(30)
  const [milestoneReminder, setMilestoneReminder] = useState<'off' | 'toast'>('off')
  const [hideCompleted, setHideCompleted] = useState(false)
  const [focusBackground, setFocusBackground] = useState<FocusBackground>('fern')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dataBusy, setDataBusy] = useState<'export' | 'backup' | 'folder' | null>(null)
  const [dataMessage, setDataMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!settings) return
    setFocusMinutes(settings.focusMinutes)
    setMilestoneReminder(settings.milestoneReminder)
    setHideCompleted(settings.hideCompleted)
    setFocusBackground(settings.focusBackground)
  }, [settings])

  async function handleSave(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (focusMinutes < 1 || focusMinutes > 180) {
      setError('默认番茄时长必须在 1–180 分钟之间')
      return
    }

    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      const next = await window.api.settings.update({
        focusMinutes,
        milestoneReminder,
        hideCompleted,
        focusBackground,
      })
      queryClient.setQueryData(['settings'], next)
      setSaved(true)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="设置"
        subtitle="专注偏好、背景与本地数据管理。"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-tertiary)]">
          <Gear size={12} />
          M5
        </span>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-card p-5">
          <div className="flex items-center gap-2">
            <Gear size={15} className="text-[var(--accent)]" />
            <h2 className="text-[13px] font-semibold">专注偏好</h2>
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
            一个番茄默认 30 分钟，用于新建任务、独立专注和专注节点提醒。
          </p>

          <form onSubmit={(event) => void handleSave(event)} className="mt-4">
            <label
              htmlFor="focus-minutes"
              className="text-[11px] font-medium text-[var(--text-secondary)]"
            >
              默认番茄时长（分钟）
            </label>
            <input
              id="focus-minutes"
              type="number"
              min={1}
              max={180}
              value={focusMinutes}
              onChange={(event) => {
                setFocusMinutes(Number(event.target.value) || 1)
                setSaved(false)
              }}
              className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-3 text-[13px] outline-none focus:border-[var(--accent)]"
            />
            <p className="mt-1.5 text-[10px] text-[var(--text-tertiary)]">
              修改后会同步到专注页；正在进行的计时和已创建任务的预计时长不会被改动。
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="milestone-reminder"
                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  专注节点提醒
                </label>
                <select
                  id="milestone-reminder"
                  value={milestoneReminder}
                  onChange={(event) => {
                    setMilestoneReminder(event.target.value as 'off' | 'toast')
                    setSaved(false)
                  }}
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] outline-none focus:border-[var(--accent)]"
                >
                  <option value="off">关闭（默认）</option>
                  <option value="toast">只提示</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="focus-background"
                  className="block text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  专注背景
                </label>
                <select
                  id="focus-background"
                  value={focusBackground}
                  onChange={(event) => {
                    setFocusBackground(event.target.value as FocusBackground)
                    setSaved(false)
                  }}
                  className="mt-1.5 h-10 w-full rounded-[9px] border border-[var(--border)] bg-[var(--bg-app)] px-2 text-[12px] outline-none focus:border-[var(--accent)]"
                >
                  {Object.values(FOCUS_BACKGROUNDS).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="mt-4 flex items-center justify-between gap-3 rounded-[9px] bg-[var(--bg-app)] px-3 py-3">
              <span>
                <span className="block text-[12px] font-medium text-[var(--text-primary)]">
                  隐藏已完成任务
                </span>
                <span className="mt-0.5 block text-[10px] text-[var(--text-tertiary)]">
                  今天与清单视图默认收起已完成条目
                </span>
              </span>
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={(event) => {
                  setHideCompleted(event.target.checked)
                  setSaved(false)
                }}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>

            {error && (
              <p className="mt-3 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-[11px] text-[var(--accent-strong)]">
                {error}
              </p>
            )}

            <div className="mt-4 flex items-center justify-between">
              <span className="text-[10px] text-[var(--text-tertiary)]">
                {saved ? '已保存' : '修改后点击保存'}
              </span>
              <button
                type="submit"
                disabled={saving || settingsQuery.isLoading}
                className="h-9 rounded-lg bg-[var(--accent)] px-4 text-[12px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? '保存中…' : '保存设置'}
              </button>
            </div>
          </form>
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center gap-2">
            <Database size={15} className="text-[var(--accent)]" />
            <h2 className="text-[13px] font-semibold">数据与版本</h2>
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
            所有数据保存在本机 SQLite；无账号、无云端。
          </p>

          <dl className="mt-4 divide-y divide-[var(--border)]">
            <SettingRow label="应用版本" value={info?.appVersion ?? '—'} />
            <SettingRow label="Electron" value={info?.electronVersion ?? '—'} />
            <SettingRow label="SQLite" value={info?.database.sqliteVersion ?? '—'} />
            <SettingRow
              label="数据库迁移"
              value={info ? `${info.database.migrationsApplied} 条` : '—'}
            />
            <SettingRow
              label="清单数量"
              value={info ? `${info.database.lists} 个` : '—'}
            />
          </dl>

          <div className="mt-4 rounded-lg bg-[var(--bg-subtle)] px-3 py-2.5">
            <span className="text-[9px] font-medium text-[var(--text-tertiary)]">
              数据库路径
            </span>
            <p className="mt-1 break-all font-mono text-[10px] leading-relaxed text-[var(--text-secondary)]">
              {info?.database.path ?? '读取中…'}
            </p>
          </div>
        </section>
      </div>

      <section className="surface-card mt-4 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <DownloadSimple size={15} className="text-[var(--accent)]" />
              <h2 className="text-[13px] font-semibold">数据与备份</h2>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
              导出为 JSON，或在本机生成一份 SQLite 备份。不会上传到任何服务器。
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={dataBusy !== null}
              onClick={() => {
                setDataBusy('export')
                setDataMessage(null)
                window.api.data
                  .exportJson()
                  .then((result) => {
                    if (result) setDataMessage(`已导出：${result.path}`)
                  })
                  .catch((exportError) => {
                    setDataMessage(
                      exportError instanceof Error ? exportError.message : '导出失败',
                    )
                  })
                  .finally(() => setDataBusy(null))
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--bg-subtle)] px-3 text-[11px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <DownloadSimple size={13} />
              {dataBusy === 'export' ? '导出中…' : '导出 JSON'}
            </button>
            <button
              type="button"
              disabled={dataBusy !== null}
              onClick={() => {
                setDataBusy('backup')
                setDataMessage(null)
                window.api.data
                  .backup()
                  .then((result) => setDataMessage(`已备份：${result.path}`))
                  .catch((backupError) => {
                    setDataMessage(
                      backupError instanceof Error ? backupError.message : '备份失败',
                    )
                  })
                  .finally(() => setDataBusy(null))
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-[11px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Database size={13} />
              {dataBusy === 'backup' ? '备份中…' : '备份数据库'}
            </button>
            <button
              type="button"
              disabled={dataBusy !== null}
              onClick={() => {
                setDataBusy('folder')
                setDataMessage(null)
                window.api.data
                  .openFolder()
                  .catch((folderError) => {
                    setDataMessage(
                      folderError instanceof Error ? folderError.message : '打开失败',
                    )
                  })
                  .finally(() => setDataBusy(null))
              }}
              aria-label="打开数据目录"
              title="打开数据目录"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <FolderOpen size={14} />
            </button>
          </div>
        </div>
        {dataMessage && (
          <p className="mt-3 break-all rounded-lg bg-[var(--bg-subtle)] px-3 py-2 font-mono text-[10px] leading-relaxed text-[var(--text-secondary)]">
            {dataMessage}
          </p>
        )}
      </section>
    </div>
  )
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-[12px] text-[var(--text-secondary)]">{label}</dt>
      <dd className="text-[12px] font-medium text-[var(--text-primary)]">
        {value}
      </dd>
    </div>
  )
}
