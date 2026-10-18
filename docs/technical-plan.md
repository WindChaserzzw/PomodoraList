# 番茄清单 · 桌面端技术方案

> 暂定名「番茄清单」，方案版本 v1.0，2026-10-17。本文只做产品、交互与技术设计，暂不含业务实现。  
> 设计参考：用户提供的「专注清单」5 张截图（已取色并拆解布局）。

---

## 0. 一句话方案

用 **Electron + React + TypeScript** 做一个本地优先的桌面应用；**主进程持有唯一权威计时器和 SQLite 数据库**；左侧导航新增「专注」入口并实时显示剩余时间，移除参考图底部的悬浮计时条；任务默认按 **番茄数 × 30 分钟** 的总时长倒计时，同时保留「单番茄循环」模式；视觉沿用参考图的浅色清单 + 深色沉浸专注，但只保留有真实功能的入口。

---

## 1. 需求映射

| 原始需求 | 方案落点 |
| --- | --- |
| 番茄钟应用，包含任务清单和倒计时 | 任务/清单 CRUD + 主进程计时引擎 + 专注页 |
| 创建任务时选择清单、番茄数，默认 1 个番茄 30 分钟 | 内联创建器 + 番茄步进器 + 清单选择；全局默认 30 分钟，任务保存时快照 |
| 点击任务进入倒计时页，倒计时为任务所需时间，可开始，可直接改分/秒 | 行点击进入 `/focus/:taskId`；默认 `剩余番茄 × 30 分钟`；分、秒两个可直接编辑的输入段 |
| 左边栏要有倒计时页面，不再放底部 | 侧边栏新增「专注」导航（实时时间 + 状态点）；移除底部 mini player |

### 1.1 MVP 范围

- 清单：创建、重命名、删除、排序、选择颜色。
- 任务：标题、清单、番茄数、每个番茄分钟数、到期日、优先级、标签、备注、完成/删除、搜索。
- 智能视图：今天、明天、本周、已计划、已完成、全部任务。
- 专注：任务总时长 / 单番茄两种模式（默认任务总时长）；开始、暂停、继续、结束、直接改时间；番茄节点静默记录，可选「只提示」；今日专注记录；托盘控制；侧边栏实时入口。
- 今日统计条：预计时间、待完成任务、已专注时间、已完成任务。
- 设置：默认番茄时长、休息时长、番茄节点提醒（关闭/只提示）、通知、快捷键、专注背景、白噪音、数据导出/备份。

**MVP 不做**：登录/云同步、好友、成就花园、会员、团队协作、多窗口、移动端、AI 排期。参考图右上角的皇冠、好友、植物、奖杯等入口在 MVP 中不出现，避免死按钮。

### 1.2 后续阶段

- P1：标签管理增强、拖拽排序、统计页、浅色/深色主题、自定义背景、白噪音音景包、自动更新。
- P2：成就/专注花园、周报、桌面小组件。**账号与云同步不在路线图中**。

---

## 2. 已确认的产品决策

| # | 决策 | 结论 | 落地 |
| --- | --- | --- | --- |
| 1 | 倒计时默认语义 | **任务总时长（已确认）**：`剩余番茄 × 每个番茄分钟数` | 3 × 30 = 90:00；单番茄循环保留为可选模式，不默认 |
| 2 | 30 分钟节点 | **默认不提示；设置可开「只提示」（已确认）** | 静默记番茄/亮刻度；「只提示」= 应用内非阻塞 toast，不暂停、不弹系统通知；v1 不做强制休息 |
| 3 | 数据与后端 | **纯本地 + 导出/备份，不做后端（已确认）** | 无登录、无云同步、无远端凭证；数据只在 SQLite 与导出文件里 |
| 4 | 侧边栏入口 | **「专注」+ 实时剩余时间（已确认）** | 替代参考图底部的悬浮计时条 |
| 5 | 平台 | **macOS + Windows 双端（已确认）** | Electron 一套代码，双端打包、签名、走查 |
| 6 | 视觉 | 浅色清单 + 深色专注；珊瑚红 `#EA615A` 只用于时间与进度 | 保留参考图识别度，避免整页彩色卡片化 |

> 以下按确认结论展开。「30 分钟节点」的提醒设置只作用于**任务总时长模式**；单番茄循环是用户显式选择的模式，每轮结束仍会暂停并提示，这是模式本身的语义。

---

## 3. 技术选型

### 3.1 为什么是 Electron

| 维度 | Electron（推荐） | Tauri 2 | 原生 SwiftUI |
| --- | --- | --- | --- |
| 桌面能力 | 托盘、通知、全局快捷键、电源事件、全屏都成熟 | 同样具备，但依赖插件/Rust | macOS 最稳 |
| 开发效率 | TS 全栈，主进程直接写计时器和 SQLite | 前端 TS + Rust 双语言 | 仅 Apple 平台 |
| 包体 | 约 100–150 MB | 约 10–20 MB | 约 10 MB |
| 内存 | 约 150–250 MB | 约 50–100 MB | 最低 |
| 适合本项目 | 高：核心是计时可靠性与复杂列表交互，不是包体 | 中：包体敏感时值得 | 低：除非确定只做 macOS |

**结论**：v1 用 Electron，按 macOS + Windows 双端交付。它把“可靠后台计时 + SQLite + 托盘/通知 + 一套 UI”放在同一语言里，交付风险最低。当前不评估单平台轻量重写；如果未来出现只做 macOS 的版本需求，再单独评估 SwiftUI，不影响本方案。

### 3.2 最终技术栈

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 壳 | Electron 最新稳定版 + electron-vite | 主进程 / preload / renderer 三段构建，Vite HMR |
| UI | React 19 + TypeScript strict | 函数组件、并发特性可用，但计时显示走 ref/rAF |
| 样式 | Tailwind CSS 4 + CSS Variables | token 化；复杂刻度环用 SVG/CSS，不用 UI 框架默认皮肤 |
| 组件 | Radix UI primitives + 自研组件 | Dialog/Popover/Dropdown/Tooltip/Switch 等无样式原语 |
| 路由 | React Router（HashRouter） | 兼容 `file://` 与 Electron 打包，不需要服务端重写 |
| 服务端状态 | TanStack Query | 任务/清单/统计的缓存、失效、乐观更新 |
| UI 状态 | Zustand | 侧边栏折叠、搜索草稿、白噪音、背景等局部状态 |
| 数据库 | SQLite（better-sqlite3，WAL） | 单机、事务、备份都简单；只在主进程访问 |
| ORM/迁移 | Drizzle ORM + drizzle-kit | 类型安全 schema，启动时迁移 |
| 校验 | Zod | IPC 入参/出参、导入文件、设置项统一校验 |
| 日期 | date-fns + zh-CN locale | 本地日历日、周一开始、DST 处理 |
| 图标 | Phosphor Icons | 圆润线性风格，接近参考图的彩色小图标 |
| 字体 | Inter + Inter Tight（本地打包） | UI 用 Inter，计时数字用 Inter Tight Light；中文回退 PingFang SC / Microsoft YaHei |
| 声音 | Web Audio API 合成 | 完成音、粉红噪音/雨声，无版权音频依赖 |
| 测试 | Vitest + Testing Library + Playwright | 计时引擎单测 + Electron E2E |
| 打包 | electron-builder | macOS dmg / Windows nsis；签名、公证、自动更新 |

不建议引入完整 shadcn/ui 默认主题（容易得到模板感），只取 Radix 原语并自建设计系统。也不要用 Redux；这个应用的状态边界很清楚，Query + Zustand 足够。

### 3.3 不选它们的原因

- **纯 Web/PWA**：后台计时、托盘、全局快捷键、系统通知都不可靠，关闭页面就断。
- **IndexedDB**：查询、备份、事务都不如 SQLite；也不适合作为未来唯一数据源。
- **electron-store 存业务数据**：设置可以，任务不行；只保留一个数据源。
- **渲染进程 `setInterval` 递减**：窗口隐藏/刷新/休眠都会漂移，必须主进程权威计时。

---

## 4. 信息架构与页面

### 4.1 路由

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/today` | 今天 | 默认首页；含今日统计、创建器、任务列表、隐藏已完成开关 |
| `/tomorrow` | 明天 | 明日到期任务 |
| `/week` | 本周 | 周一到周日，按天分组 |
| `/planned` | 已计划 | 所有有到期日的未完成任务 |
| `/focus` | 专注 | 无任务时显示任务选择器 |
| `/focus/:taskId` | 专注 | 从任务进入，自动载入该任务 |
| `/completed` | 已完成 | 按完成日期分组 |
| `/tasks` | 任务 | 全部未完成任务，可按清单/优先级筛 |
| `/list/:id` | 清单 | 用户清单详情 |
| `/search?q=` | 搜索 | 侧边栏搜索进入 |
| `/settings` | 设置 | 通用、通知、声音、快捷键、数据 |
| `/stats` | 统计（P1） | 周专注趋势、清单分布 |

### 4.2 侧边栏结构

```
┌──────────────────────────────┐
│  ● ● ●                       │  ← macOS 红绿灯（Windows 用原生标题栏）
│  (头像) 本地专注空间          │
│  [ 🔍 搜索…              ]   │
│                              │
│  ☀  今天              0m  0  │
│  🥐 明天              0m  0  │
│  📅 本周              0m  0  │
│  ⏱  专注            24:31 ●  │  ← 新增；实时剩余 + 状态点
│  🗓  已计划            0m  0  │
│  ✓  已完成                   │
│  📥 任务              0m  0  │
│                              │
│  ── 清单 ──────────────      │
│  ●  工作                     │
│  ●  个人                     │
│                              │
│  + 创建清单          ⚙ 数据  │
└──────────────────────────────┘
```

- 侧边栏宽 272px，可折叠为 64px 图标栏（`Cmd/Ctrl+B`）；折叠后「专注」只显示图标 + 状态点，tooltip 显示时间。
- 参考图的底部悬浮计时条**完全移除**；计时状态只出现在侧边栏、专注页和系统托盘。
- 右上角参考图的“1l”图标改为“折叠侧边栏”，不再放没有解释的图标；统计页属于 P1，上线前顶栏不放图表入口。
- 清单区是需求 2 的必要扩展，参考图未展示，但创建任务时必须能选；首次启动种一个不可删除的“收件箱”。

### 4.3 主页面骨架

```
┌─────────────────────────────────────────────────────────────┐
│ 顶栏：本地头像 / 今日专注 / 通知 / 设置                     │
├──────────────┬──────────────────────────────────────────────┤
│ 侧边栏        │  今天                             [折叠]     │
│              │  ┌────────────────────────────────────────┐  │
│ 今天          │  │ 0分钟   0       0分钟   0              │  │
│ 明天          │  │ 预计    待完成   已专注  已完成         │  │
│ 本周          │  └────────────────────────────────────────┘  │
│ 专注 24:31    │  [+] 在“任务”中添加任务…  🍅1  今天  📝     │
│ 已计划        │                                              │
│ 已完成        │  任务 · 1小时30分钟                          │
│ 任务          │  ○  ▷  写周报                  🍅🍅🍅  今天  │
│              │                                              │
│ 清单          │  （空状态插画 / 无任务）                     │
│ 工作          │                                              │
│ 个人          │                                              │
└──────────────┴──────────────────────────────────────────────┘
```

参考图里的“卡片”只保留统计条和创建器两块；任务行落在浅灰底上，用白色行面 + 1px 分隔线，不把每行做成独立卡片，避免 SaaS 卡片堆叠感。

---

## 5. 核心交互

### 5.1 创建任务

入口：列表顶部的内联创建器，默认展开一行；点击右侧番茄/清单/日期/备注控件展开详细区。

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| 标题 | 空 | 必填，Enter 保存；保存后清空并保持焦点，方便连续录入 |
| 清单 | 当前视图对应清单；智能视图用“收件箱” | 下拉选择，带颜色点 |
| 番茄数 | 1 | 步进器 `− 1 +`，范围 1–99；旁边实时显示 `3 × 30 分钟 = 1 小时 30 分钟` |
| 每个番茄分钟数 | 30 | 默认继承全局设置；在详细区可改，任务保存快照，之后改全局不影响老任务 |
| 到期日 | 今天视图默认今天，其他视图默认无 | 今天/明天/自定义/清除 |
| 优先级 | 无 | 灰、绿、黄、红四面旗，参考图一致 |
| 标签 | 空 | 可新建；可多选 |
| 备注 | 空 | 多行纯文本，v1 不做 Markdown 预览 |

- 快速创建：只填标题直接 Enter，按默认值落库。
- 创建后插入当前分组顶部，并给一次 160ms 的高亮淡出。
- 校验：标题 trim 后 1–200 字符；番茄数 1–99；分钟数 1–180；清单必须存在。
- 新建任务不弹大模态框；详细字段用锚定在创建器下方的浮层，减少打断。

### 5.2 任务行与右键菜单

- 行高 52px：左侧圆形勾选、番茄播放按钮、标题、番茄进度点、到期日小胶囊、优先级小旗、右侧 `…`。
- 单击整行 → 进入专注页（这是需求 3 的主动作）。
- 勾选圈 → 完成任务，阻止冒泡，带 5 秒撤销 toast。
- 双击标题 / `…` / 右键 → 打开任务菜单；菜单打开时该行描一圈珊瑚色（参考图 2 的描边）。
- 番茄点最多显示 5 个，超出显示 `+N`；已完成实心，未完成空心，正在计时的当前颗轻微呼吸。
- 菜单结构直接对齐参考图：预计番茄数步进器、今天到期、明天到期、设置到期日、待定、优先级、移动到清单、标签、删除任务。每一项都实现，不保留死菜单。

任务编辑与创建复用同一个表单组件；编辑用右侧 360px 抽屉，适合备注、标签和专注记录，不挤在浮层里。

### 5.3 进入专注与切换保护

- 从任务行进入 `/focus/:taskId` 时，主进程读取任务剩余时间：`max(0, 预计番茄 × 单番茄分钟数 − 已专注时长)`。
- 已有任务在选择器里可以切换；如果当前正在计时/暂停，先确认“结束本次专注并切换”，避免两个 session 交叉。
- 已完成任务默认不出现在可选列表；点击已完成任务显示只读摘要，提供“重新开始”而不是直接倒计时。
- 计时中删除任务：先暂停并结束 session，确认后软删除；历史 session 保留 `task_id`，统计不丢。

### 5.4 专注页布局

```
┌──────────────────────────────────────────────────────────────┐
│ ‹    [ 写周报   🍅🍅🍅   ▾ ]                                 │
│                                                              │
│         ╭──────── 90 格刻度环 ────────╮      ┌───────────┐  │
│         │                             │      │ 今日专注   │  │
│         │          89:59             │      │ 0 分钟     │  │
│         │      任务剩余 1:29:59       │      └───────────┘  │
│         │                             │      ┌───────────┐  │
│         ╰─────────────────────────────╯      │ 今天       │  │
│                                                              │
│                  [ ▶ 开始专注 ]                │ 今日记录   │  │
│                                                              │
│              全屏      计时模式      白噪音                  │
└──────────────────────────────────────────────────────────────┘
```

- 顶部左侧返回；中间任务选择胶囊；右侧可折叠的 336px 信息栏。
- 中央是 90 格刻度环 + 大号时间；环直径 `clamp(360px, 56vh, 560px)`。
- 任务总时长模式下，各番茄节点处（如 3 个番茄时的 1/3、2/3）有加长的番茄刻度；每完成一个番茄，对应刻度点亮。
- 右栏三块：今日专注时间、今天任务（最多 5 条，可切换）、今日专注记录（按小时的时间轴，展示 focus session 块，不展示休息）。
- 底部三个工具：全屏（Electron `setFullScreen`）、计时模式（总时长/单番茄）、白噪音（浮层，含音量）。
- 单番茄循环模式休息时：主倒计时暂停，环变为薄荷色，显示 `休息 04:59`，可跳过；休息结束回到原剩余时间。任务总时长模式默认没有自动休息。
- 完成时：环扫到 100%，数字淡出为勾，显示“本次专注 30 分钟 / 任务已完成”，不撒彩带；支持“再来一个番茄 / 返回清单”。

### 5.5 直接编辑分钟、秒（重点）

需求原文：**点击对应分钟和秒的部分直接进行时间修改**。实现成两个并排的输入段，而不是 `contentEditable`。

- 结构：`[分钟输入] : [秒输入]`，`inputMode="numeric"`，分钟最多 3 位（0–999），秒 2 位（0–59）；总时长限制 `00:01–999:59`，提交 `00:00` 回退到原值。
- 获取焦点时全选当前段；输入即替换；`Tab` 在分/秒间切换；`↑/↓` ±1（`Shift` ±5）；`Enter` 提交；`Esc` 取消并还原。
- 失焦提交；如果焦点仍在同一时间控件内（分 → 秒），不提前提交。
- 粘贴 `29:55` / `2995` 可解析；非法或空值回退到原值，并给一次轻微抖动提示。
- 点击编辑时：
  - 若正在运行，主进程先 `pause`，记录已专注时长；提交后保持暂停，显示“已暂停，按开始继续”，不自动恢复，避免意外。
  - 若处于 ready，直接修改本次计划时长。
- 编辑只改变**本次关注时长**，不自动改任务的“预计番茄数”。顶部出现“本次为自定义时长 · 恢复任务时长”的小胶囊。
- 编辑后的完成判定：按实际专注时间推进任务；如果提前归零，任务未完成时显示“本次专注结束，任务还剩 45 分钟”，不强行标记完成。
- 无障碍：每个输入有 `aria-label`；`role="timer"` 的数字每秒变化不播报，按分钟或阶段变化通过 `aria-live="polite"` 播报；编辑提交播报一次完整时间。

### 5.6 侧边栏「专注」入口

| 状态 | 显示 | 行为 |
| --- | --- | --- |
| 无任务 | `专注` + `30m` | 进入 `/focus`，显示任务选择器 |
| 已选未开始 | `专注` + `90:00` | 回到该任务的 ready 页 |
| 运行中 | `专注` + `24:31` 珊瑚色 + 呼吸点 | 点击回到专注页；切换页面不打断计时 |
| 暂停 | `专注` + `暂停 24:31` 灰琥珀点 | 回到专注页继续 |
| 休息 | `专注` + `休息 04:12` 薄荷点（仅单番茄模式） | 回到休息页 |
| 完成 | `专注` + `已完成` | 短暂显示后回到 idle |

- 侧边栏入口自身有一条 2px 的进度底线，按 `已专注 / 计划` 增长；不抢视觉。
- 底栏不再有任何计时胶囊；系统托盘作为窗口隐藏时的第二入口。

### 5.7 番茄节点、休息和完成

**任务总时长模式（默认，已确认）**

1. 3 个番茄 × 30 分钟 = 90:00；主倒计时连续走。
2. 累计专注每满 30 分钟：**静默**记 1 个番茄、点亮一个刻度、更新侧边栏/托盘；默认不弹 toast、不发系统通知、不暂停、不播放声音。
3. 设置「番茄节点提醒」为 **只提示** 时：应用在前台显示一条非阻塞 toast（“已专注 30 分钟，可以休息一下”）；不暂停、不弹系统通知；窗口隐藏时只更新托盘和侧边栏。v1 不做强制休息。
4. 用户需要休息时手动暂停/继续，休息时间不计入专注；只有单番茄循环模式才有自动 30/5 节奏。
5. 倒计时归零：结束 session，累计专注写入任务；达到预计总时长则自动完成任务（可在设置关闭），否则保留任务并显示剩余。任务结束/计时结束仍按通知设置发系统通知。

**单番茄循环模式（可选，不默认）**

1. 大钟 30:00，每轮结束记 1 个番茄，自动暂停并进入 5:00 休息。
2. 休息结束（或跳过）开始下一轮，直到任务番茄全部完成。
3. 这个模式与参考图 3 的 30:00 行为一致，作为“计时模式”里的切换项；每轮结束的暂停属于该模式语义，不受「番茄节点提醒」开关影响。

**中断与完成规则**

- 提前结束：记录实际专注时长；不足 10 秒的 session 丢弃；显示摘要，任务保持未完成。
- 手动勾选完成：如果该任务正在计时，先确认结束；已完成任务不再自动进入专注。
- 跨天：session 归属开始那天的 `local_date`；跨午夜时不拆分，统计以开始日为准（在设置说明里写清楚）。
- 睡眠/休眠：`powerMonitor.suspend` 自动暂停并落盘；唤醒后提示“计时已暂停”。不把睡眠算成专注。

### 5.8 快捷键

| 范围 | 快捷键 | 动作 |
| --- | --- | --- |
| 全局 | `Cmd/Ctrl + Shift + P` | 开始 / 暂停（可配置、可关闭） |
| 全局 | `Cmd/Ctrl + K` | 搜索 |
| 全局 | `Cmd/Ctrl + N` | 聚焦新建任务 |
| 全局 | `Cmd/Ctrl + B` | 折叠/展开侧边栏 |
| 专注页 | `Space` | 开始 / 暂停（输入框内不拦截） |
| 专注页 | `F` | 全屏 |
| 专注页 | `Esc` | 退出全屏 / 返回 |
| 时间编辑 | `↑ / ↓` | 分或秒 ±1 |
| 时间编辑 | `Enter / Esc` | 提交 / 取消 |

### 5.9 空状态与文案

- 今天空态：线稿“一张待办纸 + 一枚番茄”，主文案“今天还没有任务”，副文案“点击上方输入框添加新的任务”，下方保留“隐藏已完成任务”开关。
- 专注无任务：“选择一个任务，开始专注”；有今日任务时直接列 3 条最近任务。
- 已完成空态：“还没有完成的任务。完成第一个番茄后会出现在这里。”
- 错误文案直说原因：“保存失败，请重试”“任务不存在，可能已被删除”“当前有正在进行的专注，切换会结束本次专注”。

---

## 6. 视觉系统

### 6.1 概念

**“安静的纸面，一颗会走的番茄。”**

- 清单页是纸面：白、浅灰、细线、低对比阴影；珊瑚红只给时间、进度和关键动作。
- 专注页是暗室：深色植物背景、半透明面板、白色刻度环；进入专注是一次“关灯”，形成强记忆点。
- 番茄不是装饰，是计量单位：任务行、统计条、刻度环、空状态都用同一枚番茄符号。
- 避开模板感：不做满屏圆角卡片、不做渐变大字、不做每个区块都悬浮阴影；任务区是连续的工作面。

### 6.2 色彩（取自参考图并校正）

| Token | 值 | 用途 |
| --- | --- | --- |
| `--bg-app` | `#F7F7FA` | 主内容背景 |
| `--bg-surface` | `#FFFFFF` | 侧边栏、统计条、创建器、任务行 |
| `--bg-subtle` | `#EFEFF2` | 搜索框、active 导航、hover |
| `--text-primary` | `#1D2228` | 标题与正文 |
| `--text-secondary` | `#6B6F76` | 次级说明 |
| `--text-tertiary` | `#A9AAAC` | 占位、计数、禁用 |
| `--accent` | `#EA615A` | 计时数字、进度、番茄 |
| `--accent-strong` | `#D94B44` | 小字号链接/危险操作（保证对比度） |
| `--accent-soft` | `#FCEAE8` | 选中底、番茄浅底 |
| `--success` | `#34A853` | 完成、开始按钮图标 |
| `--focus-bg` | `#202228` | 专注页基底 |
| `--focus-panel` | `rgba(39,39,44,.78)` | 右栏玻璃面板 |
| `--focus-text` | `#F5F5F7` | 专注页主文字 |
| `--focus-muted` | `#A1A1A6` | 专注页次级文字 |
| `--focus-mint` | `#7BE0C3` | 休息/完成状态 |

参考图取色：珊瑚红 `#EA615A`、主背景 `#F7F7FA`、搜索底 `#EFEFF2`、深色底 `#202228`、深青环境色 `#245456`。小字号不要直接用 `#EA615A` 放在白底上（对比度不足），改用 `--accent-strong`。

### 6.3 字体与数字

- UI：`Inter` + `PingFang SC` / `Microsoft YaHei`，13px 基准，行高 1.5。
- 计时：`Inter Tight` 200，`font-variant-numeric: tabular-nums`，字号 `clamp(72px, 9vw, 128px)`，字距 `-0.03em`。细笔画大字是专注页的唯一“主角”。
- 数字与单位分开：`0` 用 26px 珊瑚红，`分钟` 用 11px 灰；避免“1小时30分钟”整串变大。
- 中文标题 24px/600；区块标题 15px/600；元信息 11px/500；按钮 13px/600。
- 不使用全大写英文标签、不滥用中间点拼接元信息。

### 6.4 布局尺寸

| 项 | 值 |
| --- | --- |
| 默认窗口 | 1180 × 800，最小 980 × 680 |
| 顶栏 | 56px（macOS 红绿灯留 76px） |
| 侧边栏 | 272px；折叠 64px |
| 主内容内边距 | 32px；最大宽度 960px |
| 统计条 | 高 112px，白面，四等分，无卡片分隔 |
| 创建器 | 高 56px，圆角 12px |
| 任务行 | 高 52px，白色行面 + 1px `#ECECF0` 分隔 |
| 专注右栏 | 336px；间距 24px |
| 刻度环 | 90 格，2px 宽，14px 长，半径随窗口缩放 |
| 圆角 | 卡片 12px；输入 10px；胶囊 999px；不统一所有层级 |

### 6.5 组件细节

- **统计条**：整块白色圆角面，四个指标均分；数字在上、标签在下；不使用四条独立卡片。
- **创建器**：左侧珊瑚加号；占位文字灰；右侧番茄步进器、清单胶囊、日期、备注图标；聚焦时整条 1px 珊瑚描边，不放大。
- **任务行**：勾选圈 18px；播放小按钮 22px；标题 14px/500；番茄点 8px；到期胶囊 11px；优先级旗 12px；hover 才出现 `…`，但键盘 focus 时也出现。
- **右键菜单**：白面、12px 圆角、柔和阴影、分组分隔线；顶部“预计番茄数”是自定义步进器，不是原生菜单项；与参考图 2 的结构一致。
- **空状态**：单色线稿 + 珊瑚点缀，不用大号 emoji、不用 3D 插画。
- **专注按钮**：白底胶囊、深绿播放三角 + 深色文字；运行时变描边“暂停”，不做大面积珊瑚按钮。
- **右栏卡片**：深色半透明 + 16px 模糊；标题前一小段珊瑚竖线；时间轴细线 1px、小时标签 11px。

### 6.6 专注页的刻度环

- SVG 画 90 根 `<line>`，静态层灰色 `rgba(255,255,255,.32)`。
- 激活层同形珊瑚色，用 `<mask>` 的 `stroke-dashoffset` 按进度顺时针揭开；红色指针线随角度旋转。
- 只在 rAF 里改 CSS 变量和 `stroke-dashoffset`，不每秒重渲染 90 个 React 节点；数字只在秒变化时改 textContent。
- 番茄节点处的刻度加长 4px；完成时对应刻度由灰变珊瑚，休息时整体变薄荷。
- 进入专注时，刻度依次点亮一圈（600ms）；完成时环扫到 100% 并单次脉冲。`prefers-reduced-motion` 下取消这两段动画。

### 6.7 专注页背景与声音

- 内置 3 张 2560×1440 WebP（蕨类/森林/水面），单张 <400KB，打包在 resources，不运行时联网；附 CSS 深色渐变兜底。
- 遮罩：`linear-gradient(180deg, rgba(8,12,12,.48), rgba(8,12,12,.78))`；保证白字对比度。
- 自定义背景上传放 P1：复制到 `userData/backgrounds/`，经自定义协议 `app://` 加载，限制路径与体积，提供“恢复默认”。MVP 只提供 3 张内置背景。
- 白噪音：Web Audio 合成粉红噪音/雨声（滤波 + 随机水滴），音量淡入淡出 300ms；P1 再加森林/咖啡馆音景。完成音用双音正弦合成，不依赖版权音频。
- 全屏时隐藏鼠标 3 秒；`Esc` 退出；保留顶部返回按钮的键盘可达性。

### 6.8 动效与可访问性

- 只保留三类动效：进入专注的刻度点亮、完成时的环扫、菜单/浮层的 120–160ms 锚点展开。没有全页 fade-up、没有 hover 到处浮起。
- 尊重 `prefers-reduced-motion`；关闭背景缓慢缩放。
- 焦点环 2px 珊瑚色 + 2px offset；所有图标按钮有 `aria-label` 和 tooltip。
- 优先级不能只靠颜色，旗帜 + 菜单文字 + `aria-label` 三重表达。
- 计时数字每秒变化不打扰读屏；按分钟/阶段播报。
- 最小字号 11px（仅元信息），正文 13px；正文对比度 ≥4.5:1。

---

## 7. 技术架构

### 7.1 进程模型

```
┌──────────────────────────── Renderer (React) ────────────────────────────┐
│ 页面 / 组件 / TanStack Query / Zustand / TimerViewStore                  │
│ window.api（preload 暴露，类型来自 shared/contract）                      │
└──────────────────────────────────┬───────────────────────────────────────┘
                                   │ IPC invoke / events（Zod 校验）
┌──────────────────────────────────▼───────────────────────────────────────┐
│ Main (Electron)                                                          │
│  ipc/register.ts        路由、参数校验、错误映射                          │
│  services/              TaskService / ListService / StatsService         │
│                         SettingsService / SessionService                 │
│  timer/TimerEngine      状态机、里程碑、通知、电源事件、托盘             │
│  db/                    Drizzle schema / repositories / migrations        │
│  platform/              tray / shortcuts / notifications / power         │
│  SQLite (WAL)           userData/data/app.db                             │
└──────────────────────────────────────────────────────────────────────────┘
```

**唯一事实来源**：计时状态在 main；renderer 只做显示和发命令。所有 session、任务累计专注、统计更新在同一事务里完成。

### 7.2 目录结构

```
pomodoro/
├─ electron.vite.config.ts
├─ electron-builder.yml
├─ package.json
├─ resources/
│  ├─ icons/                 # app icon、tray template
│  ├─ backgrounds/           # 3 张专注背景
│  └─ sounds/                # 如有额外音效
├─ src/
│  ├─ main/
│  │  ├─ index.ts
│  │  ├─ windows/mainWindow.ts
│  │  ├─ ipc/register.ts
│  │  ├─ services/{task,list,stats,session,settings}.ts
│  │  ├─ timer/{engine,clock,phases,format}.ts
│  │  ├─ db/{client,schema,migrations,repositories}/
│  │  └─ platform/{tray,shortcuts,notifications,power,protocol}.ts
│  ├─ preload/index.ts
│  ├─ renderer/
│  │  ├─ index.html
│  │  └─ src/
│  │     ├─ app/{router,providers}.tsx
│  │     ├─ pages/{Today,Tomorrow,Week,Planned,Completed,Tasks,List,Focus,Search,Settings}.tsx
│  │     ├─ features/{tasks,lists,focus,stats,settings}/
│  │     ├─ components/ui/…
│  │     ├─ styles/{tokens.css,global.css}
│  │     ├─ lib/{api,query,timer-store,time}.ts
│  │     └─ i18n/zh-CN.ts
│  └─ shared/{contracts,schemas,constants,types}.ts
└─ tests/
   ├─ unit/
   ├─ integration/
   └─ e2e/
```

### 7.3 IPC 契约

- preload 只暴露一个窄接口 `window.api`；不暴露 `ipcRenderer`、`fs`、`path`。
- 每个 channel 入参/出参都有 Zod schema；main 侧统一包一层 `handle(channel, schema, fn)`。
- 返回统一信封：`{ ok: true, data } | { ok: false, error: { code, message, fields? } }`。
- 事件：`timer:changed`、`data:changed`、`day:changed`、`settings:changed`；订阅返回 unsubscribe。
- 计时快照只在状态变化和每 10 秒心跳时推送，不做每秒 IPC；renderer 本地插值。

```ts
// src/shared/contracts.ts（示意）
export interface Api {
  tasks: {
    list(input: ListTasksInput): Promise<Task[]>;
    create(input: CreateTaskInput): Promise<Task>;
    update(input: UpdateTaskInput): Promise<Task>;
    setDone(input: { id: string; done: boolean }): Promise<Task>;
    remove(input: { id: string }): Promise<void>;
  };
  lists: {
    list(): Promise<TaskList[]>;
    create(input: CreateListInput): Promise<TaskList>;
    update(input: UpdateListInput): Promise<TaskList>;
    remove(input: { id: string }): Promise<void>;
  };
  timer: {
    get(): Promise<TimerSnapshot>;
    load(input: { taskId: string; mode?: TimerMode }): Promise<TimerSnapshot>;
    start(): Promise<TimerSnapshot>;
    pause(): Promise<TimerSnapshot>;
    resume(): Promise<TimerSnapshot>;
    seek(input: { remainingMs: number }): Promise<TimerSnapshot>;
    stop(): Promise<SessionSummary>;
  };
  stats: { today(): Promise<TodayStats> };
  settings: { get(): Promise<Settings>; set(input: Partial<Settings>): Promise<Settings> };
  onTimerChanged(cb: (s: TimerSnapshot) => void): () => void;
  onDataChanged(cb: (e: DataChangedEvent) => void): () => void;
}
```

**安全设置**：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`；preload 单文件打包（输出 CJS，避免 sandbox 下的 ESM 兼容问题）。禁止新窗口、禁止任意导航；CSP 禁止远程脚本；外链只允许 https 白名单；本地背景走自定义协议并校验目录；升级包必须签名。主窗口设置 `backgroundThrottling: false`，保证隐藏/最小化时 UI 订阅和完成音仍工作；真正的计时仍由 main 负责，不依赖 renderer。

### 7.4 一次计时从点击到落库

1. 点击任务 → renderer 调 `timer.load({ taskId })`。
2. main 查任务累计专注，算出剩余时长，返回 `ready` 快照；renderer 路由到 `/focus/:id`。
3. 点开始 → main 建 session 行、写 runtime 快照、启动基于单调时钟的调度；广播快照。
4. renderer 用快照 + `performance.now()` 本地插值，rAF 更新环和数字；每秒只改必要的 DOM。
5. 每 5 秒落一次 checkpoint；暂停/改时间/结束时立即落盘。
6. 归零 → main 在一个事务里写 session 终态、累加 `tasks.focused_ms`、必要时标记完成、清 runtime；广播 `timer:changed` 和 `data:changed`。
7. renderer 收到事件后失效任务/统计 query，展示完成态。

---

## 8. 计时引擎

### 8.1 状态机

```
idle ──load(task)──▶ ready ──start──▶ running ──pause──▶ paused
                       ▲                 │                │
                       │                 │ complete       │ resume
                       │                 ▼                ▼
                       └──────────── completed ◀──── (running)
running/paused ──stop──▶ cancelled（保存部分专注）
paused ──seek──▶ paused（用户编辑时间）
break overlay：running ──break──▶ breakRunning ──end/skip──▶ paused
```

### 8.2 快照与命令

```ts
export type TimerMode = 'task-total' | 'pomodoro';
export type TimerStatus = 'idle' | 'ready' | 'running' | 'paused' | 'completed';
export type TimerPhase = 'focus' | 'break';

export interface TimerSnapshot {
  sessionId: string | null;
  taskId: string | null;
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerStatus;
  plannedMs: number;      // 本次计划专注时长（不含休息）
  remainingMs: number;    // 快照发出时的剩余
  focusedMs: number;      // 本次已专注（不含暂停/休息）
  earnedPomodoros: number;// 本次跨过的番茄节点
  startedAt: number | null;
  endsAt: number | null;  // 仅用于显示兜底；恢复以 checkpoint 为准
  updatedAt: number;
  customDuration: boolean;
}
```

命令：`load`、`start`、`pause`、`resume`、`seek`、`stop`、`startBreak`、`skipBreak`、`complete`。

### 8.3 精度策略

- 使用 `performance.now()`（单调）计算本次运行片段，`Date.now()` 只用于快照与恢复提示；避免系统改时间导致倒计时跳变。
- 不靠 `setInterval` 递减。每次状态变化记录锚点：`remainingAtAnchor` + `monotonicAnchor`；显示剩余 = `remainingAtAnchor − (now − monotonicAnchor)`。
- 用 `setTimeout` 精确调度到归零/节点，再加 500ms 心跳更新托盘和 Dock 徽标；归零时再用单调时间校正一次。
- renderer 不信任自己的 `Date.now()` 做结算；只做显示插值，每 10 秒或窗口重新可见时向 main 校准。
- 睡眠/锁屏：`suspend` 时 pause 并落盘；`resume` 后保持暂停，通知用户。用户主动继续才继续计时。
- 时钟跳变：主进程监听电源事件与周期性单调差；若发现 wall clock 跳变 >2s，重算锚点，不改变已专注时长。

### 8.4 会话持久化与恢复

- session 在点开始时创建；运行中每 5 秒更新 `focused_ms` 与 `remaining_ms` 到 runtime。
- 正常暂停/结束：立即落盘 session 与任务累计。
- 正常退出：暂停、结束 session（`end_reason='stopped'`），同时把“ready 快照（剩余时长）”写入 runtime；下次启动恢复 ready，不自动开始，也不会重复计时。
- 异常崩溃：启动时扫描 `ended_at IS NULL` 的 session，按最后 checkpoint 结束为 `crashed`；runtime 恢复为 paused，剩余取最后 checkpoint，最多丢 5 秒。
- 恢复后 UI 显示“已恢复上次专注 · 24:31”，提供“继续 / 重新按任务时长开始”。
- 不把应用关闭期间的时间算进专注，避免虚假统计。

### 8.5 任务剩余与番茄节点

```ts
const plannedMs = task.estimatePomodoros * task.focusMinutes * 60_000;
const remainingMs = Math.max(0, plannedMs - task.focusedMs);

// 累计跨过的番茄节点（含历史 session）
const tomatoesDone = Math.min(
  task.estimatePomodoros,
  Math.floor((task.focusedMs + session.focusedMs) / (task.focusMinutes * 60_000))
);
```

- 番茄节点按**累计专注时间**算，暂停、跨 session 都不丢；任务总时长模式下节点默认静默，只更新番茄标记、侧边栏/托盘和统计，不发通知。
- 若开启「只提示」，节点事件只发应用内 toast，不改变计时状态；系统通知仅用于计时结束和任务完成。
- 计时页显示 `已完成番茄 / 预计番茄`；超过预计的专注只进统计，番茄数封顶。
- 改时间不改变任务预计；结束任务时用上面的公式判断是否完成，避免提前归零却误标完成。

### 8.6 必须覆盖的边界

- 运行中改时间、归零、再改大。
- 暂停 → 退出 → 重启 → 恢复。
- 睡眠 / 唤醒 / 系统时间被修改。
- 跨午夜；周一起始；夏令时（如未来支持海外时区）。
- 删除正在计时的任务；切换正在计时的任务；重复点开始。
- 通知权限被拒；全局快捷键注册失败；托盘不可用。
- 窗口隐藏/最小化/全屏；多显示器拔插后窗口越界。
- SQLite 文件被占用、损坏、迁移失败。

---

## 9. 数据模型

### 9.1 核心表（SQLite，WAL）

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE lists (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  color       TEXT NOT NULL DEFAULT '#EA615A',
  icon        TEXT,
  sort_key    TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT
);

CREATE TABLE tasks (
  id                  TEXT PRIMARY KEY,
  list_id             TEXT NOT NULL REFERENCES lists(id),
  title               TEXT NOT NULL,
  notes               TEXT NOT NULL DEFAULT '',
  estimate_pomodoros  INTEGER NOT NULL DEFAULT 1 CHECK (estimate_pomodoros BETWEEN 1 AND 99),
  focus_minutes       INTEGER NOT NULL DEFAULT 30 CHECK (focus_minutes BETWEEN 1 AND 180),
  focused_ms          INTEGER NOT NULL DEFAULT 0,
  due_date            TEXT,                 -- 本地日历日 YYYY-MM-DD
  priority            INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3),
  status              TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  completed_at        TEXT,
  sort_key            TEXT NOT NULL,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  deleted_at          TEXT
);

CREATE INDEX idx_tasks_view ON tasks(status, due_date, deleted_at);
CREATE INDEX idx_tasks_list ON tasks(list_id, status, sort_key);

CREATE TABLE focus_sessions (
  id          TEXT PRIMARY KEY,
  task_id     TEXT REFERENCES tasks(id),
  mode        TEXT NOT NULL CHECK (mode IN ('task-total', 'pomodoro')),
  planned_ms  INTEGER NOT NULL,
  focused_ms  INTEGER NOT NULL,
  started_at  TEXT NOT NULL,
  ended_at    TEXT,
  end_reason  TEXT CHECK (end_reason IN ('completed', 'stopped', 'crashed')),
  local_date  TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE INDEX idx_sessions_date ON focus_sessions(local_date);
CREATE INDEX idx_sessions_task ON focus_sessions(task_id, started_at);

CREATE TABLE tags (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  color      TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE task_tags (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  tag_id  TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, tag_id)
);

CREATE TABLE settings (
  key        TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE timer_runtime (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  state_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

- `focused_ms` 是任务累计专注的**缓存**，`focus_sessions.focused_ms` 是事实来源；两者在同一事务更新，迁移/修复时可重算。
- 时间戳存 UTC ISO；`due_date` 和 `local_date` 存本地日历日，避免时区偏移把“今天”算错。
- ID 用 UUIDv7 或 ULID，天然可排序，便于本地迁移与未来架构演进。
- 删除用软删除 `deleted_at`，删除后 5 秒可撤销，30 天后清理；统计保留历史 session。

### 9.2 统计口径

| 指标 | 口径 |
| --- | --- |
| 预计时间 | 今天到期（含逾期）未完成任务 `max(0, estimate×focusMinutes×60000 − focused_ms)` 之和 |
| 待完成任务 | 今天到期（含逾期）且 `status='open'` 的数量 |
| 已专注时间 | 今天 `local_date` 的所有 session `focused_ms` 之和（不含休息） |
| 已完成任务 | `completed_at` 落在今天的任务数 |
| 本周专注 | 本周一到周日按天聚合 session 时长 |

不用计数器冗余，查询时聚合；数据量在桌面端完全可控，索引覆盖今天的查询即可。统计条在任务变更、session 落库、跨天时失效重取。

### 9.3 日期与跨天

- 周一开始（中文习惯）；`date-fns` 的 `startOfWeek(..., { weekStartsOn: 1 })`。
- `DayService` 在本地午夜触发 `day:changed`，重排下一次；系统唤醒/时区变化后重新计算。
- 跨午夜 session 归开始日，不拆分；页面上不显示跨天拆分，避免复杂度和争议。
- 搜索 v1 用 `LIKE '%q%'`（对中文子串友好），任务量大再上 FTS5 trigram；不要用默认 unicode61 分词，它切不好中文。

### 9.4 迁移与备份

- 启动时 `PRAGMA user_version` + migrations 表；迁移前用 `db.backup()` 复制一份 `backups/pre-migration-vN.db`。
- 迁移失败：回滚、保留备份、弹出可导出的错误页，不带半成品 schema 启动。
- 每次启动后异步备份一次，保留最近 7 份；设置里提供“立即备份 / 打开数据目录 / 导出 JSON / 导入 JSON”。
- 导出结构：`{ version, exportedAt, lists, tasks, sessions, tags, settings }`，导入用 Zod 全量校验，先备份再事务替换。
- 设置只存 SQLite，不再引入第二个存储层；窗口 bounds 也放在 settings 里，启动时读取并做屏幕边界校正。

---

## 10. 工程化

### 10.1 构建与发布

- `electron-vite` 构建 main/preload/renderer；main 里的 better-sqlite3 标记 external，打包时 `asarUnpack: ['**/*.node']`。
- macOS 窗口用 `titleBarStyle: 'hiddenInset'`，红绿灯内嵌；Windows 保留原生标题栏，顶栏下移，避免自己实现一套窗口按钮。
- `electron-builder`：macOS dmg/zip（arm64 + x64），Windows nsis x64；Linux AppImage/deb 可选。
- macOS：Hardened Runtime + Developer ID 签名 + notarytool 公证；Windows：Authenticode（有证书则签）。
- 自动更新 P1：electron-updater + 签名 feed；v1 先提供手动下载。
- 启动时单实例锁；第二次启动聚焦已有窗口。关闭窗口默认隐藏到托盘（可设置），`Cmd+Q` 退出；有计时时退出需确认。
- 托盘：macOS template icon（番茄/计时器轮廓）；tooltip 显示任务与剩余；菜单含打开、开始/暂停、结束、今日专注、设置、退出。Dock 徽标显示剩余分钟；Windows 用 `setProgressBar`。
- 登录启动：`app.setLoginItemSettings`，设置项可关。
- 日志：electron-log，5MB 轮转；默认不记录任务内容；设置里可打开日志目录。

### 10.2 测试

| 层级 | 工具 | 重点 |
| --- | --- | --- |
| 单元 | Vitest + FakeClock | 状态机、暂停/恢复、seek、节点、归零、睡眠、崩溃恢复 |
| 集成 | Vitest + 内存 SQLite | 迁移、事务、session 落库、统计口径、软删除 |
| 组件 | Testing Library + user-event | 创建器校验、时间输入键盘/粘贴/失焦、空状态、菜单 |
| E2E | Playwright Electron | 新建任务→进入专注→改时间→开始→完成→重启后数据仍在 |
| 可访问性 | axe-core（可选） | 关键页面无严重违规；键盘走通 |
| 视觉 | Playwright 截图 | 今天页、专注运行/暂停、菜单展开、空状态 |

- E2E 用临时 `userData`，通过 `E2E=1` 注入仅测试用的“快进计时”IPC；该通道在生产构建中被移除/禁用。
- 计时引擎测试不依赖真实时间；所有 `setTimeout` 走注入的 scheduler。
- 关键断言：30 分钟节点只记一次；暂停 1 分钟不计专注；seek 后保持暂停；重启不重复 session；跨天统计正确。

### 10.3 CI / 质量门

- GitHub Actions：`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build`、Playwright。
- 矩阵：macOS 14 arm64 + Windows latest；Linux 可选。
- 发布 workflow：tag `v*` 触发签名构建，上传产物到 Releases。
- ESLint/Biome + Prettier；TypeScript strict；提交前只跑受影响的测试，CI 跑全量。
- 性能预算：冷启动 <1.5s；空闲 CPU <1%；内存 <250MB；专注页动画稳定 60fps；安装包 <150MB。

### 10.4 可观测性与隐私

- 默认零遥测、零网络（除更新）；背景、字体、音效全部本地。
- React 路由错误边界 + 主进程未捕获异常日志；崩溃报告（Sentry）默认关闭，用户显式开启才发送，且脱敏。
- 无后端、无远端凭证；所有数据只在本地 SQLite 与用户主动导出的 JSON 中。导入文件限制大小与 schema，禁止执行。

---

## 11. 里程碑

| 阶段 | 时间（1 名资深） | 交付 |
| --- | --- | --- |
| M0 基础 | 2 天 | 脚手架、窗口、设计 token、路由、SQLite/迁移、IPC 骨架、CI |
| M1 清单 | 3 天 | 清单/任务 CRUD、六个智能视图、创建器、菜单、统计条、基础搜索 |
| M2 专注 | 4 天 | TimerEngine、专注页、时间编辑、侧边栏实时入口、托盘/通知、恢复策略 |
| M3 打磨 | 3 天 | 设置（含番茄节点提醒）、背景/白噪音/全屏、单番茄休息流、空状态、动效、可访问性 |
| M4 发布 | 3 天 | 单测/E2E、签名打包、macOS/Windows 冒烟、性能与备份 |

**合计约 15 个工作日，含缓冲建议按 18–20 天排。** 上述排期含 macOS/Windows 双端打包与签名，不含 P1 的统计页、主题、自定义背景等。

### 验收清单

- [ ] 能创建任务并选择清单、番茄数；默认 1 个番茄 30 分钟；统计条显示 1 小时 30 分钟。
- [ ] 点击任务进入专注页，默认 90:00；开始/暂停/继续正常。
- [ ] 点击分钟或秒能直接修改；提交后生效；运行中编辑会先暂停。
- [ ] 侧边栏有「专注」入口并实时显示剩余；底部没有任何悬浮计时条。
- [ ] 30 分钟节点默认静默记番茄并更新刻度；开启「只提示」后出现非阻塞 toast，不暂停；单番茄模式休息可跳过；归零后任务/统计正确。
- [ ] 关闭/隐藏窗口计时不断；托盘可开始/暂停；重启后数据与计时状态可恢复。
- [ ] 今日/明天/本周/已计划/已完成/全部任务数据正确，跨天刷新正确。
- [ ] 搜索、导出/导入、备份可用；本地无账号也能完整使用。
- [ ] macOS 与 Windows 安装包可启动；通知、快捷键、全屏、托盘正常。

---

## 12. 风险与决策记录

### 12.1 主要风险

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 30 分钟节点默认静默，用户可能忽略进度 | 番茄节奏感弱 | 刻度、番茄点、侧边栏/托盘状态持续反馈；可选「只提示」 |
| 渲染进程计时漂移 | 核心体验 | 主进程权威 + 单调时钟 + checkpoint |
| better-sqlite3 打包/ABI | 发布阻塞 | M0 就打通双端构建；CI 早验 |
| macOS 签名/公证、Windows 签名 | 无法分发 | 提前准备证书；先出未签名测试包 |
| 参考图入口过多导致范围膨胀 | 延期 | MVP 只保留有功能的入口；装饰性入口不做 |
| 通知被系统勿扰拦截 | 用户错过 | 应用内 toast + 声音 + 托盘状态兜底（节点默认本来就不通知） |
| 睡眠/改系统时间 | 统计错误 | suspend 自动暂停；单调时钟；测试覆盖 |
| 数据损坏/崩溃 | 信任受损 | WAL、每日备份、迁移前备份、导出 |
| 背景图版权 | 法务 | 只用 CC0/已授权图片，记录来源 |
| 中文字体/搜索差异 | 体验 | 系统字体回退；LIKE 子串搜索；Win/mac 双端走查 |

### 12.2 已确认决策

1. **计时**：默认任务总时长（3 个番茄 = 90:00）；单番茄循环保留为可切换模式，不默认。
2. **平台**：macOS + Windows 双端。
3. **数据**：纯本地 SQLite + 导出/备份，不做后端、不做登录、不做云同步。
4. **30 分钟节点**：默认不提示；设置可开「只提示」；不自动暂停、不强制休息。

当前没有阻塞开发的产品决策。实现中若出现取舍，优先级为：**计时准确 > 数据安全 > 核心清单 > 视觉抛光 > P1 功能**。

---

## 13. 下一步

1. 方案已按 4 个确认项更新，不需要再等产品决策。
2. 先出 3 张关键高保真：今天页、任务菜单打开态、专注运行态（含刻度环和时间编辑态）。
3. 你确认视觉后，按 M0/M1 搭工程：**今天页 → 新建任务 → 点击进入专注 → 主进程计时 → 侧边栏实时入口 → SQLite 持久化**。这条链路跑通后再铺设置、托盘和抛光。

> 方案里没有写业务代码。当前可以二选一：先看高保真，或直接进入 M0 搭工程。
