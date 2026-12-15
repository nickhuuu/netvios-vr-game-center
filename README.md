# NetVios VR Game Center · 游戏广场

> 面向主机与 VR 社区玩家的**零外部依赖全栈游戏社区工作台**：完整覆盖 **游戏大厅发现 → 结构化组队与智能匹配 → 攻略问答与最佳答案 → 近实时同步与增强搜索 → 个人攻略知识库 → VR 设备档案 / 活动日程 / 游戏社区中心 / 隐私治理 / 订阅动态 → 小核本地多轮助手** 全链路业务闭环。

<p align="center">
  <a href="https://nickhuuu.github.io/netvios-vr-game-center/"><img src="docs/assets/btn-demo.svg" width="224" height="54" alt="在线体验 Demo" /></a>
</p>

<p align="center">
  <a href="https://nickhuuu.github.io/netvios-vr-game-center/"><img src="https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2563EB?logo=githubpages&logoColor=white" alt="Live Frontend Demo" /></a>
  <a href="https://github.com/nickhuuu/netvios-vr-game-center/actions/workflows/ci.yml"><img src="https://github.com/nickhuuu/netvios-vr-game-center/actions/workflows/ci.yml/badge.svg" alt="CI Contract & Evaluation" /></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white" alt="Node.js >= 20" />
  <img src="https://img.shields.io/badge/Dependencies-0%20External-00b894" alt="0 External Dependencies" />
  <img src="https://img.shields.io/badge/Frontend-Vanilla%20JS%20%2F%20CSS-f7df1e?logo=javascript&logoColor=black" alt="Vanilla JS / CSS" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-e17055" alt="PolyForm Noncommercial 1.0.0" /></a>
</p>

---

## 🌐 在线体验 vs 本地正式服务

| 维度 | 线上静态体验版（`gh-pages` 分支） | 本地正式服务（`main` 分支） |
| --- | --- | --- |
| **访问方式** | [打开 GitHub Pages 在线预览](https://nickhuuu.github.io/netvios-vr-game-center/)（免部署） | `node main.js` → `http://127.0.0.1:8000` |
| **运行机制** | 浏览器内运行同源 `src/forum.js` + `src/demo-runtime.js` 模拟层，`localStorage` 持久化 | Node.js 20+ 原生 HTTP 服务，纯内存存储，**零第三方依赖、零外网请求** |
| **初始数据** | 预置 12 位玩家、36 篇全游戏/全版块讨论、多层评论、私聊与 V4/VR 扩展样例，顶部支持一键切号 | **标准空库启动**，保留全部原始 26 条考核接口与契约 100% 兼容 |
| **适用场景** | 快速浏览界面、多账号交互体验与小核多轮问答演示 | 正式功能验收、契约自测与双标签页跨账号实测 |

---

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/structured-squad.png" alt="结构化组队详情" /><br />
      <sub>结构化组队详情 · 角色槽位、成员进度与审批流转</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/assistant-multiturn.png" alt="小核本地多轮助手" /><br />
      <sub>「小核」本地多轮助手 · 上下文追问、草稿生成与确认执行</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/vr-device-reports.png" alt="VR 设备档案与体验报告" /><br />
      <sub>VR 设备档案与体验报告 · 头显配置、隐私可见性与玩家实测</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/game-community-hub.png" alt="游戏专属社区中心" /><br />
      <sub>游戏专属社区中心 · 按游戏聚合招募、热门攻略、问答与体验情报</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/knowledge-base.png" alt="个人攻略知识库" /><br />
      <sub>个人攻略知识库 · 自定义收藏夹、个人笔记、标签与联合检索</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/lobby-mobile.png" alt="移动端自适应布局" /><br />
      <sub>移动端自适应布局 · 320px–1440px 多档视口零横向溢出</sub>
    </td>
  </tr>
</table>

---

## 核心亮点

### 1. 原始社区契约与交互闭环（100% 兼容）
- **账户与凭据安全**：注册/登录/退出（单 token 撤销）/改昵称/改密（全 token 撤销）；密码采用 16 字节随机盐 + `scryptSync` + `timingSafeEqual`，永不回显。
- **游戏大厅与分版讨论**：8 款游戏 + 4 大版块交集筛选、关键词检索、最新/热门排序、分页控制与作者越权防护；支持任意层级楼中楼回复与删评子树级联清理。
- **关注、收藏、私聊与通知**：打开会话自动标已读并同步清理关联 `MESSAGE` 通知；快速切换会话具备请求序号防竞态与单会话草稿隔离；同事件同接收者通知严格去重（`REPLY` 优先）。
- **「小核」本地多轮助手**：零外部 API 的确定性状态机，支持跨轮游戏/版块继承、缺失槽位追问、中途改口、否定转折取消草稿与多游戏歧义拒绝盲猜；所有写操作均需用户显式确认。

### 2. 第一轮能力升级（6 项核心社区能力）
- **结构化组队与可解释匹配**：玩家组队画像 + 队伍槽位/时间/角色要求 + 申请/审批/退出/移出闭环 + `GET /api/squads/match`（硬约束过滤 + 时段重合分钟数与放宽建议），兼容原有纯文本招募帖。
- **攻略问答与最佳答案**：问题求助版块「未解决 / 已解决」筛选、楼主采纳/更换/取消最佳答案、评论点赞与删评子树自动回退。
- **近实时社区同步**：只读 `GET /api/sync`（`syncVersion` 快路径）+ 前端 `SyncManager` 自适应轮询、单飞去重与断网无感恢复，不改变原接口已读语义。
- **个性化内容推荐**：基于真实互动与 24h 时间衰减行为动态计算画像，同游戏上限 2 条多样性重排；冷启动诚实展示热门与探索内容。
- **增强社区搜索引擎**：保留原 `GET /api/posts` 精确子串契约；显式切换 `GET /api/search`（BM25 + 字段加权 + 中文 2-gram 模糊 + 英文拼写容错 + 评论定位 + 纯 DOM `<mark>` 安全高亮）。
- **个人攻略知识库**：在「我的收藏」增量扩展自定义收藏夹、个人笔记（≤500 字）、去重标签（≤10 个）与联合检索，按账号严格隔离。

### 3. 第二轮 VR 社区扩展（5 项低侵入独立能力）
- **游戏活动与组队日程**：基于真实结构化组队派生个人周日程、时间冲突检测、满员候补队列与标准 `.ics` 日历导出。
- **VR 设备档案与体验报告**：头显型号、连接方式、姿势/移动/舒适度偏好（默认私有，可控公开）及玩家自报体验报告筛选。
- **游戏专属社区中心**：在游戏论坛上下文聚合单款游戏的招募、热门攻略、问答与体验情报，不替换原大厅或论坛路由。
- **轻量社区治理与隐私**：独立作用域的用户屏蔽、隐藏帖子、内容举报、剧透显示偏好与按项清理私有数据。
- **游戏订阅与个人动态**：按游戏订阅聚合新帖/最佳答案/组队活动流，独立已读游标不污染原 `/api/notifications`。

---

## 快速开始（一条命令启动）

### 环境要求
- **Node.js 20+**（必需，仅使用 Node 内置模块，**无需 `npm install`**）
- **Python 3.9+**（可选，运行自动化契约测试，仅使用 Python 标准库）

### 启动正式服务

```bash
git clone https://github.com/nickhuuu/netvios-vr-game-center.git
cd netvios-vr-game-center
node main.js
```

看到 `Game forum listening on 8000` 后，浏览器访问 👉 `http://127.0.0.1:8000` （如需换端口：macOS/Linux `PORT=8080 node main.js`，Windows PowerShell `$env:PORT=8080; node main.js`）。

> 本服务采用 `sessionStorage` 标签页级会话隔离，直接在同一浏览器开**两个标签页**即可完整实测双账号发帖、审批组队、私聊自动已读与通知联动；页面底部「重置数据」可一键还原初始空库。

---

## 可复现评测与自动化验证

本项目内置**零第三方依赖**的离线评测模块 [`evaluation/`](./evaluation/README.md)、全量契约自测脚本 [`sample_testcases/run_sample_testcases.py`](./sample_testcases/run_sample_testcases.py)、浏览器端到端套件 [`tests/e2e/acceptance.cjs`](./tests/e2e/acceptance.cjs) 及 GitHub Actions CI [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)。

### 1. 一键复现命令

```bash
# 离线评测：直接加载 src/app.js 生产逻辑（发帖归类核心/开发/独立留出集 + 小核多轮对话）
node evaluation/run_eval.cjs

# 公开主流程样例（需保持 node main.js 运行）
python sample_testcases/run_sample_testcases.py

# 全量契约 + V4 扩展回归（公开样例 + 9 组扩展套件）
python sample_testcases/run_sample_testcases.py --full

# 第二轮 NV-EXT 五大模块独立接口回归
python tests/api/test_nv_ext_contracts.py
```

### 2. 真实评测与验收结果摘要

所有数据均来自本机与 CI 实测运行，详细明细见 [`evaluation/REPORT.md`](./evaluation/REPORT.md)、[`evaluation/results.json`](./evaluation/results.json) 与 **[最终交付验收报告 (`docs/ACCEPTANCE_REPORT.md`)](./docs/ACCEPTANCE_REPORT.md)**：

| 验证维度 | 执行命令 | 实测结果 |
| --- | --- | --- |
| **发帖归类核心集 / 开发集** | `node evaluation/run_eval.cjs` | **20/20 (100.0%)** · **40/40 (100.0%)**，误推荐率 **0.0%** |
| **发帖归类冻结独立留出集** | `node evaluation/run_eval.cjs` | **39/40 (97.5%)**，游戏 **100.0%**，版块 F1 **97.7%**，误推荐率 **0/18 (0.0%)** |
| **小核多轮本地对话基准** | `node evaluation/run_eval.cjs` | **12/12 场景 · 26/26 轮 (100.0%)**，0 越权自动写入 |
| **公开样例 + 全量契约回归** | `python sample_testcases/run_sample_testcases.py --full` | **100% 通过**（公开样例 + 9 组扩展断言 + 200 步 185 层级联删评压测） |
| **NV-EXT 5 模块独立回归** | `python tests/api/test_nv_ext_contracts.py` | **5/5 模块通过**（VR/日程/社区中心/治理/订阅动态，零污染核心通知） |
| **浏览器端到端验收（E2E）** | `node tests/e2e/acceptance.cjs` | **7/7 场景全通过**（0 控制台错误、0 HTTP 4xx/5xx、390px/320px 零溢出） |

---

## 技术架构与目录结构

```text
netvios-vr-game-center/
├── main.js                              # Node.js 20+ 原生 HTTP 入口（零外部依赖，只读保留）
├── index.html                           # 7 大核心视图与交互弹窗结构
├── package.json                         # 工程元信息（0 dependencies）
├── src/
│   ├── forum.js                         # 内存存储、26 条核心契约路由、6 项 V4 + 5 项 NV-EXT 业务模块
│   ├── games.js                         # 游戏大厅检索模块（只读保留）
│   ├── app.js                           # 前端路由、SyncManager、小核多轮引擎与交互状态机
│   └── styles.css                       # 桌面/移动多档视口深色主题样式
├── seed/                                # 固定公开游戏（games.json）与版块（boards.json）
├── assets/                              # 品牌标识、游戏封面与原创小核矢量素材
├── evaluation/                          # 可复现离线评测模块（datasets + run_eval.cjs + REPORT.md）
├── sample_testcases/
│   └── run_sample_testcases.py          # 公开样例与 --full 全量契约自测脚本
├── tests/
│   ├── api/test_nv_ext_contracts.py     # 第二轮 NV-EXT 5 模块独立契约回归脚本（Python 标准库）
│   └── e2e/                             # Playwright 验收 E2E 套件（外部解析，零污染 package.json）
├── .github/workflows/ci.yml             # 轻量 GitHub Actions CI（语法/零依赖/评测/全量契约自动验收）
├── docs/                                # 最终验收报告（ACCEPTANCE_REPORT.md）与功能截图
├── 设计文档.md                           # 完整架构、数据模型、规则边界与真实测试报告
└── LICENSE                              # PolyForm Noncommercial 1.0.0（禁止商用）
```

> 更多接口设计、状态机边界、安全性分析与已知局限，请查阅根目录 **[设计文档.md](./设计文档.md)**。

---

## 许可协议与版权声明

本项目采用 **[PolyForm Noncommercial License 1.0.0](./LICENSE)** 许可协议：

- ✅ **允许**：个人学习、技术评估、学术研究与非商业演示交流。
- ❌ **禁止**：任何形式的商业使用、盈利性分发或商业二次包装。

项目内展示的 `NetVios` 相关品牌标识归其各自权利人所有，仅用于本项目技术演示与作品呈现。
