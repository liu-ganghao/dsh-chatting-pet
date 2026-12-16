/**
 * 托盘菜单的源码守卫（Electron 起不来，只能读源码断言；与 open-target / host-liveness 等守卫同一做法）。
 *
 * 钉住的是 2026-12-09/10 实机排障时踩到的四个坑，每一个在上游 0.3.3 里都真实发生过：
 *  ① dshPetVoice 的作用域：上游把它 const 在 app.whenReady 回调里，模块级的 startTray() 看不见它 →
 *     ReferenceError 被 catch 吞掉 → 图标有、菜单永远绑不上。现在必须是模块级 let + initDshPetVoice()，
 *     且 initDshPetVoice() 必须先于 startTray() 被调用。
 *  ② Windows 托盘菜单的勾选是建菜单时的快照：语音开关不许再读 item.checked 翻转，必须读实时状态；
 *     点完后要整体重建菜单（rebuildTrayMenu）。
 *  ③ 原版没有退出项、window-all-closed 因托盘直接 return：关机时进程不退、Windows 等超时强杀。
 *     必须有 Windows session-end 处理。
 *  ④ 托盘项取舍：「语音聊天」「闲聊模式」按需求不进托盘（依赖未安装的识别模型 / 读屏插件）。
 *
 * 跑法：node --test src/host/tray-menu.test.ts
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const readSource = (rel: string): string => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const main = readSource('../../runtime/electron-helper/main.js');
const voice = readSource('../../runtime/electron-helper/voice-module.js');

describe('托盘 —— dshPetVoice 作用域与初始化顺序', () => {
  test('句柄必须是模块级 let，并由幂等的 initDshPetVoice() 赋值', () => {
    assert.match(main, /^let dshPetVoice = null;$/m);
    assert.match(main, /^function initDshPetVoice\(\) \{/m);
    assert.match(main, /dshPetVoice = require\('\.\/voice-module\.js'\)\(\{/);
    assert.ok(!/const dshPetVoice\b/.test(main), '上游的坑：const 在回调里，startTray() 看不见');
  });

  test('whenReady 回调里必须先 initDshPetVoice() 再 startTray()', () => {
    // 中间允许夹任意行注释
    assert.match(main, /initDshPetVoice\(\);\s*(?:\/\/[^\n]*\n\s*)*void startTray\(\);/, '顺序反了托盘就拼不出语音项');
  });

  test('托盘菜单由 buildTrayTemplate() 产出，语音项经 withMenuRefresh 包一层', () => {
    assert.match(main, /const voiceItems = withMenuRefresh\(/);
    assert.match(main, /function withMenuRefresh\(items\)/);
    assert.match(main, /setTimeout\(rebuildTrayMenu, 0\)/);
  });
});

describe('托盘 —— 菜单内容', () => {
  test('宠物开关 + 打开 DSH + 重启桌宠 + 退出桌宠 都在', () => {
    assert.match(main, /label: pet\.name \|\| pet\.id,\s*\n\s*type: 'checkbox',\s*\n\s*checked: isDesktopDisplay\(pet\.display\),/);
    assert.match(main, /\{ label: '打开 DSH', click: \(\) => openDsh\(ORIGIN\) \}/);
    assert.match(main, /\{ label: '重启桌宠', click: \(\) => restartHelper\(\) \}/);
    assert.match(main, /\{ label: '退出桌宠', click: \(\) => app\.quit\(\) \}/);
  });

  test('「打开 DSH」复用 openDsh，渲染端右键菜单也走它（dsh://open 仍只出现一次）', () => {
    assert.match(main, /const openDsh = \(url\) => \{/);
    assert.match(main, /ipcMain\.on\('pet:open-site'[\s\S]*?openDsh\(url\);\s*\n\s*\}\);/);
    assert.equal((main.match(/dsh:\/\/open/g) ?? []).length, 1, 'dsh://open 只允许出现在 openDsh 的 desktop 分支');
  });

  test('「重启桌宠」走宿主的 /reload', () => {
    assert.match(main, /hostRequest\('POST', PET_ROUTE \+ '\/reload'\)/);
  });

  test('只用 setContextMenu；左键按平台规则 popUpContextMenu()（不传参），不再给 right-click 另绑', () => {
    assert.match(main, /tray\.setContextMenu\(Menu\.buildFromTemplate\(template\)\);\s*\n\s*if \(TRAY_PLATFORM\.leftClickPopsMenu\) tray\.on\('click', \(\) => tray\.popUpContextMenu\(\)\);/);
    assert.ok(!/tray\.on\('right-click'/.test(main), 'Win11 新托盘下与 setContextMenu 打架，表现为「点了没反应」');
  });
});

describe('托盘 —— 退出与关机', () => {
  test('Windows session-end → app.exit(0)（关机不再等超时被强杀）', () => {
    assert.match(main, /if \(process\.platform === 'win32'\) \{\s*\n\s*app\.on\('session-end', \(\) => \{[\s\S]*?app\.exit\(0\);/);
  });

  test('托盘常驻规则不变：有托盘时 window-all-closed 不退出', () => {
    assert.match(main, /app\.on\('window-all-closed', \(\) => \{[\s\S]*?if \(tray\) return;\s*\n\s*app\.quit\(\);/);
  });
});

describe('托盘 —— 语音项（voice-module.js trayItems）', () => {
  const trayItemsSrc = voice.slice(voice.indexOf('function trayItems() {'), voice.indexOf('// ---------------- 网页端调试日志端点'));

  test('开关读实时状态，不信 item.checked（建菜单时的快照）', () => {
    assert.match(trayItemsSrc, /const live = readConfig\(\)\.enabled !== false;\s*\n\s*const next = writeConfig\(\{ enabled: !live \}\);/);
    assert.ok(!/!\s*item\.checked/.test(trayItemsSrc), 'item.checked 是建菜单那一刻的快照，永远只能往一个方向切');
  });

  test('「语音聊天」「闲聊模式」不进托盘；「语音朗读」「语音音色」在', () => {
    assert.ok(!/label: '语音聊天'/.test(trayItemsSrc));
    assert.ok(!/label: '闲聊模式/.test(trayItemsSrc));
    assert.match(trayItemsSrc, /label: '语音朗读',\s*\n\s*type: 'checkbox',/);
    assert.match(trayItemsSrc, /label: '语音音色',\s*\n\s*submenu: VOICE_PRESETS\.map\(/);
  });

  test('被移出托盘的功能本身保留（右键菜单 / 网页端仍可用）', () => {
    assert.match(voice, /function triggerVoiceChat\(\)/);
    assert.match(voice, /function setIdleChat\(enabled\)/);
  });
});
