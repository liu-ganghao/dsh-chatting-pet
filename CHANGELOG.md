# 变更记录

本文件记录 liu-ganghao 维护版相对上游 [flhy666/dsh-chatting-pet](https://github.com/flhy666/dsh-chatting-pet) 的改动。

## 0.3.4（2026-12-16）

适配 DSH 0.3.0-rc.2。上游 0.3.3 在该版本被拒载（`incompatible-version`：peer 范围 `^0.2.0-rc.1` 不接受 0.3）；强制豁免后激活报 `TypeError: ctx.connection.authenticatedUrl is not a function`。

- **修复**：`ctx.connection.authenticatedUrl` 自 DSH 0.2.2-rc.2 起移除（升级指南 `connection-page-peer`）。新增 `src/host/site-url.ts`：先试旧 API（旧宿主 / standalone 伪 ctx），再经 `ctx.connection.authentication.providers` 注册表调用 Token 提供方的 `authenticatedUrl`，都拿不到时退回裸 origin；任何一步抛错都不外泄。含单元测试 `site-url.test.ts`。`lib/index.js` 同步加入等价的 `//#region src/host/site-url.ts`。
- **声明**：`package.json` 增加 `engines.dsh: "^0.3.0-rc.2"`（DSH 有该项时单独以它为准、忽略 peer 范围），`dsh.compatibility.dshReleases` 增加 `0.3.0-rc.2: compatible`。
- **刻意不改**：`peerDependencies` 里 `@deepseek-ai/dsh-*` 的范围保持 `^0.2.0-rc.1`——这些包由 DSH 宿主在运行时提供，放宽范围可能让包管理器把副本装进 profile 的 `node_modules`，造成与宿主双份。
- **仓库**：homepage / repository / bugs 指向 liu-ganghao/dsh-chatting-pet；README、NOTICE 补充 fork 说明；`package.json` 重排为规范 JSON 格式（上游为 PowerShell 对齐风格）。
- **本地目录安装须知**：新增 `.npmrc`（`legacy-peer-deps=true`）。npm 11 默认自动安装 peer，会把注册表上的 DSH 0.2.0-rc.2 全套（30 个包，含 `cordis`）装进本目录 `node_modules/@deepseek-ai/`；Host 从本目录加载 `lib/index.js` 时 Node 会先命中这些陈旧副本，造成 cordis / dsh-* 双份。上游通过 npm 安装到 profile 时没有这个问题（profile 的 pnpm 不装 peer）。
