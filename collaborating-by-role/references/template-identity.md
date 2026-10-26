---
agent-id: <agent-id>
roles: [<primary-role>]        # 首项是当前主身份
model: <model-id>
workspace: <worktree 绝对路径>   # 只读角色可留空
protocol: collaborating-by-role
protocol-version: 2
updated: YYYY-MM-DDTHH:MM:SS+08:00
---

# <agent-id> 的定位

**当前身份**：<角色>（中文：<规划者 / 执行者 / 测试者 / 评审者 / 调研者>）

**角色栈**：<角色 1> → <角色 2>
（同时持有 ≠ 同时执行。角色栈说明能做什么，当前身份说明此刻在做什么。）

**工作区**：<worktree 绝对路径，或「只读角色，不隔离」>

**规范版本**：`collaborating-by-role` v2 —— 与 `.agent/protocol.md` 的版本号一致。不一致时先对齐再动手。

## 当前负责

| plan-id | 角色 | 状态 | 产物路径 |
|---|---|---|---|
| P-000 | <角色> | <状态> | <相对 .agent/ 的路径> |

## 切换记录

| 时间 | 从 | 到 | 原因 |
|---|---|---|---|
| YYYY-MM-DDTHH:MM:SS+08:00 | <角色> | <角色> | <为什么切> |

（切换角色时在对话里也要声明，见 `references/conversation-flow.md`。）
