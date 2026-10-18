import { useQuery, type QueryClient } from '@tanstack/react-query'
import type {
  AppSettings,
  DashboardStats,
  FocusSessionItem,
  FocusTodayStats,
  StatsOverview,
  SystemInfo,
  TagItem,
  TaskItem,
  TaskListInput,
  TaskListSummary,
} from '@shared/contracts'

function requireApi() {
  if (!window.api) {
    throw new Error('Electron preload 尚未就绪')
  }
  return window.api
}

export const queryKeys = {
  appInfo: ['system', 'info'] as const,
  lists: ['lists'] as const,
  tags: ['tags'] as const,
  settings: ['settings'] as const,
  dashboard: ['stats', 'dashboard'] as const,
  focusToday: ['stats', 'focus-today'] as const,
  statsOverview: ['stats', 'overview'] as const,
  taskSessions: (taskId: string) => ['focus', 'task-sessions', taskId] as const,
  tasks: (input: TaskListInput) =>
    [
      'tasks',
      input.view,
      input.listId ?? '',
      input.tagId ?? '',
      input.query ?? '',
    ] as const,
}

export function useTags() {
  return useQuery<TagItem[]>({
    queryKey: queryKeys.tags,
    queryFn: () => requireApi().tags.list(),
  })
}

export function useAppInfo() {
  return useQuery<SystemInfo>({
    queryKey: queryKeys.appInfo,
    queryFn: () => requireApi().system.getInfo(),
    staleTime: 15_000,
  })
}

export function useLists() {
  return useQuery<TaskListSummary[]>({
    queryKey: queryKeys.lists,
    queryFn: () => requireApi().lists.list(),
    staleTime: 30_000,
  })
}

export function useSettings() {
  return useQuery<AppSettings>({
    queryKey: queryKeys.settings,
    queryFn: () => requireApi().settings.get(),
    staleTime: 60_000,
  })
}

export function useDashboard() {
  return useQuery<DashboardStats>({
    queryKey: queryKeys.dashboard,
    queryFn: () => requireApi().stats.dashboard(),
    staleTime: 15_000,
  })
}

export function useFocusToday() {
  return useQuery<FocusTodayStats>({
    queryKey: queryKeys.focusToday,
    queryFn: () => requireApi().stats.focusToday(),
    staleTime: 10_000,
  })
}

export function useTaskFocusSessions(taskId: string | undefined, enabled: boolean) {
  return useQuery<FocusSessionItem[]>({
    queryKey: queryKeys.taskSessions(taskId ?? 'none'),
    queryFn: () => requireApi().focus.taskSessions({ taskId: taskId ?? '' }),
    enabled: enabled && Boolean(taskId),
  })
}

export function useStatsOverview() {
  return useQuery<StatsOverview>({
    queryKey: queryKeys.statsOverview,
    queryFn: () => requireApi().stats.overview(),
    staleTime: 30_000,
  })
}

export function useTasks(input: TaskListInput) {
  return useQuery<TaskItem[]>({
    queryKey: queryKeys.tasks(input),
    queryFn: () => requireApi().tasks.list(input),
    staleTime: 10_000,
  })
}

export function invalidateTaskData(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: ['tasks'] })
  void queryClient.invalidateQueries({ queryKey: ['stats', 'dashboard'] })
  void queryClient.invalidateQueries({ queryKey: ['lists'] })
  void queryClient.invalidateQueries({ queryKey: ['tags'] })
}
