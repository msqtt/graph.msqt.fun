#!/usr/bin/env node
/**
 * GraphNote MCP 桥接器：stdio（AI 客户端）↔ WebSocket（浏览器中的应用）
 *
 * 用法：
 *   node bridge/mcp-bridge.mjs [--port 8790]
 *
 * AI 客户端（Claude Desktop / Cursor / Cline 等）以 stdio 方式启动本脚本；
 * 浏览器中的图记应用作为 WebSocket 客户端连接 ws://127.0.0.1:<port>。
 * 本脚本只做透明转发，MCP 服务逻辑完全运行在浏览器前端（headless）。
 */
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import readline from 'node:readline';

const portArgIdx = process.argv.indexOf('--port');
const PORT = Number(
  portArgIdx >= 0 ? process.argv[portArgIdx + 1] : process.env.GRAPHNOTE_MCP_PORT || 8790,
);

const httpServer = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('GraphNote MCP bridge: WebSocket endpoint at ws://127.0.0.1:' + PORT + '\n');
});
const wss = new WebSocketServer({ server: httpServer });

let browser = null;

wss.on('connection', (ws) => {
  browser = ws;
  process.stderr.write(`[graphnote-bridge] 浏览器已连接\n`);
  ws.on('message', (data) => {
    const text = data.toString();
    try {
      JSON.parse(text);
    } catch {
      return;
    }
    process.stdout.write(text + '\n');
  });
  ws.on('close', () => {
    if (browser === ws) browser = null;
    process.stderr.write(`[graphnote-bridge] 浏览器断开\n`);
  });
});

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const text = line.trim();
  if (!text) return;
  let msg;
  try {
    msg = JSON.parse(text);
  } catch {
    return;
  }
  if (browser && browser.readyState === 1) {
    browser.send(text);
  } else if (msg.id !== undefined) {
    const err = {
      jsonrpc: '2.0',
      id: msg.id,
      error: {
        code: -32000,
        message: '图记浏览器端未连接。请打开应用并在「AI 接入」中连接 ws://127.0.0.1:' + PORT,
      },
    };
    process.stdout.write(JSON.stringify(err) + '\n');
  }
});

rl.on('close', () => {
  process.stderr.write('[graphnote-bridge] stdin 关闭，退出\n');
  process.exit(0);
});

httpServer.listen(PORT, '127.0.0.1', () => {
  process.stderr.write(`[graphnote-bridge] WebSocket 监听 ws://127.0.0.1:${PORT}\n`);
});