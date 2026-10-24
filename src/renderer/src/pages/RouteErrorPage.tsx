import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { TomatoMark } from '@renderer/components/icons/TomatoMark'

function getErrorMessage(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    return `${error.status} ${error.statusText}`
  }
  if (error instanceof Error) {
    return error.message
  }
  return '未知错误'
}

export function RouteErrorPage() {
  const error = useRouteError()

  return (
    <div className="flex h-screen items-center justify-center bg-[var(--bg-app)] px-6">
      <div className="surface-card w-full max-w-[420px] px-8 py-9 text-center">
        <TomatoMark className="mx-auto h-10 w-10" />
        <h1 className="mt-4 text-[18px] font-semibold">页面出错了</h1>
        <p className="mt-2 break-words text-[12px] leading-5 text-[var(--text-tertiary)]">
          {getErrorMessage(error)}
        </p>
        <Link
          to="/tasks"
          className="mt-6 inline-flex rounded-lg bg-[var(--accent)] px-4 py-2 text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          回到未完成
        </Link>
      </div>
    </div>
  )
}
