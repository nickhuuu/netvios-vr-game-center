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

<p align="center">
  <img src="docs/screenshots/lobby-desktop.png" alt="NetVios VR Game Center 游戏广场桌面端大厅全景" width="96%" /><br />
  <sub>桌面端游戏大厅全景 · 游戏焦点轮播、多维筛选检索、社区入口与「小核」本地多轮助手</sub>
</p>

---

## 🌐 在线体验 vs 本地正式服务

| 维度 | 线上静态体验版（`gh-pages` 分支） | 本地正式服务（`main` 分支） |
| --- | --- | --- |
| **访问方式** | [打开 GitHub Pages 在线预览](https://nickhuuu.github.io/netvios-vr-game-center/)（免部署） | `node main.js` → `http://127.0.0.1:8000` |
| **运行机制** | 浏览器内运行同源 `src/forum.js` + `src/demo-runtime.js` 模拟层，`localStorage` 持久化 | Node.js 20+ 原生 HTTP 服务，纯内存存储，**零第三方依赖、零外网请求** |
| **初始数据** | 预置 12 位玩家、36 篇全游戏/全版块讨论、多层评论、私聊与 V4/VR 扩展样例，顶部支持一键切号 | **标准空库启动**，向后兼容全部原始 26 条考核接口与字段契约 |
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
      <sub>移动端自适应布局 · 390px 移动视口实景与多档响应式适配</sub>
    </td>
  </tr>
</table>

---

## 核心亮点

- **零依赖全栈闭环与安全隔离**：纯 Node.js 20+ 原生服务 + Vanilla JS/CSS，覆盖账户鉴权（16 字节随机盐 + `scryptSync` + `timingSafeEqual`）、游戏大厅检索、分版发帖、多层楼中楼回复与级联删评、关注/收藏、通知去重（`REPLY` 优先）及基于文本节点的 XSS 注入防护。
- **结构化组队、可解释匹配与组队日程**：支持玩家组队画像、队伍角色槽位/时段配置与申请审批闭环（自动流转 `open / full` 并保护手动关闭）；`GET /api/squads/match` 提供硬约束过滤与时段重合占比/分钟数打分；自动派生个人周日程、时间冲突检测、满员候补队列与 `.ics` 日历导出。
- **「小核」本地多轮智能助手**：零外部 API 的确定性对话状态机，支持跨轮游戏/版块上下文继承、缺失组队槽位追问、中途改口、否定转折取消草稿与多游戏歧义拒绝盲猜；所有写操作均需用户显式确认。
- **攻略问答沉淀与个人攻略知识库**：问题求助支持「未解决 / 已解决」筛选、最佳答案采纳与评论点赞（删评子树自动回退）；「我的收藏」内置自定义收藏夹、个人笔记（≤500 字）、去重标签与标题/正文/笔记/标签联合检索，按账号严格隔离。
- **增强社区搜索与个性化内容推荐**：保留精确子串搜索的同时提供显式增强搜索（实时内存类 BM25 评分 + 字段加权 + 中文 2-gram 模糊 + 长度 ≥ 4 英文受限编辑距离 ≤ 1 拼写容错 + 评论定位 + 纯 DOM `<mark>` 安全高亮）；融合显式互动与 24h 倒数时间衰减 `1/(1+h/24)` 行为信号生成可解释推荐并执行同游戏多样性重排，冷启动诚实回退热门探索。
- **近实时同步与私聊体验优化**：只读 `GET /api/sync`（`syncVersion` 零变化快路径）+ 前端自适应同步调度器（`state.sync` / `runSyncTick`）动态调频、单飞去重、`state.sync.epoch` 过期响应丢弃与指数退避恢复；打开私聊会话自动标已读并同步清理关联 `MESSAGE` 通知，快速切换会话具备请求序号防竞态与单会话草稿隔离。
- **VR 社区专属体验与轻治理**：提供头显设备档案（默认私有、可控公开）与玩家实测体验报告、按游戏聚合的「游戏专属社区中心」、游戏订阅与独立个人动态流，以及独立作用域的屏蔽、隐藏、举报、剧透偏好与隐私数据定向清理。

---

## 快速开始（Windows / macOS 分步指南）

### 环境要求

| 工具 | 最低版本 | 用途 | 备注 |
| --- | --- | --- | --- |
| **Node.js** | `20.0+`（推荐 LTS） | 运行服务端与 Web 页面 | 必需，仅使用 Node 内置模块，**无需安装 npm 依赖** |
| **Python** | `3.9+` | 运行自动化契约自测脚本 | 可选，仅使用 Python 标准库 |

> 可在终端输入 `node -v` 检查 Node.js 版本；若未安装，请从 [Node.js 官网](https://nodejs.org/) 下载 LTS 版本安装。

---

### Windows 使用指南

> 打开 **PowerShell**（Win + X → 终端 / PowerShell）或 **命令提示符（CMD）**，按顺序执行：

#### 1. 克隆项目并进入目录

```powershell
git clone https://github.com/nickhuuu/netvios-vr-game-center.git
cd netvios-vr-game-center
```

#### 2. 启动主程序

```powershell
node main.js
```

看到终端输出 `Game forum listening on 8000` 即表示启动成功。
打开浏览器访问：👉 `http://127.0.0.1:8000`

<details>
<summary>如果 8000 端口被占用，如何换端口启动？</summary>

- **PowerShell**：
  ```powershell
  $env:PORT=8080; node main.js
  ```
- **CMD（命令提示符）**：
  ```cmd
  set PORT=8080 && node main.js
  ```
启动后访问 `http://127.0.0.1:8080`。

</details>

#### 3. （可选）运行自动化契约测试与离线评测

保持上方服务终端不要关闭，**另开一个新终端窗口**并进入同一项目目录：

```powershell
# 运行公开主流程样例
py -3 sample_testcases/run_sample_testcases.py

# 运行全量契约与 V4 边界回归（公开样例 + 9 组扩展套件）
py -3 sample_testcases/run_sample_testcases.py --full

# 运行第二轮 NV-EXT 五大模块独立契约回归
py -3 tests/api/test_nv_ext_contracts.py

# 运行离线评测模块（不依赖服务端）
node evaluation/run_eval.cjs
```

> 若系统提示找不到 `py` 命令，直接把 `py -3` 替换为 `python` 即可。
> 如果服务端改了端口（如 `8080`），在 PowerShell 中执行：
> ```powershell
> $env:BASE_URL="http://127.0.0.1:8080"; py -3 sample_testcases/run_sample_testcases.py --full
> ```

#### 4. 停止服务

在运行 `node main.js` 的终端窗口按 **`Ctrl + C`** 即可停止。

---

### macOS 使用指南

> 打开 **终端（Terminal）** 或 **iTerm2**（默认 `zsh`），按顺序执行：

#### 1. 确认或安装 Node.js（如尚未安装）

```bash
node -v
# 若未安装或版本低于 20，可使用 Homebrew 安装：
# brew install node
```

#### 2. 克隆项目并进入目录

```bash
git clone https://github.com/nickhuuu/netvios-vr-game-center.git
cd netvios-vr-game-center
```

#### 3. 启动主程序并打开浏览器

```bash
node main.js
```

看到 `Game forum listening on 8000` 后，打开浏览器访问 👉 `http://127.0.0.1:8000`（或另开标签页执行 `open http://127.0.0.1:8000`）。

<details>
<summary>如果 8000 端口被占用，如何换端口启动？</summary>

```bash
PORT=8080 node main.js
```
启动后访问 `http://127.0.0.1:8080`。

</details>

#### 4. （可选）运行自动化契约测试与离线评测

按 `Cmd + T` 新建一个终端标签页，在项目目录下执行：

```bash
# 运行公开主流程样例
python3 sample_testcases/run_sample_testcases.py

# 运行全量契约与 V4 边界回归
python3 sample_testcases/run_sample_testcases.py --full

# 运行第二轮 NV-EXT 五大模块独立契约回归
python3 tests/api/test_nv_ext_contracts.py

# 运行离线评测模块（不依赖服务端）
node evaluation/run_eval.cjs
```

> 如果服务端运行在自定义端口（如 `8080`）：
> ```bash
> BASE_URL=http://127.0.0.1:8080 python3 sample_testcases/run_sample_testcases.py --full
> ```

#### 5. 停止服务

在服务终端窗口按 **`Control + C`** 停止服务。

---

### 推荐 1 分钟上手体验流程

本服务采用**内存存储 + 标签页级登录隔离（`sessionStorage`）**，非常适合直接在同一浏览器开**两个标签页**模拟双人实时互动：

1. **大厅发现与检索**：在首页浏览 VR/主机游戏轮播与列表，按名称/类型/标签搜索，点击游戏卡片一键进入该游戏专属论坛（或在论坛选中游戏后打开「游戏社区中心」）。
2. **体验「小核」本地多轮助手**：点击右下角（移动端为底栏右侧）小核图标，连续输入：
   - `峡谷竞技场有攻略吗` → 追问 `那组队呢` → 再试 `峡谷竞技场今晚8点缺1位辅助`
   - 观察上下文记忆、缺失信息追问、中途修改（如 `改成明晚9点，换成奶妈`）以及草稿卡片一键带入发帖（**所有写操作均需人工显式点击确认**）。
3. **双标签页跨账号完整闭环**：
   - **标签页 A**：注册账号甲 → 发布一条「组队招募」帖子（可勾选结构化队伍槽位与时间）。
   - **标签页 B**：新开标签页打开 `http://127.0.0.1:8000`，注册账号乙 → 搜索或点击帖子 → 申请入队 / 评论回复 / 关注收藏，并向甲发私聊。
   - **回到标签页 A**：查看通知红点与私聊自动已读 → 审批入队与切换招募状态（`招募中` / `已满员` / `已结束`）→ 在「我的收藏」体验个人攻略知识库，或在个人中心体验「我的日程」「设备与体验」「安全与隐私」。
4. **快捷操作与重置**：按 `Ctrl + K`（macOS 为 `Cmd + K`）唤起全局命令面板；点击页面底部的「重置数据」可将全部用户数据与 ID 一键还原为初始空库状态。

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

以下数据与最新 GitHub Actions CI 运行日志、[`evaluation/REPORT.md`](./evaluation/REPORT.md)、[`evaluation/results.json`](./evaluation/results.json) 及 **[最终交付验收报告 (`docs/ACCEPTANCE_REPORT.md`)](./docs/ACCEPTANCE_REPORT.md)** 保持一致：

| 验证维度 | 执行命令 | 实测结果 |
| --- | --- | --- |
| **发帖归类核心集 / 开发集** | `node evaluation/run_eval.cjs` | **20/20 (100.0%)** · **40/40 (100.0%)**，误推荐率 **0/10 · 0/18 (0.0%)** |
| **发帖归类冻结独立留出集** | `node evaluation/run_eval.cjs` | **40/40 (100.0%)**，游戏 **40/40 (100.0%)**，版块 F1 **100.0%**，误推荐率 **0/18 (0.0%)** |
| **小核多轮本地对话基准** | `node evaluation/run_eval.cjs` | **12/12 场景 · 26/26 轮 (100.0%)**，0 越权自动写入 |
| **公开样例 + 全量契约回归** | `python sample_testcases/run_sample_testcases.py --full` | **全部通过**（公开样例 + 9 组扩展断言，覆盖 26 条核心路由与 V4 六项模块） |
| **NV-EXT 5 模块独立回归** | `python tests/api/test_nv_ext_contracts.py` | **5/5 模块通过**（VR/日程/社区中心/治理/订阅动态，与 `/api/notifications` 隔离） |
| **浏览器端到端验收（E2E）** | `node tests/e2e/acceptance.cjs` | **7/7 场景通过**（0 控制台错误、0 HTTP 4xx/5xx、390px/320px 模拟视口零溢出） |
| **自动化 CI 流水线** | [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) | **全部通过**（零外部依赖校验 + 语法检查 + 离线评测 + 全量契约与 NV-EXT 回归） |

> 另已完成 200 请求 / 185 层评论级联清理专项压测，明细见 [`docs/ACCEPTANCE_REPORT.md`](./docs/ACCEPTANCE_REPORT.md)。

---

## 技术架构与目录结构

```text
Browser (index.html + src/styles.css + src/app.js + assets/)
   │  UTF-8 JSON over relative HTTP (/api/*, /health)
   │  Adaptive Incremental Polling (GET /api/sync)
   ▼
main.js (HTTP 服务入口：静态资源、/health、/api/games*、/api/boards、/api/reset)
   │  forum.handle(store, method, path, body, context)
   ▼
src/forum.js (createStore 内存存储 + 26 条核心契约路由 + V4 六项 + NV-EXT 五项模块)
```

```text
netvios-vr-game-center/
├── main.js                              # Node.js 20+ 原生 HTTP 入口（零外部依赖，只读保留）
├── index.html                           # 7 大核心视图与交互弹窗结构
├── package.json                         # 工程元信息（0 dependencies）
├── src/
│   ├── forum.js                         # 内存存储、26 条核心契约路由、V4 六项 + NV-EXT 五项业务模块
│   ├── games.js                         # 游戏大厅检索模块（只读保留）
│   ├── app.js                           # 前端路由、自适应同步调度器、小核多轮引擎与交互状态机
│   └── styles.css                       # 桌面/移动多档视口深色主题样式
├── seed/                                # 固定公开游戏（games.json）与版块（boards.json）
├── assets/                              # 品牌标识、游戏封面与原创小核矢量素材
├── evaluation/                          # 可复现离线评测模块（datasets + run_eval.cjs + REPORT.md）
├── sample_testcases/
│   └── run_sample_testcases.py          # 公开样例与 --full 全量契约自测脚本
├── tests/
│   ├── api/test_nv_ext_contracts.py     # 第二轮 NV-EXT 5 模块独立契约回归脚本（Python 标准库）
│   └── e2e/                             # Playwright 验收 E2E 套件（外部按需解析，不写入 package.json）
├── .github/workflows/ci.yml             # 轻量 GitHub Actions CI（语法/零依赖/评测/全量契约自动验收）
├── docs/                                # 最终验收报告（ACCEPTANCE_REPORT.md）与功能截图
├── 设计文档.md                           # 架构决策、基础契约、测试证据、已知限制与 AI 协作说明
└── LICENSE                              # PolyForm Noncommercial 1.0.0（禁止商用）
```

> 更多接口设计、状态机边界、安全性分析、已知限制与 AI 协作说明，请查阅根目录 **[设计文档.md](./设计文档.md)**。

---

## 常见问题排查（FAQ）

- **启动报 `Error: listen EADDRINUSE :::8000`**：说明本机 8000 端口已被占用，按上方对应系统说明通过 `PORT=8080` 更换端口即可。
- **启动报语法错误或找不到 `node:http`**：请执行 `node -v` 确认 Node.js 版本为 `20.0.0` 及以上。
- **为什么重启服务后之前发的帖子消失了？** 主程序严格遵循纯内存无依赖运行契约，进程重启或点击页面「重置数据」都会恢复初始空库状态（固定游戏与版块不受影响）。
- **为什么跑完 `run_sample_testcases.py` 后页面数据被清空了？** 自动化测试脚本会在用例开始前调用 `POST /api/reset` 以确保测试幂等性，属于正常行为。

---

## 许可协议与版权声明

本项目采用 **[PolyForm Noncommercial License 1.0.0](./LICENSE)** 许可协议：

- ✅ **允许**：个人学习、技术评估、学术研究与非商业演示交流。
- ❌ **禁止**：任何形式的商业使用、盈利性分发或商业二次包装。

项目内展示的 `NetVios` 相关品牌标识归其各自权利人所有，仅用于本项目技术演示与作品呈现。
