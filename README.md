# 番茄清单

> 本地优先的桌面番茄钟与任务清单。当前里程碑：**M4 标签与拖拽排序**。  
> 参考「专注清单」的视觉语言，但产品行为以本项目的技术方案为准。  
> Git 仓库已在当前目录初始化，默认分支为 `main`；首次提交前请配置 `user.name` / `user.email`。

## M4 已完成

### 标签

- 侧边栏「标签」区域创建标签，支持 6 种颜色。
- 任务编辑弹窗内多选标签；保存后任务行显示彩色标签 chip。
- 点击任务上的标签 chip，或侧边栏标签，进入 `/tag/:tagId` 标签筛选页。
- 标签页可删除标签；删除只解除关联，不删除任务。
- 标签计数按未完成任务实时更新。
- 标签随任务查询一并返回；任务创建 / 更新 / 完成 / 删除都会刷新标签计数。

### 拖拽排序

- **任务**：任务行左侧 hover 出现拖拽手柄，拖到目标行上半区插到前面、下半区插到后面。
- **清单**：侧边栏清单行 hover 出现拖拽手柄，可调整清单顺序；收件箱保持固定，不作为拖拽源。
- 排序写入 SQLite `sort_key`，重启后保留；新任务默认排在最前，新清单默认排在最后。
- 拖拽后自动 invalidate 任务、统计、标签计数；智能视图继续按视图规则筛选，但相对顺序使用手动排序。
- 使用原生 HTML5 Drag & Drop，没有额外拖拽依赖。

### 专注页交互

- 无任务时也可以直接开始「独立专注」，不需要绑定任务；会话以 `task_id = null`、`mode = standalone` 记录。
- 独立专注的今日记录和统计标题显示为「独立专注」。
- 倒计时统一显示为 `小时:分钟:秒`（`HH:MM:SS`），专注页、顶栏、侧边栏和菜单栏保持一致。
- 编辑小时、分钟和秒时不显示光标，也不会出现输入框高亮底色或裁切。
- 编辑态和展示态使用同一套字体、字重、字距和内外尺寸，进入编辑时数字位置不移动。
- 分钟和秒编辑时按两位补齐（例如 1 分 5 秒显示为 `01:05`），避免字宽变化导致布局跳动。
- 进入编辑后第一次输入会覆盖原数字，而不是追加；分钟和秒都遵守这个规则。
- 点击重置会回到本次载入/设定时的倒计时；无任务时回到本次设置的时长，未单独设置则回到默认专注时长。
- 顶栏和托盘在独立专注进行中同样可以暂停/继续。

### 清单右键菜单

- 侧边栏清单行支持右键菜单：编辑清单、删除清单。
- 删除清单会二次确认；清单内的任务会移动到收件箱，不会删除任务。
- 如果当前正在查看被删除的清单，会自动回到“今天”。
- 收件箱的删除项禁用，避免误删系统清单。

### macOS 菜单栏

- 菜单栏托盘图标保留。
- macOS 下通过 `tray.setTitle(..., { fontType: 'monospacedDigit' })` 在状态栏图标旁显示倒计时。
- 倒计时随时钟 tick、暂停、继续、重置、切换任务实时更新；tooltip 同时显示剩余时间与任务名。
- 托盘菜单仍支持打开窗口、开始/暂停、结束、重置和退出。

### M3 / M2 / M1 能力保留

- 沉浸式专注页、原生全屏、背景、白噪音、今日专注记录。
- 统计页、任务级专注历史、JSON 导出、SQLite 备份。
- 任务绑定计时、小时/分钟/秒编辑、会话落库、重启恢复、崩溃恢复。
- 任务自动完成、30 分钟节点提示、系统通知。
- 任务/清单 CRUD、智能视图、搜索、设置。

## macOS DMG 打包

当前环境已实际产出并验证 DMG：

```bash
pnpm dist:mac
```

输出：

```text
release/mac-arm64/番茄清单.app
release/PomodoroList-0.1.0-arm64.dmg
```

本次 DMG 约 164 MB，`hdiutil verify` 通过，并已从挂载卷启动验证。当前是 **ad-hoc 签名、未公证** 的本地包；公开分发需要 Developer ID、公证和装订票据。完整说明见 [docs/packaging-macos.md](docs/packaging-macos.md)。

## M4 的边界

- 标签暂不支持重命名或改色，可删除后重建；只支持单标签筛选，没有多标签组合。
- 拖拽为桌面鼠标交互，没有做触屏/键盘排序；没有“排序方式”切换，手动顺序优先于到期日/优先级。
- JSON 导入、计时模式/休息循环、签名、公证和自动更新仍未完成。
- 签名与公证需要 Apple Developer 证书和账号；自动更新需要发布 feed。当前只能做未签名本地构建。
- 仍无登录、后端或云同步。

## 快速开始

```bash
corepack enable
corepack prepare pnpm@11.28.5 --activate

pnpm install
pnpm dev
```

验证：

```bash
pnpm typecheck
pnpm build
pnpm smoke
pnpm smoke:m3
pnpm smoke:m4
```

- `pnpm smoke`：M2 任务绑定、运行中改时间、会话落库、暂停后重启恢复。
- `pnpm smoke:m3`：沉浸式专注路由、背景保存、白噪音、全屏 IPC、统计页、数据库备份。
- `pnpm smoke:m4`：创建标签、分配标签、标签筛选、任务拖拽、清单拖拽。
- 当前 agent 环境有 `ELECTRON_RUN_AS_NODE=1`，运行 Electron 前需 `unset ELECTRON_RUN_AS_NODE`。

## Git / GitHub

当前目录已初始化为 Git 仓库，默认分支 `main`。

首次提交前配置提交身份：

```bash
git config user.name "你的名字"
git config user.email "你的 GitHub 邮箱"
git commit -m "Initial commit"
```

在 GitHub 网页创建一个**空仓库**（不要勾选初始化 README、.gitignore 或 License），然后：

```bash
git remote add origin git@github.com:<你的用户名>/<仓库名>.git
git push -u origin main
```

`.gitignore` 已排除 `node_modules`、`.pnpm-store`、`out`、`release`、`artifacts` 等生成物；DMG 不会进入 Git 历史。需要分发 DMG 时，单独上传到 GitHub Releases。

## 常用脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | electron-vite 开发模式 |
| `pnpm start` | 构建产物预览 |
| `pnpm typecheck` | TypeScript 检查 |
| `pnpm build` | 类型检查 + main/preload/renderer 构建 |
| `pnpm db:generate` | 根据 schema 生成 Drizzle 迁移 |
| `pnpm rebuild` | 重建 Electron 原生依赖 |
| `pnpm smoke` | M2 计时 / 持久化冒烟 |
| `pnpm smoke:m3` | M3 专注体验 / 统计 / 备份冒烟 |
| `pnpm smoke:m4` | M4 标签 / 拖拽冒烟 |
| `pnpm dist:mac` | 构建并生成 macOS DMG（ad-hoc 签名） |
| `pnpm dist` | electron-builder 多目标打包（当前环境可能卡在 dmgbuild 下载） |

## 数据位置

```text
~/Library/Application Support/PomodoroList/data/app.db
```

迁移目录 `src/main/db/migrations/`；打包时复制到 `Resources/migrations`。测试脚本通过 `POMODORO_USER_DATA` 使用临时目录，不污染日常数据。

## 任务行交互

- 点击标题或行内番茄按钮：进入任务的沉浸式专注。
- 点击标题旁的标签 chip：筛选该标签。
- 悬停任务行左侧三点手柄：拖动排序。
- 右键清单：编辑或删除清单；删除后任务自动移入收件箱。
- 双击任务行或右侧 `…` → 编辑任务：打开编辑弹窗（含标签与专注记录）。
- 点击左侧圆圈：完成/取消完成；右侧 `…`：调整番茄数、到期日、优先级、清单、删除。
- 已完成任务点击标题：打开编辑，不进入计时。

## 目录

```text
src/
  main/
    db/              SQLite、Drizzle schema、迁移
    ipc/             Zod 校验的 IPC 与错误处理
    services/        任务、清单、标签、统计、专注历史、导出备份
    platform/        托盘与 macOS 菜单栏倒计时
    windows/         主窗口
  preload/           contextBridge 窄接口
  renderer/
    components/      任务、标签、清单、专注组件
    pages/           智能视图、标签筛选、沉浸专注、统计、设置
    stores/          timer / UI / milestone
  shared/            通道、API 类型、Zod schema
scripts/
  m2-smoke.mjs       M2 冒烟
  m3-smoke.mjs       M3 冒烟
  m4-smoke.mjs       M4 标签与拖拽冒烟
```

## 下一步（M5）

- 标签重命名、改色、多标签组合筛选。
- JSON 导入恢复与备份管理。
- 计时模式、休息循环、严格番茄。
- 签名、公证、自动更新与正式发布。
