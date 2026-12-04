import 'xp.css/dist/XP.css';
import './style.css';
import { store, loadMcpSettings, saveMcpSettings } from './store';
import { renderSource } from './render';
import { highlightMermaid } from './highlight';
import { getSuggestions, type Suggestion } from './complete';
import { Canvas } from './canvas';
import { TEMPLATES } from './templates';
import { detectType, TYPE_LABELS, badgeClass, type Note } from './types';
import { McpServer } from './mcp/server';
import { installWindowHandle, installPostMessage, WsTransport, type WsStatus } from './mcp/transports';

/* ================= 图标 ================= */
const I = {
  plus: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1v12M1 7h12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  search: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="6" cy="6" r="4.4" stroke="#003c74" stroke-width="2"/><path d="M9.5 9.5L13 13" stroke="#003c74" stroke-width="2" stroke-linecap="round"/></svg>',
  download: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1v8M3.5 6L7 9.5 10.5 6M1.5 12.5h11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bot: '<svg width="15" height="15" viewBox="0 0 15 15" fill="none"><rect x="2" y="4" width="11" height="8" rx="2" stroke="currentColor" stroke-width="2"/><circle cx="5.6" cy="8" r="1.2" fill="currentColor"/><circle cx="9.4" cy="8" r="1.2" fill="currentColor"/><path d="M7.5 4V1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  menu: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  undo: '<svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M4 2L1.5 4.5 4 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M1.5 4.5H8a3.5 3.5 0 010 7H5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  reset: '<svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M11.5 6.5a5 5 0 11-1.7-3.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11.8 1v2.8H9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  copy: '<svg width="13" height="13" viewBox="0 0 13 13" fill="none"><rect x="4" y="4" width="8" height="8" rx="1.5" stroke="currentColor" stroke-width="1.8"/><path d="M9 4V2.5A1.5 1.5 0 007.5 1h-5A1.5 1.5 0 001 2.5v5A1.5 1.5 0 002.5 9H4" stroke="currentColor" stroke-width="1.8"/></svg>',
  logo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="8" cy="8" r="4.4" fill="#a6caf0" stroke="#003c74" stroke-width="2"/><rect x="13" y="13" width="8.5" height="8" rx="2" fill="#316ac5" stroke="#003c74" stroke-width="2"/><path d="M11 11l3.5 3.5" stroke="#003c74" stroke-width="2.4" stroke-linecap="round"/></svg>',
  chevUp: '<svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2.5 8.5L6.5 4.5l4 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevDown: '<svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2.5 4.5l4 4 4-4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevLeft: '<svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M8.5 2.5L4.5 6.5l4 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grid: '<svg width="13" height="13" viewBox="0 0 13 13" fill="none"><rect x="1.5" y="1.5" width="4.2" height="4.2" stroke="currentColor" stroke-width="1.8"/><rect x="7.3" y="1.5" width="4.2" height="4.2" stroke="currentColor" stroke-width="1.8"/><rect x="1.5" y="7.3" width="4.2" height="4.2" stroke="currentColor" stroke-width="1.8"/><rect x="7.3" y="7.3" width="4.2" height="4.2" stroke="currentColor" stroke-width="1.8"/></svg>',
};

/* ================= 外壳 ================= */
const app = document.getElementById('app')!;
app.innerHTML = `
  <header class="topbar">
    <div class="title-bar">
      <div class="logo">
        <span class="logo-mark">${I.logo}</span>
        <span class="logo-text">图</span>
        <span class="logo-sub">GraphNote</span>
      </div>
      <div class="title-bar-controls">
        <button class="bar-toggle desktop-only" id="topbarToggle" aria-label="Minimize" title="收起顶栏"></button>
      </div>
    </div>
    <div class="toolbar-row">
      <button class="btn btn-icon mobile-only" id="menuBtn" title="笔记列表">${I.menu}</button>
      <div class="title-wrap">
        <input type="text" class="note-title-input" id="titleInput" placeholder="笔记标题…" maxlength="80" />
      </div>
      <div class="topbar-actions">
        <button class="btn btn-main" id="newBtn">${I.plus}<span class="desktop-only">新建笔记</span></button>
        <div class="menu-wrap">
          <button class="btn" id="exportBtn">${I.download}<span class="desktop-only">导出</span></button>
          <div class="menu-pop" id="exportMenu" hidden>
            <button data-act="svg">🧾 导出 SVG</button>
            <button data-act="png">🖼️ 导出 PNG</button>
            <button data-act="copy">${I.copy} 复制源码</button>
          </div>
        </div>
        <button class="btn" id="mcpBtn">${I.bot}<span class="desktop-only">AI 接入</span></button>
      </div>
    </div>
  </header>
  <div class="main" id="mainRow">
    <div class="sidebar-scrim" id="sidebarScrim"></div>
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-head">
        <div class="sidebar-group-title">📁 笔记任务</div>
        <div class="sidebar-head-row">
          <button class="btn btn-main" id="newBtn2" style="flex:1;justify-content:center">${I.plus} 新建图形笔记</button>
          <button class="btn btn-icon bar-toggle desktop-only" id="sidebarToggle" title="收起侧栏">${I.chevLeft}</button>
        </div>
        <div class="search-wrap">${I.search}<input type="text" class="search-input" id="searchInput" placeholder="搜索标题或源码…" /></div>
      </div>
      <div class="note-list" id="noteList"></div>
      <div class="sidebar-foot"><span id="noteCount">0 条笔记</span><span>本地存储</span></div>
    </aside>
    <div class="workspace" id="workspace" data-mobile-view="canvas">
      <section class="editor-pane">
        <div class="editor-head title-bar">
          <div class="title-bar-text">Mermaid 源码</div>
          <div class="title-bar-controls">
            <button class="bar-toggle desktop-only" id="editorToggle" aria-label="Minimize" title="收起代码区"></button>
          </div>
        </div>
        <div class="editor-toolbar">
          <button class="btn btn-sm tpl-btn" id="templateBtn" title="插入模板（可搜索）">${I.grid} 插入模板</button>
          <span style="flex:1"></span>
          <button class="btn btn-sm btn-main" id="renderBtn" title="Ctrl+Enter">渲染</button>
        </div>
        <div class="editor-body">
          <div class="code-wrap" id="codeWrap">
            <div class="code-gutter" id="codeGutter" aria-hidden="true"></div>
            <pre class="code-highlight" id="codeHighlight" aria-hidden="true"></pre>
            <textarea class="code-area" id="codeArea" spellcheck="false" placeholder="在此编写 Mermaid 源码…&#10;例如：&#10;flowchart TD&#10;  A[开始] --> B[结束]"></textarea>
            <div class="ac-pop" id="acPop" hidden></div>
          </div>
          <div class="error-box" id="errorBox"><strong>⚠ 语法错误</strong><span id="errorText"></span></div>
        </div>
      </section>
      <div class="splitter" id="splitter"></div>
      <section class="canvas-pane" id="canvasPane">
        <div class="canvas-stage" id="canvasStage"></div>
        <div class="canvas-toolbar">
          <div class="toolbar-group">
            <button class="tbtn" id="zoomOut" title="缩小">−</button>
            <button class="tbtn zoom-label" id="zoomLabel" title="点击恢复 100%">100%</button>
            <button class="tbtn" id="zoomIn" title="放大">＋</button>
            <button class="tbtn" id="fitBtn" title="适应画布">适应</button>
          </div>
          <div class="toolbar-group">
            <button class="tbtn" id="undoBtn" title="撤销布局调整 (Ctrl+Z)">${I.undo} 撤销</button>
            <button class="tbtn" id="resetBtn" title="清空手动布局">${I.reset} 重置布局</button>
          </div>
          <div class="menu-wrap desktop-only">
            <div class="toolbar-group">
              <button class="tbtn" id="layoutBtn" title="代码区位置">${I.grid} 布局</button>
            </div>
            <div class="menu-pop" id="layoutMenu" hidden>
              <button data-layout="left">代码在左</button>
              <button data-layout="right">代码在右</button>
              <button data-layout="top">代码在上</button>
              <button data-layout="bottom">代码在下</button>
            </div>
          </div>
        </div>
        <div class="canvas-empty" id="canvasEmpty">
          <div class="canvas-empty-card window">
            <div class="title-bar"><div class="title-bar-text">提示</div></div>
            <div class="window-body">
              <h3>画布空空如也</h3>
              <p>新建一条笔记，或在左侧编写 Mermaid 源码。支持流程图、时序图、思维导图等全部图表类型。</p>
            </div>
          </div>
        </div>
        <div class="canvas-hint" id="canvasHint">✋ 拖拽节点调整布局 · 滚轮缩放 · 空白处拖动平移</div>
        <button class="reveal-tab reveal-editor" id="editorReveal" title="展开代码区">代码</button>
      </section>
      <menu class="mobile-tabs" id="mobileTabs" role="tablist">
        <button data-view="code" role="tab" aria-selected="false">代码</button>
        <button data-view="canvas" role="tab" aria-selected="true" class="on">画布</button>
      </menu>
    </div>
  </div>
  <footer class="statusbar status-bar">
    <span class="status-item status-bar-field" id="stType"><span class="badge badge-other">未知</span></span>
    <span class="status-item status-bar-field status-hide-sm" id="stNodes">节点 0</span>
    <span class="status-item status-bar-field status-hide-sm" id="stOffsets">偏移 0</span>
    <span class="status-item status-bar-field status-hide-sm" id="stRender">—</span>
    <span class="status-spacer"></span>
    <span class="status-item status-bar-field status-mcp" id="stMcp" title="点击查看 AI 接入"><span class="dot" style="background:#e8a33d"></span>MCP 待命</span>
    <button class="btn status-toggle desktop-only" id="statusToggle" title="收起状态栏">${I.chevDown}</button>
  </footer>
  <button class="reveal-tab reveal-top" id="topbarReveal" title="展开顶栏">${I.chevDown}<span>顶栏</span></button>
  <button class="reveal-tab reveal-side" id="sidebarReveal" title="展开笔记列表">笔记列表</button>
  <button class="reveal-tab reveal-status" id="statusReveal" title="展开状态栏">${I.chevUp}<span>状态</span></button>
  <div class="toast-zone" id="toastZone"></div>
`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const titleInput = $<HTMLInputElement>('titleInput');
const codeArea = $<HTMLTextAreaElement>('codeArea');
const noteList = $('noteList');
const searchInput = $<HTMLInputElement>('searchInput');
const errorBox = $('errorBox');
const errorText = $('errorText');
const canvasEmpty = $('canvasEmpty');
const workspace = $('workspace');
const sidebar = $('sidebar');
const sidebarScrim = $('sidebarScrim');
const exportMenu = $('exportMenu');

/* ================= Toast ================= */
function toast(text: string, kind: 'info' | 'success' | 'error' = 'info', action?: { label: string; fn: () => void }, duration = 3200) {
  const zone = $('toastZone');
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  const span = document.createElement('span');
  span.textContent = text;
  el.appendChild(span);
  if (action) {
    const btn = document.createElement('button');
    btn.className = 'btn btn-sm btn-ink';
    btn.textContent = action.label;
    btn.onclick = () => { action.fn(); dismiss(); };
    el.appendChild(btn);
  }
  zone.appendChild(el);
  const dismiss = () => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 260);
  };
  setTimeout(dismiss, duration);
}

/* ================= 对话框 ================= */
let activeDialog: { close: () => void } | null = null;
function openDialog(title: string, build: (body: HTMLElement) => void): { close: () => void } {
  activeDialog?.close();
  const scrim = document.createElement('div');
  scrim.className = 'dialog-scrim';
  scrim.innerHTML = `
    <div class="dialog window" role="dialog" aria-modal="true">
      <div class="dialog-head title-bar">
        <div class="title-bar-text"><h2></h2></div>
        <div class="title-bar-controls"><button class="dialog-close" aria-label="Close" title="关闭"></button></div>
      </div>
      <div class="dialog-body window-body"></div>
    </div>`;
  scrim.querySelector('h2')!.textContent = title;
  const body = scrim.querySelector('.dialog-body') as HTMLElement;
  build(body);
  const close = () => { scrim.remove(); activeDialog = null; document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) close(); });
  scrim.querySelector('.dialog-close')!.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.appendChild(scrim);
  activeDialog = { close };
  return { close };
}

/* ================= 画布 ================= */
const canvas = new Canvas($('canvasPane'), $('canvasStage'));
let lastRenderMs = 0;
let renderToken = 0;
let renderTimer: ReturnType<typeof setTimeout> | null = null;
let lastActiveId: string | null = null;

async function renderActive(keepView: boolean) {
  const note = store.active;
  if (!note) {
    canvas.clear();
    canvasEmpty.style.display = 'grid';
    updateStatus();
    return;
  }
  canvasEmpty.style.display = 'none';
  const token = ++renderToken;
  const res = await renderSource(note.source);
  if (token !== renderToken) return;
  if (res.ok) {
    errorBox.classList.remove('show');
    errorLine = 0;
    canvas.show(res.svg, note.layout, keepView);
    lastRenderMs = res.ms;
  } else {
    errorText.textContent = res.error ?? '未知错误';
    errorBox.classList.add('show');
    errorLine = parseInt(/on line (\d+)/.exec(res.error ?? '')?.[1] ?? '0', 10);
  }
  refreshHighlight();
  updateStatus();
}

function scheduleRender() {
  if (renderTimer) clearTimeout(renderTimer);
  renderTimer = setTimeout(() => { renderTimer = null; void renderActive(true); }, 350);
}

canvas.onPersist = (layout) => {
  const n = store.active;
  if (n) store.setLayout(n.id, layout);
};
canvas.onStats = () => updateStatus();

/* ================= 状态栏 ================= */
let wsStatus: WsStatus = 'off';
function updateStatus() {
  const note = store.active;
  const t = note ? detectType(note.source) : 'unknown';
  const badge = $('stType').querySelector('.badge')!;
  badge.className = `badge ${badgeClass(t)}`;
  badge.textContent = TYPE_LABELS[t] ?? t;
  $('stNodes').textContent = `可拖拽 ${canvas.engine?.draggableCount ?? 0}`;
  const offsets = canvas.engine ? Object.values(canvas.engine.getLayout()).filter((o) => o.dx || o.dy).length : 0;
  $('stOffsets').textContent = `偏移 ${offsets}`;
  $('stRender').textContent = lastRenderMs ? `${lastRenderMs}ms` : '—';
  $('zoomLabel').textContent = `${Math.round((canvas.engine ? zoomValue() : 1) * 100)}%`;
  $('undoBtn').toggleAttribute('disabled', !canvas.canUndo);
  $('resetBtn').toggleAttribute('disabled', offsets === 0);

  const stMcp = $('stMcp');
  const dot = stMcp.querySelector('.dot') as HTMLElement;
  if (wsStatus === 'on') {
    stMcp.classList.add('on');
    dot.style.background = '#3c9a3c';
    stMcp.lastChild!.textContent = 'MCP 已接入';
  } else {
    stMcp.classList.remove('on');
    dot.style.background = wsStatus === 'connecting' ? '#316ac5' : wsStatus === 'error' ? '#d84b2a' : '#e8a33d';
    stMcp.lastChild!.textContent = wsStatus === 'connecting' ? 'MCP 连接中' : wsStatus === 'error' ? 'MCP 重连中' : 'MCP 待命';
  }
}
function zoomValue(): number {
  const m = /scale\(([\d.]+)\)/.exec($('canvasStage').style.transform);
  return m ? parseFloat(m[1]) : 1;
}

/* ================= 笔记列表 ================= */
function renderNoteList() {
  const q = searchInput.value;
  const notes = store.search(q);
  noteList.innerHTML = '';
  for (const n of notes) {
    const card = document.createElement('div');
    card.className = 'note-card' + (n.id === store.activeId ? ' active' : '');
    card.dataset.id = n.id;

    const title = document.createElement('div');
    title.className = 'note-card-title';
    title.textContent = n.title;
    card.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'note-card-meta';
    const t = detectType(n.source);
    const badge = document.createElement('span');
    badge.className = `badge ${badgeClass(t)}`;
    badge.textContent = TYPE_LABELS[t] ?? t;
    meta.appendChild(badge);
    const date = document.createElement('span');
    date.textContent = new Date(n.updatedAt).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
    meta.appendChild(date);
    const offCount = Object.values(n.layout).filter((o) => o.dx || o.dy).length;
    if (offCount > 0) {
      const off = document.createElement('span');
      off.textContent = `✋${offCount}`;
      meta.appendChild(off);
    }
    card.appendChild(meta);

    const del = document.createElement('button');
    del.className = 'note-card-del';
    del.title = '删除笔记';
    del.textContent = '✕';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteNote(n);
    });
    card.appendChild(del);

    card.addEventListener('click', () => {
      store.setActive(n.id);
      closeSidebar();
    });
    noteList.appendChild(card);
  }
  $('noteCount').textContent = `${store.notes.length} 条笔记`;
}

function deleteNote(n: Note) {
  const removed = store.delete(n.id);
  if (!removed) return;
  toast(`已删除「${removed.title}」`, 'error', { label: '撤销', fn: () => store.restore(removed) }, 6000);
}

/* =================  store → UI 同步 ================= */
function syncFromStore() {
  renderNoteList();
  const note = store.active;
  if (document.activeElement !== titleInput) {
    titleInput.value = note?.title ?? '';
  }
  titleInput.disabled = !note;

  if (store.activeId !== lastActiveId) {
    lastActiveId = store.activeId;
    if (document.activeElement !== codeArea) codeArea.value = note?.source ?? '';
    refreshHighlight();
    void renderActive(false);
    return;
  }
  if (!note) { void renderActive(false); return; }
  if (document.activeElement !== codeArea && codeArea.value !== note.source) {
    codeArea.value = note.source;
    refreshHighlight();
    void renderActive(false);
    return;
  }
  // 外部（MCP）修改布局时同步画布
  if (canvas.engine && JSON.stringify(canvas.engine.getLayout()) !== JSON.stringify(note.layout)) {
    canvas.applyLayout(note.layout);
  }
}
store.subscribe(syncFromStore);

/* ================= 编辑器 ================= */
codeArea.addEventListener('input', () => {
  const n = store.active;
  if (!n) return;
  store.update(n.id, { source: codeArea.value });
  scheduleRender();
});
codeArea.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const s = codeArea.selectionStart;
    codeArea.setRangeText('  ', s, codeArea.selectionEnd, 'end');
    codeArea.dispatchEvent(new Event('input'));
    return;
  }
  if (acOpen) {
    if (e.key === 'ArrowDown') { e.preventDefault(); acSel = (acSel + 1) % acItems.length; acMarkSel(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); acSel = (acSel - 1 + acItems.length) % acItems.length; acMarkSel(); return; }
    if (e.key === 'Enter') { e.preventDefault(); acAccept(acSel); return; }
    if (e.key === 'Escape') { e.preventDefault(); acHide(); return; }
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    acHide();
    if (renderTimer) { clearTimeout(renderTimer); renderTimer = null; }
    void renderActive(true);
  }
});

/* ================= 语法高亮（透明 textarea + 背后高亮层） ================= */
const codeWrap = $('codeWrap');
const codeHighlight = $('codeHighlight');
const codeGutter = $('codeGutter');
let errorLine = 0;
function syncHighlightScroll() {
  codeHighlight.scrollTop = codeArea.scrollTop;
  codeHighlight.scrollLeft = codeArea.scrollLeft;
  codeGutter.scrollTop = codeArea.scrollTop;
}
function syncHighlightBox() {
  // 让高亮层与 textarea 的内容盒完全重合（扣除滚动条占位）
  codeHighlight.style.right = `${codeArea.offsetWidth - codeArea.clientWidth}px`;
  codeHighlight.style.bottom = `${codeArea.offsetHeight - codeArea.clientHeight}px`;
}
function refreshHighlight() {
  codeHighlight.innerHTML = highlightMermaid(codeArea.value, errorLine);
  const lineCount = codeArea.value.split('\n').length;
  let gutterHtml = '';
  for (let i = 1; i <= lineCount; i++) {
    gutterHtml += `<div class="gl${errorLine === i ? ' gl-err' : ''}">${i}</div>`;
  }
  codeGutter.innerHTML = gutterHtml;
  codeWrap.style.setProperty('--gutter-w', `calc(${Math.max(2, String(lineCount).length)}ch + 18px)`);
  syncHighlightBox();
  syncHighlightScroll();
}
codeArea.addEventListener('scroll', syncHighlightScroll);
codeArea.addEventListener('input', refreshHighlight);
// 中文输入法组合期间显示原文，避免透明字色吞掉候选串
codeArea.addEventListener('compositionstart', () => codeWrap.classList.add('composing'));
codeArea.addEventListener('compositionend', () => {
  codeWrap.classList.remove('composing');
  refreshHighlight();
});
new ResizeObserver(() => { syncHighlightBox(); syncHighlightScroll(); }).observe(codeArea);

/* ================= 补全（语法关键词 + 源码变量） ================= */
const acPop = $('acPop');
let acItems: Suggestion[] = [];
let acStart = 0;
let acSel = 0;
let acOpen = false;
const measureCtx = document.createElement('canvas').getContext('2d')!;

function acHide() {
  acOpen = false;
  acPop.hidden = true;
}

function acMarkSel() {
  Array.from(acPop.children).forEach((c, i) => c.classList.toggle('sel', i === acSel));
}

function acAccept(idx: number) {
  const item = acItems[idx];
  if (!item) return;
  codeArea.setRangeText(item.label, acStart, codeArea.selectionStart, 'end');
  codeArea.dispatchEvent(new Event('input'));
  acHide();
}

function acRenderList() {
  acPop.innerHTML = '';
  acItems.forEach((s, i) => {
    const btn = document.createElement('button');
    btn.className = 'ac-item' + (i === acSel ? ' sel' : '');
    const kind = document.createElement('span');
    kind.className = `ac-kind${s.kind === 'var' ? ' ac-var' : ''}`;
    kind.textContent = s.kind === 'kw' ? '语法' : '变量';
    const label = document.createElement('span');
    label.className = 'ac-label';
    label.textContent = s.label;
    btn.append(kind, label);
    if (s.detail) {
      const d = document.createElement('span');
      d.className = 'ac-detail';
      d.textContent = s.detail;
      btn.appendChild(d);
    }
    btn.addEventListener('pointerdown', (e) => e.preventDefault());
    btn.addEventListener('click', () => acAccept(i));
    btn.addEventListener('pointerenter', () => { acSel = i; acMarkSel(); });
    acPop.appendChild(btn);
  });
}

function acUpdate() {
  if (codeWrap.classList.contains('composing')) return acHide();
  if (codeArea.selectionStart !== codeArea.selectionEnd) return acHide();
  const res = getSuggestions(codeArea.value, codeArea.selectionStart);
  if (!res) return acHide();
  acItems = res.items;
  acStart = res.start;
  acSel = 0;
  acOpen = true;
  acRenderList();
  acPop.hidden = false;
  const cs = getComputedStyle(codeArea);
  measureCtx.font = cs.font;
  const charW = measureCtx.measureText('M').width;
  const lh = parseFloat(cs.lineHeight);
  const before = codeArea.value.slice(0, codeArea.selectionStart);
  const line = (before.match(/\n/g) ?? []).length;
  const col = before.length - before.lastIndexOf('\n') - 1;
  const x = parseFloat(cs.paddingLeft) + col * charW - codeArea.scrollLeft;
  const y = parseFloat(cs.paddingTop) + (line + 1) * lh - codeArea.scrollTop;
  const w = acPop.offsetWidth;
  const h = acPop.offsetHeight;
  acPop.style.left = `${Math.max(4, Math.min(x, codeWrap.clientWidth - w - 4))}px`;
  let top = y + 4;
  if (top + h > codeWrap.clientHeight - 4) top = y - lh - h - 4;
  acPop.style.top = `${Math.max(4, top)}px`;
}

codeArea.addEventListener('input', acUpdate);
// 输入时 textarea 会自动滚动对齐光标，弹窗应跟随重定位而非关闭
codeArea.addEventListener('scroll', () => { if (acOpen) acUpdate(); });
codeArea.addEventListener('blur', acHide);
codeArea.addEventListener('compositionstart', acHide);
codeArea.addEventListener('compositionend', acUpdate);

let titleTimer: ReturnType<typeof setTimeout> | null = null;
titleInput.addEventListener('input', () => {
  const n = store.active;
  if (!n) return;
  if (titleTimer) clearTimeout(titleTimer);
  titleTimer = setTimeout(() => store.update(n.id, { title: titleInput.value || '未命名笔记' }), 300);
});
titleInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') titleInput.blur(); });

/* ================= 模板选择器（可搜索：中文 / English / 类型 / 描述） ================= */
function buildTemplatePicker(body: HTMLElement, mode: 'insert' | 'create') {
  body.innerHTML = `
    <div class="tpl-picker">
      <div class="tpl-search-wrap">${I.search}<input type="text" class="tpl-search" id="tplSearch" placeholder="搜索模板：中文 / English / 类型…" autocomplete="off" /></div>
      <div class="tpl-meta"><span id="tplCount"></span><span class="tpl-keys">↑↓ 选择 · Enter 确认 · Esc 关闭</span></div>
      <div class="template-grid" id="tplGrid"></div>
      <div class="tpl-empty" id="tplEmpty" hidden>没有匹配的模板，换个关键词试试 🔍</div>
    </div>`;
  const input = body.querySelector('#tplSearch') as HTMLInputElement;
  const grid = body.querySelector('#tplGrid') as HTMLElement;
  const empty = body.querySelector('#tplEmpty') as HTMLElement;
  const count = body.querySelector('#tplCount') as HTMLElement;

  const entries: Array<{ key: string; card: HTMLButtonElement; apply: () => void }> = [];
  const addCard = (key: string, card: HTMLButtonElement, apply: () => void) => {
    card.addEventListener('click', apply);
    card.addEventListener('pointerenter', () => {
      const vis = entries.filter((e) => !e.card.hidden);
      const i = vis.findIndex((e) => e.card === card);
      if (i >= 0) { sel = i; updateSel(); }
    });
    grid.appendChild(card);
    entries.push({ key: key.toLowerCase(), card, apply });
  };

  if (mode === 'create') {
    const blank = document.createElement('button');
    blank.className = 'template-card';
    blank.innerHTML = `<span class="t-icon" style="background:var(--face)">✎</span><span class="t-name">空白笔记</span><span class="t-en">Blank</span><span class="t-desc">从零开始编写</span>`;
    addCard('空白笔记 blank empty 从零开始', blank, () => {
      store.create('未命名笔记', 'flowchart TD\n  A[开始] --> B[结束]');
      activeDialog?.close();
      toast('已创建空白笔记', 'success');
    });
  }
  for (const t of TEMPLATES) {
    const card = document.createElement('button');
    card.className = 'template-card';
    card.dataset.type = t.type;
    const icon = document.createElement('span');
    icon.className = 't-icon';
    icon.style.background = t.color;
    icon.textContent = t.icon;
    const name = document.createElement('span');
    name.className = 't-name';
    name.textContent = t.name;
    const en = document.createElement('span');
    en.className = 't-en';
    en.textContent = t.en;
    const desc = document.createElement('span');
    desc.className = 't-desc';
    desc.textContent = t.desc;
    card.append(icon, name, en, desc);
    addCard(`${t.name} ${t.en} ${t.type} ${t.desc}`, card, () => {
      if (mode === 'create') {
        store.create(`${t.name}笔记`, t.source);
        activeDialog?.close();
        toast(`已创建「${t.name}」`, 'success');
        return;
      }
      const n = store.active;
      if (!n) {
        store.create(`${t.name}笔记`, t.source);
      } else {
        store.update(n.id, { source: t.source });
        codeArea.value = t.source;
        refreshHighlight();
        void renderActive(false);
      }
      activeDialog?.close();
      toast(`已插入「${t.name}」模板`, 'success');
    });
  }

  let sel = 0;
  const visible = () => entries.filter((e) => !e.card.hidden);
  function updateSel() {
    for (const e of entries) e.card.classList.remove('sel');
    const vis = visible();
    if (vis[sel]) {
      vis[sel].card.classList.add('sel');
      vis[sel].card.scrollIntoView({ block: 'nearest' });
    }
  }
  function applyFilter() {
    const q = input.value.trim().toLowerCase();
    let n = 0;
    for (const e of entries) {
      const show = !q || e.key.includes(q);
      e.card.hidden = !show;
      if (show) n++;
    }
    count.textContent = `${n} 个模板`;
    empty.hidden = n > 0;
    sel = 0;
    updateSel();
  }
  input.addEventListener('input', applyFilter);
  input.addEventListener('keydown', (e) => {
    const vis = visible();
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(vis.length - 1, sel + 1); updateSel(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); updateSel(); }
    else if (e.key === 'Enter') { e.preventDefault(); vis[sel]?.apply(); }
  });
  applyFilter();
  setTimeout(() => input.focus(), 30);
}

$('templateBtn').addEventListener('click', () => {
  openDialog('插入模板', (body) => buildTemplatePicker(body, 'insert'));
});

$('renderBtn').addEventListener('click', () => {
  if (renderTimer) { clearTimeout(renderTimer); renderTimer = null; }
  void renderActive(true);
});

/* ================= 新建笔记对话框 ================= */
function openTemplateDialog() {
  openDialog('选择图表类型', (body) => buildTemplatePicker(body, 'create'));
}
$('newBtn').addEventListener('click', openTemplateDialog);
$('newBtn2').addEventListener('click', () => { closeSidebar(); openTemplateDialog(); });

/* ================= 导出 ================= */
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function safeName(): string {
  return (store.active?.title ?? 'graphnote').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) || 'graphnote';
}
$('exportBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  exportMenu.hidden = !exportMenu.hidden;
});
document.addEventListener('click', () => { exportMenu.hidden = true; });
exportMenu.addEventListener('click', async (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn) return;
  exportMenu.hidden = true;
  const act = btn.dataset.act;
  const note = store.active;
  if (!note) { toast('没有可导出的笔记', 'error'); return; }
  if (act === 'svg') {
    const svg = canvas.exportSVG();
    if (!svg) { toast('画布尚未渲染成功', 'error'); return; }
    download(new Blob([svg], { type: 'image/svg+xml' }), `${safeName()}.svg`);
    toast('SVG 已导出', 'success');
  } else if (act === 'png') {
    try {
      const blob = await canvas.exportPNG(2);
      if (!blob) { toast('画布尚未渲染成功', 'error'); return; }
      download(blob, `${safeName()}.png`);
      toast('PNG 已导出（2x）', 'success');
    } catch {
      toast('PNG 导出失败', 'error');
    }
  } else if (act === 'copy') {
    try {
      await navigator.clipboard.writeText(note.source);
      toast('源码已复制', 'success');
    } catch {
      toast('复制失败，请手动选择复制', 'error');
    }
  }
});

/* ================= 画布工具栏 ================= */
$('zoomIn').addEventListener('click', () => canvas.zoomBy(1.25));
$('zoomOut').addEventListener('click', () => canvas.zoomBy(1 / 1.25));
$('zoomLabel').addEventListener('click', () => canvas.setZoom100());
$('fitBtn').addEventListener('click', () => canvas.fit());
$('undoBtn').addEventListener('click', () => {
  if (canvas.undo()) toast('已撤销布局调整', 'info', undefined, 1600);
});
$('resetBtn').addEventListener('click', () => {
  canvas.resetLayout();
  toast('已恢复自动布局', 'success', undefined, 2000);
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    const tag = (document.activeElement?.tagName ?? '').toLowerCase();
    if (tag === 'textarea' || tag === 'input') return;
    e.preventDefault();
    canvas.undo();
  }
});

/* ================= 代码区布局（四向）+ 分隔条 ================= */
type LayoutMode = 'left' | 'right' | 'top' | 'bottom';
const LAYOUT_STORAGE_KEY = 'graphnote.layout';
const LAYOUT_MODES: LayoutMode[] = ['left', 'right', 'top', 'bottom'];
const layoutState: { mode: LayoutMode; w: number; h: number } = { mode: 'left', w: 400, h: 260 };
try {
  const saved = JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY) ?? '{}');
  if (LAYOUT_MODES.includes(saved.mode)) layoutState.mode = saved.mode;
  if (Number.isFinite(saved.w)) layoutState.w = saved.w;
  if (Number.isFinite(saved.h)) layoutState.h = saved.h;
} catch { /* ignore */ }

const layoutMenu = $('layoutMenu');
function saveLayout() {
  localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layoutState));
}
function applyLayout(refit: boolean) {
  workspace.dataset.layout = layoutState.mode;
  workspace.style.setProperty('--editor-w', `${layoutState.w}px`);
  workspace.style.setProperty('--editor-h', `${layoutState.h}px`);
  for (const b of Array.from(layoutMenu.children)) {
    b.setAttribute('aria-checked', (b as HTMLElement).dataset.layout === layoutState.mode ? 'true' : 'false');
  }
  saveLayout();
  if (refit) setTimeout(() => canvas.fit(), 260);
}

$('layoutBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  layoutMenu.hidden = !layoutMenu.hidden;
});
document.addEventListener('click', () => { layoutMenu.hidden = true; });
layoutMenu.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn) return;
  const mode = btn.dataset.layout as LayoutMode;
  if (!LAYOUT_MODES.includes(mode)) return;
  layoutMenu.hidden = true;
  layoutState.mode = mode;
  applyLayout(true);
});

const splitter = $('splitter');
splitter.addEventListener('pointerdown', (e) => {
  splitter.setPointerCapture(e.pointerId);
  splitter.classList.add('dragging');
  const move = (ev: PointerEvent) => {
    const rect = workspace.getBoundingClientRect();
    if (layoutState.mode === 'left' || layoutState.mode === 'right') {
      const raw = layoutState.mode === 'left' ? ev.clientX - rect.left : rect.right - ev.clientX;
      layoutState.w = Math.min(Math.min(680, rect.width - 240), Math.max(240, raw));
      workspace.style.setProperty('--editor-w', `${layoutState.w}px`);
    } else {
      const raw = layoutState.mode === 'top' ? ev.clientY - rect.top : rect.bottom - ev.clientY;
      layoutState.h = Math.min(Math.min(520, rect.height - 160), Math.max(160, raw));
      workspace.style.setProperty('--editor-h', `${layoutState.h}px`);
    }
  };
  const up = () => {
    splitter.classList.remove('dragging');
    saveLayout();
    splitter.removeEventListener('pointermove', move);
    splitter.removeEventListener('pointerup', up);
  };
  splitter.addEventListener('pointermove', move);
  splitter.addEventListener('pointerup', up);
});

applyLayout(false);

/* ================= 栏折叠（顶栏 / 侧栏 / 代码区 / 状态栏） ================= */
type BarKey = 'topbar' | 'sidebar' | 'editor' | 'statusbar';
const BARS_STORAGE_KEY = 'graphnote.bars';
const barState: Record<BarKey, boolean> = { topbar: false, sidebar: false, editor: false, statusbar: false };
try {
  const saved = JSON.parse(localStorage.getItem(BARS_STORAGE_KEY) ?? '{}');
  for (const k of Object.keys(barState) as BarKey[]) if (typeof saved[k] === 'boolean') barState[k] = saved[k];
} catch { /* ignore */ }

function applyBars(refit: boolean) {
  for (const k of Object.keys(barState) as BarKey[]) app.classList.toggle(`${k}-collapsed`, barState[k]);
  localStorage.setItem(BARS_STORAGE_KEY, JSON.stringify(barState));
  if (refit) setTimeout(() => canvas.fit(), 260);
}
function toggleBar(k: BarKey) {
  barState[k] = !barState[k];
  applyBars(true);
}
$('topbarToggle').addEventListener('click', () => toggleBar('topbar'));
$('topbarReveal').addEventListener('click', () => toggleBar('topbar'));
$('sidebarToggle').addEventListener('click', () => toggleBar('sidebar'));
$('sidebarReveal').addEventListener('click', () => toggleBar('sidebar'));
$('editorToggle').addEventListener('click', () => toggleBar('editor'));
$('editorReveal').addEventListener('click', () => toggleBar('editor'));
$('statusToggle').addEventListener('click', () => toggleBar('statusbar'));
$('statusReveal').addEventListener('click', () => toggleBar('statusbar'));
applyBars(false);

/* ================= 移动端 ================= */
function closeSidebar() {
  sidebar.classList.remove('open');
  sidebarScrim.classList.remove('show');
}
$('menuBtn').addEventListener('click', () => {
  sidebar.classList.toggle('open');
  sidebarScrim.classList.toggle('show', sidebar.classList.contains('open'));
});
sidebarScrim.addEventListener('click', closeSidebar);
$('mobileTabs').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  if (!btn) return;
  workspace.dataset.mobileView = btn.dataset.view;
  for (const b of Array.from($('mobileTabs').children)) {
    b.classList.toggle('on', b === btn);
    b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
  }
  if (btn.dataset.view === 'canvas') setTimeout(() => canvas.fit(), 30);
});

/* ================= MCP ================= */
const mcpServer = new McpServer({
  applyLiveLayout(noteId, layout) {
    if (store.activeId === noteId && canvas.engine) canvas.applyLayout(layout);
  },
  exportLiveSvg(noteId) {
    return store.activeId === noteId ? canvas.exportSVG() : null;
  },
});
installWindowHandle(mcpServer);
installPostMessage(mcpServer);
const wsTransport = new WsTransport(mcpServer);

let mcpSettings = loadMcpSettings();
const urlRelay = new URLSearchParams(location.search).get('relay');
if (urlRelay) {
  mcpSettings = { relayUrl: urlRelay, autoConnect: true };
}

wsTransport.onStatus = (s, detail) => {
  const prev = wsStatus;
  wsStatus = s;
  updateStatus();
  if (s === 'on' && prev !== 'on') toast('AI 已通过 MCP 接入', 'success');
  if (s === 'error' && prev === 'on') toast(`MCP 连接断开${detail ? `：${detail}` : ''}，自动重连中`, 'error');
  refreshMcpDialog();
};

let mcpDialogBody: HTMLElement | null = null;
function refreshMcpDialog() {
  if (!mcpDialogBody || !document.body.contains(mcpDialogBody)) { mcpDialogBody = null; return; }
  const badge = mcpDialogBody.querySelector('#mcpWsBadge') as HTMLElement | null;
  if (badge) {
    const map: Record<WsStatus, [string, string]> = {
      off: ['badge-warn', '未连接'],
      connecting: ['badge-warn', '连接中…'],
      on: ['badge-ok', '已连接'],
      error: ['badge-err', '重连中'],
    };
    const [cls, text] = map[wsStatus];
    badge.className = `badge ${cls}`;
    badge.textContent = text;
  }
  const btn = mcpDialogBody.querySelector('#mcpConnectBtn') as HTMLButtonElement | null;
  if (btn) btn.textContent = wsStatus === 'on' || wsStatus === 'connecting' ? '断开' : '连接';
}

function openMcpDialog() {
  openDialog('AI 接入 · MCP', (body) => {
    mcpDialogBody = body;
    body.innerHTML = `
      <div class="mcp-section">
        <h3>🔌 传输状态</h3>
        <div class="mcp-row" style="gap:8px">
          <span class="badge badge-ok">window 句柄就绪</span>
          <span class="badge badge-ok">postMessage 就绪</span>
          <span class="badge badge-warn" id="mcpWsBadge">未连接</span>
        </div>
        <p style="margin-top:8px">MCP 服务完全运行在本页面（headless），无需后端。三种接入方式任选其一。</p>
      </div>
      <div class="mcp-section">
        <h3>① WebSocket 桥接（推荐：Claude / Cursor / Cline）</h3>
        <p>1. 在项目目录启动桥接器（stdio ↔ WebSocket 转发）：</p>
        <div class="code-block" id="bridgeCmd">node bridge/mcp-bridge.mjs --port 8790<button class="btn btn-sm btn-main copy-btn">复制</button></div>
        <p style="margin-top:8px">2. AI 客户端的 MCP 配置（stdio）：</p>
        <div class="code-block" id="claudeCfg">{
  "mcpServers": {
    "graphnote": {
      "command": "node",
      "args": ["&lt;项目路径&gt;/bridge/mcp-bridge.mjs", "--port", "8790"]
    }
  }
}<button class="btn btn-sm btn-main copy-btn">复制</button></div>
        <p style="margin-top:8px">3. 下方填入桥接地址并连接：</p>
        <div class="mcp-row">
          <input type="text" class="input" id="mcpUrl" />
          <button class="btn btn-main" id="mcpConnectBtn">连接</button>
        </div>
        <div class="mcp-check">
          <input type="checkbox" id="mcpAuto" />
          <label for="mcpAuto">打开页面时自动连接</label>
        </div>
      </div>
      <div class="mcp-section">
        <h3>② 页面内 headless 调用（自动化 / 测试）</h3>
        <div class="code-block" id="headlessSnippet">await window.graphNoteMCP.handle({
  jsonrpc: '2.0', id: 1, method: 'tools/call',
  params: { name: 'create_note', arguments: {
    title: 'AI 绘图', source: 'flowchart TD\\nA[开始]-->B[结束]'
  } }
})<button class="btn btn-sm btn-main copy-btn">复制</button></div>
      </div>
      <div class="mcp-section">
        <h3>③ postMessage（iframe /  opener 宿主）</h3>
        <p>向本窗口发送 <code>{__graphNoteMCP:true, message:{JSON-RPC}}</code>，响应经同通道返回。</p>
      </div>
      <div class="mcp-section">
        <h3>🧰 可用工具（${mcpServer.toolNames.length}）</h3>
        <div class="tool-list" id="toolList"></div>
      </div>
    `;
    const urlInput = body.querySelector('#mcpUrl') as HTMLInputElement;
    urlInput.value = mcpSettings.relayUrl;
    const auto = body.querySelector('#mcpAuto') as HTMLInputElement;
    auto.checked = mcpSettings.autoConnect;
    auto.onchange = () => {
      mcpSettings.autoConnect = auto.checked;
      saveMcpSettings(mcpSettings);
    };
    const connectBtn = body.querySelector('#mcpConnectBtn') as HTMLButtonElement;
    connectBtn.onclick = () => {
      if (wsStatus === 'on' || wsStatus === 'connecting') {
        wsTransport.disconnect();
      } else {
        mcpSettings.relayUrl = urlInput.value.trim() || 'ws://127.0.0.1:8790';
        saveMcpSettings(mcpSettings);
        wsTransport.connect(mcpSettings.relayUrl);
      }
      refreshMcpDialog();
    };
    const toolList = body.querySelector('#toolList') as HTMLElement;
    const descs: Record<string, string> = {
      list_notes: '列出全部笔记',
      create_note: '新建笔记（校验语法）',
      get_note: '读取源码与布局',
      update_note: '更新标题 / 源码 / 布局',
      delete_note: '删除笔记',
      render_diagram: '试渲染验证语法',
      set_layout: '设置节点布局偏移',
      reset_layout: '恢复自动排版',
      export_svg: '导出当前 SVG',
      get_app_state: '应用状态',
    };
    for (const name of mcpServer.toolNames) {
      const item = document.createElement('div');
      item.className = 'tool-item';
      const code = document.createElement('code');
      code.textContent = name;
      const span = document.createElement('span');
      span.textContent = descs[name] ?? '';
      item.append(code, span);
      toolList.appendChild(item);
    }
    body.querySelectorAll('.code-block').forEach((block) => {
      const btn = block.querySelector('.copy-btn') as HTMLButtonElement;
      btn.onclick = async (e) => {
        e.stopPropagation();
        const text = block.childNodes[0].textContent ?? '';
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = '已复制 ✓';
          setTimeout(() => { btn.textContent = '复制'; }, 1500);
        } catch { toast('复制失败', 'error'); }
      };
    });
    refreshMcpDialog();
  });
}
$('mcpBtn').addEventListener('click', openMcpDialog);
$('stMcp').addEventListener('click', openMcpDialog);

/* ================= 搜索 ================= */
searchInput.addEventListener('input', renderNoteList);

/* ================= 调试 / 测试句柄 ================= */
declare global {
  interface Window {
    __graphNote?: {
      store: typeof store;
      canvas: Canvas;
      mcp: McpServer;
      ws: WsTransport;
      renderActive: (keepView: boolean) => Promise<void>;
      templates: typeof TEMPLATES;
    };
  }
}
window.__graphNote = { store, canvas, mcp: mcpServer, ws: wsTransport, renderActive, templates: TEMPLATES };

/* ================= 启动 ================= */
renderNoteList();
const initial = store.active;
titleInput.value = initial?.title ?? '';
titleInput.disabled = !initial;
codeArea.value = initial?.source ?? '';
refreshHighlight();
lastActiveId = store.activeId;
void renderActive(false);
if (mcpSettings.autoConnect && mcpSettings.relayUrl) {
  wsTransport.connect(mcpSettings.relayUrl);
}
setTimeout(() => { $('canvasHint').style.opacity = '0.85'; }, 100);