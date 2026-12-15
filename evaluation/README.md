# Evaluation · 可复现离线评测模块

本目录整理了「游戏广场」本地规则引擎与「小核」多轮对话状态机的全部可复现离线评测集、执行脚本与真实评测报告。

## 目录结构

```text
evaluation/
├── README.md                             # 本说明文档
├── run_eval.cjs                          # 零依赖 Node.js 评测执行器（直接加载 src/app.js 真实逻辑）
├── REPORT.md                             # 由脚本真实运行生成的评测报告
├── results.json                          # 机器可读的结构化实测结果
└── datasets/
    ├── placement_core_20.json            # 发帖归类核心评测集（20 条）
    ├── placement_dev_40.json             # 发帖归类扩展开发集（40 条）
    ├── placement_holdout_40.json         # 发帖归类冻结独立留出集（40 条，禁止针对样本过拟合）
    └── xiaohe_multiturn_12.json          # 小核多轮对话评测集（12 场景 / 26 轮）
```

## 快速复现

无需安装任何第三方依赖，直接使用 Node.js 20+ 运行：

```bash
# 运行全部 4 组评测并输出控制台摘要
node evaluation/run_eval.cjs

# 运行评测并同步刷新 evaluation/REPORT.md 与 evaluation/results.json
node evaluation/run_eval.cjs --write-report

# 输出纯 JSON 结果（便于 CI 或脚本消费）
node evaluation/run_eval.cjs --json
```

## 评测原则

1. **直接测生产实现**：`run_eval.cjs` 通过 `node:vm` 直接加载 `src/app.js` 导出的 `suggestPostPlacement`、`createAssistantMemory`、`analyzeAssistantTurn`，并与 `seed/games.json`、`seed/boards.json` 联动，不复制规则、不针对评测样本写特判。
2. **留出集冻结**：`placement_holdout_40.json` 包含未见过的自然口语、否定转折、多意图冲突及词表外边界样本，用于真实衡量泛化能力与误推荐率（FPR）。
3. **零运行时耦合**：本模块仅用于开发验收与 CI 回归，不影响 `node main.js` 零依赖单命令启动。
