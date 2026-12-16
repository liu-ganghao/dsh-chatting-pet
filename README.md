# dsh-pet-next

会说话、会记事、会自己找话题的 DSH 桌宠。基于 [dsh-pet](https://github.com/PC2005-cloud/dsh-pet)（MIT）的 fork，内置：

> GitHub 仓库名 **dsh-pet-next**；包名仍是 `dsh-chatting-pet`——它是 DSH 里的插件标识（patch 行、客户端模块 URL、路由前缀都绑定它），故不改。
>
> **维护 fork 说明**：本仓库由 liu-ganghao 维护，fork 自 [flhy666/dsh-chatting-pet](https://github.com/flhy666/dsh-chatting-pet) v0.3.3（上游基于 [dsh-pet](https://github.com/PC2005-cloud/dsh-pet)，MIT）。
> 当前版本 **0.3.4** 适配 DSH **0.3.0-rc.2**：修复 0.2.2-rc.2 起移除的 `ctx.connection.authenticatedUrl`，并声明 `engines.dsh`。
> 相对上游的改动见 [CHANGELOG.md](CHANGELOG.md)；维护者同步上游的方式见文末「从上游同步」。

- **语音输出**：Edge 神经语音（免费）/ 阿里云百炼（可选，更会表达情绪）
- **语音聊天**：长按 `C`（可改键）或右键桌宠说话 → 识别 → 桌宠语音回复
- **闲聊模式**：主动搭话；关着时每 1–2 分钟、开着时每 30 秒掷 50%
- **记忆库**：聊天记忆、桌面观察、B站视频、QQ 群记忆
- **人格系统**：内置大肥鱼 / 爱莉希雅，支持导入 `.md`、`.txt`、酒馆 v2 角色卡
- **B站自刷**：设置里扫码绑定，自己拉热门视频，日报进记忆（不依赖 bili-scroll）
- **QQ 人设/记忆**：填 QQ 群号/私聊号即可套用 qq-groupmate 的角色与群聊记忆

## 安装

从本仓库（公开，适配 DSH 0.3）：

```powershell
dsh plugin --profile desktop add github:liu-ganghao/dsh-pet-next
```

- 没有命令行时：DSH **插件页 → 添加插件**，填入 `github:liu-ganghao/dsh-pet-next`。
- 仓库已带构建产物 `lib/`，**不需要任何构建授权**；pnpm 会把版本钉到具体 commit（见 profile 的 `pnpm-lock.yaml`），要显式锁定可写 `github:liu-ganghao/dsh-pet-next#<sha>`。
- 更新到最新提交：`dsh plugin --profile desktop update dsh-chatting-pet`（`dsh plugin` 原样转发给 pnpm）；卸载：`dsh plugin --profile desktop remove dsh-chatting-pet`。

上游原版（npm，只兼容 DSH 0.2；DSH 0.3 下会被拒载）：

```powershell
dsh plugin --profile desktop add dsh-chatting-pet
```

开发者：从本地目录安装（改动即时生效，推荐开发时用）：先在仓库目录执行 `npm install --omit=dev`，再在 DSH **插件页 → 添加插件** 选择本仓库目录。
仓库自带的 `.npmrc` 关闭了 npm 的 peer 自动安装——否则 npm 会把注册表上陈旧的 `@deepseek-ai/*`（0.2.x 的 cordis、dsh-*）装进本目录，Host 加载 `lib/index.js` 时会先命中这些副本而出现双份。
> **从本地目录（`link:`）切换到 GitHub 安装前必读。** pnpm 卸载 `link:` 时只改 package.json，`node_modules\dsh-chatting-pet` 这个指向本地仓库的 junction 会残留；紧接着 `add github:…` 时 pnpm 在重命名前清理旧目录，**会顺着 junction 递归删除本地仓库里的文件**（实测删掉了 `.git/HEAD`、`config`、`index`，直到撞上 EPERM 才停，然后报 `ERR_PNPM_EPERM … rename`）。
> 安全顺序：`remove` → 检查 `<profile>\node_modules\dsh-chatting-pet` 是否仍是 junction → `cmd /c rmdir "<profile>\node_modules\dsh-chatting-pet"`（**不带 `/s`**，只删联接）→ 再 `add`。

装完重启 DSH。桌面宠物使用 `%DSH_HOME%\dsh-pet\` 作为配置目录（与 dsh-pet 兼容，可与原版互斥安装）。

### 托盘菜单（桌面模式）

右键托盘图标（Windows 左键也可以）：

```text
☑ <宠物名>      ← 隐藏 / 显示桌宠（宿主会重启桌宠进程，图标闪一下属正常）
──────────
☑ 语音朗读      ← 桌宠说话时用 Edge TTS 念出来
  语音音色 ▶    ← 换音色，圆点跟随选择
──────────
  打开 DSH      ← 桌面版唤起主窗口；dsh web 则用浏览器打开站点
  重启桌宠      ← 不开任务管理器就能重启桌宠进程
  退出桌宠      ← 干净退出，不留幽灵图标
```

「语音聊天」「闲聊模式」不进托盘：前者依赖本地语音识别模型（首次使用需下载），后者依赖 `dsh-computer-use-win` 读屏插件；两者在桌宠右键菜单 / 网页端仍可用。Windows 11 可能把图标折进任务栏的「隐藏的图标 ^」里。

## 首次配置

打开 **设置 → 桌宠配置** 最下面的「语音」卡片：

1. **语音朗读**：开关
2. **音色**：Edge 免费；阿里云可以直接在设置里填「阿里云 API Key」（存在 `%DSH_HOME%\dsh-chatting-pet\voice\cloud.json`）
3. **人格**：选内置或导入角色卡
4. **B站**：点「绑定 B站账号」扫码；不绑定也能刷热门
5. **QQ号**：填群号/私聊号，套用 qq-groupmate 人设与群记忆
6. **闲聊模式**：右键桌宠或设置里开关；关闭也会主动找你，只是间隔更长

数据目录：`%DSH_HOME%\dsh-chatting-pet\voice\`（语音/记忆/B站凭证）。桌宠配置仍写 `%DSH_HOME%\dsh-pet\main-config.jsonc`。

## 隐私

- 桌面观察只读：窗口标题 + OCR 文字，不截图上传、不点击
- B站凭证只存本地；QQ 记忆只读本地文件
- 所有模型调用都走你自己 DSH 里配置的模型，不经过作者

## 许可证

MIT。原项目 [dsh-pet](https://github.com/PC2005-cloud/dsh-pet) © PC2005-cloud；本 fork 的语音/人格/记忆/B站部分由 flhy666 维护。

## 从上游同步（维护者）

```powershell
git fetch upstream
git merge upstream/main        # 或 cherry-pick 指定提交
node --test "src/**/*.test.ts" # 基线：上游自带 26 个测试文件因无扩展名 import 在 Node 下跑不起来，不要为此意外新增失败
```

上游仓库只发布构建产物（`lib/` 有跟踪、构建链未公开）：改 `src/` 的同时必须同步修改 `lib/index.js` 里对应的 `//#region src/...` 分区，两处保持等价。
