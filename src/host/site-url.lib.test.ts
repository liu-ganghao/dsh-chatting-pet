/**
 * lib/ 产物等价性测试 —— 上游构建链未公开，本仓库靠「改 src/ 的同时手改 lib/ 对应 //#region 分区」维护。
 * 这里把 lib/index.js 与 lib/standalone.js 里 `//#region src/host/site-url.ts` 分区的函数原文抠出来求值，
 * 用与 site-url.test.ts 相同的关键用例钉住：三份实现（src / lib/index / lib/standalone）行为必须一致，
 * 且两个 bundle 里都不允许再出现对 `ctx.connection.authenticatedUrl(` 的直接调用（同步上游时最容易带回来）。
 *
 * 跑法：node --test src/host/site-url.lib.test.ts
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { resolveAuthenticatedSiteUrl } from './site-url.ts';

type BundleName = 'index.js' | 'standalone.js';
type Resolver = (connection: unknown, origin: string) => string;

const ORIGIN = 'http://127.0.0.1:64030';
const REGION = '//#region src/host/site-url.ts';

function bundleText(name: BundleName): string {
  return readFileSync(fileURLToPath(new URL(`../../lib/${name}`, import.meta.url)), 'utf8');
}

/** 抠出 bundle 里的 site-url 分区并在干净作用域里求值，返回分区内的 resolveAuthenticatedSiteUrl */
function loadFromBundle(name: BundleName): Resolver {
  const text = bundleText(name);
  const start = text.indexOf(REGION);
  assert.notEqual(start, -1, `lib/${name} 缺少 ${REGION} 分区`);
  const end = text.indexOf('//#endregion', start);
  assert.notEqual(end, -1, `lib/${name} 的 site-url 分区没有 //#endregion`);
  const region = text.slice(start, end);
  // 分区只含注释与一个纯函数声明，不依赖任何 import
  return new Function(`${region}\nreturn resolveAuthenticatedSiteUrl;`)() as Resolver;
}

const cache = new Map<BundleName, Resolver>();
function bundled(name: BundleName): Resolver {
  let resolver = cache.get(name);
  if (!resolver) {
    resolver = loadFromBundle(name);
    cache.set(name, resolver);
  }
  return resolver;
}

/** 用例共用的 connection 替身工厂（三份实现喂同一份输入） */
const cases = {
  oldApi: () => ({ authenticatedUrl: (b: string) => `${b}/?token=old` }),
  registry: () => {
    const provider = {
      token: 'launch-token',
      authenticatedUrl(this: typeof provider, b: string) {
        return `${b}/?token=${this.token}`;
      },
    };
    return { authentication: { providers: new Set([{ provider }]) } };
  },
  registryThrowing: () => ({
    authentication: { providers: [{ provider: { authenticatedUrl: () => { throw new Error('no token'); } } }] },
  }),
  registryEmpty: () => ({ authentication: { providers: new Set<unknown>() } }),
  nothing: () => ({}),
};

for (const name of ['index.js', 'standalone.js'] as const) {
  describe(`lib/${name} 的 site-url 分区 ↔ src/host/site-url.ts`, () => {
    test('分区存在、可独立求值', () => {
      assert.equal(typeof bundled(name), 'function');
    });

    for (const [label, make] of Object.entries(cases)) {
      test(`${label}：与 src 实现结果一致`, () => {
        assert.equal(bundled(name)(make(), ORIGIN), resolveAuthenticatedSiteUrl(make(), ORIGIN));
      });
    }

    test('旧 API 在场 → 原样调用（独立模式的伪 ctx 走这条路）', () => {
      assert.equal(bundled(name)(cases.oldApi(), ORIGIN), `${ORIGIN}/?token=old`);
    });

    test('注册表里的 Token 提供方 → 以 provider 为 this 调用', () => {
      assert.equal(bundled(name)(cases.registry(), ORIGIN), `${ORIGIN}/?token=launch-token`);
    });

    test('提供方抛错 / 注册表为空 / 什么都没有 → 裸 origin', () => {
      assert.equal(bundled(name)(cases.registryThrowing(), ORIGIN), ORIGIN);
      assert.equal(bundled(name)(cases.registryEmpty(), ORIGIN), ORIGIN);
      assert.equal(bundled(name)(cases.nothing(), ORIGIN), ORIGIN);
      assert.equal(bundled(name)(undefined, ORIGIN), ORIGIN);
    });

    test('bundle 里不再有对 ctx.connection.authenticatedUrl( 的直接调用', () => {
      assert.equal((bundleText(name).match(/ctx\.connection\.authenticatedUrl\(/g) ?? []).length, 0);
    });
  });
}
