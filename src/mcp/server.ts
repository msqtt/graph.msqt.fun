import { store } from '../store';
import { renderSource, validateSource } from '../render';
import { detectType, type LayoutMap, type Note } from '../types';

/* ============================================================
   MCP 服务核心（纯前端 headless）
   JSON-RPC 2.0 · protocol 2025-06-18 · tools capability
   不依赖任何 UI 交互：所有能力均可通过传输层直接调用
   ============================================================ */

export interface McpContext {
  /** 若目标笔记正在画布展示，实时应用布局 */
  applyLiveLayout(noteId: string, layout: LayoutMap): void;
  /** 导出画布当前状态（含手动布局）的 SVG */
  exportLiveSvg(noteId: string): string | null;
}

interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run: (args: Record<string, unknown>) => Promise<unknown>;
}

const PROTOCOL_VERSION = '2025-06-18';

function noteSummary(n: Note) {
  return {
    id: n.id,
    title: n.title,
    diagramType: detectType(n.source),
    updatedAt: new Date(n.updatedAt).toISOString(),
    layoutOffsets: Object.keys(n.layout).length,
  };
}

function requireNote(id: unknown): Note {
  if (typeof id !== 'string' || !id) throw new ToolError('参数 id 必填（笔记 ID）');
  const n = store.get(id);
  if (!n) throw new ToolError(`笔记不存在: ${id}`);
  return n;
}

class ToolError extends Error {}

function parseLayout(v: unknown): LayoutMap {
  if (typeof v !== 'object' || v === null) throw new ToolError('layout/offsets 必须是对象：{节点key: {dx, dy}}');
  const out: LayoutMap = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    const o = val as { dx?: unknown; dy?: unknown };
    if (typeof o?.dx !== 'number' || typeof o?.dy !== 'number') {
      throw new ToolError(`偏移项 ${k} 需要数值 dx/dy`);
    }
    out[k] = { dx: o.dx, dy: o.dy };
  }
  return out;
}

export class McpServer {
  private ctx: McpContext;
  private tools: ToolDef[];
  private initialized = false;

  constructor(ctx: McpContext) {
    this.ctx = ctx;
    this.tools = this.buildTools();
  }

  private buildTools(): ToolDef[] {
    return [
      {
        name: 'list_notes',
        description: '列出全部图形笔记（ID、标题、图表类型、更新时间、布局偏移数）。',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        run: async () => ({ notes: store.notes.map(noteSummary), activeNoteId: store.activeId }),
      },
      {
        name: 'create_note',
        description: '新建图形笔记。source 为 Mermaid 源码（支持 mermaid 12 全部图表语法）。创建前会校验语法。',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: '笔记标题' },
            source: { type: 'string', description: 'Mermaid 源码' },
          },
          required: ['source'],
          additionalProperties: false,
        },
        run: async (args) => {
          const source = String(args.source ?? '');
          const v = await validateSource(source);
          if (!v.ok) throw new ToolError(`Mermaid 语法错误: ${v.error}`);
          const n = store.create(String(args.title ?? 'AI 绘图'), source);
          return { note: noteSummary(n), rendered: true };
        },
      },
      {
        name: 'get_note',
        description: '读取笔记详情：标题、Mermaid 源码、手动布局偏移、图表类型。',
        inputSchema: {
          type: 'object',
          properties: { id: { type: 'string', description: '笔记 ID' } },
          required: ['id'],
          additionalProperties: false,
        },
        run: async (args) => {
          const n = requireNote(args.id);
          return { ...noteSummary(n), source: n.source, layout: n.layout };
        },
      },
      {
        name: 'update_note',
        description: '更新笔记标题 / Mermaid 源码 / 布局。更新源码会校验语法并实时重渲染。',
        inputSchema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            source: { type: 'string', description: '新的 Mermaid 源码' },
            layout: { type: 'object', description: '整体替换的手动布局 {key:{dx,dy}}' },
          },
          required: ['id'],
          additionalProperties: false,
        },
        run: async (args) => {
          const n = requireNote(args.id);
          if (args.source !== undefined) {
            const v = await validateSource(String(args.source));
            if (!v.ok) throw new ToolError(`Mermaid 语法错误: ${v.error}`);
          }
          const patch: Partial<Pick<Note, 'title' | 'source' | 'layout'>> = {};
          if (args.title !== undefined) patch.title = String(args.title);
          if (args.source !== undefined) patch.source = String(args.source);
          if (args.layout !== undefined) patch.layout = parseLayout(args.layout);
          const updated = store.update(n.id, patch)!;
          if (patch.layout) this.ctx.applyLiveLayout(n.id, patch.layout);
          return { note: noteSummary(updated), ok: true };
        },
      },
      {
        name: 'delete_note',
        description: '删除笔记（用户可在界面 Toast 中撤销）。',
        inputSchema: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
          additionalProperties: false,
        },
        run: async (args) => {
          const n = requireNote(args.id);
          store.delete(n.id);
          return { deleted: n.id, title: n.title };
        },
      },
      {
        name: 'render_diagram',
        description: '试渲染一段 Mermaid 源码（不保存）。返回 SVG 或语法错误，用于绘图前验证。',
        inputSchema: {
          type: 'object',
          properties: {
            source: { type: 'string' },
            includeSvg: { type: 'boolean', description: '是否在结果中包含 SVG 字符串，默认 false' },
          },
          required: ['source'],
          additionalProperties: false,
        },
        run: async (args) => {
          const res = await renderSource(String(args.source ?? ''));
          if (!res.ok) return { ok: false, error: res.error };
          return {
            ok: true,
            diagramType: detectType(String(args.source)),
            renderMs: res.ms,
            ...(args.includeSvg ? { svg: res.svg } : {}),
          };
        },
      },
      {
        name: 'set_layout',
        description: '调整笔记的手动布局。offsets 为相对自动布局的增量 {节点key:{dx,dy}}；key 即 mermaid 节点 ID（如 A、B、subGraph 用 cluster:ID）。replace=true 整体替换，默认合并。',
        inputSchema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            offsets: { type: 'object', description: '{key: {dx, dy}}' },
            replace: { type: 'boolean', description: 'true 时清空既有偏移' },
          },
          required: ['id', 'offsets'],
          additionalProperties: false,
        },
        run: async (args) => {
          const n = requireNote(args.id);
          const offsets = parseLayout(args.offsets);
          const layout = args.replace ? offsets : { ...n.layout, ...offsets };
          store.setLayout(n.id, layout);
          this.ctx.applyLiveLayout(n.id, layout);
          return { id: n.id, layout };
        },
      },
      {
        name: 'reset_layout',
        description: '清空笔记的全部手动布局偏移，恢复自动排版。',
        inputSchema: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
          additionalProperties: false,
        },
        run: async (args) => {
          const n = requireNote(args.id);
          store.setLayout(n.id, {});
          this.ctx.applyLiveLayout(n.id, {});
          return { id: n.id, layout: {} };
        },
      },
      {
        name: 'export_svg',
        description: '导出笔记当前状态的 SVG（包含手动布局调整）。',
        inputSchema: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
          additionalProperties: false,
        },
        run: async (args) => {
          const n = requireNote(args.id);
          const live = this.ctx.exportLiveSvg(n.id);
          if (live) return { id: n.id, svg: live };
          const res = await renderSource(n.source);
          if (!res.ok) throw new ToolError(`渲染失败: ${res.error}`);
          return { id: n.id, svg: res.svg };
        },
      },
      {
        name: 'get_app_state',
        description: '获取应用状态：当前活动笔记、笔记总数、支持的图表类型。',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        run: async () => ({
          activeNoteId: store.activeId,
          noteCount: store.notes.length,
          mermaidVersion: '12.x',
          app: 'GraphNote 图记',
        }),
      },
    ];
  }

  /** 处理单条 JSON-RPC 消息；通知返回 null。 */
  async handle(msg: unknown): Promise<Record<string, unknown> | null> {
    if (typeof msg !== 'object' || msg === null) {
      return this.rpcError(null, -32600, 'Invalid Request');
    }
    const m = msg as { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
    const id = m.id ?? null;
    const isNotification = m.id === undefined;

    if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') {
      return isNotification ? null : this.rpcError(id, -32600, 'Invalid Request');
    }

    try {
      switch (m.method) {
        case 'initialize': {
          this.initialized = true;
          const clientVersion = (m.params?.protocolVersion as string) ?? PROTOCOL_VERSION;
          return this.rpcResult(id, {
            protocolVersion: clientVersion === '2024-11-05' ? clientVersion : PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: 'graphnote-mcp', title: '图记 GraphNote', version: '1.0.0' },
            instructions: '纯前端 Mermaid 图形笔记。用 create_note/update_note 绘图，set_layout 调整节点布局，export_svg 导出。',
          });
        }
        case 'notifications/initialized':
        case 'initialized':
          return null;
        case 'ping':
          return this.rpcResult(id, {});
        case 'tools/list':
          return this.rpcResult(id, {
            tools: this.tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
          });
        case 'tools/call': {
          const name = m.params?.name as string;
          const args = (m.params?.arguments as Record<string, unknown>) ?? {};
          const tool = this.tools.find((t) => t.name === name);
          if (!tool) return this.rpcError(id, -32602, `未知工具: ${name}`);
          try {
            const result = await tool.run(args);
            return this.rpcResult(id, {
              content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
              isError: false,
            });
          } catch (e) {
            const text = e instanceof ToolError ? e.message : `工具执行失败: ${e instanceof Error ? e.message : String(e)}`;
            return this.rpcResult(id, { content: [{ type: 'text', text }], isError: true });
          }
        }
        case 'resources/list':
          return this.rpcResult(id, { resources: [] });
        case 'prompts/list':
          return this.rpcResult(id, { prompts: [] });
        default:
          return isNotification ? null : this.rpcError(id, -32601, `Method not found: ${m.method}`);
      }
    } catch (e) {
      return this.rpcError(id, -32603, `Internal error: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  private rpcResult(id: string | number | null, result: unknown) {
    return { jsonrpc: '2.0', id, result };
  }

  private rpcError(id: string | number | null, code: number, message: string) {
    return { jsonrpc: '2.0', id, error: { code, message } };
  }

  get toolNames(): string[] {
    return this.tools.map((t) => t.name);
  }

  get isInitialized(): boolean {
    return this.initialized;
  }
}