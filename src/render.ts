import mermaid from 'mermaid';

let initialized = false;
let renderSeq = 0;

/** 全图型 XP Luna 默认风格：蓝描边 + 圆角 + ecru/粉彩填充（随 SVG 内嵌，导出保留） */
const XP_THEME_CSS = `
/*gn-xp*/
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
  stroke: #003c74;
  stroke-width: 1.5px;
}
.node rect, rect.actor, rect.note, rect.task, g.em-box rect,
rect.boundary-body, rect.swimlane-title, rect.cynefinItem, rect.packetBlock {
  rx: 3px;
  ry: 3px;
}
rect.packetBlock { fill: #ffffff; }
rect.treemapLeaf { fill-opacity: 1; }
g[class*="leaf0x"] rect.treemapLeaf, g[class*="leaf4x"] rect.treemapLeaf { fill: #a6caf0; }
g[class*="leaf1x"] rect.treemapLeaf, g[class*="leaf5x"] rect.treemapLeaf { fill: #b5dcb5; }
g[class*="leaf2x"] rect.treemapLeaf, g[class*="leaf6x"] rect.treemapLeaf { fill: #f5d7a1; }
g[class*="leaf3x"] rect.treemapLeaf, g[class*="leaf7x"] rect.treemapLeaf { fill: #e8c6d8; }
rect.treemapSection.section1 { fill: #c1d2ee; }
text.treemapLabel, text.treemapValue { fill: #000000 !important; }
/* architecture 图标底色为内联硬编码，需 !important 覆盖 */
rect[style*="#087ebf"] {
  fill: #316ac5 !important;
  stroke: #003c74 !important;
  stroke-width: 1.5px !important;
}
rect.commit-label-bkg { stroke: #003c74; stroke-width: 1px; opacity: 1; }
circle.pieOuterCircle { stroke: #003c74; stroke-width: 1.5px; }
g.legend rect { stroke: #003c74; stroke-width: 1px; }
g.divider path, g.neo-line path, path.row-rect-odd, path.row-rect-even {
  stroke: #003c74; stroke-width: 1px;
}
g.cluster rect { stroke: #7f9db9; stroke-width: 1.5px; }
rect.node-bkg, g.quadrant rect, rect.treemapSection, rect.journey-section {
  stroke: #003c74; stroke-width: 1px;
}
path.flowchart-link, path.transition, path.relation, path.relationshipLine,
g.edgePaths path.edge, line.messageLine0, line.messageLine1 {
  stroke-width: 1.5px;
}
[class^="bar-plot"] rect { stroke: #003c74; stroke-width: 1px; }
[class^="line-plot"] path, path.axis-line { stroke-width: 1.5px; }
g.data-point circle { stroke: #003c74; stroke-width: 1.5px; }
path.link { stroke-opacity: 0.45; }
[class^="radarCurve"] { stroke-width: 2px; }
circle.radarGraticule { stroke: #7f9db9; }
g.em-box rect { stroke: #003c74; stroke-width: 1.5px; }
path.em-relation { stroke-width: 1.5px; }
g.em-swimlane rect { stroke-width: 1px; }
g.em-box foreignObject div, g.em-box foreignObject span { color: #000000; }
g.usecase-actor-shape circle { fill: #ece9d8; stroke: #003c74; stroke-width: 1.5px; }
path.usecase-actor-stick { stroke: #003c74; stroke-width: 1.5px; }
path.relationship, path.relationship-include, path.relationship-extend { stroke-width: 1.5px; }
rect.boundary-body { fill: #ffffff; stroke: #003c74; stroke-width: 1.5px; }
rect.boundary-tab { fill: #c1d2ee; stroke: #003c74; stroke-width: 1px; }
rect.swimlane-body { fill: #ffffff !important; stroke: #003c74 !important; stroke-width: 1.5px !important; }
rect.swimlane-title { fill: #c1d2ee !important; stroke: #003c74 !important; stroke-width: 1px !important; }
g.venn-circle path { stroke: #003c74; stroke-width: 2px; fill-opacity: 0.45 !important; }
g.venn-circle text.label, g.venn-intersection text.label { fill: #000000 !important; }
rect.cynefinItem { fill: #ffffff; stroke: #003c74; stroke-width: 1px; }
path.cynefinBoundary { stroke: #003c74; stroke-width: 1.5px; }
path.cynefinCliff { stroke-width: 3px; }
line.treeView-node-line { stroke: #003c74; stroke-width: 1.5px; }
.wardley-background { fill: #ffffff; stroke: #003c74; stroke-width: 1.5px; }
.wardley-axes line, .wardley-axes path { stroke: #003c74; stroke-width: 1.5px; }
.wardley-grid line { stroke: #d6e5f5; }
.wardley-node circle { fill: #316ac5; stroke: #003c74; stroke-width: 1.5px; }
.wardley-node--anchor circle { fill: #d84b2a; }
.wardley-node-label { fill: #000000; font-size: 12px; }
.wardley-axis-label, .wardley-stage-label { fill: #000000; }
.wardley-link { stroke: #003c74; stroke-width: 1.5px; }
.wardley-trend line { stroke: #d84b2a; stroke-width: 2px; }
/* mindmap / timeline：默认用饱和 cScale 色块，统一为 Luna 粉彩 */
g.mindmap-node.section--1 circle, g.mindmap-node.section--1 path, g.mindmap-node.section--1 rect,
g.timeline-node.section--1 path.node-bkg { fill: #c1d2ee; }
g.mindmap-node.section-0 path, g.mindmap-node.section-0 circle, g.mindmap-node.section-0 rect,
g.timeline-node.section-0 path.node-bkg { fill: #a6caf0; }
g.mindmap-node.section-1 path, g.mindmap-node.section-1 circle, g.mindmap-node.section-1 rect,
g.timeline-node.section-1 path.node-bkg { fill: #b5dcb5; }
g.mindmap-node.section-2 path, g.mindmap-node.section-2 circle, g.mindmap-node.section-2 rect,
g.timeline-node.section-2 path.node-bkg { fill: #f5d7a1; }
g.mindmap-node.section-3 path, g.mindmap-node.section-3 circle, g.mindmap-node.section-3 rect,
g.timeline-node.section-3 path.node-bkg { fill: #e8c6d8; }
g.mindmap-node.section-4 path, g.mindmap-node.section-4 circle, g.mindmap-node.section-4 rect { fill: #b5d8d8; }
g.mindmap-node.section-5 path, g.mindmap-node.section-5 circle, g.mindmap-node.section-5 rect { fill: #d6c6e8; }
g.mindmap-node.section-6 path, g.mindmap-node.section-6 circle, g.mindmap-node.section-6 rect { fill: #ece9d8; }
g.mindmap-node.section-7 path, g.mindmap-node.section-7 circle, g.mindmap-node.section-7 rect { fill: #f0c9a0; }
g.mindmap-node path.node-bkg, g.mindmap-node circle, g.mindmap-node polygon { stroke: #003c74; stroke-width: 1.5px; }
/* mermaid 脑图内嵌 id 级样式强制白字 + 彩色下划线阴影，需 !important 覆盖为黑字 / Luna 细线 */
g.mindmap-node text { fill: #000000 !important; }
g.mindmap-node span, g.mindmap-node .nodeLabel, g.mindmap-node foreignObject div { color: #000000 !important; }
g.mindmap-node line { stroke: #7f9db9 !important; stroke-width: 1.5px !important; }
g.edgePaths path.edge { stroke: #7f9db9; stroke-width: 1.5px; }
/* journey：演员圆 / 脸 / 任务默认草绿 cornsilk，统一 Luna */
circle.actor-0 { fill: #a6caf0; stroke: #003c74; stroke-width: 1.5px; }
circle.actor-1 { fill: #b5dcb5; stroke: #003c74; stroke-width: 1.5px; }
circle.actor-2 { fill: #f5d7a1; stroke: #003c74; stroke-width: 1.5px; }
circle.actor-3 { fill: #e8c6d8; stroke: #003c74; stroke-width: 1.5px; }
circle.face { fill: #ffffe1; }
path.mouth { stroke: #000000; }
/* sankey：Tableau 调色板 → Luna 粉彩（节点 rect 与渐变 stop 均为呈现属性，CSS 可覆盖） */
rect[fill="#4e79a7"], stop[stop-color="#4e79a7"] { fill: #a6caf0; stop-color: #a6caf0; }
rect[fill="#f28e2c"], stop[stop-color="#f28e2c"] { fill: #f5d7a1; stop-color: #f5d7a1; }
rect[fill="#e15759"], stop[stop-color="#e15759"] { fill: #e8c6d8; stop-color: #e8c6d8; }
rect[fill="#76b7b2"], stop[stop-color="#76b7b2"] { fill: #b5d8d8; stop-color: #b5d8d8; }
rect[fill="#59a14f"], stop[stop-color="#59a14f"] { fill: #b5dcb5; stop-color: #b5dcb5; }
rect[fill="#edc949"], stop[stop-color="#edc949"] { fill: #ffffe1; stop-color: #ffffe1; }
rect[fill="#af7aa1"], stop[stop-color="#af7aa1"] { fill: #d6c6e8; stop-color: #d6c6e8; }
rect[fill="#ff9da7"], stop[stop-color="#ff9da7"] { fill: #f0c0b0; stop-color: #f0c0b0; }
rect[fill="#9c755f"], stop[stop-color="#9c755f"] { fill: #e6d8b8; stop-color: #e6d8b8; }
rect[fill="#bab0ab"], stop[stop-color="#bab0ab"] { fill: #ece9d8; stop-color: #ece9d8; }
/* kanban：列头橙 / 卡片灰白 → Luna */
g.cluster.section-1 > rect { fill: #a6caf0; stroke: #003c74; }
g.cluster.section-2 > rect { fill: #b5dcb5; stroke: #003c74; }
g.cluster.section-3 > rect { fill: #f5d7a1; stroke: #003c74; }
g.cluster.section-4 > rect { fill: #e8c6d8; stroke: #003c74; }
g.items rect { fill: #ffffff; }
/* cynefin：四域 material 粉彩 → Luna，混乱域紫红崖 → Luna 红 */
g.cynefin-backgrounds rect.cynefinDomain:nth-of-type(1) { fill: #b5dcb5; }
g.cynefin-backgrounds rect.cynefinDomain:nth-of-type(2) { fill: #a6caf0; }
g.cynefin-backgrounds rect.cynefinDomain:nth-of-type(3) { fill: #f5d7a1; }
g.cynefin-backgrounds rect.cynefinDomain:nth-of-type(4) { fill: #e8c6d8; }
path.cynefinCliff { stroke: #d84b2a; }
path.cynefinConfusion { fill: #d6c6e8; }
/* railroad：终端淡黄 → balloon */
g.railroad-terminal rect { fill: #ffffe1; }
svg text { font-weight: 400; }
`;

export function initMermaid() {
  if (initialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'antiscript',
    theme: 'base',
    themeCSS: XP_THEME_CSS,
    fontFamily: "Tahoma, 'Microsoft YaHei', 'PingFang SC', sans-serif",
    fontSize: 12,
    c4: {
      person_bg_color: '#f5d7a1',
      person_border_color: '#003c74',
      external_person_bg_color: '#ece9d8',
      external_person_border_color: '#003c74',
      system_bg_color: '#a6caf0',
      system_border_color: '#003c74',
      system_db_bg_color: '#a6caf0',
      system_db_border_color: '#003c74',
      system_queue_bg_color: '#a6caf0',
      system_queue_border_color: '#003c74',
      external_system_bg_color: '#ece9d8',
      external_system_border_color: '#003c74',
      external_system_db_bg_color: '#ece9d8',
      external_system_db_border_color: '#003c74',
      external_system_queue_bg_color: '#ece9d8',
      external_system_queue_border_color: '#003c74',
      container_bg_color: '#b5dcb5',
      container_border_color: '#003c74',
      container_db_bg_color: '#b5dcb5',
      container_db_border_color: '#003c74',
      container_queue_bg_color: '#b5dcb5',
      container_queue_border_color: '#003c74',
      external_container_bg_color: '#ece9d8',
      external_container_border_color: '#003c74',
      external_container_db_bg_color: '#ece9d8',
      external_container_db_border_color: '#003c74',
      external_container_queue_bg_color: '#ece9d8',
      external_container_queue_border_color: '#003c74',
      component_bg_color: '#c1d2ee',
      component_border_color: '#003c74',
      component_db_bg_color: '#c1d2ee',
      component_db_border_color: '#003c74',
      component_queue_bg_color: '#c1d2ee',
      component_queue_border_color: '#003c74',
      external_component_bg_color: '#ece9d8',
      external_component_border_color: '#003c74',
      external_component_db_bg_color: '#ece9d8',
      external_component_db_border_color: '#003c74',
      external_component_queue_bg_color: '#ece9d8',
      external_component_queue_border_color: '#003c74',
    },
    themeVariables: {
      primaryColor: '#ece9d8',
      primaryBorderColor: '#003c74',
      primaryTextColor: '#000000',
      secondaryColor: '#c1d2ee',
      secondaryBorderColor: '#003c74',
      secondaryTextColor: '#000000',
      tertiaryColor: '#ffffff',
      tertiaryBorderColor: '#003c74',
      tertiaryTextColor: '#000000',
      lineColor: '#003c74',
      textColor: '#000000',
      mainBkg: '#ece9d8',
      nodeBorder: '#003c74',
      clusterBkg: '#ffffff',
      clusterBorder: '#7f9db9',
      edgeLabelBackground: '#ffffff',
      actorBkg: '#ece9d8',
      actorBorder: '#003c74',
      actorTextColor: '#000000',
      actorLineColor: '#003c74',
      signalColor: '#003c74',
      signalTextColor: '#000000',
      labelBoxBkgColor: '#c1d2ee',
      labelBoxBorderColor: '#003c74',
      labelTextColor: '#000000',
      loopTextColor: '#000000',
      noteBkgColor: '#ffffe1',
      noteBorderColor: '#000000',
      noteTextColor: '#000000',
      activationBkgColor: '#c1d2ee',
      activationBorderColor: '#003c74',
      sequenceNumberColor: '#ffffff',
      sectionBkgColor: '#ece9d8',
      altSectionBkgColor: '#ffffff',
      sectionBkgColor2: '#f4f3ee',
      taskBkgColor: '#316ac5',
      taskBorderColor: '#003c74',
      taskTextColor: '#000000',
      taskTextLightColor: '#ffffff',
      taskTextOutsideColor: '#000000',
      activeTaskBkgColor: '#6b87d6',
      activeTaskBorderColor: '#003c74',
      doneTaskBkgColor: '#3c9a3c',
      doneTaskBorderColor: '#003c74',
      critBkgColor: '#d84b2a',
      critBorderColor: '#003c74',
      gridColor: '#7f9db9',
      todayLineColor: '#d84b2a',
      pie1: '#a6caf0',
      pie2: '#b5dcb5',
      pie3: '#f5d7a1',
      pie4: '#e8c6d8',
      pie5: '#c1d2ee',
      pie6: '#f0c9a0',
      pie7: '#b5d8d8',
      pie8: '#ece9d8',
      pie9: '#d6c6e8',
      pie10: '#f0c0b0',
      pie11: '#c8e6c8',
      pie12: '#d8d0c4',
      pieTitleTextColor: '#000000',
      pieSectionTextColor: '#000000',
      pieLegendTextColor: '#000000',
      pieStrokeColor: '#003c74',
      pieStrokeWidth: '1.5px',
      pieOuterStrokeColor: '#003c74',
      pieOuterStrokeWidth: '1.5px',
      classText: '#000000',
      fillType0: '#ece9d8',
      fillType1: '#ffffff',
      fillType2: '#c1d2ee',
      fillType3: '#b5dcb5',
      fillType4: '#f5d7a1',
      fillType5: '#e8c6d8',
      fillType6: '#a6caf0',
      fillType7: '#d6e5f5',
      quadrant1Fill: '#f5d7a1',
      quadrant2Fill: '#c1d2ee',
      quadrant3Fill: '#b5dcb5',
      quadrant4Fill: '#e8c6d8',
      quadrant1TextFill: '#000000',
      quadrant2TextFill: '#000000',
      quadrant3TextFill: '#000000',
      quadrant4TextFill: '#000000',
      quadrantPointFill: '#003c74',
      quadrantPointTextFill: '#000000',
      quadrantXAxisTextFill: '#000000',
      quadrantYAxisTextFill: '#000000',
      quadrantInternalBorderStrokeFill: '#7f9db9',
      quadrantExternalBorderStrokeFill: '#003c74',
      quadrantTitleFill: '#000000',
      git0: '#316ac5',
      git1: '#3c9a3c',
      git2: '#d84b2a',
      git3: '#e8a33d',
      git4: '#6b87d6',
      git5: '#008080',
      git6: '#808000',
      git7: '#800080',
      gitBranchLabel0: '#ffffff',
      gitBranchLabel1: '#ffffff',
      gitBranchLabel2: '#ffffff',
      gitBranchLabel3: '#000000',
      gitBranchLabel4: '#ffffff',
      gitBranchLabel5: '#ffffff',
      gitBranchLabel6: '#ffffff',
      gitBranchLabel7: '#ffffff',
      commitLabelColor: '#000000',
      commitLabelBackground: '#ffffff',
      commitLabelFontSize: '12px',
      tagLabelColor: '#000000',
      tagLabelBackground: '#ffffe1',
      tagLabelBorder: '#003c74',
      tagLabelFontSize: '12px',
      cScale0: '#316ac5',
      cScale1: '#3c9a3c',
      cScale2: '#d84b2a',
      cScale3: '#e8a33d',
      cScale4: '#6b87d6',
      cScale5: '#008080',
      cScale6: '#808000',
      cScale7: '#800080',
      cScaleLabel0: '#ffffff',
      cScaleLabel1: '#ffffff',
      cScaleLabel2: '#ffffff',
      cScaleLabel3: '#000000',
      cScaleLabel4: '#ffffff',
      cScaleLabel5: '#ffffff',
      cScaleLabel6: '#ffffff',
      cScaleLabel7: '#ffffff',
      pieOpacity: '1',
      xyChart: {
        backgroundColor: '#ffffff',
        titleColor: '#000000',
        xAxisTitleColor: '#000000',
        xAxisLabelColor: '#4a4a44',
        xAxisTickColor: '#003c74',
        xAxisLineColor: '#003c74',
        yAxisTitleColor: '#000000',
        yAxisLabelColor: '#4a4a44',
        yAxisTickColor: '#003c74',
        yAxisLineColor: '#003c74',
        plotColorPalette: '#316ac5,#3c9a3c,#d84b2a,#e8a33d,#6b87d6,#008080,#808000,#800080',
      },
      radar: {
        axisColor: '#003c74',
        axisStrokeWidth: 1.5,
        axisLabelFontSize: 12,
        curveOpacity: 0.3,
        curveStrokeWidth: 2,
        graticuleColor: '#7f9db9',
        graticuleStrokeWidth: 1,
        legendFontSize: 12,
        legendBoxFillColor: '#ffffff',
      },
      emUiFill: '#ffffff',
      emUiStroke: '#003c74',
      emProcessorFill: '#c1d2ee',
      emProcessorStroke: '#003c74',
      emReadModelFill: '#b5dcb5',
      emReadModelStroke: '#003c74',
      emCommandFill: '#a6caf0',
      emCommandStroke: '#003c74',
      emEventFill: '#e8a33d',
      emEventStroke: '#003c74',
      emSwimlaneBackgroundOdd: '#f4f3ee',
      emSwimlaneBackgroundStroke: '#7f9db9',
      emArrowhead: '#003c74',
      emRelationStroke: '#003c74',
      usecaseActorBkg: '#ece9d8',
      usecaseActorBorder: '#003c74',
      usecaseBkg: '#a6caf0',
      usecaseBorder: '#003c74',
      usecaseBoundaryBkg: '#ffffff',
      usecaseBoundaryBorder: '#003c74',
      usecaseIncludeLine: '#003c74',
      usecaseExtendLine: '#003c74',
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
      ? svg.replace(/color:#FFFFFF !important/g, 'color:#000000 !important').replace(/fill:#FFFFFF !important/g, 'fill:#000000 !important')
      : svg;
    // wardley 等图型自带样式表且忽略 themeCSS：在 SVG 末尾追加主题样式（同特异性后写覆盖）
    const themed = fixed.includes('/*gn-xp*/')
      ? fixed
      : fixed.replace('</svg>', `<style>${XP_THEME_CSS}</style></svg>`);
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