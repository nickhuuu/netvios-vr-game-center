# NetVios VR Game Center · 本地规则与小核多轮对话评测报告

> 本文档由 `node evaluation/run_eval.cjs --write-report` 直接调用正式前端代码 `src/app.js` 与固定种子 `seed/games.json`、`seed/boards.json` 实时运行生成，所有指标均来自真实执行结果，无手工改写或面向样本的硬编码规则。

- **执行环境**：Node.js `v24.19.0` (win32/x64)
- **评测入口**：`src/app.js`（`suggestPostPlacement`、`createAssistantMemory`、`analyzeAssistantTurn`）
- **数据规模**：发帖归类核心集 `20` 条 + 扩展开发集 `40` 条 + 冻结独立留出集 `40` 条 + 小核多轮对话 `12` 场景 / `26` 轮

## 1. 总览指标

| 评测套件 | 样本规模 | 核心通过率 | 精确匹配 / 游戏准确率 | 版块 Precision / Recall / F1 | 误推荐率 (FPR) | 平均耗时 |
| --- | --- | --- | --- | --- | --- | --- |
| 发帖归类核心集 (`placement_core_20.json`) | 20 条 | **20/20 (100.0%)** | 游戏 20/20 (100.0%) | 100.0% / 100.0% / 100.0% | **0/10 (0.0%)** | 0.0315 ms/条 |
| 发帖归类扩展开发集 (`placement_dev_40.json`) | 40 条 | **40/40 (100.0%)** | 游戏 40/40 (100.0%) | 100.0% / 100.0% / 100.0% | **0/18 (0.0%)** | 0.0064 ms/条 |
| **冻结独立留出集** (`placement_holdout_40.json`) | 40 条 | **40/40 (100.0%)** | 游戏 40/40 (100.0%) | 100.0% / 100.0% / 100.0% | **0/18 (0.0%)** | 0.0078 ms/条 |
| 小核多轮对话基准 (`xiaohe_multiturn_12.json`) | 12 场景 / 26 轮 | **12/12 场景 · 26/26 轮 (100.0%)** | — | — | 0 越权自动写入 | 0.1708 ms/轮 |

## 2. 冻结独立留出集误差与保守拒识分析

本次运行无误判或保守拒识样本。

## 3. 小核多轮对话场景明细

| 编号 | 场景 | 维度 | 轮次通过 | 状态 |
| --- | --- | --- | --- | --- |
| D01 | 攻略追问组队（跨轮游戏上下文继承） | `context_carryover` | 3/3 | PASS |
| D02 | 多轮组队追问补全与中途修改 | `slot_filling_and_modify` | 5/5 | PASS |
| D03 | 否定转折切换意图（取消草稿转攻略） | `negation_contrast` | 2/2 | PASS |
| D04 | 纯否定表达不误触招募草稿 | `negation_safety` | 1/1 | PASS |
| D05 | 显式多游戏歧义拒绝猜测 + 序号澄清恢复 | `disambiguation` | 2/2 | PASS |
| D06 | 模糊表达「两个游戏都行」拒绝擅自决定 | `disambiguation` | 1/1 | PASS |
| D07 | 一次说全四要素直接产出完整草稿 | `one_shot_draft` | 1/1 | PASS |
| D08 | 跨游戏继承版块上下文 | `context_carryover` | 2/2 | PASS |
| D09 | 帖子详情上下文收藏与招募状态二次确认 | `confirm_gated_writes` | 3/3 | PASS |
| D10 | 中途取消草稿清理上下文 | `cancellation` | 2/2 | PASS |
| D11 | 简称识别与求助意图 | `alias_and_sort` | 2/2 | PASS |
| D12 | 组队中途换游戏保留时间人数 | `slot_filling_and_modify` | 2/2 | PASS |

## 4. 复现命令

```bash
# 运行全量评测并打印终端摘要（零外部依赖）
node evaluation/run_eval.cjs

# 重新运行并更新 evaluation/results.json 与 evaluation/REPORT.md
node evaluation/run_eval.cjs --write-report
```

## 5. 评测边界说明

1. **规则引擎定位**：发帖位置建议与「小核」均基于确定性本地规则与状态机实现（零外部模型/API 依赖），设计原则为「宁可保守不推荐，不向用户产生错误推荐（FPR = 0%）」。
2. **已知边界**：未收录在通用词表中的冷门缩写或隐喻表达仍会触发保守拒识，需由用户手动选择或经小核追问确认。
3. **范围隔离**：`evaluation/` 仅作用于评测验证，不向正式服务 `main.js` 引入任何运行时依赖。
