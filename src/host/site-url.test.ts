/**
 * resolveAuthenticatedSiteUrl 单元测试 —— 钉住 DSH 0.2.2-rc.2（connection-page-peer）前后的三条解析路径：
 *  旧宿主的 connection.authenticatedUrl 原样可用；新宿主要经 connection.authentication.providers 注册表
 * 以 provider 为 this 调用；两者都没有就退回裸 origin，且任何一步抛错都不能把异常漏出去。
 *
 * 本模块不 import 任何 DSH 包（纯逻辑），跑法：node --test src/host/site-url.test.ts
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { resolveAuthenticatedSiteUrl, type ConnectionLike } from './site-url.ts';

const ORIGIN = 'http://127.0.0.1:64030';

/** 宽松形状的 connection 替身（测试里故意塞各种「不合规」形状） */
const conn = (shape: unknown): ConnectionLike => shape as ConnectionLike;

describe('resolveAuthenticatedSiteUrl —— 旧宿主（DSH ≤ 0.2.1）/ standalone 伪 ctx', () => {
  test('connection.authenticatedUrl 存在 → 原样调用并返回其结果', () => {
    const calls: string[] = [];
    const url = resolveAuthenticatedSiteUrl(
      conn({
        authenticatedUrl: (baseUrl: string) => {
          calls.push(baseUrl);
          return `${baseUrl}/?token=old`;
        },
      }),
      ORIGIN,
    );
    assert.equal(url, `${ORIGIN}/?token=old`);
    assert.deepEqual(calls, [ORIGIN]);
  });

  test('旧 API 抛错 → 不外泄，继续试注册表', () => {
    const url = resolveAuthenticatedSiteUrl(
      conn({
        authenticatedUrl: () => {
          throw new Error('boom');
        },
        authentication: { providers: new Set([{ provider: { authenticatedUrl: (b: string) => `${b}/?token=registry` } }]) },
      }),
      ORIGIN,
    );
    assert.equal(url, `${ORIGIN}/?token=registry`);
  });
});

describe('resolveAuthenticatedSiteUrl —— 新宿主（DSH ≥ 0.2.2-rc.2，Token 提供方在注册表里）', () => {
  test('注册表里有带 authenticatedUrl 的提供方 → 以 provider 为 this 调用', () => {
    const provider = {
      token: 'launch-token',
      authenticatedUrl(this: typeof provider, baseUrl: string) {
        return `${baseUrl}/?token=${this.token}`;
      },
    };
    const url = resolveAuthenticatedSiteUrl(conn({ authentication: { providers: new Set([{ provider }]) } }), ORIGIN);
    assert.equal(url, `${ORIGIN}/?token=launch-token`);
  });

  test('前几项提供方没有 authenticatedUrl → 继续往后找', () => {
    const url = resolveAuthenticatedSiteUrl(
      conn({
        authentication: {
          providers: [{ provider: { authenticate() {} } }, { provider: { authenticatedUrl: () => `${ORIGIN}/?token=second` } }],
        },
      }),
      ORIGIN,
    );
    assert.equal(url, `${ORIGIN}/?token=second`);
  });

  test('注册项为 null / 提供方抛错 → 跳过，最终裸 origin', () => {
    const url = resolveAuthenticatedSiteUrl(
      conn({
        authentication: {
          providers: [
            null,
            { provider: { authenticatedUrl: () => {
              throw new Error('no token');
            } } },
          ],
        },
      }),
      ORIGIN,
    );
    assert.equal(url, ORIGIN);
  });
});

describe('resolveAuthenticatedSiteUrl —— 什么都没有', () => {
  test('providers 为空集 / 缺失 / 不可迭代 / connection 缺失 → 裸 origin，不抛错', () => {
    assert.equal(resolveAuthenticatedSiteUrl(conn({ authentication: { providers: new Set() } }), ORIGIN), ORIGIN);
    assert.equal(resolveAuthenticatedSiteUrl(conn({ authentication: {} }), ORIGIN), ORIGIN);
    assert.equal(resolveAuthenticatedSiteUrl(conn({ authentication: { providers: {} } }), ORIGIN), ORIGIN);
    assert.equal(resolveAuthenticatedSiteUrl(conn({}), ORIGIN), ORIGIN);
    assert.equal(resolveAuthenticatedSiteUrl(undefined, ORIGIN), ORIGIN);
  });
});
