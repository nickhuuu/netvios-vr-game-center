# Browser E2E Acceptance Suite

本目录包含面向最终交付验收的真实浏览器端到端（Playwright）测试脚本，用于在不向 `package.json` 引入任何第三方依赖的前提下验证正式服务的完整前后端交互闭环。

## 覆盖范围（`tests/e2e/acceptance.cjs`）

| 编号 | 验收场景 | 核心断言 |
| --- | --- | --- |
| `T01` | 核心业务闭环 | 大厅检索、注册登录、发帖/改帖、楼中楼评论、通知到达、父评级联删子树、删帖清理 |
| `T02` | 双账号状态隔离 | 双独立浏览器 Context + 同窗切号：草稿隔离、小核对话隔离、个人知识库隔离、私有 VR 设备档案隔离 |
| `T03` | 私聊自动已读 | 打开含未读消息的会话自动调用 `POST /api/chats/:peerId/read`，清零会话与联动 `MESSAGE` 通知未读数并同步对方已读回执 |
| `T04` | 快速切换会话 | 拦截慢响应模拟 B→C 极速切会话竞态：验证过期响应不覆盖目标线程、不误标已离开会话已读、双会话草稿相互隔离 |
| `T05` | 招募状态流转 | 纯文本招募 `open → full → closed → open` + 结构化队伍申请/审批自动满员/退出自动重开 |
| `T06` | V4 + NV-EXT 交互闭环 | 问答最佳答案与点赞、增强搜索 `<mark>` 高亮、游戏社区中心、我的日程、VR 设备与体验报告、安全与隐私、游戏订阅与动态 |
| `T07` | 移动端布局与响应式 | `390×844` 与 `320×844` 全视图零横向溢出、顶栏无重叠、移动端私聊列表/详情返回切换、小核面板零溢出 |

## 运行方式

> 为保证正式程序 `package.json` 严格零第三方依赖，Playwright 不写入工程 `dependencies`。在本地已安装 Playwright 的环境中通过 `NODE_PATH`（或全局安装）运行即可：

```powershell
# Windows PowerShell（示例：指向本地已有 playwright 的 node_modules 目录）
$env:NODE_PATH="<path-to-playwright-node_modules>"
node tests/e2e/acceptance.cjs
```

```bash
# macOS / Linux
NODE_PATH="<path-to-playwright-node_modules>" node tests/e2e/acceptance.cjs
```

脚本会自动在随机空闲端口拉起隔离的 `node main.js` 正式服务并在结束后清理进程，不会影响正在运行的服务。
