const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ESC[c]);

const KEYWORDS = new Set([
  'flowchart', 'graph', 'sequenceDiagram', 'classDiagram', 'stateDiagram', 'stateDiagram-v2',
  'erDiagram', 'journey', 'gantt', 'pie', 'quadrantChart', 'requirementDiagram', 'mindmap',
  'timeline', 'gitGraph', 'C4Context', 'C4Container', 'C4Component', 'C4Dynamic', 'C4Deployment',
  'architecture-beta', 'packet-beta', 'kanban', 'block-beta', 'sankey-beta', 'radar-beta',
  'xychart-beta', 'treemap-beta',
  'eventmodeling', 'venn-beta', 'ishikawa-beta', 'ishikawa', 'wardley-beta', 'cynefin-beta',
  'treeView-beta', 'usecase-beta', 'swimlane-beta', 'agentflow', 'railroad-beta',
  'tf', 'rf', 'ui', 'cmd', 'evt', 'pcr', 'rmo', 'data', 'set', 'union',
  'anchor', 'component', 'evolve', 'systemBoundary', 'include', 'extend',
  'clear', 'complicated', 'complex', 'chaotic', 'diagram', 'sequence', 'choice',
  'optional', 'repetition', 'terminal', 'nonterminal', 'special',
  'subgraph', 'end', 'direction', 'style', 'classDef', 'class', 'click', 'linkStyle',
  'activate', 'deactivate', 'note', 'over', 'loop', 'alt', 'else', 'opt', 'par', 'and',
  'rect', 'critical', 'break', 'option', 'box', 'participant', 'actor', 'create', 'destroy',
  'autonumber', 'title', 'section', 'dateFormat', 'axisFormat', 'tickInterval', 'excludes',
  'weekend', 'todayMarker', 'curve', 'showData', 'accTitle', 'accDescr', 'as',
]);
const DIRECTIONS = new Set(['TD', 'TB', 'BT', 'RL', 'LR']);

const TOKEN = /(%%[^\n]*)|("(?:[^"\\\n]|\\.)*"?)|(#[0-9a-fA-F]{3,8}\b)|(<-->|<-->>|-->|->>|-->>|==>|===|-.->|-\.-|--x|--o|--\)|\|--|x--x|o--o|\|\|--|\|--|<--|=>>|->|<-|--|==)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*)|([\[\]{}()])/g;

/** Mermaid 源码 → 高亮 HTML（逐逻辑行 div，与 textarea 的 pre 排版一一对应）。 */
export function highlightMermaid(source: string, errorLine = 0): string {
  const lines = source.split('\n');
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let depth = 0;
    let html = '';
    let last = 0;
    TOKEN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = TOKEN.exec(line))) {
      html += esc(line.slice(last, m.index));
      last = m.index + m[0].length;
      const [tok, com, str, hex, op, num, word, br] = m;
      if (com) html += `<span class="tk-com">${esc(tok)}</span>`;
      else if (str) html += `<span class="tk-str">${esc(tok)}</span>`;
      else if (hex) html += `<span class="tk-hex" style="color:${tok}">${esc(tok)}</span>`;
      else if (op) html += `<span class="tk-op">${esc(tok)}</span>`;
      else if (num) html += `<span class="tk-num">${esc(tok)}</span>`;
      else if (br) {
        if (br === '[' || br === '(' || br === '{') depth++;
        else depth = Math.max(0, depth - 1);
        html += `<span class="tk-br">${esc(tok)}</span>`;
      } else if (word) {
        if (depth > 0) html += `<span class="tk-label">${esc(tok)}</span>`;
        else if (KEYWORDS.has(word)) html += `<span class="tk-kw">${esc(tok)}</span>`;
        else if (DIRECTIONS.has(word)) html += `<span class="tk-dir">${esc(tok)}</span>`;
        else html += `<span class="tk-id">${esc(tok)}</span>`;
      }
    }
    html += esc(line.slice(last));
    out += `<div class="cl${errorLine === i + 1 ? ' cl-err' : ''}">${html}</div>`;
  }
  return out;
}