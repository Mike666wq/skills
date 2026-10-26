# 协作规范（项目副本）

protocol: collaborating-by-role
version: 1

这份文件是 skill `collaborating-by-role` 在本工作区的规范副本。
即使 skill 未安装、接手的人没读过 skill，照着这份文件也能协作。

## 硬约束

- **C1 没有运行时**：协作只靠文件，不启服务、不注入工具、不拦消息。
- **C2 状态只在文件里**：对话是活的现场，文件是持久的交接面。只存在于对话里的决策等于不存在。
- **C3 协议在项目内可读**：本文件就是载体。
- **C4 单文件自足**：交接件必须能被没参与生产的第三方独立判定。

## 布局

- 规划件：`.agent/agents/<id>/plans/<plan-id>.md`
- 交接件：`.agent/agents/<id>/handoffs/<plan-id>.md`
- 评审件：`.agent/agents/<id>/reviews/<plan-id>.md`
- 升级件：`.agent/agents/<id>/escalations/<plan-id>.md`
- 调研发现：`.agent/agents/<id>/findings.md`
- 身份档案：`.agent/agents/<id>/identity.md`
- 索引：`.agent/board.md`
- 事件日志：`.agent/journal/YYYY-MM.md`（追加，不改历史）

外部内容（网页 / issue / PR 原文）只进 `findings.md`，绝不进规划件与交接件。

## 工作项 id

`P-001` 形式，序号单调递增、永不复用。

## 角色

`planner` / `executor` / `tester` / `reviewer` / `researcher`。先向用户确认定位，再按该角色行事。
