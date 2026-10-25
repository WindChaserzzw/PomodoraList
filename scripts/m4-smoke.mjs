import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from 'playwright'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifactsDir = path.join(root, 'artifacts')
const userData = path.join(root, '.tmp-m4-smoke-user')
const env = { ...process.env, POMODORO_USER_DATA: userData }
delete env.ELECTRON_RUN_AS_NODE

fs.mkdirSync(artifactsDir, { recursive: true })
fs.rmSync(userData, { recursive: true, force: true })
fs.mkdirSync(userData, { recursive: true })

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function screenshot(page, name) {
  await page.mouse.move(1100, 320)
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

  // 创建标签
  await window.getByRole('button', { name: '创建标签' }).click()
  const tagDialog = window.getByRole('dialog')
  await tagDialog.getByLabel('名称').fill('工作')
  await tagDialog.getByRole('button', { name: '创建标签', exact: true }).click()
  await window.waitForTimeout(450)

  // 创建三个任务
  for (const title of ['任务 A', '任务 B', '任务 C']) {
    await window.getByRole('textbox', { name: '新任务标题' }).fill(title)
    await window.getByRole('button', { name: '添加', exact: true }).click()
    await window.waitForTimeout(180)
  }

  // 给任务 A 分配标签
  const rowA = window.locator('[data-task-title="任务 A"]')
  await rowA.hover()
  await rowA.getByRole('button', { name: '任务操作' }).click()
  const actionsMenu = window.getByTestId('task-actions-menu')
  await actionsMenu.waitFor()
  assert(
    (await window.getByText('今天到期').count()) === 0 &&
      (await window.getByText('明天到期').count()) === 0 &&
      (await window.getByText('清除日期').count()) === 0,
    '任务操作菜单仍包含快捷日期项',
  )
  assert(
    (await actionsMenu.evaluate(
      (element) => getComputedStyle(element).overflowY,
    )) === 'auto',
    '任务操作菜单未开启纵向滚动',
  )
  await window.screenshot({
    path: path.join(artifactsDir, 'm4-task-menu.png'),
  })
  await window.getByRole('button', { name: '编辑任务', exact: true }).click()
  const editDialog = window.getByRole('dialog')
  await editDialog.getByRole('button', { name: '工作', exact: true }).click()
  await editDialog.getByRole('button', { name: '保存', exact: true }).click()
  await window.waitForTimeout(650)

  const tagged = (await window.evaluate(() =>
    window.api.tasks.list({ view: 'tasks' }),
  )).find((task) => task.title === '任务 A')
  assert(tagged.tags.length === 1, '标签没有写入任务')
  assert(tagged.tags[0].name === '工作', '标签名称错误')

  // 标签筛选
  await window.getByRole('link', { name: '工作' }).click()
  await window.getByRole('heading', { name: '工作', exact: true }).waitFor()
  await window.waitForTimeout(300)
  const filteredRows = await window
    .locator('[data-task-title]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-task-title')))
  assert(filteredRows.length === 1 && filteredRows[0] === '任务 A', '标签筛选结果错误')
  await screenshot(window, 'm4-tags.png')

  // 任务拖拽
  await window
    .getByRole('navigation', { name: '主导航' })
    .getByRole('link', { name: /未完成/ })
    .click()
  await window.getByRole('heading', { name: '未完成', exact: true }).waitFor()
  await window.waitForTimeout(400)
  const before = await window
    .locator('[data-task-title]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-task-title')))
  assert(
    JSON.stringify(before) === JSON.stringify(['任务 A', '任务 B', '任务 C']),
    `新任务没有追加到列表底部：${before}`,
  )
  // 按住整行任意位置即可拖动，不再依赖左侧手柄
  await window
    .locator('[data-task-title="任务 A"]')
    .dragTo(window.locator('[data-task-title="任务 C"]'), {
      sourcePosition: { x: 150, y: 27 },
      targetPosition: { x: 40, y: 46 },
    })
  await window.waitForTimeout(800)
  const after = await window
    .locator('[data-task-title]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-task-title')))
  assert(
    after[after.length - 1] === '任务 A',
    `任务拖拽未生效：${before} -> ${after}`,
  )
  await screenshot(window, 'm4-task-drag.png')

  // 清单拖拽
  await window.getByRole('button', { name: '创建清单' }).first().click()
  const listDialog = window.getByRole('dialog')
  await listDialog.getByLabel('名称').fill('项目')
  await listDialog.getByRole('button', { name: '创建', exact: true }).click()
  await window.waitForTimeout(500)
  const listsBefore = (await window.evaluate(() => window.api.lists.list())).map(
    (list) => list.name,
  )
  await window
    .getByRole('button', { name: '拖动排序 项目' })
    .dragTo(window.locator('a[href^="#/list/"]').first(), {
      targetPosition: { x: 40, y: 2 },
    })
  await window.waitForTimeout(700)
  const listsAfter = (await window.evaluate(() => window.api.lists.list())).map(
    (list) => list.name,
  )
  assert(listsAfter[0] === '项目', `清单拖拽未生效：${listsBefore} -> ${listsAfter}`)
  await screenshot(window, 'm4-list-drag.png')

  // 右键任务后删除
  const rowB = window.locator('[data-task-title="任务 B"]')
  await rowB.click({ button: 'right' })
  const deleteMenuItem = window.getByRole('menuitem', { name: '删除任务' })
  await deleteMenuItem.waitFor()
  await window.screenshot({
    path: path.join(artifactsDir, 'm4-task-context-menu.png'),
  })
  window.once('dialog', (dialog) => void dialog.accept())
  await deleteMenuItem.click()
  await window.waitForTimeout(700)
  assert(
    (await window.locator('[data-task-title="任务 B"]').count()) === 0,
    '右键删除任务后任务行仍然存在',
  )
  const tasksAfterDelete = await window.evaluate(() =>
    window.api.tasks.list({ view: 'tasks' }),
  )
  assert(
    !tasksAfterDelete.some((task) => task.title === '任务 B'),
    '任务 B 未被删除',
  )

  console.log(
    JSON.stringify(
      {
        tag: '工作',
        taggedTask: tagged.title,
        tagFilter: filteredRows,
        taskOrderBefore: before,
        taskOrderAfter: after,
        listsBefore,
        listsAfter,
        rightClickDeletedTask: '任务 B',
        menuBarTitle: 'enabled on macOS via tray.setTitle',
      },
      null,
      2,
    ),
  )
  console.log('M4_SMOKE_OK')
} finally {
  await app.close()
  fs.rmSync(userData, { recursive: true, force: true })
}
