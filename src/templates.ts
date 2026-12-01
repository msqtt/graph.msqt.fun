import type { DiagramType } from './types';

export interface Template {
  type: DiagramType;
  name: string;
  en: string;
  desc: string;
  icon: string;
  color: string;
  source: string;
}

/** mermaid 官方 Event Modeling（v11.15+）：tf/rf 时间帧 + ui/cmd/evt/pcr/rmo 实体 + 命名空间泳道 */
export const EVENT_MODELING_SOURCE = `eventmodeling
tf 01 ui CartUI
tf 02 cmd AddItem { sku: string, qty: number }
tf 03 evt ItemAdded
rf 04 evt External.InventoryChanged
tf 05 pcr InventoryProcessor
tf 06 cmd ChangeInventory
tf 07 evt Cart.InventoryChanged
tf 08 rmo CartView ->> 03 ->> 07`;

/** 事件风暴 sticky 板（mermaid 无原生图型，以标记注释 + flowchart 承载，配色遵循 EventStorming 惯例） */
export const EVENT_STORMING_SOURCE = `%% graphnote:eventstorming
flowchart TB
  U1[买家]:::actor --> C1[提交订单]:::command
  subgraph 下单域
    C1 --> E1[订单已创建]:::event
    E1 --> P1[库存预留策略]:::policy
    E1 -.-> H1[? 超卖风险]:::hotspot
  end
  subgraph 支付域
    P1 --> C2[发起支付]:::command
    C2 --> E2[支付已完成]:::event
    C2 -.-> A1[订单聚合]:::aggregate
  end
  subgraph 履约域
    E2 --> C3[创建运单]:::command
    C3 --> E3[包裹已发出]:::event
    E3 -.-> R1[订单看板]:::readmodel
  end
  subgraph 售后域
    E3 --> E4[退款已完成]:::event
    E4 -.-> X1[支付网关]:::external
  end
  subgraph 图例
    direction LR
    L1[领域事件]:::event
    L2[命令]:::command
    L3[策略]:::policy
    L4[聚合]:::aggregate
    L5[读模型]:::readmodel
    L6[热点]:::hotspot
    L7[外部系统]:::external
    L8[角色]:::actor
    L1 ~~~ L2 ~~~ L3 ~~~ L4 ~~~ L5 ~~~ L6 ~~~ L7 ~~~ L8
  end
  E4 ~~~ L1
  classDef event fill:#e8a33d,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  classDef command fill:#a6caf0,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  classDef policy fill:#c1d2ee,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  classDef aggregate fill:#f5d7a1,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  classDef readmodel fill:#b5dcb5,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  classDef hotspot fill:#e8c6d8,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  classDef external fill:#ece9d8,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  classDef actor fill:#ffffe1,stroke:#003c74,stroke-width:1.5px,color:#000,font-size:12px
  style 下单域 fill:#ffffff,stroke:#003c74,stroke-width:1px
  style 支付域 fill:#ffffff,stroke:#003c74,stroke-width:1px
  style 履约域 fill:#ffffff,stroke:#003c74,stroke-width:1px
  style 售后域 fill:#ffffff,stroke:#003c74,stroke-width:1px
  style 图例 fill:#f4f3ee,stroke:#003c74,stroke-width:1px`;

export const TEMPLATES: Template[] = [
  {
    type: 'eventmodeling', name: '事件建模', en: 'Event Modeling', desc: 'mermaid 官方 tf/rf 时间帧语法', icon: '🧩', color: 'var(--blue)',
    source: EVENT_MODELING_SOURCE,
  },
  {
    type: 'eventstorming', name: '事件风暴', en: 'Event Storming', desc: 'DDD sticky 板：事件/命令/策略/聚合/热点', icon: '🌪', color: 'var(--orange)',
    source: EVENT_STORMING_SOURCE,
  },
  {
    type: 'flowchart', name: '流程图', en: 'Flowchart', desc: '节点 + 分支 + 子图', icon: '⧉', color: 'var(--main)',
    source: `flowchart TD
  A[开始] --> B{条件判断}
  B -->|是| C[执行处理]
  B -->|否| D[另一条路径]
  C --> E[结束]
  D --> E`,
  },
  {
    type: 'sequence', name: '时序图', en: 'Sequence', desc: '参与者消息往来', icon: '⇄', color: 'var(--blue)',
    source: `sequenceDiagram
  participant U as 用户
  participant F as 前端
  participant S as 服务端
  U->>F: 点击提交
  F->>S: POST /api/data
  S-->>F: 200 OK
  F-->>U: 显示成功`,
  },
  {
    type: 'class', name: '类图', en: 'Class', desc: '类结构与关系', icon: '◫', color: 'var(--purple)',
    source: `classDiagram
  class Animal {
    +String name
    +int age
    +makeSound() void
  }
  class Dog {
    +fetch() void
  }
  class Cat {
    +purr() void
  }
  Animal <|-- Dog
  Animal <|-- Cat`,
  },
  {
    type: 'state', name: '状态图', en: 'State', desc: '状态机迁移', icon: '◉', color: 'var(--purple)',
    source: `stateDiagram-v2
  [*] --> 待处理
  待处理 --> 进行中: 开始
  进行中 --> 已完成: 完成
  进行中 --> 已取消: 取消
  已完成 --> [*]
  已取消 --> [*]`,
  },
  {
    type: 'er', name: 'ER 图', en: 'ER Diagram', desc: '实体关系', icon: '⚏', color: '#b5d8d8',
    source: `erDiagram
  USER ||--o{ ORDER : "下单"
  ORDER ||--|{ LINE_ITEM : "包含"
  PRODUCT ||--o{ LINE_ITEM : "被购买"
  USER {
    string id
    string name
  }
  ORDER {
    string id
    date created
  }`,
  },
  {
    type: 'gantt', name: '甘特图', en: 'Gantt', desc: '项目排期', icon: '☰', color: 'var(--orange)',
    source: `gantt
  title 项目排期
  dateFormat YYYY-MM-DD
  section 设计
  需求调研 :a1, 2026-11-01, 7d
  原型设计 :a2, after a1, 5d
  section 开发
  前端实现 :b1, after a2, 10d
  联调测试 :b2, after b1, 5d`,
  },
  {
    type: 'pie', name: '饼图', en: 'Pie', desc: '占比分布', icon: '◔', color: 'var(--pink)',
    source: `pie title 时间分配
  "编码" : 45
  "会议" : 20
  "设计" : 20
  "摸鱼" : 15`,
  },
  {
    type: 'journey', name: '旅程图', en: 'Journey', desc: '用户体验旅程', icon: '➤', color: 'var(--green)',
    source: `journey
  title 用户购物旅程
  section 浏览
    搜索商品: 4: 用户
    查看详情: 3: 用户
  section 下单
    加入购物车: 5: 用户
    支付: 2: 用户, 系统
  section 收货
    等待配送: 2: 用户
    签收: 5: 用户`,
  },
  {
    type: 'mindmap', name: '思维导图', en: 'Mindmap', desc: '层级发散思考', icon: '✳', color: 'var(--green)',
    source: `mindmap
  root((图形笔记))
    渲染
      Mermaid 全语法
      实时预览
    布局
      自动排版
      手动拖拽
    接入
      MCP 工具
      AI 绘图`,
  },
  {
    type: 'timeline', name: '时间线', en: 'Timeline', desc: '里程碑事件', icon: '⟶', color: 'var(--orange)',
    source: `timeline
  title 产品里程碑
  2026 Q1 : 立项 : 原型
  2026 Q2 : 内测 : 反馈迭代
  2026 Q3 : 公测 : 正式上线
  2026 Q4 : 增长 : 生态建设`,
  },
  {
    type: 'gitGraph', name: 'Git 图', en: 'GitGraph', desc: '分支提交历史', icon: '⎇', color: '#e6d8b8',
    source: `gitGraph
  commit id: "init"
  branch dev
  commit id: "feat-a"
  commit id: "feat-b"
  checkout main
  merge dev id: "merge"
  commit id: "release"`,
  },
  {
    type: 'quadrant', name: '象限图', en: 'Quadrant', desc: '四象限分析', icon: '⊞', color: 'var(--pink)',
    source: `quadrantChart
  title 任务优先级
  x-axis 低紧急 --> 高紧急
  y-axis 低重要 --> 高重要
  quadrant-1 立即做
  quadrant-2 计划做
  quadrant-3 授权做
  quadrant-4 减少做
  修复线上Bug: [0.9, 0.9]
  技术重构: [0.3, 0.8]
  回复邮件: [0.7, 0.3]`,
  },
  {
    type: 'requirement', name: '需求图', en: 'Requirement', desc: '需求追踪', icon: '✓', color: 'var(--blue)',
    source: `requirementDiagram
  requirement "渲染需求" {
    id: 1
    text: "支持全部 Mermaid 语法"
    risk: medium
    verifymethod: test
  }
  element "渲染引擎" {
    type: module
  }
  "渲染引擎" - satisfies -> "渲染需求"`,
  },
  {
    type: 'sankey', name: '桑基图', en: 'Sankey', desc: '流量分配（ASCII 标签）', icon: '≋', color: 'var(--blue)',
    source: `sankey-beta

Salary,Savings,3000
Salary,Rent,4000
Salary,Living,2500
Savings,Invest,2000
Savings,Emergency,1000`,
  },
  {
    type: 'xychart', name: 'XY 图表', en: 'XY Chart', desc: '折线 / 柱状', icon: '📈', color: 'var(--green)',
    source: `xychart-beta
  title "月度活跃"
  x-axis ["一月", "二月", "三月", "四月", "五月", "六月"]
  y-axis "用户数" 0 --> 500
  bar [120, 180, 240, 300, 380, 460]
  line [120, 180, 240, 300, 380, 460]`,
  },
  {
    type: 'block', name: '框图', en: 'Block', desc: '块状布局', icon: '▦', color: 'var(--main)',
    source: `block-beta
  columns 3
  a["输入"] b["处理"] c["输出"]
  a --> b --> c
  d["存储"]:3
  b --> d`,
  },
  {
    type: 'packet', name: '报文图', en: 'Packet', desc: '协议位字段', icon: '▤', color: '#b5d8d8',
    source: `packet-beta
  0-15: "源端口"
  16-31: "目的端口"
  32-63: "序列号"
  64-95: "确认号"
  96-103: "数据偏移"
  104-111: "标志位"
  112-127: "窗口大小"`,
  },
  {
    type: 'architecture', name: '架构图', en: 'Architecture', desc: '云服务拓扑', icon: '⛁', color: 'var(--purple)',
    source: `architecture-beta
  group api(cloud)[API 层]
  service db(database)[数据库] in api
  service server(server)[服务端] in api
  service disk(disk)[存储] in api
  service client(internet)[客户端]
  client:R --> L:server
  server:B --> T:db
  server:R --> L:disk`,
  },
  {
    type: 'radar', name: '雷达图', en: 'Radar', desc: '多维能力评估', icon: '✦', color: 'var(--pink)',
    source: `radar-beta
  axis a["渲染"], b["布局"], c["接入"], d["导出"], e["性能"]
  curve current["当前版本"]{9, 8, 7, 8, 9}
  curve target["目标版本"]{10, 10, 9, 9, 10}
  max 10
  min 0`,
  },
  {
    type: 'treemap', name: '矩形树图', en: 'Treemap', desc: '层级占比', icon: '▣', color: 'var(--orange)',
    source: `treemap-beta
  "总预算"
    "研发": 45
    "市场": 25
    "运营": 20
    "行政": 10`,
  },
  {
    type: 'kanban', name: '看板', en: 'Kanban', desc: '任务列', icon: '▥', color: 'var(--main)',
    source: `kanban
  todo[待办]
    task1[设计评审]
    task2[编写文档]
  doing[进行中]
    task3[布局引擎]
  done[已完成]
    task4[渲染管线]`,
  },
  {
    type: 'c4', name: 'C4 图', en: 'C4', desc: '系统上下文', icon: '⬚', color: 'var(--blue)',
    source: `C4Context
  title 系统上下文图
  Person(user, "用户")
  System(app, "图形笔记", "纯前端绘图")
  System_Ext(ai, "AI 助手", "通过 MCP 接入")
  Rel(user, app, "绘制与调整")
  Rel(ai, app, "MCP 工具调用")`,
  },
  {
    type: 'swimlane', name: '泳道图', en: 'Swimlane', desc: '按职责分道的流程', icon: '🏊', color: 'var(--main)',
    source: `swimlane-beta LR
  subgraph user[用户]
    A[发起请求]
    E[接收结果]
  end
  subgraph sys[系统]
    B[处理请求]
    C{校验通过?}
    D[返回错误]
  end
  A --> B --> C
  C -->|是| E
  C -->|否| D --> E`,
  },
  {
    type: 'usecase', name: '用例图', en: 'Use Case', desc: '角色与系统用例', icon: '👤', color: 'var(--blue)',
    source: `usecase-beta
direction LR
actor U(用户)
actor A(AI 助手)
systemBoundary app["图形笔记"]
  Draw(绘制图形)
  Layout(调整布局)
  Export(导出分享)
end
U --> Draw
U --> Layout
A --> Draw
Draw ..> : include Export`,
  },
  {
    type: 'venn', name: '韦恩图', en: 'Venn', desc: '集合交叠关系', icon: '◒', color: 'var(--pink)',
    source: `venn-beta
  set A["前端"]
  set B["设计"]
  set C["工程"]
  union A,B
  union B,C
  style A fill:#f5d7a1,stroke:#003c74
  style B fill:#e8c6d8,stroke:#003c74
  style C fill:#a6caf0,stroke:#003c74`,
  },
  {
    type: 'ishikawa', name: '鱼骨图', en: 'Ishikawa', desc: '因果分析（石川图）', icon: '🐟', color: 'var(--orange)',
    source: `ishikawa-beta
  渲染卡顿
  人员
    经验不足
    培训缺失
  方法
    流程混乱
  设备
    性能不足`,
  },
  {
    type: 'wardley', name: '沃德利图', en: 'Wardley Map', desc: '价值链演化地图', icon: '🗺', color: 'var(--green)',
    source: `wardley-beta
title GraphNote Value Chain
anchor User [0.95, 0.6]
component GraphNote [0.78, 0.6]
component RenderEngine [0.6, 0.78]
component LayoutEngine [0.5, 0.55]
component Mermaid [0.2, 0.85]
User -> GraphNote
GraphNote -> RenderEngine
GraphNote -> LayoutEngine
RenderEngine -> Mermaid
evolve LayoutEngine 0.7`,
  },
  {
    type: 'cynefin', name: 'Cynefin 图', en: 'Cynefin', desc: '决策域框架', icon: '🧭', color: 'var(--purple)',
    source: `cynefin-beta
  clear
    "已知流程"
  complicated
    "性能调优"
  complex
    "用户增长"
  chaotic
    "线上故障"`,
  },
  {
    type: 'treeView', name: '树状目录', en: 'TreeView', desc: '文件目录结构', icon: '🗂', color: '#e6d8b8',
    source: `treeView-beta
  "graph.msqt.fun"
    "src"
      "main.ts"
      "render.ts"
    "e2e"
      "test.mjs"
    "package.json"`,
  },
  {
    type: 'agentflow', name: '智能体流程', en: 'Agentflow', desc: 'AI Agent 工作流', icon: '🤖', color: 'var(--green)',
    source: `agentflow
  start([开始]) --> t1[理解需求]
  t1 --> d1{是否清晰}
  d1 -->|是| t2[生成图形]
  d1 -->|否| t3[追问]
  t3 --> t1
  t2 --> fin([结束])`,
  },
  {
    type: 'railroad', name: '铁路图', en: 'Railroad', desc: '语法铁路图', icon: '🛤', color: '#b5d8d8',
    source: `railroad-beta
diagram = sequence(terminal("flowchart"), choice(terminal("TD"), terminal("LR")), nonterminal("statements"));`,
  },
];

export const SEED_NOTES: Array<{ title: string; source: string }> = [
  {
    title: '🚀 产品发布流程',
    source: `flowchart TD
  Start([启动发布]) --> Check{检查清单}
  subgraph 准备阶段
    Check -->|通过| Build[构建产物]
    Check -->|未通过| Fix[修复问题]
    Fix --> Check
    Build --> Test[E2E 测试]
  end
  subgraph 发布阶段
    Test -->|全部通过| Stage[预发布验证]
    Test -->|存在失败| Fix
    Stage --> Prod[正式上线]
  end
  Prod --> Monitor[监控告警]
  Monitor --> Done([完成])
  style Start fill:#b5dcb5,stroke:#003c74,stroke-width:1.5px
  style Done fill:#b5dcb5,stroke:#003c74,stroke-width:1.5px
  style Prod fill:#f5d7a1,stroke:#003c74,stroke-width:1.5px
  style Fix fill:#d84b2a,stroke:#003c74,stroke-width:1.5px,color:#fff`,
  },
  {
    title: '🔐 登录时序图',
    source: `sequenceDiagram
  autonumber
  actor U as 用户
  participant F as 前端
  participant G as 网关
  participant A as 认证服务
  participant D as 数据库
  U->>F: 输入账号密码
  F->>G: POST /login
  G->>A: 转发请求
  A->>D: 查询用户
  D-->>A: 用户记录
  alt 密码正确
    A-->>G: 签发 JWT
    G-->>F: 200 + Token
    F-->>U: 跳转首页
  else 密码错误
    A-->>G: 401
    G-->>F: 错误信息
    F-->>U: 提示重试
  end`,
  },
  {
    title: '🧠 图形笔记能力导图',
    source: `mindmap
  root((图记<br/>GraphNote))
    渲染引擎
      Mermaid 12 全语法
      33 种图表类型
      实时错误提示
    手动布局
      节点拖拽
      连线自动重路由
      布局持久化
      一键重置
    AI 接入
      MCP 协议
      headless 工具调用
      WebSocket 桥接
    导出
      SVG 矢量
      PNG 位图`,
  },
  {
    title: '📅 迭代甘特图',
    source: `gantt
  title GraphNote 迭代计划
  dateFormat YYYY-MM-DD
  axisFormat %m-%d
  section 核心
  渲染管线       :done, r1, 2026-11-10, 6d
  手动布局引擎   :done, r2, after r1, 8d
  section 接入
  MCP 服务核心   :active, m1, after r2, 5d
  传输与桥接     :m2, after m1, 4d
  section 质量
  E2E 测试       :t1, after m2, 4d
  修复与打磨     :t2, after t1, 3d`,
  },
  {
    title: '🏗️ 系统架构',
    source: `architecture-beta
  group cloud(cloud)[浏览器]
  service ui(server)[UI 层] in cloud
  service engine(server)[渲染引擎] in cloud
  service store(database)[本地存储] in cloud
  service mcp(internet)[MCP 服务] in cloud
  service ai(internet)[AI 助手]
  ui:R --> L:engine
  ui:B --> T:store
  engine:R --> L:mcp
  ai:L --> R:mcp`,
  },
  {
    title: '🌪️ 订单履约事件风暴',
    source: EVENT_STORMING_SOURCE,
  },
  {
    title: '🛒 购物车事件建模',
    source: EVENT_MODELING_SOURCE,
  },
];