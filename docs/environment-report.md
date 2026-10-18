# 开发环境依赖检查

> 检查时间：2026-10-17 18:5x（Asia/Shanghai）；M0 搭建完成后已更新关键状态。  
> 机器：macOS 27.0.1，Apple M4（arm64），可用磁盘约 81 GiB  
> 工作区：`/Users/zzw/DeepseekProject/PomodoraList`  
> 本文记录环境检查与安装清单；M0 工程已经落地，安装结果见 `README.md`。

---

## 0. 结论先行

| 分类 | 结论 |
| --- | --- |
| **当前状态** | **pnpm 已通过 corepack 激活为 11.28.5；M0 工程已搭建并验证通过** |
| **已安装** | Node 24.22.0、npm 11.19.1、corepack 0.36.0、pnpm 11.28.5、项目依赖 |
| **发布前才需要** | Apple Developer ID 证书 + 公证凭据、Windows 构建机/CI、Windows 签名证书 |
| **不需要** | 后端、Docker、PostgreSQL/Redis、Rust、Wine、ffmpeg、ImageMagick、全局 Electron/TypeScript/Vite |
| **项目 npm 依赖** | 已由 `pnpm install` 安装到 `node_modules`，未全局安装 |

---

## 1. 本机检查结果

| 检查项 | 当前状态 | 判断 / 动作 |
| --- | --- | --- |
| macOS / CPU | 27.0.1 / Apple M4 / arm64 | ✅ 可用；本地默认产出 arm64 包 |
| 磁盘 | 约 81 GiB 可用 | ✅ 足够（node_modules + Electron 缓存通常 2–5 GiB） |
| Node.js | **v24.22.0**（nvm 安装） | ✅ 当前 LTS；满足 Electron 44 / Vite 8 / better-sqlite3 13 |
| npm | **11.19.1** | ✅ 可用 |
| corepack | **0.36.0** | ✅ 可用，用来激活 pnpm |
| pnpm | **11.28.5**（corepack 激活） | ✅ 已安装 |
| Git | **2.49.0** | ✅ 可用 |
| Git 身份 | `user.name` / `user.email` 未设置 | ⚠️ 提交前设置；见第 2 节 |
| Xcode Command Line Tools | **已安装**（`/Library/Developer/CommandLineTools`） | ✅ node-gyp / clang / make 可用 |
| clang | Apple clang 17.0.0 | ✅ 可编译原生模块 |
| make | GNU Make 3.81 | ✅ 可用 |
| 完整 Xcode | **未安装**（`xcodebuild` 不可用） | ✅ Electron 打包/公证不需要完整 Xcode；CLT 足够 |
| macOS SDK | 26.2 | ✅ 可用；Electron 使用自身预编译二进制 |
| Python | **3.9.6**（系统 CLT） | ⚠️ 已 EOL；node-gyp 13 可用，但建议装 3.13 兜底 |
| notarytool | 已找到（CLT 自带） | ✅ 公证工具可用 |
| codesign | 已安装 | ✅ 可用 |
| Apple 签名身份 | **0 valid identities** | ❌ 发布前才需要；开发/本地未签名包不受影响 |
| Rosetta 2 | **未安装**（`arch -x86_64` 失败） | ⚠️ 只在本地运行/测试 x64 包时需要；推荐用 CI 的 x64 macOS runner |
| Windows 构建环境 | **无**（当前是 macOS，无 Windows/VM/Wine） | ❌ 双端发布需要 Windows CI 或 Windows 机器；不能只靠 macOS 可靠地产出 Windows 原生模块 |
| 网络：npm registry | 200 | ✅ 官方源可访问 |
| 网络：npmmirror | 200 | ✅ 国内镜像可用，Electron 下载慢时可切 |
| 网络：GitHub | 200 | ✅ Electron / electron-builder 下载可用 |
| SQLite CLI | 已安装 | ✅ 调试数据库够用 |
| DMG / 图标工具 | `hdiutil`、`iconutil`、`sips` 均在 | ✅ 不需要 ImageMagick |
| 音频工具 | `ffmpeg` 未安装 | ✅ 不需要：完成音/白噪音用 Web Audio 合成 |
| GitHub CLI | `gh` 未安装 | 可选；用网页也能建仓库和 Actions |

### 1.1 Node 兼容性核对

按当前 registry 最新稳定版核对，**Node 24.22.0 全部满足**：

| 包 | 当前最新 | 要求 | 结论 |
| --- | --- | --- | --- |
| Electron | 44.9.0 | Node >= 22.12 | ✅ |
| electron-vite | 6.0.0 | Node ^20.19 或 >=22.12 | ✅ |
| Vite | 8.3.4 | Node ^20.19 或 >=22.12 | ✅ |
| better-sqlite3 | 13.0.3 | Node >= 22 | ✅ |
| node-gyp（传递依赖） | 13.1.0 | Node ^22.22.2 / ^24.15.0 / >=26 | ✅ 24.22.0 |
| pnpm | 12.14.0 | Node >= 18 | ✅ |
| Playwright | 1.64.1 | Node >= 20 | ✅ |
| TypeScript | 7.0.2 | Node >= 16.20 | ✅（脚手架时再锁生态兼容的版本） |

> 不需要升级 Node。建议项目里用 `.nvmrc` 固定 `24.22.0`，`packageManager` 固定 pnpm 版本。

---

## 2. 现在需要执行的安装 / 配置

### 2.1 安装 pnpm（M0 已执行）

M0 已在当前环境执行过以下命令，pnpm 11.28.5 已可用。新机器可照此安装：

```bash
# 方式 A：corepack（推荐，跟随 Node 自带）
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm --version

# 如果 corepack 报错，用方式 B：
npm install -g pnpm@11.28.5
pnpm --version
```

- 选 **11.28.5** 是为了和当前 harness 内置的 pnpm 一致，Node 24 已验证；后续可在 `packageManager` 里统一升级。
- 不需要 `sudo`；nvm 的 Node 目录属于当前用户。

### 2.2 设置 Git 身份（提交前必须）

```bash
git config --global user.name "你的名字"
git config --global user.email "you@example.com"
```

### 2.3 建议安装 Python 3.13（原生模块兜底）

```bash
brew install python@3.13

# 让 node-gyp 优先使用它（安装原生依赖时）
export npm_config_python="$(brew --prefix python@3.13)/bin/python3.13"
```

- 不装也能试：Xcode CLT + Python 3.9.6 + node-gyp 13 通常能编译 better-sqlite3。
- 装了更稳，尤其是 Electron 升级触发 `electron-builder install-app-deps` 重新编译时。

### 2.4 可选：Rosetta 2（只在本地跑 x64 包时需要）

```bash
softwareupdate --install-rosetta --agree-to-license
```

- 不做 Intel 包/不在本机测 x64，则**不需要**。推荐把 x64 构建放到 CI 的 `macos-13`（Intel）runner。

### 2.5 发布前才需要（现在不用装）

| 依赖 | 用途 | 备注 |
| --- | --- | --- |
| Apple Developer Program 会员 | 分发 macOS 签名/公证 | 需要 Developer ID Application 证书；当前 0 个身份 |
| App Store Connect API Key / 专用密码 | notarytool 公证 | 与 Apple ID、Team ID 一起配置到 CI secrets |
| Windows 构建机或 GitHub Actions `windows-latest` | 产出 Windows 安装包 | better-sqlite3 是原生模块，macOS 交叉编译不可靠 |
| Windows 代码签名证书 | 降低 SmartScreen 警告 | 可选；没有也能出未签名测试包 |
| GitHub 仓库 + Actions | 双端构建、签名、公证 | 建议 M0 就接上 |

---

## 3. 项目 npm 依赖（M0 已安装）

M0 已创建 `package.json` / `pnpm-lock.yaml` 并完成安装。以下依赖全部在项目 `node_modules` 中，**没有全局装**（全局只装了 pnpm）。

### 3.1 运行依赖

| 分类 | 包 |
| --- | --- |
| UI 框架 | `react`、`react-dom`、`react-router-dom` |
| 状态/数据 | `@tanstack/react-query`、`zustand` |
| 数据库 | `better-sqlite3`（原生）、`drizzle-orm` |
| 校验/日期 | `zod`、`date-fns` |
| 组件原语 | `@radix-ui/react-dialog`、`dropdown-menu`、`popover`、`tooltip`、`select`、`switch`、`checkbox`、`tabs`、`scroll-area`、`slot` |
| 图标/反馈 | `@phosphor-icons/react`、`sonner` |
| 日期选择 | `react-day-picker` |
| 工具 | `clsx`、`tailwind-merge`、`class-variance-authority` |
| 字体 | `@fontsource-variable/inter`、`@fontsource-variable/inter-tight` |
| 日志 | `electron-log` |
| P1 | `electron-updater`、`@dnd-kit/core`、`@dnd-kit/sortable`、拖拽/统计相关包 |

### 3.2 开发依赖

| 分类 | 包 |
| --- | --- |
| Electron | `electron`、`electron-vite`、`electron-builder` |
| 构建 | `vite`、`@vitejs/plugin-react`、`typescript`、`@types/node`、`@types/react`、`@types/react-dom` |
| 样式 | `tailwindcss`、`@tailwindcss/vite` |
| 数据库迁移 | `drizzle-kit`、`@types/better-sqlite3` |
| 测试 | `vitest`、`jsdom`、`@testing-library/react`、`@testing-library/user-event`、`@testing-library/jest-dom`、`@playwright/test` |
| 质量 | `@biomejs/biome`（lint + format；也可换 ESLint + Prettier） |
| 可选 | `@swc/core`（electron-vite 的 optional peer，不用 SWC 可不装） |

> `node-gyp`、`@electron/rebuild` 由 electron-builder/npm 传递或按需添加，不一定要直接写进 `package.json`。`better-sqlite3` 安装后会按 Electron ABI 重建。

---

## 4. 当前 agent 执行环境的两个注意事项

这两条不是系统缺依赖，但会影响我后续运行安装/构建命令。

### 4.1 nvm 不在非交互 bash 的 PATH 里

Node 只在登录 shell 中可见；当前 bash 工具直接执行 `node` 会 MISSING。后续命令用：

```bash
zsh -lic 'node -v && npm -v'
# 或
source "$HOME/.nvm/nvm.sh"
```

### 4.2 缓存目录与沙箱（初始检查时）

初次检查时，当前 agent 的文件策略是 workspace-write，实测：

- `~/.npm` 不存在，npm 尝试创建时被沙箱拒绝，报 `EPERM`（npm 的报错文本会误导成“root-owned files”，**不是权限损坏，不要 sudo chown**）。
- `~/Library/pnpm/store` 在 home 下，pnpm 安装时也可能被拒绝写。
- Electron / electron-builder 默认缓存也在 `~/Library/Caches`。

当前会话后来已切换为 `danger-full-access`，上述限制已解除；为了可重复构建，仍建议把缓存放在项目内：

```bash
export npm_config_cache="$PWD/.cache/npm"
export npm_config_devdir="$PWD/.cache/node-gyp"
export ELECTRON_CACHE="$PWD/.cache/electron"
export ELECTRON_BUILDER_CACHE="$PWD/.cache/electron-builder"

pnpm install --store-dir .pnpm-store
```

并把这些加入 `.gitignore`：

```
node_modules/
.pnpm-store/
.cache/
out/
dist/
```

如果由你在普通终端执行安装，则不需要这些缓存覆盖。网络慢时可加：

```bash
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
export ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
```

---

## 5. 最终清单

### 现在装

- [x] pnpm 11.28.5（已通过 corepack 激活）
- [x] Git 仓库已初始化（默认分支 `main`）
- [ ] Git `user.name` / `user.email`（首次提交前设置）
- [ ] Python 3.13（建议，原生模块兜底；当前 better-sqlite3 预编译可用）
- [ ] Rosetta 2（只在本地测 x64 时需要）

### 项目脚手架阶段自动装

- [x] Electron / React / TypeScript / Vite / Tailwind / Radix / SQLite / Drizzle / Zod
- [x] better-sqlite3 的 Electron 预编译二进制验证

### 发布前办

- [ ] Apple Developer ID 证书 + notarization 凭据
- [ ] GitHub Actions：macOS arm64 + macOS x64 + Windows x64
- [ ] Windows 代码签名证书（可选）

### 不需要

- [ ] 后端 / 数据库服务 / Docker / Redis
- [ ] Rust / Tauri
- [ ] Wine / NSIS 手动安装（electron-builder 会处理）
- [ ] ffmpeg / ImageMagick
- [ ] 完整 Xcode
- [ ] 全局 Electron / TypeScript / Vite / Drizzle

---

> 检查结论：**环境已就绪，M0 工程已搭建并验证通过**。本机工具链满足 Electron + React + better-sqlite3 开发需求；签名、Windows 构建和公证属于发布阶段，不阻塞开发。
