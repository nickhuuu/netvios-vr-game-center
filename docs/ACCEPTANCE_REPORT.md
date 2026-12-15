# NetVios VR Game Center · 最终交付验收报告

> 本报告汇总最终交付基线（**V3 核心契约 + 第一轮 V4 六项能力 + 第二轮 NV-EXT 五项能力**）的真实自动化测试、离线评测、浏览器端到端（E2E）验收及分支一致性核验结果。所有指标均来自实际执行输出，正式服务保持零第三方依赖与 `node main.js` 一条命令启动。

---

## 1. 交付基线与分支一致性

| 分支 | 角色 | 核心业务源码一致性 | 关键差异（刻意保留） |
| --- | --- | --- | --- |
| `main` | 正式全栈服务交付分支 | 基准源码（`src/forum.js`、`src/app.js`、`index.html`、`src/styles.css`、`main.js`） | 标准空库启动、纯内存存储、含 `evaluation/`、`tests/`、`.github/workflows/ci.yml` |
| `gh-pages` | GitHub Pages 静态体验分支 | 与 `main` 完全一致（`src/app.js` 仅 1 行相对图片路径差） | 独立 `src/demo-runtime.js` 拦截 `/api/*` 并持久化至 `localStorage`（`v5`），含免责弹窗与顶部快捷切号条 |

---

## 2. 自动化接口契约与离线评测结果

| 验证套件 | 命令 | 实测结果 |
| --- | --- | --- |
| **公开主流程样例** | `python sample_testcases/run_sample_testcases.py` | **PASS**（连接、游戏搜索、注册、发帖、跟帖、通知、帖子搜索） |
| **全量契约与 V4 回归** | `python sample_testcases/run_sample_testcases.py --full` | **PASS**（公开样例 + 9 组扩展断言全通过，覆盖 26/26 核心路由与 6 项 V4 能力） |
| **NV-EXT 5 模块独立契约回归** | `python tests/api/test_nv_ext_contracts.py` | **5/5 模块 PASS**（VR 设备/报告、日程冲突/候补/ICS、游戏社区中心、治理/隐私清理、订阅/个人动态，零污染 `/api/notifications`） |
| **深层评论级联清理压测** | 200 请求 / 185 层回复 / 369 条通知级联删除 | **PASS**（删父评后评论数归零、关联通知清零、ID 序列连续不复用） |
| **可复现离线评测模块** | `node evaluation/run_eval.cjs` | 核心集 **20/20 (100%)** · 开发集 **40/40 (100%)** · 冻结独立留出集 **39/40 (97.5%, FPR 0.0%)** · 小核多轮 **12/12 场景 / 26/26 轮 (100%)**（详见 [evaluation/REPORT.md](../evaluation/REPORT.md)） |
| **GitHub Actions CI** | `.github/workflows/ci.yml` | **PASS**（零外部依赖校验 + JS 语法检查 + 离线评测 + 正式服务启动 + 全量契约与 NV-EXT 回归） |

---

## 3. 浏览器 E2E 验收结果（正式服务 + 静态体验版）

### 3.1 交付验收 E2E 套件（`tests/e2e/acceptance.cjs`）

在隔离临时端口正式服务上使用无头 Chrome（Playwright 外部解析，零污染 `package.json`）执行，**7/7 场景全部通过，0 控制台错误，0 异常 HTTP 响应（4xx/5xx）**：

| 编号 | 验收场景 | 核心验证内容 | 实测结果 |
| --- | --- | --- | --- |
| `T01` | 核心业务闭环 | 游戏大厅检索 → 注册登录 → 发帖/改帖 → 跨账号关注/收藏/楼中楼回复 → 通知到达 → 级联删评 → 删帖清理 | **PASS** |
| `T02` | 双账号状态隔离 | 双独立浏览器 Context + 同窗切号：草稿隔离、小核历史隔离、个人知识库私有笔记/收藏夹隔离、私有 VR 设备档案隔离 | **PASS** |
| `T03` | 私聊自动已读 | 打开含未读消息会话自动触发 `POST /api/chats/:peerId/read`，清零会话与联动 `MESSAGE` 通知未读数，同步对方已读回执且保留发件未读状态 | **PASS** |
| `T04` | 快速切换会话防竞态 | 拦截延迟 `GET /api/chats/:B/messages` 模拟 B→C 极速切会话：过期响应不覆盖目标线程、不误标已离开会话已读、按会话独立保存草稿 | **PASS** |
| `T05` | 招募状态流转 | 纯文本招募 `open → full → closed → open` 全视图联动 + 结构化车队申请/队长审批自动满员/退出自动重开 | **PASS** |
| `T06` | V4 + NV-EXT 交互闭环 | 问答采纳与点赞、增强搜索 `<mark>` 高亮、游戏社区中心、我的日程、VR 设备档案、安全与隐私、游戏订阅与个人动态弹窗 | **PASS** |
| `T07` | 移动端自适应布局 | `390×844` 与 `320×844` 全核心视图零横向溢出、顶栏无重叠、移动端私聊列表/会话返回切换、小核面板零溢出 | **PASS** |

### 3.2 既有全流程视觉回归与静态体验版冒烟

- **既有桌面/移动全流程回归**：15/15 场景全部通过（覆盖 1440 / 1024 / 768 / 390 / 360 / 320px 六档宽度、轮播键盘/触控/减弱动效、断网重试、XSS 文本安全渲染与小核多轮交互），0 控制台错误、0 横向溢出。
- **GitHub Pages 静态体验版（`gh-pages`）冒烟**：本地静态服务下验证免责弹窗、NV-EXT VR 设备编辑 + 刷新页面 `localStorage`（`v5`）冷启动持久化、顶部切号条切换视角，0 控制台错误、0 HTTP 4xx/5xx。

---

## 4. 核心功能截图证据

| 结构化组队详情 | 小核本地多轮助手 |
| :---: | :---: |
| ![结构化组队详情](./screenshots/structured-squad.png) | ![小核本地多轮助手](./screenshots/assistant-multiturn.png) |
| **VR 设备档案与体验报告** | **游戏专属社区中心** |
| ![VR 设备档案与体验报告](./screenshots/vr-device-reports.png) | ![游戏专属社区中心](./screenshots/game-community-hub.png) |
| **个人攻略知识库** | **移动端自适应大厅（390px）** |
| ![个人攻略知识库](./screenshots/knowledge-base.png) | ![移动端自适应大厅](./screenshots/lobby-mobile.png) |

---

## 5. 已知局限与边界

1. **存储与同步机制**：正式服务按考核要求采用单进程内存存储（重启或点击「重置数据」后恢复空库）；近实时同步采用自适应 HTTP 轮询（2.5s–7s）而非 WebSocket。
2. **本地规则词表边界**：离线规则引擎遵循零误推荐优先（`FPR = 0.0%`），冻结留出集中 1 条词表外强口语简称（`H33`）触发保守拒识，未针对样本硬编码特判。
3. **移动端测试环境**：移动端几何与触控验证在桌面 Chromium 模拟视口下完成，未在真实 iOS Safari / Android 软键盘设备上实测。
