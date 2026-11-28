import mermaid from 'mermaid';

let initialized = false;
let renderSeq = 0;

export function initMermaid() {
  if (initialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'antiscript',
    theme: 'base',
    fontFamily: "'Space Grotesk', 'PingFang SC', 'Microsoft YaHei', sans-serif",
    themeVariables: {
      primaryColor: '#ffdc58',
      primaryBorderColor: '#111111',
      primaryTextColor: '#111111',
      secondaryColor: '#5ca8ff',
      secondaryBorderColor: '#111111',
      secondaryTextColor: '#111111',
      tertiaryColor: '#fdf6e3',
      tertiaryBorderColor: '#111111',
      tertiaryTextColor: '#111111',
      lineColor: '#111111',
      textColor: '#111111',
      mainBkg: '#ffdc58',
      nodeBorder: '#111111',
      clusterBkg: '#fffdf5',
      clusterBorder: '#111111',
      edgeLabelBackground: '#fffdf5',
      actorBkg: '#ffdc58',
      actorBorder: '#111111',
      actorTextColor: '#111111',
      actorLineColor: '#111111',
      signalColor: '#111111',
      signalTextColor: '#111111',
      labelBoxBkgColor: '#fdf6e3',
      labelBoxBorderColor: '#111111',
      labelTextColor: '#111111',
      loopTextColor: '#111111',
      noteBkgColor: '#ff6bb5',
      noteBorderColor: '#111111',
      noteTextColor: '#111111',
      activationBkgColor: '#5ca8ff',
      activationBorderColor: '#111111',
      sequenceNumberColor: '#ffffff',
      sectionBkgColor: '#fdf6e3',
      altSectionBkgColor: '#fffdf5',
      sectionBkgColor2: '#f5ead0',
      taskBkgColor: '#ffdc58',
      taskBorderColor: '#111111',
      taskTextColor: '#111111',
      taskTextLightColor: '#111111',
      taskTextOutsideColor: '#111111',
      activeTaskBkgColor: '#ff6bb5',
      activeTaskBorderColor: '#111111',
      doneTaskBkgColor: '#7ce577',
      doneTaskBorderColor: '#111111',
      critBkgColor: '#ff5c5c',
      critBorderColor: '#111111',
      gridColor: '#c9bd9f',
      todayLineColor: '#ff5c5c',
      pie1: '#ffdc58',
      pie2: '#ff6bb5',
      pie3: '#5ca8ff',
      pie4: '#7ce577',
      pie5: '#b79cff',
      pie6: '#ff9f45',
      pie7: '#8ee3e0',
      pie8: '#ffd6a5',
      pie9: '#f5c518',
      pie10: '#ff5c5c',
      pie11: '#3ecf6e',
      pie12: '#4a4a44',
      pieTitleTextColor: '#111111',
      pieSectionTextColor: '#111111',
      pieLegendTextColor: '#111111',
      pieStrokeColor: '#111111',
      pieStrokeWidth: '2.5px',
      pieOuterStrokeColor: '#111111',
      pieOuterStrokeWidth: '3px',
      classText: '#111111',
      fillType0: '#ffdc58',
      fillType1: '#fdf6e3',
      fillType2: '#5ca8ff',
      fillType3: '#ff6bb5',
      fillType4: '#7ce577',
      fillType5: '#b79cff',
      fillType6: '#ff9f45',
      fillType7: '#8ee3e0',
    },
    flowchart: { curve: 'basis', htmlLabels: true, padding: 14 },
    sequence: { useMaxWidth: false, mirrorActors: true },
    gantt: { useMaxWidth: false },
    mindmap: { useMaxWidth: false },
    journey: { useMaxWidth: false },
    pie: { useMaxWidth: false },
    quadrantChart: { useMaxWidth: false },
    xyChart: { useMaxWidth: false },
    sankey: { useMaxWidth: false },
    radar: { useMaxWidth: false },
    architecture: { useMaxWidth: false },
    packet: { useMaxWidth: false },
    kanban: { useMaxWidth: false },
    block: { useMaxWidth: false },
  });
  initialized = true;
}

export interface RenderResult {
  ok: boolean;
  svg: string;
  error?: string;
  ms: number;
}

function cleanErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  return raw.replace(/^Parse error on line \d+:\n?/, (m) => m).slice(0, 600);
}

/** 渲染 mermaid 源码为 SVG 字符串；失败时返回错误信息。 */
export async function renderSource(source: string): Promise<RenderResult> {
  initMermaid();
  const t0 = performance.now();
  const id = `gn-render-${++renderSeq}`;
  try {
    const { svg } = await mermaid.render(id, source);
    return { ok: true, svg, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    // mermaid 失败时可能残留临时节点
    document.getElementById(id)?.remove();
    document.getElementById('d' + id)?.remove();
    return { ok: false, svg: '', error: cleanErrorMessage(e), ms: Math.round(performance.now() - t0) };
  }
}

/** 消毒 SVG：剥离脚本、事件属性与危险协议（防御 AI / 导入内容注入）。 */
export function sanitizeSVG(svgText: string): string {
  const parse = (text: string) => new DOMParser().parseFromString(text, 'image/svg+xml');
  let doc = parse(svgText);
  if (doc.querySelector('parsererror')) {
    // mermaid 的 foreignObject 标签在换行时可能产出 <br> 等 HTML 空标签，破坏 XML 良构
    const repaired = svgText.replace(
      /<(br|hr|img|input|wbr|col|embed|source|track|area|base|link|meta|param)(\s[^>]*?)?(?<!\/)>/gi,
      '<$1$2/>',
    );
    doc = parse(repaired);
  }
  const root = doc.documentElement;
  if (root.nodeName === 'parsererror' || doc.querySelector('parsererror')) return '';
  root.querySelectorAll('script, iframe, object, embed, foreignObject script').forEach((el) => el.remove());
  const walk = (el: Element) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(attr.name);
      else if ((name === 'href' || name === 'xlink:href') && /^\s*javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
    for (const child of Array.from(el.children)) walk(child);
  };
  walk(root);
  return new XMLSerializer().serializeToString(root);
}

/** 仅校验语法（不产出 SVG）。 */
export async function validateSource(source: string): Promise<{ ok: boolean; error?: string }> {
  initMermaid();
  try {
    await mermaid.parse(source);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: cleanErrorMessage(e) };
  }
}