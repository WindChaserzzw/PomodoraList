import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from 'playwright'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifactsDir = path.join(root, 'artifacts')
const userData = path.join(root, '.tmp-m5-verify-user')
const env = { ...process.env, POMODORO_USER_DATA: userData }
delete env.ELECTRON_RUN_AS_NODE

fs.mkdirSync(artifactsDir, { recursive: true })
fs.rmSync(userData, { recursive: true, force: true })
fs.mkdirSync(userData, { recursive: true })

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function screenshot(page, name) {
  await page.mouse.move(1180, 320)
  await page.waitForTimeout(150)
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
  await window.setViewportSize({ width: 1280, height: 900 })
  await window.waitForLoadState('domcontentloaded')
  await window.waitForTimeout(900)

  // 2. 侧边栏只剩「未完成」和「专注」
  const navLinks = await window
    .locator('nav[aria-label="主导航"] a')
    .evaluateAll((links) => links.map((link) => link.textContent?.trim() ?? ''))
  assert(navLinks.length === 2, `主导航应只有 2 项，实际：${navLinks.join(' / ')}`)
  assert(
    navLinks[0]?.startsWith('未完成') && navLinks[1]?.startsWith('专注'),
    `主导航项错误：${navLinks.join(' / ')}`,
  )

  // 4. 当天日期清单已自动创建，创建器默认选中它
  const today = new Date()
  const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const dailyName = dateKey.replaceAll('-', '.')
  // 应用启动后应直接进入当天日期清单
  await window
    .getByRole('heading', { name: dailyName, exact: true })
    .waitFor({ timeout: 5_000 })
  assert(
    window.url().includes('#/list/'),
    `启动后没有进入当天清单页面：${window.url()}`,
  )
  const hint = window.getByText(`新任务会保存到当天清单「${dailyName}」`)
  await hint.waitFor({ timeout: 5_000 })

  // 切换「明天」会准备明天的日期清单，再切回今天
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowName = [
    tomorrow.getFullYear(),
    String(tomorrow.getMonth() + 1).padStart(2, '0'),
    String(tomorrow.getDate()).padStart(2, '0'),
  ].join('.')
  await window
    .getByRole('group', { name: '任务日期' })
    .getByRole('button', { name: '明天', exact: true })
    .click()
  await window.waitForTimeout(700)
  const listsAfterTomorrow = await window.evaluate(() => window.api.lists.list())
  assert(
    listsAfterTomorrow.some((list) => list.name === tomorrowName),
    `明天清单未创建：${listsAfterTomorrow.map((list) => list.name).join(', ')}`,
  )
  await window
    .getByRole('group', { name: '任务日期' })
    .getByRole('button', { name: '今天', exact: true })
    .click()
  await window.waitForTimeout(700)
  await hint.waitFor({ timeout: 5_000 })

  // 5. 创建任务时可填写时长与当天时段
  assert(
    (await window.getByLabel('预计时长（分钟）').count()) === 1,
    '创建器缺少时长输入',
  )
  assert(
    (await window.getByRole('button', { name: /安排时段/ }).count()) === 1,
    '创建器缺少时段入口',
  )

  // 7. 日期选择是分段控件而不是原生下拉框
  const dateGroup = window.getByRole('group', { name: '任务日期' })
  await dateGroup.waitFor()
  assert(
    (await dateGroup.getByRole('button').count()) === 3,
    '日期分段控件应有三个选项',
  )

  // 1. 新建任务后追加到列表底部
  for (const title of ['任务 A', '任务 B', '任务 C']) {
    await window.getByRole('textbox', { name: '新任务标题' }).fill(title)
    await window.getByRole('button', { name: '添加', exact: true }).click()
    await window.waitForTimeout(260)
  }

  // 创建任务时可以按番茄数选择时长
  const durationField = window.getByRole('textbox', {
    name: '预计时长（分钟）',
  })
  assert((await durationField.inputValue()) === '30', '默认时长应为 30 分钟')
  await window.getByRole('button', { name: '增加番茄数' }).click()
  await window.waitForTimeout(180)
  assert(
    (await durationField.inputValue()) === '60',
    '增加 1 个番茄后时长应为 60 分钟',
  )
  assert(
    (await window.getByTestId('composer-tomato-count').innerText()) === '2',
    '增加番茄后数量未同步',
  )
  await window.getByRole('button', { name: '减少番茄数' }).click()
  await window.waitForTimeout(180)
  assert(
    (await durationField.inputValue()) === '30',
    '减少 1 个番茄后应回到 30 分钟',
  )

  await window.getByRole('button', { name: /安排时段/ }).click()
  await window.waitForTimeout(250)
  await window.screenshot({ path: path.join(artifactsDir, 'm5-time-popover.png') })
  await window.getByLabel('开始时间').fill('09:00')
  await window.getByLabel('结束时间').fill('10:00')
  await window.getByRole('button', { name: '完成', exact: true }).click()
  await window.waitForTimeout(200)
  const composerTomatoCount = await window
    .getByTestId('composer-tomato-count')
    .innerText()
  assert(
    composerTomatoCount === '2',
    `60 分钟时段应显示 2 个番茄，实际 ${composerTomatoCount}`,
  )
  await window.getByRole('textbox', { name: '新任务标题' }).fill('任务 D')
  await window.getByRole('button', { name: '添加', exact: true }).click()
  await window.waitForTimeout(500)

  const domTitles = await window
    .locator('[data-task-title]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-task-title')))
  assert(
    JSON.stringify(domTitles) ===
      JSON.stringify(['任务 A', '任务 B', '任务 C', '任务 D']),
    `任务顺序错误：${domTitles.join(' → ')}`,
  )

  const tasks = await window.evaluate(() => window.api.tasks.list({ view: 'tasks' }))
  const taskA = tasks.find((task) => task.title === '任务 A')
  const taskB = tasks.find((task) => task.title === '任务 B')
  const taskC = tasks.find((task) => task.title === '任务 C')
  const taskD = tasks.find((task) => task.title === '任务 D')
  assert(Boolean(taskA && taskB && taskC && taskD), '任务 A-D 未全部创建')
  assert(taskD.plannedMinutes === 60, `时长应由时段推导为 60，实际 ${taskD.plannedMinutes}`)
  assert(taskD.startTime === '09:00' && taskD.endTime === '10:00', '时段未保存')
  assert(taskD.listName === dailyName, `任务 D 清单应为 ${dailyName}，实际 ${taskD.listName}`)

  // 3. 创建第二个清单后，所有清单左对齐
  await window.getByRole('button', { name: '创建清单' }).first().click()
  const listDialog = window.getByRole('dialog')
  await listDialog.getByLabel('名称').fill('项目')
  await listDialog.getByRole('button', { name: '创建', exact: true }).click()
  await window.waitForTimeout(650)

  const listBoxes = await window
    .locator('a[href^="#/list/"]')
    .evaluateAll((links) =>
      links.map((link) => {
        const rect = link.getBoundingClientRect()
        return { text: link.textContent?.trim() ?? '', x: rect.x, width: rect.width }
      }),
    )
  assert(listBoxes.length >= 3, `清单数量不对：${JSON.stringify(listBoxes)}`)
  assert(
    !listBoxes.some((box) => box.text.includes('收件箱')),
    `收件箱仍显示在侧边栏：${JSON.stringify(listBoxes)}`,
  )
  const xs = new Set(listBoxes.map((box) => Math.round(box.x)))
  assert(xs.size === 1, `清单未左对齐：${JSON.stringify(listBoxes)}`)

  await screenshot(window, 'm5-tasks.png')
  await window
    .locator('.surface-card')
    .first()
    .screenshot({ path: path.join(artifactsDir, 'm5-composer.png') })

  const rowD = window.locator('[data-task-title="任务 D"]')
  await rowD.hover()
  await rowD.getByRole('button', { name: '任务操作' }).click()
  await window.getByRole('button', { name: '编辑任务', exact: true }).click()
  await window.waitForTimeout(400)
  await window.screenshot({ path: path.join(artifactsDir, 'm5-edit-dialog.png') })
  await window.getByRole('button', { name: '取消', exact: true }).click()
  await window.waitForTimeout(300)

  // 1. 点击任务行的播放图标 -> 专注页自动开始倒计时，顶部任务同步
  await window.evaluate(() => {
    window.location.hash = '#/tasks'
  })
  await window.waitForTimeout(500)
  await rowD
    .getByRole('button', { name: '立即开始这个任务的专注' })
    .click()
  await window
    .getByRole('button', { name: /选择专注任务：任务 D/ })
    .waitFor({ timeout: 5_000 })
  await window.waitForTimeout(400)
  const loaded = await window.evaluate(() => window.api.timer.get())
  assert(loaded.taskId === taskD.id, '任务未载入到专注页')
  assert(loaded.status === 'running', '点击播放图标后没有自动开始倒计时')
  assert(
    loaded.remainingMs > 59 * 60 * 1000,
    `专注时间未与任务同步：${loaded.remainingMs}`,
  )
  const taskTomatoCount = await window
    .getByTestId('focus-tomato-count')
    .getAttribute('data-count')
  assert(taskTomatoCount === '2', '60 分钟任务应显示 2 个番茄')

  // 2. 运行中的圆形倒计时进度环持续收缩
  const offsetBefore = Number(
    await window
      .getByTestId('focus-progress-ring')
      .getAttribute('stroke-dashoffset'),
  )
  await window.waitForTimeout(1_800)
  const offsetRunning = Number(
    await window
      .getByTestId('focus-progress-ring')
      .getAttribute('stroke-dashoffset'),
  )
  assert(
    offsetRunning > offsetBefore + 0.01,
    `圆形倒计时进度没有变化：${offsetBefore} -> ${offsetRunning}`,
  )
  assert(
    (await window.getByTestId('focus-orbit-ring').count()) === 1,
    '运行态缺少圆形动画层',
  )
  await screenshot(window, 'm5-focus-running.png')

  // 运行中切换任务：原任务时间保存，切回后继续剩余时长
  await window
    .getByTestId('focus-today-tasks')
    .getByRole('button', { name: '切换到任务 任务 A' })
    .click()
  await window
    .getByRole('button', { name: /选择专注任务：任务 A/ })
    .waitFor({ timeout: 5_000 })
  const switchedToA = await window.evaluate(() => window.api.timer.get())
  assert(
    switchedToA.taskId === taskA.id && switchedToA.status === 'idle',
    '运行中点击任务没有切换到任务 A',
  )
  const tasksAfterSwitch = await window.evaluate(() =>
    window.api.tasks.list({ view: 'tasks' }),
  )
  const savedTaskD = tasksAfterSwitch.find((task) => task.id === taskD.id)
  assert(
    (savedTaskD?.focusedMs ?? 0) > 0,
    '切换任务后原任务 D 的专注时间没有保存',
  )

  await window
    .getByTestId('focus-today-tasks')
    .getByRole('button', { name: '切换到任务 任务 D' })
    .click()
  await window
    .getByRole('button', { name: /选择专注任务：任务 D/ })
    .waitFor({ timeout: 5_000 })
  const resumedD = await window.evaluate(() => window.api.timer.get())
  assert(
    resumedD.taskId === taskD.id && resumedD.status === 'idle',
    '切回任务 D 失败',
  )
  assert(
    resumedD.remainingMs < 60 * 60 * 1000 &&
      resumedD.remainingMs > 59 * 60 * 1000,
    `切回任务 D 后剩余时间不正确：${resumedD.remainingMs}`,
  )

  await window.getByRole('button', { name: '开始专注', exact: true }).click()
  await window.waitForTimeout(500)
  await window.getByRole('button', { name: '暂停', exact: true }).click()
  await window.waitForTimeout(350)
  assert(
    (await window.getByTestId('focus-orbit-ring').count()) === 0,
    '暂停后圆形动画层未停止',
  )
  await screenshot(window, 'm5-focus-task.png')

  // 3. 暂停时检查顶部任务选择器
  await window.getByRole('button', { name: /选择专注任务/ }).click()
  await window.getByRole('listbox', { name: '专注任务' }).waitFor()
  await window.waitForTimeout(300)
  await window.screenshot({
    path: path.join(artifactsDir, 'm5-focus-picker.png'),
  })
  await window.keyboard.press('Escape')
  await window.waitForTimeout(250)

  // 4. 停止按钮：提前完成当前任务，并自动转到下一个任务
  await window.getByRole('button', { name: '停止并完成任务' }).click()
  await window.waitForTimeout(250)
  const completedSnapshot = await window.evaluate(() => window.api.timer.get())
  assert(completedSnapshot.status === 'finished', '停止后计时器未结束')
  assert(
    completedSnapshot.endReason === 'completed',
    '停止后结束原因不是 completed',
  )
  assert(
    (await window.getByRole('button', { name: '停止并完成任务' }).count()) === 0,
    '任务完成后停止按钮仍然显示',
  )
  const tasksAfterStop = await window.evaluate(() =>
    window.api.tasks.list({ view: 'tasks' }),
  )
  const completedTask = tasksAfterStop.find((task) => task.id === taskD.id)
  assert(completedTask?.status === 'done', '停止后任务没有标记为完成')
  await screenshot(window, 'm5-focus-completed.png')

  // D 在列表末尾，完成后应回到剩余列表的第一个任务 A
  await window
    .getByRole('button', { name: /选择专注任务：任务 A/ })
    .waitFor({ timeout: 5_000 })
  const advanced = await window.evaluate(() => window.api.timer.get())
  assert(advanced.taskId === taskA.id, `没有自动转到下一个任务：${advanced.taskId}`)
  assert(advanced.status === 'idle', '自动切换后不应自动开始倒计时')
  assert(
    Math.abs(advanced.remainingMs - 30 * 60 * 1000) < 1_200,
    `下一个任务时长不同步：${advanced.remainingMs}`,
  )
  await window.waitForTimeout(200)
  await screenshot(window, 'm5-focus-next.png')

  // 其他日期的任务应进入「其他任务」栏
  const tomorrowKey = `${tomorrow.getFullYear()}-${String(
    tomorrow.getMonth() + 1,
  ).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`
  const taskE = await window.evaluate(
    async ({ listId, dueDate }) => {
      return window.api.tasks.create({
        title: '任务 E',
        listId,
        plannedMinutes: 30,
        dueDate,
      })
    },
    { listId: taskD.listId, dueDate: tomorrowKey },
  )

  // 5. 点击今天列表中的圆圈完成任务 B
  await window.getByRole('button', { name: '完成任务 任务 B' }).click()
  await window.waitForTimeout(500)
  const otherPanel = window.getByTestId('focus-other-tasks')
  await otherPanel.getByText('任务 E').waitFor({ timeout: 5_000 })
  assert(
    (await window.getByTestId('focus-today-tasks').getByText('任务 E').count()) ===
      0,
    '其他日期任务出现在今天栏',
  )
  const todayListScrollable =
    (await window
      .getByTestId('focus-today-tasks')
      .evaluate((element) => getComputedStyle(element).overflowY)) === 'auto'
  const otherListScrollable =
    (await window
      .getByTestId('focus-other-tasks')
      .evaluate((element) => getComputedStyle(element).overflowY)) === 'auto'
  assert(
    todayListScrollable && otherListScrollable,
    '任务栏没有开启纵向滚动',
  )
  await window.screenshot({
    path: path.join(artifactsDir, 'm5-focus-other-tasks.png'),
  })
  const tasksAfterCircle = await window.evaluate(() =>
    window.api.tasks.list({ view: 'tasks' }),
  )
  assert(
    tasksAfterCircle.find((task) => task.id === taskB.id)?.status === 'done',
    '点击圆圈未能完成任务 B',
  )
  assert(
    tasksAfterCircle.find((task) => task.id === taskA.id)?.status === 'open',
    '完成任务 B 不应影响当前任务 A',
  )

  // 完成剩余 C/E 后，点击当前任务 A 的圆圈：完成并回到独立专注
  await window.evaluate(
    async ({ c, e }) => {
      await window.api.tasks.setDone({ id: c, done: true })
      await window.api.tasks.setDone({ id: e, done: true })
    },
    { c: taskC.id, e: taskE.id },
  )
  await window.getByRole('button', { name: '完成任务 任务 A' }).click()

  await window
    .getByRole('button', { name: /选择专注任务：独立专注/ })
    .waitFor({ timeout: 6_000 })
  const standalone = await window.evaluate(() => window.api.timer.get())
  assert(standalone.taskId === null, '没有任务时未回到独立专注')
  assert(standalone.status === 'idle', '独立专注应处于待开始状态')
  assert(
    Math.abs(standalone.remainingMs - 30 * 60 * 1000) < 1_200,
    `独立专注未恢复默认 30 分钟：${standalone.remainingMs}`,
  )
  assert(!window.url().includes('taskId='), 'URL 仍保留 taskId')

  const tasksAfterAll = await window.evaluate(() =>
    window.api.tasks.list({ view: 'tasks' }),
  )
  assert(
    [taskA.id, taskB.id, taskC.id, taskD.id, taskE.id].every(
      (id) => tasksAfterAll.find((task) => task.id === id)?.status === 'done',
    ),
    '自动切换测试中的任务没有全部完成',
  )

  await screenshot(window, 'm5-focus.png')

  // 6. 专注页修改默认番茄时长，独立专注即时同步
  await window
    .getByRole('button', { name: /修改番茄时长，当前 30 分钟/ })
    .click()
  const pomodoroDialog = window.getByRole('dialog', {
    name: '番茄时长设置',
  })
  await pomodoroDialog.waitFor()
  await window.waitForTimeout(300)
  await window.screenshot({
    path: path.join(artifactsDir, 'm5-pomodoro-popover.png'),
  })
  await pomodoroDialog.getByRole('button', { name: '45 分钟' }).click()
  await pomodoroDialog
    .getByRole('button', { name: '保存', exact: true })
    .click()
  await window.waitForTimeout(600)

  const settingsAfterPomodoro = await window.evaluate(() =>
    window.api.settings.get(),
  )
  assert(
    settingsAfterPomodoro.focusMinutes === 45,
    `番茄时长未保存：${settingsAfterPomodoro.focusMinutes}`,
  )
  const timerAfterPomodoro = await window.evaluate(() => window.api.timer.get())
  assert(timerAfterPomodoro.taskId === null, '修改番茄时长后不应绑定任务')
  assert(timerAfterPomodoro.status === 'idle', '修改番茄时长后应为待开始状态')
  assert(
    Math.abs(timerAfterPomodoro.remainingMs - 45 * 60 * 1000) < 1_200,
    `独立专注没有同步 45 分钟：${timerAfterPomodoro.remainingMs}`,
  )
  await window
    .getByRole('button', { name: /修改番茄时长，当前 45 分钟/ })
    .waitFor()
  const finalTomatoCount = await window
    .getByTestId('focus-tomato-count')
    .getAttribute('data-count')
  assert(
    finalTomatoCount === '1',
    '45 分钟独立专注在 45 分钟番茄下应显示 1 个番茄',
  )
  await screenshot(window, 'm5-focus-pomodoro.png')

  await window
    .locator('aside')
    .first()
    .screenshot({ path: path.join(artifactsDir, 'm5-sidebar.png') })

  console.log(
    JSON.stringify(
      {
        navLinks,
        dailyName,
        taskOrder: domTitles,
        taskD: {
          plannedMinutes: taskD.plannedMinutes,
          startTime: taskD.startTime,
          endTime: taskD.endTime,
          listName: taskD.listName,
        },
        listBoxes,
        ringOffsetBefore: offsetBefore,
        ringOffsetRunning: offsetRunning,
        completedTaskStatus: completedTask?.status ?? null,
        completedEndReason: completedSnapshot.endReason,
        autoNextTaskId: advanced.taskId,
        autoNextStatus: advanced.status,
        autoStandaloneTaskId: standalone.taskId,
        standaloneRemainingMs: standalone.remainingMs,
        composerTomatoCount,
        circleCompletedTasks: ['任务 B', '任务 A'],
        savedTaskDFocusedMs: savedTaskD?.focusedMs ?? 0,
        resumedTaskDRemainingMs: resumedD.remainingMs,
        otherDateTask: taskE.title,
        todayListScrollable,
        otherListScrollable,
        pomodoroMinutes: settingsAfterPomodoro.focusMinutes,
        pomodoroRemainingMs: timerAfterPomodoro.remainingMs,
        tomatoCountTaskD: taskTomatoCount,
        tomatoCountAfterPomodoro: finalTomatoCount,
      },
      null,
      2,
    ),
  )
  console.log('M5_VERIFY_OK')
} finally {
  await app.close()
  fs.rmSync(userData, { recursive: true, force: true })
}
