# 变更记录

本文件记录 liu-ganghao 维护版相对上游 [flhy666/dsh-chatting-pet](https://github.com/flhy666/dsh-chatting-pet) 的改动。

## 0.3.5（2026-12-16）

托盘：从"有个图标"变成能用的控制面板。上游 0.3.3 的托盘在 Windows 上实际不可用（图标有、菜单绑不上）；本版把 2026-12-09/10 实机排障时打在 `node_modules` 里的修复正式做进仓库，并补齐控制项。

- **修复 · 托盘菜单绑不上**：上游把 `dshPetVoice` 声明在 `app.whenReady` 回调里，模块级的 `startTray()` 看不见它 → `ReferenceError: dshPetVoice is not defined` 被 catch 吞掉。现为模块级 `let` + 幂等 `initDshPetVoice()`，在 `startTray()` 之前调用。
- **修复 · 开关只能往一个方向切**：Windows 托盘菜单的 checkbox / radio 是建菜单那一刻的快照，`click` 里读 `item.checked` 翻转恒为同一个值（「闲聊模式」连点 7 次全是开启）。语音开关改为读实时配置；菜单抽成 `buildTrayTemplate()` / `rebuildTrayMenu()`，语音项点完整体重建，勾选与「语音音色」的 radio 才会刷新。
- **修复 · 关不掉 / 关机卡住**：原版没有退出项；`window-all-closed` 因托盘存在直接 `return`，Windows 关机时进程不退、等超时被强杀。补 Windows `session-end` → `app.exit(0)`。
- **修复 · 左键右键都没菜单**：只用 `setContextMenu`（右键由系统弹），Windows 左键手动 `popUpContextMenu()`（不传参）；不再给 `right-click` 另绑一套（Win11 新托盘下两套机制打架）。
- **菜单**：宠物开关 | 语音朗读 / 语音音色 | 打开 DSH / 重启桌宠 / 退出桌宠。「打开 DSH」复用渲染端右键菜单的 `openDsh`（桌面版唤起主窗口、dsh web 开浏览器）；「重启桌宠」走宿主 `POST /reload`。
- **取舍**：「语音聊天」（依赖未安装的 SenseVoice 识别模型）、「闲聊模式」（依赖 `dsh-computer-use-win` 读屏插件）不进托盘；函数保留，右键菜单 / 网页端仍可用。
- **守卫**：新增 `src/host/tray-menu.test.ts`（12 例）钉住以上全部——作用域与初始化顺序、菜单项、`dsh://open` 仍只出现一次、开关读实时状态、session-end。
- **仓库**：GitHub 仓库名改为 **dsh-pet-next**（包名 `dsh-chatting-pet` 不变），简介改为突出主要改动；仓库内 homepage / repository / bugs / README / NOTICE 同步。旧地址 `liu-ganghao/dsh-chatting-pet` 由 GitHub 自动重定向。

## 0.3.4（2026-12-16）

适配 DSH 0.3.0-rc.2。上游 0.3.3 在该版本被拒载（`incompatible-version`：peer 范围 `^0.2.0-rc.1` 不接受 0.3）；强制豁免后激活报 `TypeError: ctx.connection.authenticatedUrl is not a function`。

- **修复**：`ctx.connection.authenticatedUrl` 自 DSH 0.2.2-rc.2 起移除（升级指南 `connection-page-peer`）。新增 `src/host/site-url.ts`：先试旧 API（旧宿主 / standalone 伪 ctx），再经 `ctx.connection.authentication.providers` 注册表调用 Token 提供方的 `authenticatedUrl`，都拿不到时退回裸 origin；任何一步抛错都不外泄。含单元测试 `site-url.test.ts`。`lib/index.js` 同步加入等价的 `//#region src/host/site-url.ts`。
- **声明**：`package.json` 增加 `engines.dsh: "^0.3.0-rc.2"`（DSH 有该项时单独以它为准、忽略 peer 范围），`dsh.compatibility.dshReleases` 增加 `0.3.0-rc.2: compatible`。
- **刻意不改**：`peerDependencies` 里 `@deepseek-ai/dsh-*` 的范围保持 `^0.2.0-rc.1`——这些包由 DSH 宿主在运行时提供，放宽范围可能让包管理器把副本装进 profile 的 `node_modules`，造成与宿主双份。
- **仓库**：homepage / repository / bugs 指向 liu-ganghao/dsh-chatting-pet；README、NOTICE 补充 fork 说明；`package.json` 重排为规范 JSON 格式（上游为 PowerShell 对齐风格）。
- **本地目录安装须知**：新增 `.npmrc`（`legacy-peer-deps=true`）。npm 11 默认自动安装 peer，会把注册表上的 DSH 0.2.0-rc.2 全套（30 个包，含 `cordis`）装进本目录 `node_modules/@deepseek-ai/`；Host 从本目录加载 `lib/index.js` 时 Node 会先命中这些陈旧副本，造成 cordis / dsh-* 双份。上游通过 npm 安装到 profile 时没有这个问题（profile 的 pnpm 不装 peer）。
