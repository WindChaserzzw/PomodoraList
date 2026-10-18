import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  Bread,
  CalendarBlank,
  CalendarCheck,
  CheckCircle,
  Database,
  DotsSixVertical,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Sun,
  Tag,
  Timer,
  Trash,
  Tray,
  X,
} from '@phosphor-icons/react'
import {
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { ListDialog } from '@renderer/components/lists/ListDialog'
import { TagDialog } from '@renderer/components/tags/TagDialog'
import type { TaskListSummary } from '@shared/contracts'
import { useQueryClient } from '@tanstack/react-query'
import {
  invalidateTaskData,
  useDashboard,
  useLists,
  useSettings,
  useTags,
} from '@renderer/lib/queries'
import {
  cn,
  formatShortDuration,
} from '@renderer/lib/utils'
import { formatTimer, useTimerStore } from '@renderer/stores/timer'
import { useUiStore } from '@renderer/stores/ui'

interface NavItemProps {
  to: string
  label: string
  icon: ReactNode
  meta?: ReactNode
  collapsed: boolean
  end?: boolean
}

function NavItem({ to, label, icon, meta, collapsed, end }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'group flex h-10 items-center gap-3 rounded-[9px] px-3 text-[13px] transition-colors',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
        )
      }
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center">
        {icon}
      </span>
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
          {meta}
        </>
      )}
    </NavLink>
  )
}

function CountMeta({ left, right }: { left: string; right: string }) {
  return (
    <span className="flex items-center gap-2 text-[11px] tabular-nums text-[var(--text-tertiary)]">
      <span>{left}</span>
      <span>{right}</span>
    </span>
  )
}

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed)
  const queryClient = useQueryClient()
  const listsQuery = useLists()
  const tagsQuery = useTags()
  const settingsQuery = useSettings()
  const dashboardQuery = useDashboard()
  const timer = useTimerStore((state) => state.snapshot)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [search, setSearch] = useState('')
  const [listDialogOpen, setListDialogOpen] = useState(false)
  const [editingList, setEditingList] = useState<TaskListSummary | null>(null)
  const [tagDialogOpen, setTagDialogOpen] = useState(false)
  const [draggingListId, setDraggingListId] = useState<string | null>(null)
  const [overListId, setOverListId] = useState<string | null>(null)
  const [listMenu, setListMenu] = useState<{
    list: TaskListSummary
    x: number
    y: number
  } | null>(null)
  const listMenuRef = useRef<HTMLDivElement>(null)
  const [listActionError, setListActionError] = useState<string | null>(null)

  const focusMinutes = settingsQuery.data?.focusMinutes ?? 30
  const counts = dashboardQuery.data?.counts
  const searchParamString = searchParams.toString()
  const timerActive = timer.status === 'running' || timer.status === 'paused'
  const focusMeta = timerActive
    ? formatTimer(timer.remainingMs)
    : timer.status === 'finished'
      ? '完成'
      : `${focusMinutes}m`

  useEffect(() => {
    if (location.pathname === '/search') {
      setSearch(searchParams.get('q') ?? '')
    } else {
      setSearch('')
    }
  }, [location.pathname, searchParamString])

  useEffect(() => {
    if (!listMenu) return
    function closeMenu(): void {
      setListMenu(null)
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') closeMenu()
    }
    function onPointerDown(event: PointerEvent): void {
      if (
        listMenuRef.current &&
        event.target instanceof Node &&
        listMenuRef.current.contains(event.target)
      ) {
        return
      }
      closeMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', closeMenu)
    window.addEventListener('scroll', closeMenu, true)
    document.addEventListener('pointerdown', onPointerDown)
    requestAnimationFrame(() => {
      listMenuRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', closeMenu)
      window.removeEventListener('scroll', closeMenu, true)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [listMenu])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLocaleLowerCase() === 'k'
      ) {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function submitSearch(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search')
  }

  function openCreateList(): void {
    setEditingList(null)
    setListDialogOpen(true)
  }

  function openEditList(list: TaskListSummary): void {
    setEditingList(list)
    setListDialogOpen(true)
  }

  function openListMenu(
    event: React.MouseEvent<HTMLDivElement>,
    list: TaskListSummary,
  ): void {
    event.preventDefault()
    event.stopPropagation()
    setListActionError(null)
    setListMenu({ list, x: event.clientX, y: event.clientY })
  }

  async function handleDeleteList(): Promise<void> {
    if (!listMenu) return
    const list = listMenu.list
    setListMenu(null)
    if (list.id === 'inbox') return
    const confirmed = window.confirm(
      `删除清单「${list.name}」？\n清单里的任务会移动到收件箱。`,
    )
    if (!confirmed) return
    try {
      await window.api.lists.remove({ id: list.id })
      invalidateTaskData(queryClient)
      if (location.pathname === `/list/${list.id}`) {
        navigate('/today')
      }
    } catch (deleteError) {
      setListActionError(
        deleteError instanceof Error ? deleteError.message : '删除清单失败',
      )
    }
  }

  async function handleListDrop(
    event: React.DragEvent<HTMLDivElement>,
    target: TaskListSummary,
  ): Promise<void> {
    event.preventDefault()
    const sourceId = event.dataTransfer.getData('text/plain')
    setOverListId(null)
    setDraggingListId(null)
    if (!sourceId || sourceId === target.id) return
    const rect = event.currentTarget.getBoundingClientRect()
    const position =
      event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
    try {
      await window.api.lists.reorder({
        id: sourceId,
        targetId: target.id,
        position,
      })
      void queryClient.invalidateQueries({ queryKey: ['lists'] })
    } catch (error) {
      console.error('[sidebar] list reorder failed', error)
    }
  }

  return (
    <>
      <aside
        aria-label="侧边栏"
        className={cn(
          'flex h-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-surface)] transition-[width] duration-200',
          collapsed ? 'w-16' : 'w-[272px]',
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
          {!collapsed && (
            <form
              role="search"
              onSubmit={submitSearch}
              className="mb-3 flex h-9 items-center gap-2 rounded-[9px] bg-[var(--bg-subtle)] px-3"
            >
              <MagnifyingGlass
                size={15}
                className="shrink-0 text-[var(--text-tertiary)]"
              />
              <input
                ref={searchInputRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索任务"
                aria-label="搜索任务"
                className="min-w-0 flex-1 bg-transparent text-[12px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
              />
              {search ? (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => {
                    setSearch('')
                    navigate('/today')
                  }}
                  className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                >
                  <X size={13} />
                </button>
              ) : (
                <kbd className="text-[9px] text-[var(--text-tertiary)]">
                  ⌘K
                </kbd>
              )}
            </form>
          )}

          <nav className="flex flex-col gap-0.5" aria-label="任务视图">
            <NavItem
              to="/today"
              label="今天"
              end
              collapsed={collapsed}
              icon={<Sun size={19} color="#3BA55D" weight="regular" />}
              meta={
                <CountMeta
                  left={formatShortDuration(counts?.today.minutes ?? 0)}
                  right={String(counts?.today.count ?? 0)}
                />
              }
            />
            <NavItem
              to="/tomorrow"
              label="明天"
              collapsed={collapsed}
              icon={<Bread size={19} color="#DF8C4E" weight="regular" />}
              meta={
                <CountMeta
                  left={formatShortDuration(counts?.tomorrow.minutes ?? 0)}
                  right={String(counts?.tomorrow.count ?? 0)}
                />
              }
            />
            <NavItem
              to="/week"
              label="本周"
              collapsed={collapsed}
              icon={<CalendarBlank size={19} color="#8A6DE9" weight="regular" />}
              meta={
                <CountMeta
                  left={formatShortDuration(counts?.week.minutes ?? 0)}
                  right={String(counts?.week.count ?? 0)}
                />
              }
            />
            <NavItem
              to="/focus"
              label="专注"
              end
              collapsed={collapsed}
              icon={<Timer size={19} color="var(--accent)" weight="regular" />}
              meta={
                <span
                  className={cn(
                    'flex items-center gap-1.5 text-[11px] tabular-nums',
                    timer.status === 'paused'
                      ? 'text-[var(--warning)]'
                      : 'text-[var(--accent)]',
                  )}
                >
                  {focusMeta}
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      timer.status === 'paused'
                        ? 'bg-[var(--warning)]'
                        : timer.status === 'finished'
                          ? 'bg-[var(--success)]'
                          : 'bg-[var(--accent)]',
                    )}
                  />
                </span>
              }
            />
            <NavItem
              to="/planned"
              label="已计划"
              collapsed={collapsed}
              icon={<CalendarCheck size={19} color="#4C9DF2" weight="regular" />}
              meta={
                <CountMeta
                  left={formatShortDuration(counts?.planned.minutes ?? 0)}
                  right={String(counts?.planned.count ?? 0)}
                />
              }
            />
            <NavItem
              to="/completed"
              label="已完成"
              collapsed={collapsed}
              icon={<CheckCircle size={19} color="#A9AAAC" weight="regular" />}
              meta={
                <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
                  {counts?.completed.count ?? 0}
                </span>
              }
            />
            <NavItem
              to="/tasks"
              label="任务"
              collapsed={collapsed}
              icon={<Tray size={19} color="#4C9DF2" weight="regular" />}
              meta={
                <CountMeta
                  left={formatShortDuration(counts?.tasks.minutes ?? 0)}
                  right={String(counts?.tasks.count ?? 0)}
                />
              }
            />
          </nav>

          {!collapsed && (
            <div className="mt-7">
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="text-[11px] font-medium text-[var(--text-tertiary)]">
                  清单
                </span>
                <button
                  type="button"
                  onClick={openCreateList}
                  aria-label="创建清单"
                  title="创建清单"
                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <Plus size={13} />
                </button>
              </div>

              {listsQuery.isLoading && (
                <div className="space-y-2 px-2 py-1">
                  <div className="h-4 w-28 animate-pulse rounded bg-[var(--bg-subtle)]" />
                  <div className="h-4 w-20 animate-pulse rounded bg-[var(--bg-subtle)]" />
                </div>
              )}

              {listsQuery.isError && (
                <p className="px-2 text-[11px] text-[var(--accent-strong)]">
                  清单加载失败
                </p>
              )}

              <div className="flex flex-col gap-0.5">
                {listsQuery.data?.map((list) => (
                  <div
                    key={list.id}
                    className={cn(
                      'group/list relative rounded-[9px]',
                      overListId === list.id && 'ring-1 ring-[var(--accent)]/40',
                      draggingListId === list.id && 'opacity-50',
                    )}
                    onDragOver={(event) => {
                      event.preventDefault()
                      event.dataTransfer.dropEffect = 'move'
                      setOverListId(list.id)
                    }}
                    onDragLeave={() =>
                      setOverListId((current) =>
                        current === list.id ? null : current,
                      )
                    }
                    onDrop={(event) => void handleListDrop(event, list)}
                    onContextMenu={(event) => openListMenu(event, list)}
                  >
                    {list.id !== 'inbox' && (
                      <button
                        type="button"
                        draggable
                        aria-label={`拖动排序 ${list.name}`}
                        title="拖动排序"
                        onClick={(event) => event.stopPropagation()}
                        onDoubleClick={(event) => event.stopPropagation()}
                        onDragStart={(event) => {
                          event.stopPropagation()
                          event.dataTransfer.effectAllowed = 'move'
                          event.dataTransfer.setData('text/plain', list.id)
                          setDraggingListId(list.id)
                        }}
                        onDragEnd={() => {
                          setDraggingListId(null)
                          setOverListId(null)
                        }}
                        className="absolute left-1 top-1/2 z-10 flex h-6 w-4 -translate-y-1/2 cursor-grab items-center justify-center text-[var(--text-tertiary)] opacity-0 transition-opacity group-hover/list:opacity-60 hover:opacity-100 active:cursor-grabbing"
                      >
                        <DotsSixVertical size={11} />
                      </button>
                    )}
                    <NavLink
                      to={`/list/${list.id}`}
                      draggable={false}
                      className={({ isActive }) =>
                        cn(
                          'flex h-9 items-center gap-3 rounded-[9px] py-0 pr-9 text-[13px] transition-colors',
                          list.id === 'inbox' ? 'pl-3' : 'pl-6',
                          isActive
                            ? 'bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                        )
                      }
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: list.color }}
                      />
                      <span className="min-w-0 flex-1 truncate">{list.name}</span>
                      <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
                        {list.openTaskCount}
                      </span>
                    </NavLink>
                    <button
                      type="button"
                      onClick={() => openEditList(list)}
                      aria-label={`编辑清单 ${list.name}`}
                      title="编辑清单"
                      className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[var(--text-tertiary)] opacity-0 transition-opacity hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus:opacity-100 group-hover/list:opacity-100"
                    >
                      <PencilSimple size={12} />
                    </button>
                  </div>
                ))}
              </div>
              {listActionError && (
                <p className="mt-1 px-2 text-[10px] leading-4 text-[var(--accent-strong)]">
                  {listActionError}
                </p>
              )}
            </div>
          )}

          {!collapsed && (
            <div className="mt-7">
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-tertiary)]">
                  <Tag size={12} />
                  标签
                </span>
                <button
                  type="button"
                  onClick={() => setTagDialogOpen(true)}
                  aria-label="创建标签"
                  title="创建标签"
                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <Plus size={13} />
                </button>
              </div>

              {tagsQuery.isLoading && (
                <div className="space-y-2 px-2 py-1">
                  <div className="h-4 w-20 animate-pulse rounded bg-[var(--bg-subtle)]" />
                  <div className="h-4 w-16 animate-pulse rounded bg-[var(--bg-subtle)]" />
                </div>
              )}

              <div className="flex flex-col gap-0.5">
                {tagsQuery.data?.map((tag) => (
                  <NavLink
                    key={tag.id}
                    to={`/tag/${tag.id}`}
                    className={({ isActive }) =>
                      cn(
                        'flex h-8 items-center gap-3 rounded-[9px] px-3 text-[12px] transition-colors',
                        isActive
                          ? 'bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                      )
                    }
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: tag.color }}
                    />
                    <span className="min-w-0 flex-1 truncate">{tag.name}</span>
                    <span className="text-[10px] tabular-nums text-[var(--text-tertiary)]">
                      {tag.taskCount}
                    </span>
                  </NavLink>
                ))}
                {tagsQuery.data?.length === 0 && (
                  <p className="px-2 py-1 text-[10px] leading-4 text-[var(--text-tertiary)]">
                    创建标签，给任务做轻量归类。
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[var(--border)] p-3">
          <button
            type="button"
            onClick={openCreateList}
            className={cn(
              'flex h-9 w-full items-center gap-2 rounded-[9px] text-[13px] font-medium text-[var(--accent-strong)] transition-colors hover:bg-[var(--accent-soft)]',
              collapsed ? 'justify-center' : 'px-2',
            )}
            title="创建清单"
          >
            <Plus size={16} weight="bold" />
            {!collapsed && <span className="flex-1 text-left">创建清单</span>}
          </button>
          <div
            className={cn(
              'mt-2 flex items-center gap-2 text-[10px] text-[var(--text-tertiary)]',
              collapsed ? 'justify-center' : 'px-2',
            )}
            title="数据保存在本机 SQLite"
          >
            <Database size={13} />
            {!collapsed && <span>SQLite · 本地</span>}
          </div>
        </div>
      </aside>

      <ListDialog
        open={listDialogOpen}
        onOpenChange={(next) => {
          setListDialogOpen(next)
          if (!next) setEditingList(null)
        }}
        list={editingList}
      />
      <TagDialog open={tagDialogOpen} onOpenChange={setTagDialogOpen} />

      {listMenu &&
        createPortal(
          <div
            ref={listMenuRef}
            role="menu"
            aria-label={`清单操作 ${listMenu.list.name}`}
            className="fixed z-[60] w-[190px] rounded-[11px] border border-[var(--border)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-menu)]"
            style={{
              left: Math.min(listMenu.x, window.innerWidth - 198),
              top: Math.min(listMenu.y, window.innerHeight - 124),
            }}
            onContextMenu={(event) => event.preventDefault()}
          >
            <p className="truncate px-2 py-1.5 text-[10px] text-[var(--text-tertiary)]">
              {listMenu.list.name}
            </p>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const list = listMenu.list
                setListMenu(null)
                openEditList(list)
              }}
              className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <PencilSimple size={13} />
              编辑清单
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={listMenu.list.id === 'inbox'}
              title={
                listMenu.list.id === 'inbox' ? '收件箱不能删除' : '删除清单'
              }
              onClick={() => void handleDeleteList()}
              className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[12px] text-[var(--accent-strong)] hover:bg-[var(--accent-soft)] disabled:cursor-default disabled:opacity-40"
            >
              <Trash size={13} />
              删除清单
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}
