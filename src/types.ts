export interface LayoutOffset {
  dx: number;
  dy: number;
}

export type LayoutMap = Record<string, LayoutOffset>;

export interface Note {
  id: string;
  title: string;
  source: string;
  layout: LayoutMap;
  createdAt: number;
  updatedAt: number;
}

export interface AppState {
  notes: Note[];
  activeId: string | null;
}

export interface McpSettings {
  relayUrl: string;
  autoConnect: boolean;
}

export const DIAGRAM_TYPES = [
  'flowchart', 'sequence', 'class', 'state', 'er', 'gantt', 'pie', 'journey',
  'mindmap', 'timeline', 'gitGraph', 'quadrant', 'requirement', 'sankey',
  'xychart', 'block', 'packet', 'architecture', 'radar', 'treemap', 'kanban',
  'c4', 'eventmodeling', 'eventstorming', 'venn', 'ishikawa', 'wardley',
  'cynefin', 'treeView', 'usecase', 'swimlane', 'agentflow', 'railroad', 'unknown',
] as const;

export type DiagramType = (typeof DIAGRAM_TYPES)[number];

export function detectType(source: string): DiagramType {
  // 事件风暴：mermaid 无原生图型，约定以 %% graphnote:eventstorming 标记的 flowchart sticky 板
  if (/(^|\n)%%\s*graphnote:eventstorming/.test(source)) return 'eventstorming';
  const s = source.replace(/^\s*(%%[^\n]*\n\s*)*/, '').trimStart();
  const first = s.split(/[\s\n]/, 1)[0]?.toLowerCase() ?? '';
  const map: Array<[RegExp, DiagramType]> = [
    [/^(flowchart|graph)/, 'flowchart'],
    [/^sequencediagram/, 'sequence'],
    [/^classdiagram/, 'class'],
    [/^statediagram/, 'state'],
    [/^erdiagram/, 'er'],
    [/^gantt/, 'gantt'],
    [/^pie/, 'pie'],
    [/^journey/, 'journey'],
    [/^mindmap/, 'mindmap'],
    [/^timeline/, 'timeline'],
    [/^gitgraph/, 'gitGraph'],
    [/^quadrantchart/, 'quadrant'],
    [/^requirementdiagram/, 'requirement'],
    [/^sankey/, 'sankey'],
    [/^xychart/, 'xychart'],
    [/^block/, 'block'],
    [/^packet/, 'packet'],
    [/^architecture/, 'architecture'],
    [/^radar/, 'radar'],
    [/^treemap/, 'treemap'],
    [/^kanban/, 'kanban'],
    [/^c4/, 'c4'],
    [/^eventmodeling/, 'eventmodeling'],
    [/^venn/, 'venn'],
    [/^ishikawa/, 'ishikawa'],
    [/^wardley/, 'wardley'],
    [/^cynefin/, 'cynefin'],
    [/^treeview/, 'treeView'],
    [/^usecase/, 'usecase'],
    [/^swimlane/, 'swimlane'],
    [/^agentflow/, 'agentflow'],
    [/^railroad/, 'railroad'],
  ];
  for (const [re, t] of map) if (re.test(first)) return t;
  return 'unknown';
}

export const TYPE_LABELS: Record<string, string> = {
  flowchart: '流程图',
  sequence: '时序图',
  class: '类图',
  state: '状态图',
  er: 'ER 图',
  gantt: '甘特图',
  pie: '饼图',
  journey: '旅程图',
  mindmap: '思维导图',
  timeline: '时间线',
  gitGraph: 'Git 图',
  quadrant: '象限图',
  requirement: '需求图',
  sankey: '桑基图',
  xychart: 'XY 图表',
  block: '框图',
  packet: '报文图',
  architecture: '架构图',
  radar: '雷达图',
  treemap: '矩形树图',
  kanban: '看板',
  c4: 'C4 图',
  eventmodeling: '事件建模',
  eventstorming: '事件风暴',
  venn: '韦恩图',
  ishikawa: '鱼骨图',
  wardley: '沃德利图',
  cynefin: 'Cynefin 图',
  treeView: '树状目录',
  usecase: '用例图',
  swimlane: '泳道图',
  agentflow: '智能体流程',
  railroad: '铁路图',
  unknown: '未知',
};

export function badgeClass(t: string): string {
  const known = [
    'flowchart', 'sequence', 'class', 'state', 'mindmap', 'gantt', 'timeline', 'pie',
    'quadrant', 'radar', 'treemap', 'er', 'eventstorming', 'eventmodeling', 'venn',
    'ishikawa', 'wardley', 'cynefin', 'treeView', 'usecase', 'swimlane', 'agentflow', 'railroad',
  ];
  if (known.includes(t)) return `badge-${t}`;
  if (t === 'gitGraph') return 'badge-git';
  return 'badge-other';
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}