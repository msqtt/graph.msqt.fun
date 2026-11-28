import type { McpServer } from './server';

/* ============================================================
   MCP 传输层（纯前端）：
   1. window.graphNoteMCP.handle()  — headless 进程内调用
   2. postMessage                   — 同源 iframe / opener 宿主
   3. WebSocket 客户端              — 连接本地 stdio↔WS 桥接，供外部 AI 接入
   ============================================================ */

export type WsStatus = 'off' | 'connecting' | 'on' | 'error';

declare global {
  interface Window {
    graphNoteMCP?: {
      handle: (msg: unknown) => Promise<Record<string, unknown> | null>;
      tools: string[];
      transport: string;
    };
  }
}

export function installWindowHandle(server: McpServer) {
  window.graphNoteMCP = {
    handle: (msg) => server.handle(msg),
    tools: server.toolNames,
    transport: 'window',
  };
}

const MARK = '__graphNoteMCP';

export function installPostMessage(server: McpServer) {
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object' || data[MARK] !== true || !data.message) return;
    void server.handle(data.message).then((response) => {
      if (response === null) return;
      const src = event.source as Window | null;
      if (!src) return;
      try {
        src.postMessage({ [MARK]: true, response }, event.origin === 'null' ? '*' : event.origin);
      } catch {
        /* 目标窗口已关闭 */
      }
    });
  });
}

export class WsTransport {
  private ws: WebSocket | null = null;
  private server: McpServer;
  private url = '';
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retries = 0;
  private closedByUser = false;
  onStatus: ((s: WsStatus, detail?: string) => void) | null = null;

  constructor(server: McpServer) {
    this.server = server;
  }

  get status(): WsStatus {
    if (!this.ws) return 'off';
    switch (this.ws.readyState) {
      case WebSocket.CONNECTING: return 'connecting';
      case WebSocket.OPEN: return 'on';
      default: return 'error';
    }
  }

  get currentUrl(): string {
    return this.url;
  }

  connect(url: string) {
    this.disconnect();
    this.closedByUser = false;
    this.url = url;
    this.open();
  }

  private open() {
    this.onStatus?.('connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch (e) {
      this.onStatus?.('error', e instanceof Error ? e.message : String(e));
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.retries = 0;
      this.onStatus?.('on');
    };
    ws.onmessage = (ev) => {
      let msg: unknown;
      try { msg = JSON.parse(String(ev.data)); } catch { return; }
      void this.server.handle(msg).then((resp) => {
        if (resp !== null && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(resp));
        }
      });
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.closedByUser) {
        this.onStatus?.('off');
        return;
      }
      this.onStatus?.('error', '连接断开');
      this.scheduleRetry();
    };
    ws.onerror = () => {
      /* onclose 紧随其后处理重连 */
    };
  }

  private scheduleRetry() {
    if (this.closedByUser || this.retryTimer) return;
    const delay = Math.min(30000, 1000 * 2 ** Math.min(this.retries, 5));
    this.retries++;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.closedByUser) this.open();
    }, delay);
  }

  disconnect() {
    this.closedByUser = true;
    if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = null; }
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try { ws.close(); } catch { /* ignore */ }
    }
    this.onStatus?.('off');
  }
}