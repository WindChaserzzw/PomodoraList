# macOS DMG 打包

## 当前环境的事实

- 机器架构：Apple Silicon `arm64`
- Electron：44.9.0
- 代码签名身份：**0 valid identities**（当前没有 Developer ID）
- 已产出并验证：
  - `release/mac-arm64/番茄清单.app`
  - `release/PomodoroList-0.1.0-arm64.dmg`
- DMG 使用 **ad-hoc 签名**，只适合本机/内部测试，不能直接作为面向公众的正式发布包。

## 一键打包

前置条件：

```bash
xcode-select --install     # 提供 hdiutil、codesign 等工具
pnpm install               # 会安装 electron 并执行 postinstall
```

打包：

```bash
pnpm dist:mac
```

脚本 `scripts/package-mac.sh` 做了这些事：

1. `pnpm build` 生成 `out/main`、`out/preload`、`out/renderer`。
2. 使用**本地** `node_modules/electron/dist` 作为 Electron 源，避免 electron-builder 再下载 Electron。
3. 关闭 native rebuild，使用项目里已验证可用的 better-sqlite3 预编译二进制。
4. 输出 `release/mac-<arch>/番茄清单.app`。
5. 用 `codesign --force --deep --sign -` 做 ad-hoc 签名。
6. 用系统 `hdiutil` 生成带动拖安装的 DMG，包含：
   - `番茄清单.app`
   - `Applications` 符号链接
   - 卷图标

最终文件：

```text
release/PomodoroList-<version>-<arch>.dmg
```

本次实际输出：

```text
release/PomodoroList-0.1.0-arm64.dmg   约 164 MB
sha256: 66494c734aeb0316d63a07c2dc2d57a4df9539e088c735bf035d7418596c9254
```

## 安装验证

双击 DMG，把「番茄清单.app」拖到 Applications，再从 Applications 启动。

由于是未公证的 ad-hoc 包，其他 Mac 首次打开可能提示“无法验证开发者”：

```bash
# 仅限你信任这个包时
xattr -dr com.apple.quarantine "/Applications/番茄清单.app"
```

或者右键 App → 打开。

## 为什么不用 electron-builder 的 DMG target

当前环境执行 `electron-builder --mac dmg` 时，`.app` 已经成功生成，但 electron-builder 在下载/解压 `dmgbuild` 阶段卡住。

所以脚本分两步：

1. `electron-builder --mac dir` 只生成 `.app`；
2. 用系统 `hdiutil` 生成 DMG。

这条路径已验证可以产出、挂载并启动应用：

- `hdiutil verify` 通过
- 从 `/Volumes/番茄清单` 启动 DMG 内 App 成功
- 打包后的 SQLite、迁移、托盘均正常

## 正式签名与公证

要发布给其他用户，需要：

1. Apple Developer Program 账号。
2. 钥匙串里安装 **Developer ID Application** 证书。
3. 用 Developer ID 签名 App 和所有嵌套组件。
4. 用 `notarytool` 提交 App 或 DMG 做公证。
5. `stapler` 装订公证票据。
6. 使用 `spctl` 验证。

检查证书：

```bash
security find-identity -v -p codesigning
```

正式签名大致流程（不要把 ad-hoc 脚本用于正式发布）：

```bash
# 1. 构建 app
pnpm build
CSC_NAME="Developer ID Application: Your Name (TEAMID)" \
  pnpm exec electron-builder --mac dir --arm64 --publish never \
  -c.electronDist=node_modules/electron/dist -c.npmRebuild=false

APP="release/mac-arm64/番茄清单.app"

# 2. 签名（真实发布建议让 electron-builder 处理签名，或用 --options runtime）
codesign --force --deep --options runtime \
  --sign "Developer ID Application: Your Name (TEAMID)" "$APP"

# 3. 压缩后提交公证
ditto -c -k --keepParent "$APP" /tmp/番茄清单.zip
xcrun notarytool submit /tmp/番茄清单.zip \
  --apple-id "you@example.com" \
  --team-id "TEAMID" \
  --password "app-specific-password" \
  --wait

# 4. 装订
xcrun stapler staple "$APP"
spctl --assess --type execute --verbose=4 "$APP"

# 5. 装订后再制作 DMG
# 可以直接用 scripts/package-mac.sh 中的 hdiutil 步骤，
# 但要跳过脚本里的 ad-hoc codesign。
```

也可以把公证交给 electron-builder：在 `electron-builder.yml` 的 `mac` 下加入 `notarize` 配置，并提供 `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID` 等环境变量。当前项目没有配置这些凭据。

## 架构说明

当前 DMG 是 **arm64**（Apple Silicon）。

- Intel Mac 需要在 Intel 机器或 x64 Electron 环境下打包 `--x64`。
- 想做一个同时支持 Intel + Apple Silicon 的 universal DMG，需要准备两套 Electron 二进制并使用 electron-builder 的 `--universal`，当前没有配置。
- Windows 的 NSIS 目标仍保留在 `electron-builder.yml`，但未在本环境验证。

## 自动更新

当前没有配置 `electron-updater`、更新 feed 或签名后的发布通道，因此 DMG 只能手动分发。自动更新需要额外的发布基础设施。
