import type { LayoutMap } from './types';

/* ============================================================
   手动布局引擎：
   - 流程图 / 类图 / 状态图 / 思维导图：节点拖拽 + 连线实时重路由
   - 子图（cluster）整体拖拽，成员节点跟随
   - 时序图：参与者横向拖拽，生命线 / 消息端点跟随
   - 偏移以「相对自动布局的增量」持久化，源码变更后仍尽量保留
   ============================================================ */

interface Rect { cx: number; cy: number; hw: number; hh: number }

interface Item {
  key: string;
  el: SVGGElement;
  kind: 'node' | 'cluster';
  baseX: number;
  baseY: number;
  rect: Rect;            // 绝对坐标（未加偏移）
  offX: number;          // 生效偏移（含所属 cluster）
  offY: number;
  members: Item[];       // cluster 成员
  labels: SVGTextElement[]; // 节点外部标签（如 sankey），随节点平移
}

interface Edge {
  path: SVGPathElement;
  src: Item | null;
  dst: Item | null;
  label: SVGGElement | null;
  originalD: string;
  labelBaseX: number;
  labelBaseY: number;
}

interface Actor {
  key: string;
  centerX: number;
  dx: number;
  rects: SVGRectElement[];
  texts: SVGTextElement[];
  lifelines: SVGLineElement[];
  messages: Array<{ el: SVGLineElement | SVGPathElement; end: 1 | 2 }>;
  msgTexts: Array<{ el: SVGTextElement; share: number }>;
}

function translateOf(el: SVGGraphicsElement): { x: number; y: number } {
  const t = el.transform?.baseVal?.consolidate();
  return t ? { x: t.matrix.e, y: t.matrix.f } : { x: 0, y: 0 };
}

function setTranslate(el: SVGGraphicsElement, x: number, y: number) {
  el.setAttribute('transform', `translate(${x},${y})`);
}

function keyOf(id: string): string {
  if (!id) return '';
  // mermaid 会把 render(id) 的前缀嵌入节点 id，需剥离以保证跨渲染稳定
  let k = id.replace(/^gn-render-\d+-/, '');
  k = k.replace(/^(flowchart|classId|class|state|entity|mindmap|node)-/, '');
  k = k.replace(/-\d+$/, '');
  return k || id;
}

function boundaryPoint(r: Rect, toward: { x: number; y: number }): { x: number; y: number } {
  const dx = toward.x - r.cx;
  const dy = toward.y - r.cy;
  if (dx === 0 && dy === 0) return { x: r.cx, y: r.cy };
  const sx = dx !== 0 ? (r.hw + 2) / Math.abs(dx) : Infinity;
  const sy = dy !== 0 ? (r.hh + 2) / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy, 1);
  return { x: r.cx + dx * s, y: r.cy + dy * s };
}

function distToRect(r: Rect, p: { x: number; y: number }): number {
  const dx = Math.max(Math.abs(p.x - r.cx) - r.hw, 0);
  const dy = Math.max(Math.abs(p.y - r.cy) - r.hh, 0);
  return Math.hypot(dx, dy);
}

export class LayoutEngine {
  private svg: SVGSVGElement;
  private items: Item[] = [];
  private edges: Edge[] = [];
  private actors: Actor[] = [];
  private layout: LayoutMap;
  private dragItem: Item | null = null;
  private dragActor: Actor | null = null;
  private dragStart = { x: 0, y: 0 };
  private dragBase = { x: 0, y: 0 };
  private moved = false;
  onChange: ((layout: LayoutMap) => void) | null = null;
  onCommit: (() => void) | null = null;

  constructor(svg: SVGSVGElement, layout: LayoutMap) {
    this.svg = svg;
    this.layout = { ...layout };
    this.parse();
    this.applyAll();
  }

  get draggableCount(): number {
    return this.items.length + this.actors.length;
  }

  get hasOffsets(): boolean {
    return Object.values(this.layout).some((o) => o.dx !== 0 || o.dy !== 0);
  }

  getLayout(): LayoutMap {
    return JSON.parse(JSON.stringify(this.layout));
  }

  /* ---------- 解析 ---------- */

  private parse() {
    const svg = this.svg;
    const nodeEls = Array.from(svg.querySelectorAll<SVGGElement>('g.node, g.mindmap-node'));
    const clusterEls = Array.from(svg.querySelectorAll<SVGGElement>('g.cluster'));

    const makeItem = (el: SVGGElement, kind: 'node' | 'cluster', keyOverride?: string): Item | null => {
      let bb: DOMRect;
      try { bb = el.getBBox(); } catch { return null; }
      if (bb.width === 0 && bb.height === 0) return null;
      const t = translateOf(el);
      // 中心统一换算到 SVG 根用户空间：C4 等图型节点位于带平移的祖先 g 内，
      // 仅读自身 transform 会漏掉祖先偏移，导致连线端点匹配失败
      let cx = t.x + bb.x + bb.width / 2;
      let cy = t.y + bb.y + bb.height / 2;
      try {
        const sm = this.svg.getScreenCTM();
        const em = el.getScreenCTM();
        if (sm && em) {
          const c = new DOMPoint(bb.x + bb.width / 2, bb.y + bb.height / 2).matrixTransform(sm.inverse().multiply(em));
          cx = c.x; cy = c.y;
        }
      } catch { /* 保留自身 transform 估算 */ }
      const key = kind === 'cluster'
        ? `cluster:${(el.id || `${cx}:${cy}`).replace(/^gn-render-\d+-/, '')}`
        : (keyOverride ?? keyOf(el.id));
      if (!key) return null;
      return {
        key, el, kind,
        baseX: t.x, baseY: t.y,
        rect: { cx, cy, hw: bb.width / 2, hh: bb.height / 2 },
        offX: 0, offY: 0, members: [], labels: [],
      };
    };

    this.items = nodeEls.map((el) => makeItem(el, 'node')).filter((i): i is Item => !!i);
    // eventmodeling 的 em-box 无 id，用序号 + 标签文本构造稳定键
    const emEls = Array.from(svg.querySelectorAll<SVGGElement>('g.em-box'));
    emEls.forEach((el, i) => {
      const it = makeItem(el, 'node', `em:${i}:${(el.textContent ?? '').trim().slice(0, 48)}`);
      if (it) this.items.push(it);
    });
    const clusters = clusterEls.map((el) => makeItem(el, 'cluster')).filter((i): i is Item => !!i);

    // cluster 成员判定：节点基准中心落在 cluster 基准矩形内
    for (const c of clusters) {
      for (const n of this.items) {
        if (
          n.rect.cx >= c.rect.cx - c.rect.hw && n.rect.cx <= c.rect.cx + c.rect.hw &&
          n.rect.cy >= c.rect.cy - c.rect.hh && n.rect.cy <= c.rect.cy + c.rect.hh
        ) {
          c.members.push(n);
        }
      }
      this.items.push(c);
    }

    for (const it of this.items) it.el.classList.add('gn-draggable');

    this.parseEdges();
    this.parseActors();
    this.parseExternalLabels();
  }

  // sankey 等图型的节点标签独立于节点 g（g.node-labels），按就近绑定到节点，拖拽时随节点平移
  private parseExternalLabels() {
    const labelGroup = this.svg.querySelector('g.node-labels');
    if (!labelGroup) return;
    const nodes = this.items.filter((i) => i.kind === 'node');
    for (const tx of Array.from(labelGroup.querySelectorAll<SVGTextElement>('text'))) {
      const x = parseFloat(tx.getAttribute('x') ?? '0');
      const y = parseFloat(tx.getAttribute('y') ?? '0');
      let best: Item | null = null;
      let bestD = Infinity;
      for (const n of nodes) {
        const d = distToRect(n.rect, { x, y });
        if (d < bestD) { bestD = d; best = n; }
      }
      if (best) best.labels.push(tx);
    }
  }

  private parseEdges() {
    const paths = Array.from(this.svg.querySelectorAll<SVGPathElement>('path')).filter((p) => {
      if (p.closest('.gn-draggable')) return false;
      const cls = p.getAttribute('class') ?? '';
      return !!(p.getAttribute('marker-end') || p.getAttribute('marker-start') ||
        /edge|link|relation|transition/.test(cls) || p.closest('g.link'));
    });

    const labels = Array.from(this.svg.querySelectorAll<SVGGElement>('g.edgeLabel'));
    const labelInfo = labels.map((el) => {
      const t = translateOf(el);
      return { el, x: t.x, y: t.y, used: false };
    });

    const nodes = this.items.filter((i) => i.kind === 'node');
    const match = (p: { x: number; y: number }): Item | null => {
      let best: Item | null = null;
      let bestD = 30; // 容差：端点应落在节点边界附近
      for (const n of nodes) {
        const d = distToRect(n.rect, p);
        if (d < bestD) { bestD = d; best = n; }
      }
      return best;
    };

    for (const path of paths) {
      let len = 0;
      try { len = path.getTotalLength(); } catch { continue; }
      if (len < 1) continue;
      let p0: DOMPoint, p1: DOMPoint, mid: DOMPoint;
      try {
        p0 = path.getPointAtLength(0);
        p1 = path.getPointAtLength(len);
        mid = path.getPointAtLength(len / 2);
      } catch { continue; }
      const src = match(p0);
      let dst = match(p1);
      // block-beta 的连线是 ~4px 短桩，终点到 src/dst 边界等距，严格小于会平局判给 src
      // 而误判自环；等距（±1px）时优先非 src 节点，真实自环端点贴在 src 边界不受影响
      if (src && dst === src) {
        const dSelf = distToRect(src.rect, p1);
        let alt: Item | null = null;
        let altD = Math.min(dSelf + 1, 30);
        for (const n of nodes) {
          if (n === src) continue;
          const d = distToRect(n.rect, p1);
          if (d < altD) { altD = d; alt = n; }
        }
        if (alt) dst = alt;
      }
      if (!src && !dst) continue;

      let label: (typeof labelInfo)[number] | null = null;
      let bestD = 60;
      for (const li of labelInfo) {
        if (li.used) continue;
        const d = Math.hypot(li.x - mid.x, li.y - mid.y);
        if (d < bestD) { bestD = d; label = li; }
      }
      if (label) label.used = true;

      const lt = label ? translateOf(label.el) : { x: 0, y: 0 };
      this.edges.push({
        path, src, dst,
        label: label?.el ?? null,
        originalD: path.getAttribute('d') ?? '',
        labelBaseX: lt.x, labelBaseY: lt.y,
      });
    }
  }

  private parseActors() {
    // 时序图：rect.actor + text.actor + 生命线 + 消息线
    const rects = Array.from(this.svg.querySelectorAll<SVGRectElement>('rect.actor'));
    if (rects.length === 0) return;
    const texts = Array.from(this.svg.querySelectorAll<SVGTextElement>('text.actor, text.actor-man'));
    const lines = Array.from(this.svg.querySelectorAll<SVGLineElement>('line'));
    const msgTexts = Array.from(this.svg.querySelectorAll<SVGTextElement>('text.messageText'));

    const near = (a: number, b: number) => Math.abs(a - b) < 1.5;
    const topRects = rects.filter((r) => {
      const y = parseFloat(r.getAttribute('y') ?? '0');
      return y < 200; // 顶部参与者
    });
    const centers = new Map<number, string>();
    for (const r of topRects) {
      const x = parseFloat(r.getAttribute('x') ?? '0');
      const w = parseFloat(r.getAttribute('width') ?? '0');
      const cx = x + w / 2;
      const t = texts.find((tx) => near(parseFloat(tx.getAttribute('x') ?? '0'), cx));
      centers.set(cx, t?.textContent?.trim() || String(cx));
    }

    for (const [cx, name] of centers) {
      const actor: Actor = {
        key: `actor:${name}`,
        centerX: cx, dx: 0,
        rects: rects.filter((r) => {
          const x = parseFloat(r.getAttribute('x') ?? '0');
          const w = parseFloat(r.getAttribute('width') ?? '0');
          return near(x + w / 2, cx);
        }),
        texts: texts.filter((t) => near(parseFloat(t.getAttribute('x') ?? '0'), cx)),
        lifelines: lines.filter((l) =>
          near(parseFloat(l.getAttribute('x1') ?? '0'), cx) &&
          near(parseFloat(l.getAttribute('x2') ?? '0'), cx) &&
          !/messageLine/.test(l.getAttribute('class') ?? '')),
        messages: [],
        msgTexts: [],
      };
      for (const l of lines) {
        if (!/messageLine/.test(l.getAttribute('class') ?? '')) continue;
        const x1 = parseFloat(l.getAttribute('x1') ?? '0');
        const x2 = parseFloat(l.getAttribute('x2') ?? '0');
        if (near(x1, cx)) actor.messages.push({ el: l, end: 1 });
        if (near(x2, cx)) actor.messages.push({ el: l, end: 2 });
      }
      for (const mt of msgTexts) {
        const mx = parseFloat(mt.getAttribute('x') ?? '0');
        // 消息文本位于消息中点：找到对应消息线判断共享比例
        for (const l of lines) {
          if (!/messageLine/.test(l.getAttribute('class') ?? '')) continue;
          const x1 = parseFloat(l.getAttribute('x1') ?? '0');
          const x2 = parseFloat(l.getAttribute('x2') ?? '0');
          if (!near((x1 + x2) / 2, mx)) continue;
          const a1 = near(x1, cx), a2 = near(x2, cx);
          if (a1 && a2) actor.msgTexts.push({ el: mt, share: 1 });
          else if (a1 || a2) actor.msgTexts.push({ el: mt, share: 0.5 });
          break;
        }
      }
      if (actor.rects.length) {
        this.actors.push(actor);
        for (const r of actor.rects) r.classList.add('gn-draggable');
        for (const t of actor.texts) t.classList.add('gn-draggable');
      }
    }
  }

  /* ---------- 应用偏移 ---------- */

  private clusterOffsetFor(n: Item): { x: number; y: number } {
    let x = 0, y = 0;
    for (const c of this.items) {
      if (c.kind !== 'cluster' || !c.members.includes(n)) continue;
      const o = this.layout[c.key];
      if (o) { x += o.dx; y += o.dy; }
    }
    return { x, y };
  }

  private applyAll() {
    for (const it of this.items) {
      const own = this.layout[it.key] ?? { dx: 0, dy: 0 };
      const co = it.kind === 'node' ? this.clusterOffsetFor(it) : { x: 0, y: 0 };
      it.offX = own.dx + co.x;
      it.offY = own.dy + co.y;
      setTranslate(it.el, it.baseX + it.offX, it.baseY + it.offY);
      this.applyLabels(it);
    }
    for (const e of this.edges) this.routeEdge(e);
    for (const a of this.actors) {
      const o = this.layout[a.key];
      if (o && o.dx !== 0) this.shiftActor(a, o.dx);
    }
  }

  private center(it: Item): { x: number; y: number } {
    return { x: it.rect.cx + it.offX, y: it.rect.cy + it.offY };
  }

  // 外部标签以自身 x/y 定位，附加 translate 即随节点偏移（tspan 一并跟随）
  private applyLabels(it: Item) {
    for (const tx of it.labels) {
      if (it.offX === 0 && it.offY === 0) tx.removeAttribute('transform');
      else tx.setAttribute('transform', `translate(${it.offX},${it.offY})`);
    }
  }

  private rectOf(it: Item): Rect {
    return { cx: it.rect.cx + it.offX, cy: it.rect.cy + it.offY, hw: it.rect.hw, hh: it.rect.hh };
  }

  private routeEdge(e: Edge) {
    const movedSrc = e.src && (e.src.offX !== 0 || e.src.offY !== 0);
    const movedDst = e.dst && (e.dst.offX !== 0 || e.dst.offY !== 0);
    if (!movedSrc && !movedDst) {
      e.path.setAttribute('d', e.originalD);
      if (e.label) setTranslate(e.label, e.labelBaseX, e.labelBaseY);
      return;
    }
    if (!e.src || !e.dst) return;

    const s = this.center(e.src);
    const t = this.center(e.dst);
    let d: string;
    if (e.src === e.dst) {
      const r = this.rectOf(e.src);
      const sx = r.cx + r.hw, sy = r.cy - Math.min(10, r.hh / 2);
      const ex = r.cx + r.hw, ey = r.cy + Math.min(10, r.hh / 2);
      d = `M${sx},${sy} C${sx + 46},${sy - 22} ${ex + 46},${ey + 22} ${ex},${ey}`;
    } else {
      const p0 = boundaryPoint(this.rectOf(e.src), t);
      const p1 = boundaryPoint(this.rectOf(e.dst), s);
      const dx = p1.x - p0.x, dy = p1.y - p0.y;
      let c1x: number, c1y: number, c2x: number, c2y: number;
      if (Math.abs(dy) >= Math.abs(dx)) {
        c1x = p0.x; c1y = p0.y + dy * 0.45;
        c2x = p1.x; c2y = p1.y - dy * 0.45;
      } else {
        c1x = p0.x + dx * 0.45; c1y = p0.y;
        c2x = p1.x - dx * 0.45; c2y = p1.y;
      }
      d = `M${p0.x},${p0.y} C${c1x},${c1y} ${c2x},${c2y} ${p1.x},${p1.y}`;
    }
    e.path.setAttribute('d', d);
    if (e.label) {
      try {
        const len = e.path.getTotalLength();
        const mid = e.path.getPointAtLength(len / 2);
        setTranslate(e.label, mid.x, mid.y);
      } catch { /* ignore */ }
    }
  }

  private shiftActor(a: Actor, dx: number) {
    const delta = dx - a.dx;
    if (delta === 0) return;
    // mermaid 的 text.actor / messageText 内 tspan 自带 x，会覆盖父 text 的 x，须一并平移
    const shiftText = (t: SVGTextElement, d: number) => {
      t.setAttribute('x', String(parseFloat(t.getAttribute('x') ?? '0') + d));
      for (const ts of Array.from(t.querySelectorAll('tspan'))) {
        if (ts.hasAttribute('x')) ts.setAttribute('x', String(parseFloat(ts.getAttribute('x') ?? '0') + d));
      }
    };
    for (const r of a.rects) {
      r.setAttribute('x', String(parseFloat(r.getAttribute('x') ?? '0') + delta));
    }
    for (const t of a.texts) shiftText(t, delta);
    for (const l of a.lifelines) {
      l.setAttribute('x1', String(parseFloat(l.getAttribute('x1') ?? '0') + delta));
      l.setAttribute('x2', String(parseFloat(l.getAttribute('x2') ?? '0') + delta));
    }
    for (const m of a.messages) {
      const attr = m.end === 1 ? 'x1' : 'x2';
      m.el.setAttribute(attr, String(parseFloat(m.el.getAttribute(attr) ?? '0') + delta));
    }
    for (const mt of a.msgTexts) shiftText(mt.el, delta * mt.share);
    a.dx = dx;
  }

  /* ---------- 拖拽 ---------- */

  hit(target: EventTarget | null): Item | Actor | null {
    if (!(target instanceof Element)) return null;
    const g = target.closest('.gn-draggable');
    if (!g) return null;
    const item = this.items.find((i) => i.el === g);
    if (item) return item;
    const actor = this.actors.find((a) => a.rects.includes(g as SVGRectElement) || a.texts.includes(g as SVGTextElement));
    return actor ?? null;
  }

  isItem(v: Item | Actor): v is Item {
    return 'el' in v;
  }

  startDrag(v: Item | Actor, p: { x: number; y: number }) {
    this.moved = false;
    this.dragStart = p;
    if (this.isItem(v)) {
      this.dragItem = v;
      this.dragActor = null;
      const o = this.layout[v.key] ?? { dx: 0, dy: 0 };
      this.dragBase = { x: o.dx, y: o.dy };
      v.el.classList.add('gn-dragging');
    } else {
      this.dragActor = v;
      this.dragItem = null;
      this.dragBase = { x: this.layout[v.key]?.dx ?? 0, y: 0 };
    }
  }

  moveDrag(p: { x: number; y: number }) {
    const dx = p.x - this.dragStart.x;
    const dy = p.y - this.dragStart.y;
    if (!this.moved && Math.hypot(dx, dy) < 3) return;
    this.moved = true;

    if (this.dragItem) {
      const it = this.dragItem;
      this.layout[it.key] = { dx: this.dragBase.x + dx, dy: this.dragBase.y + dy };
      if (it.kind === 'cluster') {
        const o = this.layout[it.key];
        setTranslate(it.el, it.baseX + o.dx, it.baseY + o.dy);
        for (const m of it.members) {
          const co = this.clusterOffsetFor(m);
          const own = this.layout[m.key] ?? { dx: 0, dy: 0 };
          m.offX = own.dx + co.x;
          m.offY = own.dy + co.y;
          setTranslate(m.el, m.baseX + m.offX, m.baseY + m.offY);
          this.applyLabels(m);
        }
        const affected = new Set<Item>([it, ...it.members]);
        for (const e of this.edges) {
          if ((e.src && affected.has(e.src)) || (e.dst && affected.has(e.dst))) this.routeEdge(e);
        }
      } else {
        const co = this.clusterOffsetFor(it);
        const own = this.layout[it.key];
        it.offX = own.dx + co.x;
        it.offY = own.dy + co.y;
        setTranslate(it.el, it.baseX + it.offX, it.baseY + it.offY);
        this.applyLabels(it);
        for (const e of this.edges) {
          if (e.src === it || e.dst === it) this.routeEdge(e);
        }
      }
      this.onChange?.(this.getLayout());
    } else if (this.dragActor) {
      const a = this.dragActor;
      const ndx = this.dragBase.x + dx;
      this.layout[a.key] = { dx: ndx, dy: 0 };
      this.shiftActor(a, ndx);
      this.onChange?.(this.getLayout());
    }
  }

  endDrag() {
    if (this.dragItem) this.dragItem.el.classList.remove('gn-dragging');
    const didMove = this.moved;
    this.dragItem = null;
    this.dragActor = null;
    this.moved = false;
    if (didMove) this.onCommit?.();
  }

  /** 外部（MCP / 撤销 / 重置）整体替换布局 */
  replaceLayout(layout: LayoutMap) {
    this.layout = { ...layout };
    // actor 增量归零后重新平移
    for (const a of this.actors) {
      const target = layout[a.key]?.dx ?? 0;
      this.shiftActor(a, target);
    }
    this.applyAll();
    this.onChange?.(this.getLayout());
  }
}