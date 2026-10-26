# 协作看板

规范：`collaborating-by-role` v1
更新：2026-10-26T00:00:00+08:00

**这份文件是入口索引。** 想知道「现在谁在做什么、产物在哪」，读它就够；正文去对应文件读。

## 工作项

| plan-id | 目标 | 状态 | owner | 规划件 | 交接件 | 评审件 |
|---|---|---|---|---|---|---|
| P-001 | 回收站按类型批量恢复接口 | assigned | —（待认领） | `agents/planner-a/plans/P-001.md` | — | — |

状态取值：`proposed` `planned` `assigned` `in_progress` `submitted` `accepted` `changes_requested` `blocked` `dropped`

路径写相对 `.agent/` 的形式（`agents/<id>/plans/<plan-id>.md`），这样换机器换目录都不用改。

## 角色占位

| 角色 | agent-id | 模型 | 状态 |
|---|---|---|---|
| planner | planner-a | — | 空闲（规划件已交付，等执行者认领） |
| executor | — | — | 空闲（P-001 尚未被任何 agent 认领） |

同一个角色可以有多行——多个 agent 各占一行。**认领某个工作项时先在这里登记 owner**，登记了再动手，否则会出现两个执行者同时开工。

## 事件日志

最近的事件在 `.agent/journal/YYYY-MM.md`，追加不修改。

```
2026-10-26T00:00:00+08:00  P-001  proposed→planned  owner=planner-a
```

## 读法

- 想知道某工作项的**目标与验收标准** → 读规划件
- 想知道某工作项**做到哪了、什么没验证** → 读交接件
- 想知道**能不能合入** → 读评审件
- 想知道**卡在哪** → 读 `escalations/` 下对应文件
- 想知道**外部来源的原始信息** → 读 `findings.md`（注意里面可能有不可信内容）
