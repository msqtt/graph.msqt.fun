import mermaid from 'mermaid';

let initialized = false;
let renderSeq = 0;

/** 全图型 neobrutalism 默认风格：墨线描边 + 硬阴影 + 粗标签（随 SVG 内嵌，导出保留） */
const NEO_THEME_CSS = `
/*gn-neo*/
.node rect.label-container, .node polygon.label-container, .node circle.label-container,
.node rect.basic, .node polygon.basic, .node circle.basic,
.node ellipse.basic, .node ellipse.label-container,
path.outer-path, path.node-bkg,
rect.actor, rect.note, rect.activation,
rect.task, circle.face,
path.pieCircle,
circle.commit, rect.branchLabelBkg,
rect.packetBlock, rect.treemapLeaf, rect.treemapSectionHeader,
g.node > rect, g.node > polygon, g.node > circle {
  stroke: #111111;
  stroke-width: 2.5px;
  filter: drop-shadow(3px 3px 0 #111111);
}
rect.packetBlock { fill: #fffdf5; }
rect.treemapLeaf { fill-opacity: 1; }
g[class*="leaf0x"] rect.treemapLeaf, g[class*="leaf4x"] rect.treemapLeaf { fill: #ffdc58; }
g[class*="leaf1x"] rect.treemapLeaf, g[class*="leaf5x"] rect.treemapLeaf { fill: #5ca8ff; }
g[class*="leaf2x"] rect.treemapLeaf, g[class*="leaf6x"] rect.treemapLeaf { fill: #ff6bb5; }
g[class*="leaf3x"] rect.treemapLeaf, g[class*="leaf7x"] rect.treemapLeaf { fill: #7ce577; }
/* architecture 图标底色为内联硬编码，需 !important 覆盖 */
rect[style*="#087ebf"] {
  fill: #5ca8ff !important;
  stroke: #111111 !important;
  stroke-width: 2.5px !important;
  filter: drop-shadow(3px 3px 0 #111111);
}
rect.commit-label-bkg { stroke: #111111; stroke-width: 2px; opacity: 1; filter: drop-shadow(2px 2px 0 #111111); }
circle.pieOuterCircle { stroke: #111111; stroke-width: 3px; }
g.legend rect { stroke: #111111; stroke-width: 2px; }
g.divider path, g.neo-line path, path.row-rect-odd, path.row-rect-even {
  stroke: #111111; stroke-width: 1.5px;
}
g.cluster rect { stroke: #111111; stroke-width: 2.5px; }
rect.node-bkg, g.quadrant rect, rect.treemapSection, rect.journey-section {
  stroke: #111111; stroke-width: 2px;
}
path.flowchart-link, path.transition, path.relation, path.relationshipLine,
g.edgePaths path.edge, line.messageLine0, line.messageLine1 {
  stroke-width: 2.5px;
}
[class^="bar-plot"] rect { stroke: #111111; stroke-width: 2px; filter: drop-shadow(2px 2px 0 #111111); }
[class^="line-plot"] path, path.axis-line { stroke-width: 2.5px; }
g.data-point circle { stroke: #111111; stroke-width: 2.5px; filter: drop-shadow(2px 2px 0 #111111); }
path.link { stroke-opacity: 0.45; }
[class^="radarCurve"] { stroke-width: 3px; }
circle.radarGraticule { stroke: #c9bd9f; }
g.em-box rect { stroke: #111111; stroke-width: 2.5px; filter: drop-shadow(3px 3px 0 #111111); }
path.em-relation { stroke-width: 2.5px; }
g.em-swimlane rect { stroke-width: 2px; }
g.em-box foreignObject div, g.em-box foreignObject span { color: #111111; }
g.usecase-actor-shape circle { fill: #ffdc58; stroke: #111111; stroke-width: 2.5px; filter: drop-shadow(2px 2px 0 #111111); }
path.usecase-actor-stick { stroke: #111111; stroke-width: 2.5px; }
path.relationship, path.relationship-include, path.relationship-extend { stroke-width: 2.5px; }
rect.boundary-body { fill: #fffdf5; stroke: #111111; stroke-width: 2.5px; }
rect.boundary-tab { fill: #ffdc58; stroke: #111111; stroke-width: 2px; }
rect.swimlane-body { fill: #fffdf5 !important; stroke: #111111 !important; stroke-width: 2.5px !important; }
rect.swimlane-title { fill: #ffdc58 !important; stroke: #111111 !important; stroke-width: 2px !important; }
g.venn-circle path { stroke: #111111; stroke-width: 3px; fill-opacity: 0.45 !important; }
g.venn-circle text.label, g.venn-intersection text.label { fill: #111111 !important; }
rect.cynefinItem { fill: #fffdf5; stroke: #111111; stroke-width: 2px; filter: drop-shadow(2px 2px 0 #111111); }
path.cynefinBoundary { stroke: #111111; stroke-width: 2px; }
path.cynefinCliff { stroke-width: 3px; }
line.treeView-node-line { stroke: #111111; stroke-width: 2px; }
.wardley-background { fill: #fffdf5; stroke: #111111; stroke-width: 2.5px; }
.wardley-axes line, .wardley-axes path { stroke: #111111; stroke-width: 2px; }
.wardley-grid line { stroke: #e4dcc6; }
.wardley-node circle { fill: #ffdc58; stroke: #111111; stroke-width: 2.5px; filter: drop-shadow(2px 2px 0 #111111); }
.wardley-node--anchor circle { fill: #ff6bb5; }
.wardley-node-label { fill: #111111; font-size: 12px; }
.wardley-axis-label, .wardley-stage-label { fill: #111111; }
.wardley-link { stroke: #111111; stroke-width: 2px; }
.wardley-trend line { stroke: #ff5d5d; stroke-width: 2.5px; }
svg text { font-weight: 700; }
`;

export function initMermaid() {
  if (initialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'antiscript',
    theme: 'base',
    themeCSS: NEO_THEME_CSS,
    fontFamily: "'Space Grotesk', 'PingFang SC', 'Microsoft YaHei', sans-serif",
    c4: {
      person_bg_color: '#ff9f45',
      person_border_color: '#111111',
      external_person_bg_color: '#d9d2c0',
      external_person_border_color: '#111111',
      system_bg_color: '#5ca8ff',
      system_border_color: '#111111',
      system_db_bg_color: '#5ca8ff',
      system_db_border_color: '#111111',
      system_queue_bg_color: '#5ca8ff',
      system_queue_border_color: '#111111',
      external_system_bg_color: '#d9d2c0',
      external_system_border_color: '#111111',
      external_system_db_bg_color: '#d9d2c0',
      external_system_db_border_color: '#111111',
      external_system_queue_bg_color: '#d9d2c0',
      external_system_queue_border_color: '#111111',
      container_bg_color: '#7ce577',
      container_border_color: '#111111',
      container_db_bg_color: '#7ce577',
      container_db_border_color: '#111111',
      container_queue_bg_color: '#7ce577',
      container_queue_border_color: '#111111',
      external_container_bg_color: '#d9d2c0',
      external_container_border_color: '#111111',
      external_container_db_bg_color: '#d9d2c0',
      external_container_db_border_color: '#111111',
      external_container_queue_bg_color: '#d9d2c0',
      external_container_queue_border_color: '#111111',
      component_bg_color: '#ffdc58',
      component_border_color: '#111111',
      component_db_bg_color: '#ffdc58',
      component_db_border_color: '#111111',
      component_queue_bg_color: '#ffdc58',
      component_queue_border_color: '#111111',
      external_component_bg_color: '#d9d2c0',
      external_component_border_color: '#111111',
      external_component_db_bg_color: '#d9d2c0',
      external_component_db_border_color: '#111111',
      external_component_queue_bg_color: '#d9d2c0',
      external_component_queue_border_color: '#111111',
    },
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
      quadrant1Fill: '#ffdc58',
      quadrant2Fill: '#5ca8ff',
      quadrant3Fill: '#7ce577',
      quadrant4Fill: '#ff6bb5',
      quadrant1TextFill: '#111111',
      quadrant2TextFill: '#111111',
      quadrant3TextFill: '#111111',
      quadrant4TextFill: '#111111',
      quadrantPointFill: '#111111',
      quadrantPointTextFill: '#111111',
      quadrantXAxisTextFill: '#111111',
      quadrantYAxisTextFill: '#111111',
      quadrantInternalBorderStrokeFill: '#111111',
      quadrantExternalBorderStrokeFill: '#111111',
      quadrantTitleFill: '#111111',
      git0: '#ffdc58',
      git1: '#5ca8ff',
      git2: '#ff6bb5',
      git3: '#7ce577',
      git4: '#b79cff',
      git5: '#ff9f45',
      git6: '#8ee3e0',
      git7: '#ff5c5c',
      gitBranchLabel0: '#111111',
      gitBranchLabel1: '#111111',
      gitBranchLabel2: '#111111',
      gitBranchLabel3: '#111111',
      gitBranchLabel4: '#111111',
      gitBranchLabel5: '#111111',
      gitBranchLabel6: '#111111',
      gitBranchLabel7: '#111111',
      commitLabelColor: '#111111',
      commitLabelBackground: '#fffdf5',
      commitLabelFontSize: '12px',
      tagLabelColor: '#111111',
      tagLabelBackground: '#ffdc58',
      tagLabelBorder: '#111111',
      tagLabelFontSize: '12px',
      cScale0: '#ffdc58',
      cScale1: '#5ca8ff',
      cScale2: '#ff6bb5',
      cScale3: '#7ce577',
      cScale4: '#b79cff',
      cScale5: '#ff9f45',
      cScale6: '#8ee3e0',
      cScale7: '#ff5c5c',
      cScaleLabel0: '#111111',
      cScaleLabel1: '#111111',
      cScaleLabel2: '#111111',
      cScaleLabel3: '#111111',
      cScaleLabel4: '#111111',
      cScaleLabel5: '#111111',
      cScaleLabel6: '#111111',
      cScaleLabel7: '#111111',
      pieOpacity: '1',
      xyChart: {
        backgroundColor: '#fdf6e3',
        titleColor: '#111111',
        xAxisTitleColor: '#111111',
        xAxisLabelColor: '#4a4a44',
        xAxisTickColor: '#111111',
        xAxisLineColor: '#111111',
        yAxisTitleColor: '#111111',
        yAxisLabelColor: '#4a4a44',
        yAxisTickColor: '#111111',
        yAxisLineColor: '#111111',
        plotColorPalette: '#ffdc58,#5ca8ff,#ff6bb5,#7ce577,#b79cff,#ff9f45,#8ee3e0,#ff5c5c',
      },
      radar: {
        axisColor: '#111111',
        axisStrokeWidth: 2,
        axisLabelFontSize: 12,
        curveOpacity: 0.3,
        curveStrokeWidth: 3,
        graticuleColor: '#c9bd9f',
        graticuleStrokeWidth: 1.5,
        legendFontSize: 12,
        legendBoxFillColor: '#fffdf5',
      },
      emUiFill: '#fffdf5',
      emUiStroke: '#111111',
      emProcessorFill: '#b79cff',
      emProcessorStroke: '#111111',
      emReadModelFill: '#7ce577',
      emReadModelStroke: '#111111',
      emCommandFill: '#5ca8ff',
      emCommandStroke: '#111111',
      emEventFill: '#ff9f45',
      emEventStroke: '#111111',
      emSwimlaneBackgroundOdd: '#f5ead0',
      emSwimlaneBackgroundStroke: '#c9bd9f',
      emArrowhead: '#111111',
      emRelationStroke: '#111111',
      usecaseActorBkg: '#ffdc58',
      usecaseActorBorder: '#111111',
      usecaseBkg: '#5ca8ff',
      usecaseBorder: '#111111',
      usecaseBoundaryBkg: '#fffdf5',
      usecaseBoundaryBorder: '#111111',
      usecaseIncludeLine: '#111111',
      usecaseExtendLine: '#111111',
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
    // C4 标签白字为内联 !important，样式表无法覆盖，只能在源头改色
    const fixed = svg.includes('c4-shape')
      ? svg.replace(/color:#FFFFFF !important/g, 'color:#111111 !important').replace(/fill:#FFFFFF !important/g, 'fill:#111111 !important')
      : svg;
    // wardley 等图型自带样式表且忽略 themeCSS：在 SVG 末尾追加主题样式（同特异性后写覆盖）
    const themed = fixed.includes('/*gn-neo*/')
      ? fixed
      : fixed.replace('</svg>', `<style>/*gn-neo*/${NEO_THEME_CSS}</style></svg>`);
    return { ok: true, svg: themed, ms: Math.round(performance.now() - t0) };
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
    // mermaid 的 foreignObject 标签在换行时可能产出 <br> 等 HTML 空标签，破坏 XML 良构；
    // eventmodeling 等图型还会产出 &nbsp; 这类 XML 未定义的 HTML 实体
    const repaired = svgText
      .replace(/&nbsp;/g, '&#160;')
      .replace(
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