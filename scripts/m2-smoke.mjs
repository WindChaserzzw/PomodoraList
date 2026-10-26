import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from 'playwright'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifactsDir = path.join(root, 'artifacts')
const userData = path.join(root, '.tmp-m2-user-data')
const executablePath = path.join(
  root,
  'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
)

fs.mkdirSync(artifactsDir, { recursive: true })
fs.rmSync(userData, { recursive: true, force: true })
fs.mkdirSync(userData, { recursive: true })

const env = { ...process.env, POMODORO_USER_DATA: userData }
delete env.ELECTRON_RUN_AS_NODE

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function screenshot(page, name) {
  await page.mouse.move(1080, 300)
  await page.waitForTimeout(120)
  await page.screenshot({ path: path.join(artifactsDir, name) })
}

async function launch() {
  return electron.launch({
    executablePath,
    args: [root],
    cwd: root,
    env,
    timeout: 30_000,
  })
}

let app = await launch()

try {
  let window = await app.firstWindow({ timeout: 30_000 })
  await window.waitForLoadState('domcontentloaded')
  await window.waitForTimeout(700)
  await window
    .getByRole('textbox', { name: '新任务标题' })
    .waitFor({ timeout: 5_000 })

  // 创建任务，点击标题进入任务绑定专注页
  await window.getByRole('textbox', { name: '新任务标题' }).fill('M2 专注任务')
  await window.getByRole('button', { name: '添加', exact: true }).click()
  const taskRow = window.locator('[data-task-title="M2 专注任务"]')
  await taskRow.waitFor()
  await taskRow
    .getByRole('button', { name: 'M2 专注任务', exact: true })
    .click()
  await window.getByRole('heading', { name: '专注', exact: true }).waitFor()
  await window.waitForTimeout(500)

  const loaded = await window.evaluate(() => window.api.timer.get())
  assert(loaded.taskTitle === 'M2 专注任务', '任务没有绑定到计时器')
  assert(loaded.status === 'idle', '任务载入后应为 idle')

  // 运行中点击时间应自动暂停并进入编辑
  await window.getByRole('button', { name: '开始专注', exact: true }).click()
  await window.waitForTimeout(1_300)
  const running = await window.evaluate(() => window.api.timer.get())
  assert(running.status === 'running', '计时器没有启动')
  assert(running.remainingMs < loaded.remainingMs, '倒计时没有走动')
  await screenshot(window, 'm2-focus.png')

  await window.getByRole('button', { name: '点击修改倒计时' }).click()
  await window.waitForTimeout(300)
  const paused = await window.evaluate(() => window.api.timer.get())
  assert(paused.status === 'paused', '点击编辑时没有暂停')
  await window.getByRole('textbox', { name: '分钟' }).fill('0')
  await window.getByRole('textbox', { name: '秒' }).fill('05')
  await window.getByRole('textbox', { name: '秒' }).press('Enter')
  await window.waitForTimeout(400)
  const edited = await window.evaluate(() => window.api.timer.get())
  assert(
    edited.remainingMs >= 4_000 && edited.remainingMs <= 5_000,
    `时间编辑结果异常：${edited.remainingMs}`,
  )

  await window.getByRole('button', { name: '继续', exact: true }).click()
  await window.waitForTimeout(6_500)
  const finished = await window.evaluate(() => window.api.timer.get())
  assert(finished.status === 'finished', '计时器没有结束')
  assert(finished.endReason === 'completed', '结束原因不是 completed')

  const focusHistory = await window.evaluate(() =>
    window.api.stats.focusToday(),
  )
  assert(focusHistory.sessions.length === 1, '专注 session 没有落库')
  assert(focusHistory.sessions[0].focusedMs >= 4_000, 'session 时长异常')
  await screenshot(window, 'm2-completed.png')

  // 创建第二个任务并测试暂停后的重启恢复
  await window.getByRole('link', { name: '返回' }).click()
  await window.getByRole('heading', { name: '未完成', exact: true }).waitFor()
  await window.getByRole('textbox', { name: '新任务标题' }).fill('M2 持久化任务')
  await window.getByRole('button', { name: '添加', exact: true }).click()
  const persistRow = window.locator('[data-task-title="M2 持久化任务"]')
  await persistRow.waitFor()
  await persistRow
    .getByRole('button', { name: 'M2 持久化任务', exact: true })
    .click()
  await window.getByRole('heading', { name: '专注', exact: true }).waitFor()
  await window.waitForTimeout(400)
  await window.getByRole('button', { name: '开始专注', exact: true }).click()
  await window.waitForTimeout(2_200)
  await window.getByRole('button', { name: '暂停', exact: true }).click()
  await window.waitForTimeout(300)
  const beforeRestart = await window.evaluate(() => window.api.timer.get())
  const timeBeforeRestart = await window
    .getByRole('button', { name: '点击修改倒计时' })
    .innerText()
  assert(beforeRestart.status === 'paused', '持久化前计时器未暂停')

  await app.close()
  await new Promise((resolve) => setTimeout(resolve, 700))

  app = await launch()
  window = await app.firstWindow({ timeout: 30_000 })
  await window.waitForLoadState('domcontentloaded')
  await window.waitForTimeout(900)

  const restored = await window.evaluate(() => window.api.timer.get())
  const timeAfterRestart = await window.getByTestId('topbar-timer').innerText()
  assert(restored.status === 'paused', '重启后计时器没有恢复为暂停')
  assert(restored.taskTitle === 'M2 持久化任务', '重启后任务丢失')
  assert(restored.remainingMs > 0, '重启后剩余时间为 0')
  assert(
    timeAfterRestart === timeBeforeRestart,
    `重启后时间不一致：${timeBeforeRestart} -> ${timeAfterRestart}`,
  )

  const tasks = await window.evaluate(() => window.api.tasks.list({ view: 'tasks' }))
  const persistedTask = tasks.find((task) => task.title === 'M2 持久化任务')
  assert(Boolean(persistedTask), '重启后任务记录丢失')
  assert(persistedTask.focusedMs > 0, '重启后任务专注时长没有落库')

  await window.getByTestId('topbar-timer').click()
  await window.getByRole('heading', { name: '专注', exact: true }).waitFor()
  await window.waitForTimeout(300)
  await screenshot(window, 'm2-restored.png')

  console.log(
    JSON.stringify(
      {
        loaded: {
          status: loaded.status,
          task: loaded.taskTitle,
          remaining: loaded.remainingMs,
        },
        running: running.remainingMs,
        edited: edited.remainingMs,
        finished: {
          status: finished.status,
          endReason: finished.endReason,
          focusedMs: finished.focusedMs,
        },
        focusHistory: focusHistory.sessions.length,
        beforeRestart: {
          status: beforeRestart.status,
          time: timeBeforeRestart,
        },
        afterRestart: {
          status: restored.status,
          time: timeAfterRestart,
          task: restored.taskTitle,
          taskFocusedMs: persistedTask.focusedMs,
        },
      },
      null,
      2,
    ),
  )

  console.log('M2_SMOKE_OK')
} finally {
  await app.close()
  fs.rmSync(userData, { recursive: true, force: true })
}
