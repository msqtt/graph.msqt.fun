# 图记 GraphNote

纯前端 Mermaid 图形笔记。neobrutalism 视觉（奶油纸底 + 粗黑边 + 硬阴影 + 高饱和色块），
mermaid 12 全语法渲染，自动布局之上可手动拖拽调整，内置 headless MCP 服务供 AI 接入绘图。
无后端、无账号，数据保存在浏览器 localStorage，字体自托管，可完全离线运行。

## 快速开始

```bash
pnpm install
pnpm dev        # http://localhost:5190
pnpm build      # tsc 类型检查 + vite 产物到 dist/
pnpm preview    # 预览生产构建
pnpm test:e2e   # Playwright 浏览器端到端测试（需先 pnpm dev）
```

## 功能

- **全语法画图**：flowchart、sequence、class、state、er、journey、gantt、pie、quadrant、
  xyChart、sankey、radar、mindmap、timeline、gitGraph、C4、architecture、packet、kanban、
  block、requirement、treemap 等 mermaid 12 全部内置图型（zenuml 不在 mermaid 12 官方 bundle 内），23 套一键模板。
- **事件风暴**：mermaid 无原生事件风暴图型，约定 `%% graphnote:eventstorming` 标记的 flowchart sticky 板
  （事件 / 命令 / 策略 / 聚合 / 读模型 / 热点 / 外部系统 / 角色八色便利贴），模板一键插入，
  打开时以可读缩放顶部锚定，整板可平移缩放查看。
- **全图型新粗野主义默认风格**：所有图型内部默认即墨线描边 + 硬阴影 + 调色板填充 + 加粗标签
  （themeCSS 内嵌进每张 SVG，导出 SVG/PNG 同样保留），无需手写 classDef。
- **手动布局**：拖拽节点 / 子图整体 / 时序图参与者，连线自动重路由；偏移相对自动布局持久化，
  刷新不丢；支持撤销（Ctrl+Z）、一键重置、适应画布、滚轮缩放、空白平移。
- **笔记管理**：新建 / 重命名 / 删除（可撤销）/ 搜索 / 模板插入 / 语法错误定位提示。
- **代码区语法高亮**：关键字 / 方向 / 连线操作符 / 字符串 / 注释 / 数字 / 色值（按自身颜色着色）分词着色，
  错误行红色标记；透明 textarea + 背后高亮层实现，滚动逐像素同步，中文输入法组合期间自动回落原文。
- **行号与补全**：左侧行号栏随滚动同步、错误行标红；输入时弹出补全（按图型上下文的语法关键词 +
  源码已定义的节点 / 参与者等变量，变量附标签预览），↑↓ 选择、Tab/Enter 接受、Esc 关闭。
- **导出**：SVG（保留手动布局）、PNG（2x，自动展平 HTML 标签）、复制源码。
- **移动端**：侧栏抽屉 + 代码 / 画布切换。

## AI 接入（MCP）

MCP 服务完全运行在页面内（headless，JSON-RPC 2.0，protocol 2025-06-18），提供 10 个工具：
`list_notes` `create_note` `get_note` `update_note` `delete_note` `render_diagram`
`set_layout` `reset_layout` `export_svg` `get_app_state`。

三种接入方式（应用内「AI 接入」按钮有完整配置与复制按钮）：

1. **WebSocket 桥接（推荐，Claude / Cursor / Cline 等 stdio 客户端）**

   ```bash
   node bridge/mcp-bridge.mjs --port 8790
   ```

   浏览器「AI 接入」对话框中填 `ws://127.0.0.1:8790` 并连接（或 URL 加 `?relay=ws://127.0.0.1:8790`）。
   客户端配置：

   ```json
   {
     "mcpServers": {
       "graphnote": {
         "command": "node",
         "args": ["<项目路径>/bridge/mcp-bridge.mjs", "--port", "8790"]
       }
     }
   }
   ```

   桥接器把 stdio JSON-RPC 转发到浏览器页面执行，AI 建的图实时出现在画布上。

2. **页面内 headless 句柄（自动化 / 测试）**

   ```js
   await window.graphNoteMCP.handle({
     jsonrpc: '2.0', id: 1, method: 'tools/call',
     params: { name: 'create_note', arguments: { title: 'AI 绘图', source: 'flowchart TD\n  A-->B' } },
   });
   ```

3. **postMessage**：向窗口发送 `{ __graphNoteMCP: true, message: {JSON-RPC} }`，响应经同通道返回。

## 测试

`e2e/test.mjs` 覆盖 16 组场景（启动空状态与自建夹具、23 种语法渲染与 SVG 消毒、事件风暴与全局主题、搜索新建编辑、
代码高亮、拖拽 / 撤销 / 重置 / 持久化、子图与时序参与者拖拽、MCP headless / postMessage / stdio 桥接全链路、
SVG/PNG 导出、删除撤销、重命名、缩放、移动端、MCP 对话框、控制台零报错），95 项断言，截图存于 `e2e/shots/`。

## 技术栈

Vite + 原生 TypeScript（无框架）、mermaid 12、自研布局引擎（SVG 几何命中 + 偏移持久化 + 贝塞尔连线重路由）、
Playwright（chrome channel）E2E。