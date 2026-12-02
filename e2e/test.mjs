/**
 * GraphNote E2E 测试（Playwright + Chrome headless）
 * 覆盖：渲染 / 全语法模板 / 编辑 / 手动布局拖拽 / 持久化 / 撤销重置 /
 *       MCP headless / postMessage / WebSocket 桥接 / 导出 / 删除撤销 / 移动端
 * 运行：node e2e/test.mjs   （需先 pnpm dev）
 */
import { chromium } from '/home/bob/Projects/duckdaw-e2e/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { WebSocket } from '../node_modules/ws/wrapper.mjs';

const BASE = 'http://localhost:5190';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

let passed = 0;
let failed = 0;
const failures = [];
function ok(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  ✅ ${name}`); }
  else { failed++; failures.push(name + (extra ? ` — ${extra}` : '')); console.log(`  ❌ ${name} ${extra}`); }
}
function section(name) { console.log(`\n■ ${name}`); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const consoleErrors = [];
const pageErrors = [];

async function mcp(page, method, params, id = Math.floor(Math.random() * 1e6)) {
  return page.evaluate(
    async ([m, p, i]) => window.graphNoteMCP.handle({ jsonrpc: '2.0', id: i, method: m, params: p }),
    [method, params, id],
  );
}
async function tool(page, name, args) {
  const resp = await mcp(page, 'tools/call', { name, arguments: args });
  const text = resp?.result?.content?.[0]?.text ?? '';
  let data = null;
  try { data = JSON.parse(text); } catch { /* 错误文本 */ }
  return { isError: resp?.result?.isError ?? true, data, text };
}

async function nodeTransform(page, idPart) {
  return page.evaluate((part) => {
    const g = document.querySelector(`#canvasStage g.node[id*="${part}"]`);
    return g?.getAttribute('transform') ?? null;
  }, idPart);
}
function parseTranslate(t) {
  const m = /translate\(([-\d.]+)[, ]([-\d.]+)\)/.exec(t ?? '');
  return m ? { x: parseFloat(m[1]), y: parseFloat(m[2]) } : null;
}
async function nodeCenter(page, idPart) {
  return page.evaluate((part) => {
    const g = document.querySelector(`#canvasStage g.node[id*="${part}"]`);
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, idPart);
}
async function drag(page, from, dx, dy) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(from.x + (dx * i) / 8, from.y + (dy * i) / 8);
    await sleep(16);
  }
  await page.mouse.up();
  await sleep(120);
}
async function waitSvg(page) {
  await page.waitForSelector('#canvasStage svg', { timeout: 15000 });
  await sleep(200);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: '/usr/bin/google-chrome',
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') {
    const t = m.text();
    if (!/fonts\.g|favicon/i.test(t)) consoleErrors.push(t);
  }
});
page.on('pageerror', (e) => pageErrors.push(String(e)));

/* ---------- 1. 启动与测试夹具（应用不再预置默认笔记） ---------- */
section('1. 启动与测试夹具');
await page.goto(BASE, { waitUntil: 'networkidle' });
ok('首次启动侧栏为空', await page.locator('.note-card').count() === 0);
const fixtures = await page.evaluate(() => {
  const src = (type) => window.__graphNote.templates.find((t) => t.type === type)?.source ?? '';
  return [
    {
      title: '🔐 登录时序图',
      source: `sequenceDiagram
  autonumber
  actor U as 用户
  participant F as 前端
  participant G as 网关
  participant A as 认证服务
  participant D as 数据库
  U->>F: 输入账号密码
  F->>G: POST /login
  G->>A: 转发请求
  A->>D: 查询用户
  D-->>A: 用户记录
  alt 密码正确
    A-->>G: 签发 JWT
    G-->>F: 200 + Token
    F-->>U: 跳转首页
  else 密码错误
    A-->>G: 401
    G-->>F: 错误信息
    F-->>U: 提示重试
  end`,
    },
    {
      title: '🧠 图形笔记能力导图',
      source: `mindmap
  root((图<br/>GraphNote))
    渲染引擎
      Mermaid 12 全语法
      33 种图表类型
      实时错误提示
    手动布局
      节点拖拽
      连线自动重路由
      布局持久化
      一键重置
    AI 接入
      MCP 协议
      headless 工具调用
      WebSocket 桥接
    导出
      SVG 矢量
      PNG 位图`,
    },
    {
      title: '📅 迭代甘特图',
      source: `gantt
  title GraphNote 迭代计划
  dateFormat YYYY-MM-DD
  axisFormat %m-%d
  section 核心
  渲染管线       :done, r1, 2026-11-10, 6d
  手动布局引擎   :done, r2, after r1, 8d
  section 接入
  MCP 服务核心   :active, m1, after r2, 5d
  传输与桥接     :m2, after m1, 4d
  section 质量
  E2E 测试       :t1, after m2, 4d
  修复与打磨     :t2, after t1, 3d`,
    },
    {
      title: '🏗️ 系统架构',
      source: `architecture-beta
  group cloud(cloud)[浏览器]
  service ui(server)[UI 层] in cloud
  service engine(server)[渲染引擎] in cloud
  service store(database)[本地存储] in cloud
  service mcp(internet)[MCP 服务] in cloud
  service ai(internet)[AI 助手]
  ui:R --> L:engine
  ui:B --> T:store
  engine:R --> L:mcp
  ai:L --> R:mcp`,
    },
    { title: '🛒 购物车事件建模', source: src('eventmodeling') },
    {
      title: '🚀 产品发布流程',
      source: `flowchart TD
  Start([启动发布]) --> Check{检查清单}
  subgraph 准备阶段
    Check -->|通过| Build[构建产物]
    Check -->|未通过| Fix[修复问题]
    Fix --> Check
    Build --> Test[E2E 测试]
  end
  subgraph 发布阶段
    Test -->|全部通过| Stage[预发布验证]
    Test -->|存在失败| Fix
    Stage --> Prod[正式上线]
  end
  Prod --> Monitor[监控告警]
  Monitor --> Done([完成])
  style Start fill:#7ce577,stroke:#111,stroke-width:3px
  style Done fill:#7ce577,stroke:#111,stroke-width:3px
  style Prod fill:#ffdc58,stroke:#111,stroke-width:3px
  style Fix fill:#ff5c5c,stroke:#111,stroke-width:3px,color:#fff`,
    },
  ];
});
await page.evaluate((fx) => { for (const f of fx) window.__graphNote.store.create(f.title, f.source); }, fixtures);
await waitSvg(page);
ok('页面加载并渲染 SVG', await page.locator('#canvasStage svg').count() === 1);
const seedCount = await page.locator('.note-card').count();
ok('夹具笔记 6 条', seedCount === 6, `实际 ${seedCount}`);
ok('顶栏标题同步', (await page.inputValue('#titleInput')).includes('产品发布流程'));
ok('状态栏显示流程图类型', (await page.textContent('#stType')).includes('流程图'));
await page.screenshot({ path: SHOTS + '01-desktop-seed.png' });

/* ---------- 2. 全部模板语法渲染（mermaid 12） ---------- */
section('2. 全部图表语法渲染');
await mcp(page, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } });
const templates = await page.evaluate(() => window.__graphNote.templates.map((t) => ({ type: t.type, name: t.name, source: t.source })));
const badTemplates = [];
for (const t of templates) {
  const r = await tool(page, 'render_diagram', { source: t.source });
  if (r.isError || !r.data?.ok) badTemplates.push(`${t.type}: ${r.data?.error ?? r.text}`);
}
ok(`全部 ${templates.length} 种模板语法可渲染`, badTemplates.length === 0, badTemplates.join(' | '));
const sanBad = await page.evaluate(async (tpls) => {
  const { renderSource, sanitizeSVG } = await import('/src/render.ts');
  const bad = [];
  for (const t of tpls) {
    const r = await renderSource(t.source);
    if (!r.ok) { bad.push(t.type + ':render'); continue; }
    const s = sanitizeSVG(r.svg);
    if (!s || s.includes('parsererror')) bad.push(t.type + ':sanitize');
  }
  return bad;
}, templates);
ok('全部模板消毒后 SVG 良构', sanBad.length === 0, sanBad.join(' | '));

/* ---------- 2.6 原生 eventmodeling 与新图型主题 ---------- */
section('2.6 原生 eventmodeling 与新图型主题');
const emTpl = templates.find((t) => t.type === 'eventmodeling');
ok('内置原生 eventmodeling 模板', !!emTpl && /^eventmodeling\b/.test(emTpl.source));
const emCreated = await tool(page, 'create_note', { title: 'E2E 事件建模', source: emTpl.source });
ok('eventmodeling 笔记创建成功', !emCreated.isError && !!emCreated.data?.note?.id, emCreated.text);
await waitSvg(page);
ok('eventmodeling 类型徽章', (await page.textContent('#stType')).includes('事件建模'));
const emInfo = await page.evaluate(() => {
  const svg = document.querySelector('#canvasStage svg');
  const style = Array.from(svg?.querySelectorAll('style') ?? []).map((s) => s.textContent ?? '').join('\n');
  return {
    boxes: svg.querySelectorAll('g.em-box').length,
    drag: svg.querySelectorAll('g.em-box.gn-draggable').length,
    rel: svg.querySelectorAll('path.em-relation').length,
    neo: style.includes('em-box'),
    xp: style.includes('/*gn-xp*/'),
  };
});
ok('eventmodeling 8 个时间框', emInfo.boxes === 8, JSON.stringify(emInfo));
ok('em-box 全部可拖拽', emInfo.drag === 8, String(emInfo.drag));
ok('em-relation 关系连线存在', emInfo.rel >= 2, String(emInfo.rel));
ok('eventmodeling 主题注入', emInfo.neo);
ok('全局 XP 主题 CSS 注入 SVG', emInfo.xp);
const emBox = await page.locator('#canvasStage svg g.em-box').first().boundingBox();
const emBefore = await page.evaluate(() => ({
  t: document.querySelector('#canvasStage svg g.em-box').getAttribute('transform'),
  d: document.querySelector('#canvasStage svg path.em-relation')?.getAttribute('d'),
}));
await drag(page, { x: emBox.x + emBox.width / 2, y: emBox.y + emBox.height / 2 }, 90, 60);
const emAfter = await page.evaluate(() => ({
  t: document.querySelector('#canvasStage svg g.em-box').getAttribute('transform'),
  d: document.querySelector('#canvasStage svg path.em-relation')?.getAttribute('d'),
}));
ok('em-box 拖拽调整布局', emBefore.t !== emAfter.t, JSON.stringify({ emBefore, emAfter }));
ok('关系连线随拖拽重路由', emBefore.d !== emAfter.d);
const emExport = await page.evaluate(() => window.__graphNote.canvas.exportSVG());
ok('eventmodeling 导出保留主题', emExport.includes('em-box') && emExport.includes('/*gn-xp*/'));
await page.screenshot({ path: SHOTS + '10-eventmodeling.png' });
const emDel = await tool(page, 'delete_note', { id: emCreated.data?.note?.id });
ok('清理 eventmodeling 测试笔记', !emDel.isError);
await sleep(300);
const newThemes = await page.evaluate(async (tpls) => {
  const { renderSource, sanitizeSVG } = await import('/src/render.ts');
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(host);
  const out = {};
  for (const ty of ['wardley', 'venn', 'swimlane', 'usecase']) {
    const t = tpls.find((x) => x.type === ty);
    const r = await renderSource(t.source);
    host.innerHTML = sanitizeSVG(r.svg);
    const svg = host.querySelector('svg');
    const cs = (sel) => { const el = svg.querySelector(sel); return el ? getComputedStyle(el) : null; };
    if (ty === 'wardley') out.wardley = { xp: r.svg.includes('/*gn-xp*/'), bg: cs('rect.wardley-background')?.fill, stroke: cs('g.wardley-node circle')?.strokeWidth };
    if (ty === 'venn') out.venn = { label: cs('g.venn-circle text.label')?.fill };
    if (ty === 'swimlane') out.swimlane = { body: cs('rect.swimlane-body')?.fill, title: cs('rect.swimlane-title')?.fill };
    if (ty === 'usecase') out.usecase = { stroke: cs('ellipse.basic')?.strokeWidth, shadow: cs('ellipse.basic')?.filter ?? '' };
  }
  host.remove();
  return out;
}, templates);
ok('wardley 兜底主题注入', newThemes.wardley?.xp === true && newThemes.wardley?.bg === 'rgb(255, 255, 255)', JSON.stringify(newThemes.wardley));
ok('wardley 节点 Luna 描边', parseFloat(newThemes.wardley?.stroke ?? '0') >= 1, newThemes.wardley?.stroke);
ok('venn 标签墨色可读', newThemes.venn?.label === 'rgb(0, 0, 0)', newThemes.venn?.label);
ok('泳道底色与标题带主题', newThemes.swimlane?.body === 'rgb(255, 255, 255)' && newThemes.swimlane?.title === 'rgb(193, 210, 238)', JSON.stringify(newThemes.swimlane));
ok('用例椭圆 Luna 描边无硬阴影', parseFloat(newThemes.usecase?.stroke ?? '0') >= 1 && newThemes.usecase?.shadow === 'none', JSON.stringify(newThemes.usecase));

/* ---------- 3. 搜索 / 新建 / 编辑 ---------- */
section('3. 搜索 / 新建 / 编辑');
await page.fill('#searchInput', '时序');
ok('搜索过滤生效', await page.locator('.note-card').count() === 1);
await page.fill('#searchInput', '');
ok('清空搜索恢复', await page.locator('.note-card').count() === 6);

await page.click('#newBtn');
await page.waitForSelector('.template-grid');
ok('模板对话框打开', await page.locator('.template-card').count() >= 20);
await sleep(300);
await page.screenshot({ path: SHOTS + '02-template-dialog.png' });
await page.locator('.template-card', { hasText: '流程图' }).first().click();
await waitSvg(page);
ok('新建笔记成功', await page.locator('.note-card').count() === 7);
ok('新笔记成为活动项', (await page.inputValue('#titleInput')).includes('流程图'));

await page.fill('#codeArea', 'flowchart TD\n  X[甲] --> Y[乙]\n  Y --> Z[丙]');
await sleep(700);
ok('编辑实时重渲染', await page.evaluate(() => !!document.querySelector('#canvasStage g.node[id*="X"]')));
await page.fill('#codeArea', 'flowchart TD\n  this is [[[ invalid');
await sleep(700);
ok('语法错误提示出现', await page.locator('#errorBox.show').count() === 1);
await page.screenshot({ path: SHOTS + '03-syntax-error.png' });
await page.fill('#codeArea', 'flowchart TD\n  X[甲] --> Y[乙]\n  Y --> Z[丙]');
await sleep(700);
ok('修复后错误消失', await page.locator('#errorBox.show').count() === 0);

/* ---------- 3.5 代码区语法高亮 ---------- */
section('3.5 代码区语法高亮');
const hl = await page.evaluate(() => {
  const ta = document.getElementById('codeArea'), pre = document.getElementById('codeHighlight');
  return {
    kw: pre.querySelectorAll('.tk-kw').length,
    op: pre.querySelectorAll('.tk-op').length,
    br: pre.querySelectorAll('.tk-br').length,
    text: pre.textContent === ta.value.replace(/\n/g, ''),
    lines: pre.children.length === ta.value.split('\n').length,
  };
});
ok('高亮 token 生成', hl.kw >= 1 && hl.op >= 2 && hl.br >= 4, JSON.stringify(hl));
ok('高亮层文本与源码一致', hl.text && hl.lines, JSON.stringify(hl));
await page.evaluate(() => {
  const ta = document.getElementById('codeArea');
  ta.value = 'flowchart TD\n' + Array.from({ length: 80 }, (_, i) => `  N${i}[节点${i}] --> N${i + 1}[下一节点] %% 注释 ${'long'.repeat(30)}`).join('\n');
  ta.dispatchEvent(new Event('input'));
});
await sleep(600);
const sync = await page.evaluate(() => {
  const ta = document.getElementById('codeArea'), pre = document.getElementById('codeHighlight');
  ta.scrollTop = 300; ta.scrollLeft = 150;
  ta.dispatchEvent(new Event('scroll'));
  const v = [ta.scrollTop, ta.scrollLeft, pre.scrollTop, pre.scrollLeft];
  ta.scrollTop = 0; ta.scrollLeft = 0;
  ta.dispatchEvent(new Event('scroll'));
  return v;
});
ok('高亮层滚动同步', sync[0] > 0 && sync[0] === sync[2] && sync[1] === sync[3], JSON.stringify(sync));
const ime = await page.evaluate(() => {
  const ta = document.getElementById('codeArea');
  ta.dispatchEvent(new CompositionEvent('compositionstart'));
  const during = getComputedStyle(ta).color;
  ta.dispatchEvent(new CompositionEvent('compositionend'));
  return { during, after: getComputedStyle(ta).color };
});
ok('IME 组合期间显示原文', ime.during === 'rgb(0, 0, 0)' && ime.after === 'rgba(0, 0, 0, 0)', JSON.stringify(ime));
await page.fill('#codeArea', 'flowchart TD\n  X[甲] --> Y[乙]\n  bad [[[');
await sleep(700);
ok('错误行高亮标记', await page.evaluate(() => {
  const pre = document.getElementById('codeHighlight');
  const e = pre.querySelector('.cl-err');
  return !!e && Array.from(pre.children).indexOf(e) === 2;
}));
await page.fill('#codeArea', 'flowchart TD\n  Start([启动]) --> Check{检查清单}\n  Check -->|通过| Build[构建产物]\n  %% 注释 comment\n  style Start fill:#7ce577,stroke:#111\n  Build --> Test["E2E 测试"]');
await sleep(700);
ok('错误行标记清除', await page.locator('#codeHighlight .cl-err').count() === 0);
await page.screenshot({ path: SHOTS + '03b-syntax-highlight.png' });
await page.fill('#codeArea', 'flowchart TD\n  X[甲] --> Y[乙]\n  Y --> Z[丙]');
await sleep(700);

/* ---------- 3.6 行号与补全 ---------- */
section('3.6 行号与补全');
await page.fill('#codeArea', 'flowchart TD\n  Alpha[甲] --> Beta[乙]\n  Beta --> Gamma[丙]');
await sleep(500);
ok('行号数量与源码行数一致', await page.evaluate(() => document.querySelectorAll('#codeGutter .gl').length === document.getElementById('codeArea').value.split('\n').length));
const gutterSync = await page.evaluate(() => {
  const ta = document.getElementById('codeArea');
  const old = ta.value;
  ta.value = Array.from({ length: 60 }, (_, i) => `N${i}[n] --> N${i + 1}[m]`).join('\n');
  ta.dispatchEvent(new Event('input'));
  ta.scrollTop = 120;
  ta.dispatchEvent(new Event('scroll'));
  const g = document.getElementById('codeGutter').scrollTop;
  const lines = document.querySelectorAll('#codeGutter .gl').length;
  ta.value = old;
  ta.dispatchEvent(new Event('input'));
  ta.scrollTop = 0;
  ta.dispatchEvent(new Event('scroll'));
  return { g, lines };
});
ok('行号随源码行数更新', gutterSync.lines === 60, JSON.stringify(gutterSync));
ok('行号滚动同步', gutterSync.g === 120, String(gutterSync.g));
await page.evaluate(() => { const ta = document.getElementById('codeArea'); ta.focus(); const n = ta.value.length; ta.setSelectionRange(n, n); });
await page.type('#codeArea', '\n  sub');
await sleep(250);
ok('语法补全弹窗出现 subgraph', await page.locator('#acPop .ac-item', { hasText: 'subgraph' }).count() === 1);
await page.keyboard.press('Tab');
await sleep(150);
ok('Tab 接受语法补全', (await page.inputValue('#codeArea')).endsWith('subgraph'));
await page.type('#codeArea', '\n  Al');
await sleep(250);
ok('变量补全建议 Alpha', await page.locator('#acPop .ac-item', { hasText: 'Alpha' }).count() === 1);
await page.keyboard.press('Escape');
ok('Esc 关闭补全弹窗', await page.locator('#acPop').isHidden());
await page.fill('#codeArea', 'flowchart TD\n  X[甲] --> Y[乙]\n  Y --> Z[丙]');
await sleep(700);

/* ---------- 4. 手动布局：节点拖拽 + 连线重路由 ---------- */
section('4. 手动布局拖拽');
const before = parseTranslate(await nodeTransform(page, 'Y'));
const edgeBefore = await page.evaluate(() => document.querySelector('#canvasStage g.edgePaths path')?.getAttribute('d'));
const c = await nodeCenter(page, 'Y');
ok('找到节点 Y', !!c && !!before);
await drag(page, c, 90, 60);
const after = parseTranslate(await nodeTransform(page, 'Y'));
const edgeAfter = await page.evaluate(() => document.querySelector('#canvasStage g.edgePaths path')?.getAttribute('d'));
ok('节点位置随拖拽改变', !!after && (Math.abs(after.x - before.x) > 20 || Math.abs(after.y - before.y) > 20), JSON.stringify({ before, after }));
ok('连线自动重路由', edgeBefore !== edgeAfter);
const storedLayout = await page.evaluate(() => window.__graphNote.store.active.layout);
ok('布局偏移已写入存储', Object.values(storedLayout).some((o) => o.dx !== 0 || o.dy !== 0), JSON.stringify(storedLayout));
await page.screenshot({ path: SHOTS + '04-after-drag.png' });

await page.reload({ waitUntil: 'networkidle' });
await waitSvg(page);
const reloaded = parseTranslate(await nodeTransform(page, 'Y'));
ok('刷新后布局持久化', !!reloaded && Math.abs(reloaded.x - after.x) < 1 && Math.abs(reloaded.y - after.y) < 1, JSON.stringify({ after, reloaded }));

const c2 = await nodeCenter(page, 'Y');
await drag(page, c2, -70, 40);
const moved2 = parseTranslate(await nodeTransform(page, 'Y'));
await page.click('#undoBtn');
await sleep(150);
const undone = parseTranslate(await nodeTransform(page, 'Y'));
ok('撤销恢复上一步位置', !!undone && !!reloaded && Math.abs(undone.x - reloaded.x) < 1 && Math.abs(undone.y - reloaded.y) < 1, JSON.stringify({ moved2, undone, reloaded }));
const c3 = await nodeCenter(page, 'Y');
await drag(page, c3, 40, -30);
await page.click('#resetBtn');
await sleep(150);
const resetLayout = await page.evaluate(() => window.__graphNote.store.active.layout);
ok('重置布局清空偏移', Object.keys(resetLayout).length === 0);

/* ---------- 5. 子图整体拖拽 ---------- */
section('5. 子图（cluster）拖拽');
await page.locator('.note-card', { hasText: '产品发布流程' }).click();
await waitSvg(page);
const clusterInfo = await page.evaluate(() => {
  const member = document.querySelector('#canvasStage g.node[id*="Build"]');
  if (!member) return null;
  const mb = member.getBoundingClientRect();
  const mc = { x: mb.x + mb.width / 2, y: mb.y + mb.height / 2 };
  const clusters = Array.from(document.querySelectorAll('#canvasStage g.cluster'));
  const cl = clusters.find((c) => {
    const r = c.querySelector('rect')?.getBoundingClientRect();
    return r && mc.x >= r.x && mc.x <= r.right && mc.y >= r.y && mc.y <= r.bottom;
  });
  if (!cl) return null;
  const r = cl.querySelector('rect').getBoundingClientRect();
  const tb = document.querySelector('.canvas-toolbar')?.getBoundingClientRect();
  let x = r.x + 10, y = r.y + 10;
  if (tb && x >= tb.x && x <= tb.right && y >= tb.y && y <= tb.bottom) { x = r.x + 10; y = r.bottom - 10; }
  return { x, y, memberBefore: member.getAttribute('transform') };
});
ok('找到子图', !!clusterInfo);
if (clusterInfo) {
  await drag(page, { x: clusterInfo.x, y: clusterInfo.y }, 60, 45);
  const memberAfter = await page.evaluate(() => document.querySelector('#canvasStage g.node[id*="Build"]')?.getAttribute('transform'));
  ok('子图拖拽带动成员节点', memberAfter !== clusterInfo.memberBefore, JSON.stringify({ memberBefore: clusterInfo.memberBefore, memberAfter }));
  await page.click('#resetBtn');
}

/* ---------- 6. 时序图参与者拖拽 ---------- */
section('6. 时序图参与者拖拽');
await page.locator('.note-card', { hasText: '登录时序图' }).click();
await waitSvg(page);
const actorInfo = await page.evaluate(() => {
  const rects = Array.from(document.querySelectorAll('#canvasStage rect.actor'));
  const top = rects.map((r) => ({ r, y: parseFloat(r.getAttribute('y')) })).sort((a, b) => a.y - b.y)[0];
  if (!top) return null;
  const b = top.r.getBoundingClientRect();
  const cx = parseFloat(top.r.getAttribute('x')) + parseFloat(top.r.getAttribute('width')) / 2;
  const texts = Array.from(document.querySelectorAll('#canvasStage text.actor'));
  const tx = texts.find((t) => Math.abs(parseFloat(t.getAttribute('x')) - cx) < 1.5);
  return {
    x: b.x + b.width / 2, y: b.y + b.height / 2, before: top.r.getAttribute('x'),
    textX: tx?.getAttribute('x') ?? null, tspanX: tx?.querySelector('tspan')?.getAttribute('x') ?? null,
  };
});
ok('找到时序图参与者', !!actorInfo);
if (actorInfo) {
  await drag(page, { x: actorInfo.x, y: actorInfo.y }, 70, 0);
  const actorAfter = await page.evaluate(() => {
    const rects = Array.from(document.querySelectorAll('#canvasStage rect.actor'));
    const top = rects.map((r) => ({ r, y: parseFloat(r.getAttribute('y')) })).sort((a, b) => a.y - b.y)[0];
    const cx = parseFloat(top.r.getAttribute('x')) + parseFloat(top.r.getAttribute('width')) / 2;
    const texts = Array.from(document.querySelectorAll('#canvasStage text.actor'));
    const tx = texts.find((t) => Math.abs(parseFloat(t.getAttribute('x')) - cx) < 1.5);
    return { rectX: top.r.getAttribute('x'), textX: tx?.getAttribute('x') ?? null, tspanX: tx?.querySelector('tspan')?.getAttribute('x') ?? null };
  });
  ok('参与者横向拖拽生效', actorAfter.rectX !== actorInfo.before, JSON.stringify({ before: actorInfo.before, after: actorAfter.rectX }));
  ok('参与者标签随形状移动（文字不滞留）', actorAfter.textX !== actorInfo.textX, JSON.stringify({ before: actorInfo.textX, after: actorAfter.textX }));
  ok('参与者标签 tspan 同步平移', actorAfter.tspanX !== actorInfo.tspanX && Math.abs(parseFloat(actorAfter.tspanX) - parseFloat(actorAfter.textX)) < 1.5, JSON.stringify({ textX: actorAfter.textX, tspanX: actorAfter.tspanX }));
  await page.screenshot({ path: SHOTS + '10-sequence-actor-drag.png' });
  await page.click('#resetBtn');
}

/* ---------- 6.5 sankey 外部标签随节点拖拽 + 脑图 XP 主题 ---------- */
section('6.5 sankey 标签跟随与脑图主题');
const skCreated = await tool(page, 'create_note', { title: 'E2E 桑基', source: templates.find((t) => t.type === 'sankey').source });
ok('sankey 笔记创建', !skCreated.isError && !!skCreated.data?.note?.id, skCreated.text);
await waitSvg(page);
const skBefore = await page.evaluate(() => {
  const svg = document.querySelector('#canvasStage svg');
  const node = svg.querySelector('g.node.gn-draggable');
  const b = node.getBoundingClientRect();
  const labels = Array.from(svg.querySelectorAll('g.node-labels text')).map((t) => t.getAttribute('transform'));
  return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, labels };
});
await drag(page, { x: skBefore.cx, y: skBefore.cy }, 70, 50);
const skAfter = await page.evaluate(() => Array.from(document.querySelectorAll('#canvasStage svg g.node-labels text')).map((t) => t.getAttribute('transform')));
const skMoved = skAfter.filter((tf, i) => tf !== skBefore.labels[i] && /translate/.test(tf ?? '')).length;
ok('sankey 节点标签随拖拽平移', skMoved >= 1, JSON.stringify({ before: skBefore.labels, after: skAfter }));
await page.click('#resetBtn');
const mmCreated = await tool(page, 'create_note', { title: 'E2E 脑图', source: templates.find((t) => t.type === 'mindmap').source });
ok('mindmap 笔记创建', !mmCreated.isError && !!mmCreated.data?.note?.id, mmCreated.text);
await waitSvg(page);
const mmTheme = await page.evaluate(() => {
  const svg = document.querySelector('#canvasStage svg');
  const shape = svg.querySelector('g.mindmap-node.section-0 path.node-bkg, g.mindmap-node.section-0 circle');
  const cs = shape ? getComputedStyle(shape) : null;
  const style = Array.from(svg.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');
  return { fill: cs?.fill ?? '', stroke: cs?.stroke ?? '', xp: style.includes('/*gn-xp*/') };
});
ok('脑图节点 Luna 粉彩填充', mmTheme.fill === 'rgb(166, 202, 240)', mmTheme.fill);
ok('脑图节点 Luna 蓝描边', mmTheme.stroke === 'rgb(0, 60, 116)', mmTheme.stroke);
ok('脑图注入 XP 主题', mmTheme.xp);
const mmText = await page.evaluate(() => {
  const svg = document.querySelector('#canvasStage svg');
  const t = svg.querySelector('g.mindmap-node text');
  const span = svg.querySelector('g.mindmap-node foreignObject span, g.mindmap-node span');
  const line = svg.querySelector('g.mindmap-node line');
  return {
    fill: t ? getComputedStyle(t).fill : null,
    color: span ? getComputedStyle(span).color : null,
    line: line ? getComputedStyle(line).stroke : null,
  };
});
ok('脑图标签黑字（覆盖内嵌白字）', [mmText.fill, mmText.color].some((v) => v === 'rgb(0, 0, 0)') && [mmText.fill, mmText.color].every((v) => v === null || v === 'rgb(0, 0, 0)'), JSON.stringify(mmText));
ok('脑图下划线 Luna 细线（覆盖彩色阴影）', mmText.line === null || mmText.line === 'rgb(127, 157, 185)', JSON.stringify(mmText));
await page.screenshot({ path: SHOTS + '11-mindmap-xp.png' });

/* ---------- 6.6 c4 / sankey / block 连线端点跟随拖拽 ---------- */
section('6.6 c4/sankey/block 连线跟随');
for (const type of ['c4', 'sankey', 'block']) {
  const created = await tool(page, 'create_note', { title: 'E2E 连线 ' + type, source: templates.find((t) => t.type === type).source });
  ok(type + ' 笔记创建', !created.isError && !!created.data?.note?.id, created.text);
  await waitSvg(page);
  const before = await page.evaluate(() => {
    const eng = window.__graphNote.canvas.engine;
    const matched = eng.edges.filter((e) => e.src && e.dst);
    const target = matched[0]?.src ?? null;
    if (!target) return { edges: eng.edges.length, matched: matched.length, cx: 0, cy: 0 };
    const b = target.el.getBoundingClientRect();
    return { edges: eng.edges.length, matched: matched.length, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
  });
  ok(type + ' 连线全部匹配节点', before.edges > 0 && before.matched === before.edges, JSON.stringify(before));
  await drag(page, { x: before.cx, y: before.cy }, 80, 60);
  const after = await page.evaluate(() => {
    const eng = window.__graphNote.canvas.engine;
    const dist = (r, pt) => {
      const dx = Math.max(Math.abs(pt.x - r.cx) - r.hw, 0);
      const dy = Math.max(Math.abs(pt.y - r.cy) - r.hh, 0);
      return Math.hypot(dx, dy);
    };
    let maxEnd = 0;
    for (const e of eng.edges) {
      if (!e.src || !e.dst) continue;
      const L = e.path.getTotalLength();
      const rs = { cx: e.src.rect.cx + e.src.offX, cy: e.src.rect.cy + e.src.offY, hw: e.src.rect.hw, hh: e.src.rect.hh };
      const rd = { cx: e.dst.rect.cx + e.dst.offX, cy: e.dst.rect.cy + e.dst.offY, hw: e.dst.rect.hw, hh: e.dst.rect.hh };
      maxEnd = Math.max(maxEnd, dist(rs, e.path.getPointAtLength(0)), dist(rd, e.path.getPointAtLength(L)));
    }
    return { maxEnd };
  });
  ok(type + ' 拖拽后连线端点仍贴合节点', after.maxEnd <= 20, JSON.stringify(after));
  await page.click('#resetBtn');
}

/* ---------- 7. MCP headless 工具 ---------- */
section('7. MCP headless 工具调用');
const initResp = await mcp(page, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } });
ok('initialize 返回协议版本', initResp?.result?.protocolVersion === '2025-06-18');
ok('serverInfo 正确', initResp?.result?.serverInfo?.name === 'graphnote-mcp');
const toolsResp = await mcp(page, 'tools/list', {});
const toolNames = toolsResp?.result?.tools?.map((t) => t.name) ?? [];
ok('tools/list 返回 10 个工具', toolNames.length === 10, toolNames.join(','));
const pingResp = await mcp(page, 'ping', {});
ok('ping 正常', !!pingResp?.result);

const created = await tool(page, 'create_note', { title: 'MCP 测试图', source: 'flowchart TD\n  Alpha[甲] --> Beta[乙]\n  Beta --> Gamma[丙]' });
ok('create_note 成功', !created.isError && !!created.data?.note?.id, created.text);
const mcpNoteId = created.data?.note?.id;
await waitSvg(page);
ok('MCP 创建的笔记出现在侧栏', await page.locator('.note-card', { hasText: 'MCP 测试图' }).count() === 1);
ok('MCP 创建后自动渲染', await page.evaluate(() => !!document.querySelector('#canvasStage g.node[id*="Alpha"]')));

const badCreate = await tool(page, 'create_note', { title: 'bad', source: 'not a diagram %%' });
ok('非法语法 create_note 报错', badCreate.isError);

const got = await tool(page, 'get_note', { id: mcpNoteId });
ok('get_note 返回源码', got.data?.source?.includes('Alpha'));

const betaBefore = parseTranslate(await nodeTransform(page, 'Beta'));
const setL = await tool(page, 'set_layout', { id: mcpNoteId, offsets: { Beta: { dx: 130, dy: 55 } } });
await sleep(200);
const betaAfter = parseTranslate(await nodeTransform(page, 'Beta'));
ok('set_layout 成功', !setL.isError);
ok('set_layout 实时移动画布节点', !!betaAfter && !!betaBefore && Math.abs(betaAfter.x - betaBefore.x - 130) < 2 && Math.abs(betaAfter.y - betaBefore.y - 55) < 2, JSON.stringify({ betaBefore, betaAfter }));

const exp = await tool(page, 'export_svg', { id: mcpNoteId });
ok('export_svg 返回含布局的 SVG', !exp.isError && exp.data?.svg?.includes('<svg') && exp.data?.svg?.includes('Beta'));

const upd = await tool(page, 'update_note', { id: mcpNoteId, title: 'MCP 改标题', source: 'flowchart LR\n  Alpha[甲] --> Beta[乙]\n  Beta --> Gamma[丙]\n  Gamma --> Delta[丁]' });
await sleep(600);
ok('update_note 更新源码并重渲染', !upd.isError && await page.evaluate(() => !!document.querySelector('#canvasStage g.node[id*="Delta"]')));
ok('update_note 标题同步 UI', (await page.inputValue('#titleInput')) === 'MCP 改标题');

const resetL = await tool(page, 'reset_layout', { id: mcpNoteId });
ok('reset_layout 清空偏移', !resetL.isError && Object.keys(resetL.data?.layout ?? { x: 1 }).length === 0);

const state = await tool(page, 'get_app_state', {});
ok('get_app_state 正常', state.data?.noteCount >= 6);

const list = await tool(page, 'list_notes', {});
ok('list_notes 包含全部笔记', list.data?.notes?.length >= 6);

const del = await tool(page, 'delete_note', { id: mcpNoteId });
ok('delete_note 成功', !del.isError);
ok('删除后侧栏移除', await page.locator('.note-card', { hasText: 'MCP 改标题' }).count() === 0);

const unknownTool = await mcp(page, 'tools/call', { name: 'no_such_tool', arguments: {} });
ok('未知工具返回错误', !!unknownTool?.error || unknownTool?.result?.isError);
const unknownMethod = await mcp(page, 'no/such', {});
ok('未知方法 -32601', unknownMethod?.error?.code === -32601);

/* ---------- 8. postMessage 传输 ---------- */
section('8. postMessage 传输');
const pmTools = await page.evaluate(async () => {
  const resp = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 5000);
    const h = (e) => {
      if (e.data?.__graphNoteMCP && e.data.response?.id === 4242) {
        clearTimeout(timer);
        window.removeEventListener('message', h);
        resolve(e.data.response);
      }
    };
    window.addEventListener('message', h);
    window.postMessage({ __graphNoteMCP: true, message: { jsonrpc: '2.0', id: 4242, method: 'tools/list' } }, '*');
  });
  return resp.result.tools.length;
});
ok('postMessage 往返 tools/list', pmTools === 10, `got ${pmTools}`);

const pmCreate = await page.evaluate(async () => {
  const resp = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 8000);
    const h = (e) => {
      if (e.data?.__graphNoteMCP && e.data.response?.id === 4243) {
        clearTimeout(timer);
        window.removeEventListener('message', h);
        resolve(e.data.response);
      }
    };
    window.addEventListener('message', h);
    window.postMessage({
      __graphNoteMCP: true,
      message: { jsonrpc: '2.0', id: 4243, method: 'tools/call', params: { name: 'create_note', arguments: { title: 'PM 笔记', source: 'pie title T\n"a":1\n"b":2' } } },
    }, '*');
  });
  return JSON.parse(resp.result.content[0].text);
});
ok('postMessage 创建笔记', !!pmCreate.note?.id);
await page.evaluate((id) => window.__graphNote.store.delete(id), pmCreate.note.id);

/* ---------- 9. WebSocket 桥接（stdio ↔ WS ↔ 浏览器） ---------- */
section('9. WebSocket 桥接全链路');
const bridge = spawn(process.execPath, ['bridge/mcp-bridge.mjs', '--port', '8791'], { cwd: new URL('..', import.meta.url).pathname });
let bridgeErr = '';
bridge.stderr.on('data', (d) => { bridgeErr += d.toString(); });
for (let i = 0; i < 50 && !bridgeErr.includes('8791'); i++) await sleep(100);
ok('桥接器启动监听', bridgeErr.includes('8791'), bridgeErr);

await page.evaluate(() => window.__graphNote.ws.connect('ws://127.0.0.1:8791'));
await sleep(800);
const wsStatus = await page.evaluate(() => window.__graphNote.ws.status);
ok('浏览器连接桥接成功', wsStatus === 'on', wsStatus);
ok('状态栏显示已接入', (await page.textContent('#stMcp')).includes('已接入'));
await page.screenshot({ path: SHOTS + '05-mcp-connected.png' });

function bridgeRpc(msg, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('bridge rpc timeout')), timeoutMs);
    const onData = (d) => {
      const lines = d.toString().split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.id === msg.id) {
            clearTimeout(timer);
            bridge.stdout.removeListener('data', onData);
            resolve(parsed);
          }
        } catch { /* ignore */ }
      }
    };
    bridge.stdout.on('data', onData);
    bridge.stdin.write(JSON.stringify(msg) + '\n');
  });
}

const bInit = await bridgeRpc({ jsonrpc: '2.0', id: 9001, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'stdio-ai', version: '1' } } });
ok('stdio→桥接→浏览器 initialize', bInit?.result?.serverInfo?.name === 'graphnote-mcp');
const bCreate = await bridgeRpc({ jsonrpc: '2.0', id: 9002, method: 'tools/call', params: { name: 'create_note', arguments: { title: '桥接绘图', source: 'flowchart LR\n  P[输入] --> Q[处理] --> R[输出]' } } });
const bNote = JSON.parse(bCreate?.result?.content?.[0]?.text ?? '{}');
ok('stdio 全链路 create_note', !!bNote.note?.id, JSON.stringify(bCreate));
await waitSvg(page);
ok('桥接创建的图在画布渲染', await page.evaluate(() => !!document.querySelector('#canvasStage g.node[id*="Q"]')));
const bLayout = await bridgeRpc({ jsonrpc: '2.0', id: 9003, method: 'tools/call', params: { name: 'set_layout', arguments: { id: bNote.note.id, offsets: { Q: { dx: 0, dy: 90 } } } } });
ok('stdio 全链路 set_layout', !bLayout?.result?.isError);
await page.evaluate((id) => window.__graphNote.store.delete(id), bNote.note.id);
await page.evaluate(() => window.__graphNote.ws.disconnect());
bridge.kill();

/* ---------- 10. 导出 ---------- */
section('10. 导出 SVG / PNG / 复制');
await page.locator('.note-card', { hasText: '产品发布流程' }).click();
await waitSvg(page);
await page.click('#exportBtn');
const dlPromise = page.waitForEvent('download', { timeout: 8000 });
await page.locator('#exportMenu button[data-act="svg"]').click();
const dl = await dlPromise;
ok('SVG 下载触发', dl.suggestedFilename().endsWith('.svg'), dl.suggestedFilename());
const svgPath = SHOTS + 'export-test.svg';
await dl.saveAs(svgPath);
const svgContent = await (await import('node:fs/promises')).readFile(svgPath, 'utf8');
ok('导出 SVG 内容合法', svgContent.includes('<svg') && svgContent.includes('xmlns'));

await page.click('#exportBtn');
const dl2Promise = page.waitForEvent('download', { timeout: 15000 });
await page.locator('#exportMenu button[data-act="png"]').click();
const dl2 = await dl2Promise;
ok('PNG 下载触发', dl2.suggestedFilename().endsWith('.png'));

/* ---------- 11. 删除与撤销 / 重命名 ---------- */
section('11. 删除撤销 / 重命名');
const countBefore = await page.locator('.note-card').count();
await page.locator('.note-card', { hasText: '迭代甘特图' }).hover();
await page.locator('.note-card', { hasText: '迭代甘特图' }).locator('.note-card-del').click();
await sleep(200);
ok('删除笔记生效', await page.locator('.note-card').count() === countBefore - 1);
ok('撤销 Toast 出现', await page.locator('.toast', { hasText: '撤销' }).count() === 1);
await page.locator('.toast button', { hasText: '撤销' }).click();
await sleep(200);
ok('撤销恢复笔记', await page.locator('.note-card').count() === countBefore);

await page.locator('.note-card', { hasText: '系统架构' }).click();
await waitSvg(page);
await page.fill('#titleInput', '架构改名测试');
await page.locator('#titleInput').blur();
await sleep(500);
ok('重命名同步侧栏', await page.locator('.note-card', { hasText: '架构改名测试' }).count() === 1);
await page.reload({ waitUntil: 'networkidle' });
await waitSvg(page);
ok('重命名持久化', await page.locator('.note-card', { hasText: '架构改名测试' }).count() === 1);

/* ---------- 12. 缩放 / 视图 ---------- */
section('12. 缩放与视图');
const z0 = await page.textContent('#zoomLabel');
await page.click('#zoomIn');
const z1 = await page.textContent('#zoomLabel');
ok('放大生效', z0 !== z1, `${z0} → ${z1}`);
await page.click('#fitBtn');
await sleep(100);
ok('适应画布执行', true);
await page.click('#zoomLabel');
ok('点击缩放标签回 100%', (await page.textContent('#zoomLabel')) === '100%');

/* ---------- 13. 移动端 ---------- */
section('13. 移动端布局');
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mpage = await mctx.newPage();
const mErrors = [];
mpage.on('pageerror', (e) => mErrors.push(String(e)));
await mpage.goto(BASE, { waitUntil: 'networkidle' });
await mpage.evaluate(
  (source) => window.__graphNote.store.create('🧠 图形笔记能力导图', source),
  fixtures.find((f) => f.title.includes('能力导图')).source,
);
await waitSvg(mpage);
ok('移动端渲染成功', await mpage.locator('#canvasStage svg').count() === 1);
ok('移动端无横向溢出', await mpage.evaluate(() => document.documentElement.scrollWidth <= 391));
const sidebarHidden = await mpage.evaluate(() => getComputedStyle(document.getElementById('sidebar')).transform !== 'none');
ok('移动端侧栏默认收起', sidebarHidden);
await mpage.click('#menuBtn');
await sleep(300);
ok('移动端侧栏抽屉打开', await mpage.evaluate(() => document.getElementById('sidebar').classList.contains('open')));
await mpage.screenshot({ path: SHOTS + '06-mobile-drawer.png' });
await mpage.locator('.note-card', { hasText: '能力导图' }).click();
await sleep(400);
ok('移动端选择笔记后抽屉关闭', await mpage.evaluate(() => !document.getElementById('sidebar').classList.contains('open')));
ok('移动端思维导图无解析错误', await mpage.evaluate(() => !document.getElementById('canvasStage').innerHTML.includes('parsererror')));
ok('移动端思维导图标签可见', await mpage.evaluate(() => document.querySelectorAll('#canvasStage foreignObject').length > 10));
await mpage.click('#mobileTabs button[data-view="code"]');
await sleep(150);
ok('移动端代码视图切换', await mpage.evaluate(() => getComputedStyle(document.querySelector('.editor-pane')).display !== 'none'));
ok('移动端代码高亮可见', await mpage.evaluate(() => {
  const pre = document.getElementById('codeHighlight');
  return pre.children.length > 0 && getComputedStyle(pre).visibility === 'visible';
}));
await mpage.click('#mobileTabs button[data-view="canvas"]');
await sleep(250);
ok('移动端画布视图切换', await mpage.evaluate(() => getComputedStyle(document.querySelector('.canvas-pane')).display !== 'none'));
await mpage.screenshot({ path: SHOTS + '07-mobile-canvas.png' });
ok('移动端无运行时错误', mErrors.length === 0, mErrors.join(' | '));
await mctx.close();

/* ---------- 14. MCP 设置对话框 ---------- */
section('14. MCP 对话框');
await page.click('#mcpBtn');
await page.waitForSelector('#mcpUrl');
ok('MCP 对话框打开', await page.locator('.tool-item').count() === 10);
await sleep(300);
await page.screenshot({ path: SHOTS + '08-mcp-dialog.png' });
await page.click('.dialog-close');
ok('对话框关闭', await page.locator('.dialog-scrim').count() === 0);

/* ---------- 15. 模板弹窗搜索（中英文） ---------- */
section('15. 模板弹窗搜索（中英文）');
await page.click('#templateBtn');
await page.waitForSelector('#tplSearch');
await sleep(200);
ok('插入模板弹窗打开', await page.locator('.template-card').count() === templates.length, String(await page.locator('.template-card').count()));
await page.fill('#tplSearch', '时序');
await sleep(150);
ok('中文搜索命中 1 项', await page.locator('.template-card:visible').count() === 1);
await page.fill('#tplSearch', 'sequence');
await sleep(150);
ok('英文搜索命中 1 项', await page.locator('.template-card:visible').count() === 1);
await page.fill('#tplSearch', 'Event Modeling');
await sleep(150);
ok('英文名搜索事件建模', await page.locator('.template-card:visible').count() === 1);
await page.screenshot({ path: SHOTS + '11-template-picker.png' });
await page.fill('#tplSearch', '时序');
await sleep(150);
await page.keyboard.press('Enter');
await sleep(500);
ok('回车插入模板到当前笔记', (await page.inputValue('#codeArea')).startsWith('sequenceDiagram'));
ok('插入后弹窗关闭', await page.locator('#tplSearch').count() === 0);
await page.fill('#codeArea', 'flowchart TD\n  X[甲] --> Y[乙]\n  Y --> Z[丙]');
await sleep(700);

/* ---------- 16. 各栏折叠与展开 ---------- */
section('16. 各栏折叠与展开');
for (const [toggle, reveal, cls] of [
  ['topbarToggle', 'topbarReveal', 'topbar-collapsed'],
  ['sidebarToggle', 'sidebarReveal', 'sidebar-collapsed'],
  ['editorToggle', 'editorReveal', 'editor-collapsed'],
  ['statusToggle', 'statusReveal', 'statusbar-collapsed'],
]) {
  await page.click('#' + toggle);
  await sleep(350);
  const st = await page.evaluate(([c, r]) => ({
    cls: document.getElementById('app').classList.contains(c),
    reveal: getComputedStyle(document.getElementById(r)).display !== 'none',
  }), [cls, reveal]);
  ok(`折叠 ${cls} 且出现展开标签`, st.cls && st.reveal, JSON.stringify(st));
}
await page.screenshot({ path: SHOTS + '12-bars-collapsed.png' });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('#noteList .note-card', { state: 'attached' });
const persistedCls = await page.evaluate(() => document.getElementById('app').className);
ok('折叠状态持久化', ['topbar-collapsed', 'sidebar-collapsed', 'editor-collapsed', 'statusbar-collapsed'].every((c) => persistedCls.includes(c)), persistedCls);
for (const r of ['topbarReveal', 'sidebarReveal', 'editorReveal', 'statusReveal']) {
  await page.click('#' + r);
  await sleep(300);
}
const restoredCls = await page.evaluate(() => document.getElementById('app').className);
ok('展开标签恢复全部栏', !restoredCls.includes('collapsed'), restoredCls);
ok('恢复后画布正常', await page.locator('#canvasStage svg').count() === 1);
await page.screenshot({ path: SHOTS + '13-bars-restored.png' });

/* ---------- 汇总 ---------- */
section('汇总');
ok('桌面端无控制台错误', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
ok('桌面端无未捕获异常', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

await browser.close();
console.log(`\n========== 结果：${passed} 通过 / ${failed} 失败 ==========`);
if (failed > 0) {
  console.log('失败项：\n- ' + failures.join('\n- '));
  process.exit(1);
}