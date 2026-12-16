/**
 * 站点已鉴权 URL 解析（host 侧）：桌面 Helper 右键「打开网站」用的 URL（含本进程启动令牌）。
 *
 * 背景：DSH 0.2.2-rc.2 的升级指南 `connection-page-peer` 把 `ctx.connection.authenticatedUrl`
 * 从 Connection 上移除了——方法本体搬到 Token 提供方（`@deepseek-ai/dsh-host-authentication-token`），
 * 由 `ctx.connection.authentication` 这个凭证注册表持有（`providers` 集合，每项 `{ provider }`；
 * `provider.authenticatedUrl(baseUrl)` 用 `this.launchToken` 签名，必须以 provider 为 this 调用）。
 *
 * 本模块按「旧宿主 → 新宿主 → 裸 origin」的顺序解析，任何一步失败都退到下一步，绝不抛错：
 *  - 旧宿主（DSH ≤ 0.2.1）与 standalone 伪 ctx：`connection.authenticatedUrl` 仍在 → 原样调用；
 *  - 新宿主（DSH ≥ 0.2.2-rc.2）：遍历注册表，找带 `authenticatedUrl` 的提供方（即 Token 插件）；
 *  - 都拿不到：裸 origin。桌面宿主的主路径是 `dsh://open` 唤起主窗口，这个 URL 只是兜底，
 *    退化为裸 origin 最多是「兜底的兜底」时浏览器可能 401，不影响桌宠本体。
 */

/** 只取用到的字段（宽松形状，不依赖 DSH 的类型声明） */
export interface ConnectionLike {
  authenticatedUrl?: (baseUrl: string) => string;
  authentication?: {
    providers?: Iterable<{ provider?: { authenticatedUrl?: (baseUrl: string) => string } }>;
  };
}

/**
 * 解析「打开网站」用的已鉴权 URL。
 * @param connection 宿主 ctx.connection（缺失 / 形状不对均可）
 * @param origin 站点 origin（`http://127.0.0.1:<port>`；authority 必须保持 127.0.0.1，见 index.ts 调用点注释）
 * @returns 已鉴权 URL；拿不到时返回 origin 本身
 */
export function resolveAuthenticatedSiteUrl(connection: ConnectionLike | undefined, origin: string): string {
  if (connection && typeof connection === 'object') {
    if (typeof connection.authenticatedUrl === 'function') {
      try {
        return connection.authenticatedUrl(origin);
      } catch {
        /* 旧宿主调用失败 → 继续试注册表 */
      }
    }
    try {
      const providers = connection.authentication?.providers;
      if (providers && typeof providers[Symbol.iterator] === 'function') {
        for (const entry of providers) {
          const provider = entry?.provider;
          if (typeof provider?.authenticatedUrl === 'function') {
            return provider.authenticatedUrl.call(provider, origin);
          }
        }
      }
    } catch {
      /* 注册表形状不对 / 提供方抛错 → 裸 origin */
    }
  }
  return origin;
}
