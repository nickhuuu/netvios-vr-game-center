# NetVios VR Game Center · 游戏广场

> 面向主机与 VR 社区玩家的零依赖全栈游戏社区工作台：覆盖 **游戏大厅发现 → 分版讨论与组队招募 → 多层跟帖互动 → 关注/收藏沉淀 → 私聊与消息通知 → 小核本地多轮智能助手** 完整闭环。

<p align="center">
  <a href="https://nickhuuu.github.io/netvios-vr-game-center/"><img src="docs/assets/btn-demo.svg" width="224" height="54" alt="在线体验 Demo" /></a>
</p>

<p align="center">
  <a href="https://nickhuuu.github.io/netvios-vr-game-center/"><img src="https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2563EB?logo=githubpages&logoColor=white" alt="Live Frontend Demo" /></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white" alt="Node.js >= 20" />
  <img src="https://img.shields.io/badge/Dependencies-0%20External-00b894" alt="0 External Dependencies" />
  <img src="https://img.shields.io/badge/Frontend-Vanilla%20JS%20%2F%20CSS-f7df1e?logo=javascript&logoColor=black" alt="Vanilla JS / CSS" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-e17055" alt="PolyForm Noncommercial 1.0.0" /></a>
</p>

> **🌐 线上静态预览版（免部署体验）**：运行于 GitHub Pages 浏览器本地环境，预置 **12 位玩家、36 篇全游戏/全版块讨论（含招募中 / 已满员 / 已结束状态）、114 条多层评论与 18 条私聊** 模拟数据，支持在「小满（楼主） / 银杏（队友） / 初来乍到（空状态） / 游客视角」间一键切换体验跨账号互动与小核多轮助手。**仅供交互预览，不代表实际部署与服务端持久化效果**；本地按下方指引运行 `node main.js` 为标准空库正式服务。[立即打开在线预览](https://nickhuuu.github.io/netvios-vr-game-center/)

本地运行同样 **无需 `npm install`、无需配置数据库、无需外部 API Key**，克隆仓库后一条命令即可在本机启动并完整体验。

---

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/lobby-desktop.png" alt="桌面端游戏大厅" /><br />
      <sub>桌面端游戏大厅 · 焦点轮播与多维检索</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/post-detail-squad.png" alt="组队招募详情" /><br />
      <sub>组队招募详情 · 状态闭环与多层楼中楼回复</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/assistant-multiturn.png" alt="小核本地多轮助手" /><br />
      <sub>「小核」本地多轮助手 · 上下文追问、草稿生成与确认执行</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/lobby-mobile.png" alt="移动端自适应布局" /><br />
      <sub>移动端自适应布局 · 覆盖 320px–1440px 六档视口</sub>
    </td>
  </tr>
</table>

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
打开浏览器访问：👉 **http://127.0.0.1:8000**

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

#### 3. （可选）运行自动化契约测试

保持上方服务终端不要关闭，**另开一个新终端窗口**并进入同一项目目录：

```powershell
# 运行公开主流程样例
py -3 sample_testcases/run_sample_testcases.py

# 运行全量 305 次请求契约与边界回归（覆盖 26/26 路由 + 招募状态 + 级联删除）
py -3 sample_testcases/run_sample_testcases.py --full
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

看到 `Game forum listening on 8000` 后，打开浏览器访问 👉 **http://127.0.0.1:8000**（或另开标签页执行 `open http://127.0.0.1:8000`）。

<details>
<summary>如果 8000 端口被占用，如何换端口启动？</summary>

```bash
PORT=8080 node main.js
```
启动后访问 `http://127.0.0.1:8080`。

</details>

#### 4. （可选）运行自动化契约测试

按 `Cmd + T` 新建一个终端标签页，在项目目录下执行：

```bash
# 运行公开主流程样例
python3 sample_testcases/run_sample_testcases.py

# 运行全量 305 次请求契约与边界回归
python3 sample_testcases/run_sample_testcases.py --full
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

1. **大厅发现与检索**：在首页浏览 VR/主机游戏轮播与列表，按名称/类型/标签搜索，点击游戏卡片一键进入该游戏专属论坛。
2. **体验「小核」本地多轮助手**：点击右下角（移动端为底栏右侧）小核图标，连续输入：
   - `峡谷竞技场有攻略吗` → 追问 `那组队呢` → 再试 `峡谷竞技场今晚8点缺1位辅助`
   - 观察上下文记忆、缺失信息追问、中途修改（如 `改成明晚9点，换成奶妈`）以及草稿卡片一键带入发帖（**所有写操作均需人工显式点击确认**）。
3. **双标签页跨账号完整闭环**：
   - **标签页 A**：注册账号甲 → 发布一条「组队招募」帖子（如选择 `组队开黑` 版块）。
   - **标签页 B**：新开标签页打开 `http://127.0.0.1:8000`，注册账号乙 → 搜索或点击帖子 → 评论回复、关注该帖并向甲发私聊。
   - **回到标签页 A**：查看通知红点与私聊未读 → 回复乙的评论 → 标记消息已读 → 切换组队帖的招募状态（`招募中` / `已满员` / `已结束`）→ 体验删评子树级联清理。
4. **快捷操作与重置**：按 `Ctrl + K`（macOS 为 `Cmd + K`）唤起全局命令面板；点击页面内的「重置工作台」可将全部用户数据与 ID 一键还原为初始空库状态。

---

## 核心功能与亮点

### 完整社区闭环
- **账户与凭据安全**：注册（自动登录）、登录、退出（仅撤销当前 token）、修改昵称、修改密码（撤销该用户全部 token）；密码采用随机 16 字节盐 + `crypto.scryptSync` + `timingSafeEqual`，任何接口永不回显密码字段。
- **游戏大厅与分版论坛**：复用固定游戏与版块数据，支持版块/游戏交集筛选、关键词检索（ASCII 不区分大小写）、最新/热门排序、分页控制与帖子编辑/删除权限校验。
- **多层跟帖与级联清理**：支持任意层级楼中楼回复；评论作者与楼主均可删除评论，自动级联清除整棵后代子树及关联通知并同步 `commentCount`。
- **关注、收藏、私聊与通知去重**：支持关注/收藏状态同步；一对一私聊会话排序与精确未读统计；同事件同接收者通知严格去重（同为被回复者与楼主时优先保留 `REPLY`），阅读私聊已读自动联动清除对应 `MESSAGE` 通知。

### 产品体验与个性化设计
- **零外部依赖的「小核」本地多轮助手**：基于确定性本地对话状态机与槽位提取引擎，支持多轮上下文追问、组队要素引导补全、否定转折取消草稿（如「不组队，只想看攻略」）以及多游戏歧义拒绝盲猜。
- **组队招募状态闭环**：为组队版块提供 `open`（招募中）/ `full`（已满员）/ `closed`（已结束）状态流转（`PATCH /api/posts/{postId}/recruit-status`），跨论坛列表、帖子详情、关注/收藏与小核卡片实时联动。
- **关注页最新回复追踪**：支持展示每条关注帖的最新现存评论并一键定位高亮，评论删除后自动回退。
- **安全与响应式细节**：前端全部用户输入使用 `textContent` 防 XSS；草稿与常玩偏好按登录用户 ID 隔离；桌面端左侧导航 + 移动端底栏覆盖 `320px–1440px` 六档视口并支持减少动态效果偏好。

---

## 技术架构与目录结构

```text
Browser (index.html + src/styles.css + src/app.js + assets/)
   │  UTF-8 JSON over relative HTTP (/api/*, /health)
   ▼
main.js (HTTP 服务入口：静态资源、/health、/api/games*、/api/boards、/api/reset)
   │  forum.handle(store, method, path, body, context)
   ▼
src/forum.js (createStore 内存存储 + 26 条核心契约接口 + 招募状态与活跃追踪扩展)
```

```text
netvios-vr-game-center/
├── main.js                              # Node.js 20+ 原生 HTTP 服务入口
├── index.html                           # 7 大核心视图与交互弹窗结构
├── package.json                         # 工程元信息与启动脚本（零第三方依赖）
├── src/
│   ├── forum.js                         # 论坛后端内存存储与全部业务接口逻辑
│   ├── games.js                         # 游戏大厅检索逻辑
│   ├── app.js                           # 前端路由、交互状态机与小核本地多轮引擎
│   └── styles.css                       # 桌面端/移动端六档视口响应式样式
├── seed/
│   ├── games.json                       # 固定公开游戏数据
│   └── boards.json                      # 固定公开版块数据
├── assets/                              # 品牌标识、游戏封面与原创小核矢量素材
├── sample_testcases/
│   └── run_sample_testcases.py          # 公开样例与全量 305 请求契约自测脚本
├── docs/screenshots/                    # README 展示截图
├── 设计文档.md                           # 完整架构、数据模型、规则边界与测试报告
└── LICENSE                              # PolyForm Noncommercial 1.0.0（禁止商用）
```

> 更多接口细节、状态机边界、安全性设计与完整测试记录，请查阅根目录的 **[设计文档.md](./设计文档.md)**。

---

## 质量验证摘要

- **后端全量契约测试**：通过 `sample_testcases/run_sample_testcases.py --full` 共 **305 次 HTTP 业务请求**，覆盖 **26/26 条** 核心路由成功与异常边界，并通过 200 步 185 层深回复及 369 条通知级联删除压测。
- **浏览器 E2E 与视口回归**：覆盖 `1440 / 1024 / 768 / 390 / 360 / 320px` 六档宽度、双账号联动、断网重试与 XSS 注入防护，**0 控制台错误、0 异常 HTTP 响应、0 横向溢出**。
- **本地规则引擎评测**：发帖位置建议开发集 **40/40（100%）**、冻结独立留出集 **39/40（97.5%）** 且 **0.0% 误推荐率**；小核多轮对话基准 **12 组 26 轮（100%）** 全部通过。

---

## 常见问题排查（FAQ）

- **启动报 `Error: listen EADDRINUSE :::8000`**：说明本机 8000 端口已被占用，按上方对应系统说明通过 `PORT=8080` 更换端口即可。
- **启动报语法错误或找不到 `node:http`**：请执行 `node -v` 确认 Node.js 版本为 `20.0.0` 及以上。
- **为什么重启服务后之前发的帖子消失了？** 主程序严格遵循纯内存无依赖运行契约，进程重启或点击页面「重置工作台」都会恢复初始空库状态（固定游戏与版块不受影响）。
- **为什么跑完 `run_sample_testcases.py` 后页面数据被清空了？** 自动化测试脚本会在用例开始前调用 `POST /api/reset` 以确保测试幂等性，属于正常行为。

---

## 许可协议与版权声明

本项目采用 **[PolyForm Noncommercial License 1.0.0](./LICENSE)** 许可协议：

- ✅ **允许**：个人学习、技术评估、学术研究与非商业演示交流。
- ❌ **禁止**：任何形式的商业使用、盈利性分发或商业二次包装。

项目内展示的 `NetVios` 相关品牌标识归其各自权利人所有，仅用于本项目技术演示与作品呈现。
