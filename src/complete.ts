import { detectType } from './types';

export interface Suggestion {
  label: string;
  kind: 'kw' | 'var';
  detail?: string;
}

const HEADERS = [
  'flowchart', 'graph', 'sequenceDiagram', 'classDiagram', 'stateDiagram-v2', 'erDiagram',
  'gantt', 'pie', 'journey', 'mindmap', 'timeline', 'gitGraph', 'quadrantChart',
  'requirementDiagram', 'architecture-beta', 'packet-beta', 'kanban', 'block-beta',
  'sankey-beta', 'xychart-beta', 'radar-beta', 'treemap-beta', 'eventmodeling',
  'venn-beta', 'ishikawa-beta', 'wardley-beta', 'cynefin-beta', 'treeView-beta',
  'usecase-beta', 'swimlane-beta', 'agentflow', 'railroad-beta', 'C4Context',
];

const SYNTAX: Record<string, string[]> = {
  flowchart: ['subgraph', 'end', 'direction', 'style', 'classDef', 'class', 'click', 'linkStyle', 'TD', 'TB', 'BT', 'RL', 'LR'],
  sequence: ['participant', 'actor', 'autonumber', 'title', 'loop', 'alt', 'else', 'opt', 'par', 'and', 'end', 'note', 'over', 'activate', 'deactivate', 'create', 'destroy', 'box', 'rect', 'critical', 'break', 'option', 'as'],
  class: ['class', 'namespace', 'note', 'direction', 'click', 'callback', 'link'],
  state: ['state', 'note', 'direction', 'as'],
  gantt: ['title', 'dateFormat', 'axisFormat', 'section', 'tickInterval', 'excludes', 'weekend', 'todayMarker', 'done', 'active', 'crit', 'after'],
  journey: ['title', 'section'],
  architecture: ['group', 'service', 'junction', 'in'],
  eventstorming: ['subgraph', 'end', 'style', 'classDef', 'direction'],
  eventmodeling: ['tf', 'rf', 'ui', 'cmd', 'evt', 'pcr', 'rmo', 'data', 'set', 'union'],
  gitGraph: ['commit', 'branch', 'checkout', 'merge', 'cherry-pick', 'id', 'tag', 'type'],
  er: ['title'],
  pie: ['title', 'showData'],
  mindmap: [],
  timeline: ['title', 'section'],
};

const RESERVED = new Set([
  ...HEADERS,
  ...Object.values(SYNTAX).flat(),
  'fill', 'stroke', 'color', 'style', 'end', 'as', 'in', 'over', 'note',
]);

const ID = '[A-Za-z_][A-Za-z0-9_-]*';

function stripLabels(line: string): string {
  return line
    .replace(/%%.*$/, '')
    .replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|\|[^|]*\|/g, ' ')
    .replace(/"[^"]*"/g, ' ');
}

function extractVars(source: string, type: string): Suggestion[] {
  const vars = new Map<string, string | undefined>();
  const add = (id: string, detail?: string) => {
    if (!RESERVED.has(id) && !vars.has(id)) vars.set(id, detail);
  };
  for (const raw of source.split('\n')) {
    const line = raw.replace(/%%.*$/, '');
    if (type === 'sequence') {
      for (const m of line.matchAll(new RegExp(`(?:participant|actor)\\s+(${ID})`, 'g'))) add(m[1]);
      for (const m of line.matchAll(new RegExp(`^\\s*(${ID})\\s*(?:->>|-->>|->|-->)`, 'gm'))) add(m[1]);
      continue;
    }
    if (type === 'architecture') {
      for (const m of line.matchAll(new RegExp(`(?:service|group|junction)\\s+(${ID})`, 'g'))) add(m[1]);
    }
    if (type === 'flowchart' || type === 'eventstorming' || type === 'unknown') {
      for (const m of line.matchAll(new RegExp(`(${ID})\\s*[\\[({]([^\\]\\)}]*)`, 'g'))) {
        add(m[1], m[2].replace(/["[\]{}()]/g, '').trim() || undefined);
      }
      if (/-->|---|==>|-\.->|==>|--x|--o|--\)|\bsubgraph\b/.test(line)) {
        for (const w of stripLabels(line).match(new RegExp(ID, 'g')) ?? []) add(w);
      }
      continue;
    }
    for (const w of stripLabels(line).match(new RegExp(ID, 'g')) ?? []) add(w);
  }
  return [...vars.entries()].map(([label, detail]) => ({ label, kind: 'var' as const, detail }));
}

/** 光标处的补全建议：语法关键词（按图型上下文）+ 源码已定义的变量/节点。 */
export function getSuggestions(source: string, caret: number): { start: number; items: Suggestion[] } | null {
  const before = source.slice(0, caret);
  const lineStart = before.lastIndexOf('\n') + 1;
  const lineBefore = before.slice(lineStart);
  if (lineBefore.includes('%%')) return null;
  if ((lineBefore.match(/"/g) ?? []).length % 2 === 1) return null;
  const pm = new RegExp(`${ID}$`).exec(lineBefore);
  if (!pm) return null;
  const prefix = pm[0];
  const type = detectType(source);
  const prior = source.slice(0, lineStart).replace(/%%[^\n]*/g, '').trim();
  const keywords = prior ? (SYNTAX[type] ?? HEADERS) : HEADERS;
  const lower = prefix.toLowerCase();
  const pool: Suggestion[] = [
    ...keywords.map((label) => ({ label, kind: 'kw' as const })),
    ...extractVars(source, type),
  ];
  const seen = new Set<string>();
  const items: Suggestion[] = [];
  for (const s of pool) {
    if (s.label === prefix || seen.has(s.label)) continue;
    if (!s.label.toLowerCase().startsWith(lower)) continue;
    seen.add(s.label);
    items.push(s);
    if (items.length >= 9) break;
  }
  if (!items.length) return null;
  return { start: caret - prefix.length, items };
}