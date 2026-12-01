import { type Note, type AppState, type LayoutMap, type McpSettings, uid } from './types';

const KEY = 'graphnote.v1';
const MCP_KEY = 'graphnote.mcp.v1';
const SEED_CLEANED_KEY = 'graphnote.seedCleaned.v1';
// 旧版预置默认笔记的标题，仅用于一次性清理存量 localStorage
const LEGACY_SEED_TITLES = [
  '🚀 产品发布流程',
  '🔐 登录时序图',
  '🧠 图形笔记能力导图',
  '📅 迭代甘特图',
  '🏗️ 系统架构',
  '🌪️ 订单履约事件风暴',
  '🛒 购物车事件建模',
];

type Listener = () => void;

function emptyState(): AppState {
  return { notes: [], activeId: null };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      localStorage.setItem(SEED_CLEANED_KEY, '1');
      return emptyState();
    }
    const parsed = JSON.parse(raw) as AppState;
    if (!Array.isArray(parsed.notes)) return emptyState();
    for (const n of parsed.notes) {
      if (typeof n.source !== 'string') n.source = '';
      if (!n.layout || typeof n.layout !== 'object') n.layout = {};
    }
    if (!localStorage.getItem(SEED_CLEANED_KEY)) {
      parsed.notes = parsed.notes.filter((n) => !LEGACY_SEED_TITLES.includes(n.title));
      localStorage.setItem(SEED_CLEANED_KEY, '1');
    }
    if (parsed.activeId && !parsed.notes.some((n) => n.id === parsed.activeId)) {
      parsed.activeId = parsed.notes[0]?.id ?? null;
    }
    return parsed;
  } catch {
    return emptyState();
  }
}

class Store {
  private state: AppState = load();
  private listeners = new Set<Listener>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.persist();
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      /* 存储已满等异常不阻断交互 */
    }
  }

  private commit() {
    this.persist();
    this.emit();
  }

  get notes(): Note[] {
    return [...this.state.notes].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get activeId(): string | null {
    return this.state.activeId;
  }

  get active(): Note | null {
    return this.state.notes.find((n) => n.id === this.state.activeId) ?? null;
  }

  get(id: string): Note | null {
    return this.state.notes.find((n) => n.id === id) ?? null;
  }

  setActive(id: string) {
    if (this.state.activeId === id) return;
    this.state.activeId = id;
    this.commit();
  }

  create(title: string, source: string): Note {
    const now = Date.now();
    const note: Note = { id: uid(), title: title || '未命名笔记', source, layout: {}, createdAt: now, updatedAt: now };
    this.state.notes.push(note);
    this.state.activeId = note.id;
    this.commit();
    return note;
  }

  update(id: string, patch: Partial<Pick<Note, 'title' | 'source' | 'layout'>>): Note | null {
    const n = this.get(id);
    if (!n) return null;
    if (patch.title !== undefined) n.title = patch.title;
    if (patch.source !== undefined) n.source = patch.source;
    if (patch.layout !== undefined) n.layout = patch.layout;
    n.updatedAt = Date.now();
    this.commit();
    return n;
  }

  setLayout(id: string, layout: LayoutMap): Note | null {
    return this.update(id, { layout });
  }

  delete(id: string): Note | null {
    const idx = this.state.notes.findIndex((n) => n.id === id);
    if (idx < 0) return null;
    const [removed] = this.state.notes.splice(idx, 1);
    if (this.state.activeId === id) {
      this.state.activeId = this.notes[0]?.id ?? null;
    }
    this.commit();
    return removed;
  }

  restore(note: Note) {
    if (this.get(note.id)) return;
    this.state.notes.push(note);
    this.state.activeId = note.id;
    this.commit();
  }

  search(q: string): Note[] {
    const query = q.trim().toLowerCase();
    if (!query) return this.notes;
    return this.notes.filter(
      (n) => n.title.toLowerCase().includes(query) || n.source.toLowerCase().includes(query),
    );
  }
}

export const store = new Store();

/* ---- MCP 设置 ---- */
export function loadMcpSettings(): McpSettings {
  const fallback: McpSettings = { relayUrl: 'ws://127.0.0.1:8790', autoConnect: false };
  try {
    const raw = localStorage.getItem(MCP_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<McpSettings>) };
  } catch {
    return fallback;
  }
}

export function saveMcpSettings(s: McpSettings) {
  try {
    localStorage.setItem(MCP_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}