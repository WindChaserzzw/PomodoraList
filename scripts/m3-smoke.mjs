import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from 'playwright'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifactsDir = path.join(root, 'artifacts')
const userData = path.join(root, '.tmp-m3-smoke-user')
const env = { ...process.env, POMODORO_USER_DATA: userData }
delete env.ELECTRON_RUN_AS_NODE

fs.mkdirSync(artifactsDir, { recursive: true })
fs.rmSync(userData, { recursive: true, force: true })
fs.mkdirSync(userData, { recursive: true })

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function screenshot(page, name) {
  await page.mouse.move(1100, 300)
  await page.waitForTimeout(120)
  await page.screenshot({ path: path.join(artifactsDir, name) })
}

const app = await electron.launch({
  executablePath: path.join(
    root,
    'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
  ),
  args: [root],
  cwd: root,
  env,
  timeout: 30_000,
})

try {
  const window = await app.firstWindow({ timeout: 30_000 })
  await window.waitForLoadState('domcontentloaded')
  await window.waitForTimeout(700)

  await window.getByRole('textbox', { name: '新任务标题' }).fill('M3 沉浸专注')
  await window.getByRole('button', { name: '添加', exact: true }).click()
  const row = window.locator('[data-task-title="M3 沉浸专注"]')
  await row.waitFor()
  await row.getByRole('button', { name: 'M3 沉浸专注', exact: true }).click()
  await window.getByRole('heading', { name: '专注', exact: true }).waitFor()
  await window.waitForTimeout(400)

  assert(
    (await window.locator('aside[aria-label="侧边栏"]').count()) === 0,
    '专注页不应保留全局侧边栏',
  )
  await screenshot(window, 'm3-focus.png')

  await window.getByRole('button', { name: '选择专注背景' }).click()
  await window.getByRole('button', { name: /深林/ }).click()
  await window.waitForTimeout(350)
  const settings = await window.evaluate(() => window.api.settings.get())
  assert(settings.focusBackground === 'forest', '背景没有保存')

  await window.getByRole('button', { name: '白噪音' }).click()
  await window.getByRole('button', { name: /^雨声/ }).click()
  await window.getByRole('button', { name: '播放', exact: true }).click()
  await window.waitForTimeout(300)
  assert(
    (await window.getByRole('button', { name: '白噪音' }).innerText()).includes(
      '播放中',
    ),
    '白噪音没有开始播放',
  )
  await screenshot(window, 'm3-focus-background.png')

  const fullscreenOn = await window.evaluate(() =>
    window.api.window.toggleFullscreen(),
  )
  assert(fullscreenOn === true, '全屏未进入')
  await window.waitForTimeout(500)
  await window.evaluate(() => window.api.window.toggleFullscreen())
  await window.waitForTimeout(500)

  await window.getByRole('link', { name: '返回' }).click()
  await window.getByRole('heading', { name: '未完成', exact: true }).waitFor()
  await window.getByRole('link', { name: '统计' }).click()
  await window.getByRole('heading', { name: '统计', exact: true }).waitFor()
  await window.waitForTimeout(500)
  await screenshot(window, 'm3-stats.png')

  const backup = await window.evaluate(() => window.api.data.backup())
  assert(fs.existsSync(backup.path), '备份文件没有生成')

  console.log(
    JSON.stringify(
      {
        focusImmersive: true,
        background: settings.focusBackground,
        whiteNoise: 'playing',
        fullscreen: fullscreenOn,
        statsPage: '统计',
        backup: path.basename(backup.path),
      },
      null,
      2,
    ),
  )
  console.log('M3_SMOKE_OK')
} finally {
  await app.close()
  fs.rmSync(userData, { recursive: true, force: true })
}
