import { LayoutEngine } from './layout';
import { sanitizeSVG } from './render';
import type { LayoutMap } from './types';

export interface CanvasStats {
  draggables: number;
  offsets: number;
  zoom: number;
}

export class Canvas {
  readonly pane: HTMLElement;
  readonly stage: HTMLElement;
  svg: SVGSVGElement | null = null;
  engine: LayoutEngine | null = null;

  private scale = 1;
  private tx = 0;
  private ty = 0;
  private undoStack: LayoutMap[] = [];
  private panning = false;
  private panStart = { x: 0, y: 0, tx: 0, ty: 0 };
  private dragging = false;

  onPersist: ((layout: LayoutMap) => void) | null = null;
  onStats: ((s: CanvasStats) => void) | null = null;

  constructor(pane: HTMLElement, stage: HTMLElement) {
    this.pane = pane;
    this.stage = stage;
    this.bindEvents();
  }

  /* ---------- 展示 ---------- */

  show(svgString: string, layout: LayoutMap, keepView: boolean) {
    const prev = keepView ? { scale: this.scale, tx: this.tx, ty: this.ty } : null;
    this.stage.innerHTML = sanitizeSVG(svgString);
    const svg = this.stage.querySelector('svg');
    if (!svg) return;
    this.svg = svg;

    // 规范化尺寸：以 viewBox 为准，避免 width:100% 在绝对定位舞台中塌缩
    const vb = svg.viewBox?.baseVal;
    if (vb && vb.width > 0 && vb.height > 0) {
      svg.setAttribute('width', String(vb.width));
      svg.setAttribute('height', String(vb.height));
    }
    svg.style.maxWidth = 'none';

    this.engine = new LayoutEngine(svg, layout);
    this.undoStack = [];
    this.engine.onChange = () => this.emitStats();
    this.engine.onCommit = () => {
      this.onPersist?.(this.engine!.getLayout());
      this.emitStats();
    };

    if (prev) {
      this.scale = prev.scale; this.tx = prev.tx; this.ty = prev.ty;
      this.applyTransform();
    } else {
      this.fit();
    }
    this.emitStats();
  }

  clear() {
    this.stage.innerHTML = '';
    this.svg = null;
    this.engine = null;
    this.undoStack = [];
    this.emitStats();
  }

  /* ---------- 视图 ---------- */

  private applyTransform() {
    this.stage.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
    this.emitStats();
  }

  fit() {
    if (!this.svg) return;
    const vb = this.svg.viewBox?.baseVal;
    // 旋转标签等可能溢出 viewBox（如 gitGraph），取 viewBox 与几何包围盒的并集避免裁切
    const bb = this.svg.getBBox();
    const x0 = Math.min(vb?.x ?? bb.x, bb.x);
    const y0 = Math.min(vb?.y ?? bb.y, bb.y);
    const w = Math.max((vb?.x ?? 0) + (vb?.width ?? 0), bb.x + bb.width) - x0 || 100;
    const h = Math.max((vb?.y ?? 0) + (vb?.height ?? 0), bb.y + bb.height) - y0 || 100;
    const cw = this.pane.clientWidth;
    const ch = this.pane.clientHeight;
    // 顶部工具栏 / 底部提示条会遮挡画布，fit 时为它们预留空间
    const padX = 48, padTop = 76, padBottom = 64;
    const s = Math.min((cw - padX * 2) / w, (ch - padTop - padBottom) / h, 2);
    this.scale = Math.max(0.05, s);
    // 舞台左边缘对应 vb.x，仅当包围盒溢出 viewBox 时才补偿差值
    this.tx = (cw - w * this.scale) / 2 - (x0 - (vb?.x ?? x0)) * this.scale;
    this.ty = padTop + (ch - padTop - padBottom - h * this.scale) / 2 - (y0 - (vb?.y ?? y0)) * this.scale;
    this.applyTransform();
  }

  // 大型 sticky 板全图 fit 后标签不可读：改为不低于 minScale 的顶部锚定视图
  fitBoard(minScale = 0.75) {
    if (!this.svg) return;
    this.fit();
    if (this.scale >= minScale) return;
    const vb = this.svg.viewBox?.baseVal;
    const bb = this.svg.getBBox();
    this.scale = minScale;
    this.tx = (this.pane.clientWidth - bb.width * this.scale) / 2 - (bb.x - (vb?.x ?? bb.x)) * this.scale;
    this.ty = 76 - (bb.y - (vb?.y ?? bb.y)) * this.scale;
    this.applyTransform();
  }

  zoomBy(factor: number, cx?: number, cy?: number) {
    const rect = this.pane.getBoundingClientRect();
    const px = cx ?? rect.width / 2;
    const py = cy ?? rect.height / 2;
    const next = Math.min(8, Math.max(0.05, this.scale * factor));
    const k = next / this.scale;
    this.tx = px - (px - this.tx) * k;
    this.ty = py - (py - this.ty) * k;
    this.scale = next;
    this.applyTransform();
  }

  setZoom100() {
    if (!this.svg) return;
    const vb = this.svg.viewBox?.baseVal;
    const w = vb?.width ?? 100;
    const h = vb?.height ?? 100;
    this.scale = 1;
    this.tx = (this.pane.clientWidth - w) / 2;
    this.ty = (this.pane.clientHeight - h) / 2;
    this.applyTransform();
  }

  /* ---------- 布局操作 ---------- */

  resetLayout() {
    if (!this.engine) return;
    this.pushUndo();
    this.engine.replaceLayout({});
    this.onPersist?.({});
    this.emitStats();
  }

  applyLayout(layout: LayoutMap) {
    if (!this.engine) return;
    this.pushUndo();
    this.engine.replaceLayout(layout);
    this.onPersist?.(this.engine.getLayout());
    this.emitStats();
  }

  private pushUndo() {
    if (!this.engine) return;
    this.undoStack.push(this.engine.getLayout());
    if (this.undoStack.length > 50) this.undoStack.shift();
  }

  undo(): boolean {
    if (!this.engine || this.undoStack.length === 0) return false;
    const prev = this.undoStack.pop()!;
    this.engine.replaceLayout(prev);
    this.onPersist?.(prev);
    this.emitStats();
    return true;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  private emitStats() {
    const offsets = this.engine
      ? Object.values(this.engine.getLayout()).filter((o) => o.dx !== 0 || o.dy !== 0).length
      : 0;
    this.onStats?.({
      draggables: this.engine?.draggableCount ?? 0,
      offsets,
      zoom: this.scale,
    });
  }

  /* ---------- 指针交互 ---------- */

  private svgPoint(clientX: number, clientY: number): { x: number; y: number } {
    if (!this.svg) return { x: 0, y: 0 };
    const ctm = this.svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  private bindEvents() {
    this.pane.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const target = e.target as Element;
      // 工具栏等 UI 控件上的按下不接管，否则 pointer capture 会吞掉按钮 click
      if (target.closest('button, a, input, select, .canvas-toolbar, .canvas-hint')) return;
      const hit = this.engine?.hit(target) ?? null;
      this.pane.setPointerCapture(e.pointerId);
      if (hit && this.engine) {
        this.dragging = true;
        this.pushUndo();
        this.engine.startDrag(hit, this.svgPoint(e.clientX, e.clientY));
        this.pane.classList.add('gn-dragging');
      } else {
        this.panning = true;
        this.panStart = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty };
        this.pane.style.cursor = 'grabbing';
      }
    });

    this.pane.addEventListener('pointermove', (e) => {
      if (this.dragging && this.engine) {
        this.engine.moveDrag(this.svgPoint(e.clientX, e.clientY));
      } else if (this.panning) {
        this.tx = this.panStart.tx + (e.clientX - this.panStart.x);
        this.ty = this.panStart.ty + (e.clientY - this.panStart.y);
        this.applyTransform();
      }
    });

    const end = (e: PointerEvent) => {
      if (this.dragging && this.engine) {
        this.engine.endDrag();
        this.dragging = false;
        this.pane.classList.remove('gn-dragging');
      }
      this.panning = false;
      this.pane.style.cursor = '';
      try { this.pane.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    this.pane.addEventListener('pointerup', end);
    this.pane.addEventListener('pointercancel', end);

    this.pane.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.pane.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * 0.0016);
      this.zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });
  }

  /* ---------- 导出 ---------- */

  exportSVG(): string | null {
    if (!this.svg) return null;
    const clone = this.svg.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('.gn-draggable, .gn-dragging').forEach((el) => {
      el.classList.remove('gn-draggable', 'gn-dragging');
      if (!el.getAttribute('class')) el.removeAttribute('class');
    });
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    clone.removeAttribute('style');
    const vb = clone.viewBox?.baseVal;
    if (vb) {
      clone.setAttribute('width', String(vb.width));
      clone.setAttribute('height', String(vb.height));
    }
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
  }

  // Chrome 中含 foreignObject 的 SVG 会污染 canvas，栅格化前把 HTML 标签展平为 <text>
  private flattenForRaster(svgText: string): string {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const NS = 'http://www.w3.org/2000/svg';
    const decode = (s: string) => s
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
    doc.querySelectorAll('foreignObject').forEach((fo) => {
      const x = parseFloat(fo.getAttribute('x') || '0');
      const y = parseFloat(fo.getAttribute('y') || '0');
      const w = parseFloat(fo.getAttribute('width') || '0');
      const h = parseFloat(fo.getAttribute('height') || '0');
      const div = fo.querySelector('div');
      const style = div?.getAttribute('style') || '';
      const color = /(?:^|;)\s*color\s*:\s*([^;]+)/.exec(style)?.[1]?.trim() || '#000000';
      const fs = parseFloat(/font-size\s*:\s*([\d.]+)/.exec(style)?.[1] || '16');
      const bold = /font-weight\s*:\s*(bold|[6-9]00)/.test(style);
      const lines = (div?.innerHTML ?? fo.textContent ?? '').split(/<br\s*\/?>/i).map(decode);
      const text = doc.createElementNS(NS, 'text');
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('fill', color);
      text.setAttribute('font-size', String(fs));
      if (bold) text.setAttribute('font-weight', '700');
      lines.forEach((ln, i) => {
        const ts = doc.createElementNS(NS, 'tspan');
        ts.setAttribute('x', String(x + w / 2));
        ts.setAttribute('y', String(y + h / 2 + (i - (lines.length - 1) / 2) * fs * 1.2));
        ts.setAttribute('dominant-baseline', 'central');
        ts.textContent = ln;
        text.appendChild(ts);
      });
      fo.replaceWith(text);
    });
    return new XMLSerializer().serializeToString(doc.documentElement);
  }

  async exportPNG(scale = 2): Promise<Blob | null> {
    const svgText = this.exportSVG();
    if (!svgText || !this.svg) return null;
    const vb = this.svg.viewBox?.baseVal;
    const w = vb?.width ?? 800;
    const h = vb?.height ?? 600;
    const url = URL.createObjectURL(new Blob([this.flattenForRaster(svgText)], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('SVG 图像加载失败'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(h * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fdf6e3';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}