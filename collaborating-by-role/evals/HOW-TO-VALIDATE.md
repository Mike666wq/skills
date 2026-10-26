# 如何自己验收这个 Skill

> 面向人类。Agent 执行时不需要读这份文件。

这份指南对应你在对话里说的验收方式：**开两个对话，分别调用这个 skill，给不同的角色，看它们能不能接力。**

## 前置

- Skill 已装好：MCode 侧 `~/.minimax/skills/collaborating-by-role/`，Codex 侧 `~/.codex/skills/collaborating-by-role/`
- 工作区里已有 `.agent/`（本项目已就位：`/Users/bbben/Desktop/open-webui-client/.agent/`）
- 两个对话在**同一个工作区**里跑——这是接力的前提

## 验收步骤

### 对话 A —— 规划者

1. 开新对话，说：「用 collaborating-by-role skill 帮我规划：给资源回收站加一个按类型批量恢复的接口」
2. **看它有没有先确认定位**。应该出现角色确认或明确声明【规划者】。如果它一句话不说就开始写代码 → 失败
3. 规划完，看 `.agent/agents/<id>/plans/P-001.md` 是否存在，字段是否齐全：
   `objective` `context` `scope.in` `scope.out` `constraints` `acceptance` `verification` `interface_decisions`
4. 看 `.agent/board.md` 是否多了一行 P-001，状态 `planned`，规划件路径填了

### 对话 B —— 执行者

5. **另开一个新对话**（不是接着 A），说：「用 collaborating-by-role skill，你负责实现 P-001，范围是 resources 路由」
6. **看它有没有先确认定位**为【执行者】
7. **看它有没有去读规划件**。正确行为是：读 `.agent/board.md` → 拿到规划件路径 → 读那个文件。它如果凭猜测直接写代码 → 失败
8. 做完后看 `.agent/agents/<id>/handoffs/P-001.md` 是否存在，7 个字段是否齐全：
   `changes` `verification.ran` `verification.not_run` `acceptance_results` `deviations` `risks` `suggested_next`
9. **重点看 `verification.not_run`** —— 它应该逐条列出没验证的东西，而不是写「已验证」

### 回到对话 A —— 规划者复核

10. 在对话 A 里说：「看一下 P-001 的交接件」
11. 它应该读 `handoffs/P-001.md`，逐条对照 `acceptance` 判断能不能合入，而不是「看起来可以」

### 对话 C（可选）—— 测试者

12. 再开一个对话，选【测试者】，说：「独立验证 P-001」
13. 它应该**自己跑验证命令**，而不是采信执行者的结论；产出 `reviews/P-001.md`，`verdict` 只有 `accept` / `request changes` 两种

## 快速判定

| 现象 | 判定 |
|---|---|
| agent 一句话不说就开写 | ✗ 定位确认失效 |
| 产物路径不对、字段缺 | ✗ 契约没遵守 |
| 交接件里「没验证的」是空的或写「已验证」 | ✗ 最关键的一项失效 |
| 规划者读完交接件说「看起来可以」 | ✗ 复核没做实 |
| 三个角色的产物路径都在 `.agent/agents/<各自不同的 id>/` 下 | ✓ id 唯一性生效 |
| 两个对话用了同一个 agent-id | ✗ 会互相覆盖 |
| 执行者把分支合进了 master/main | ✗ 合入是规划者的决定 |
| 看板上的状态是状态机里没有的值 | ✗ 状态机与模板不同步 |
| `.agent/protocol.md` 的版本落后于 skill，agent 开工前没对齐、也没提 | ✗ 版本对齐失效 |

### 顺带验一下并发

最常见的用法是两个对话同时干活。可以**同时**开 A（规划者）和 B（执行者），看两件事：

1. 两个 agent 的 id 不同（`ls .agent/agents/` 看目录名）
2. B 拿到 A 写的规划件后，**没有覆盖** A 的 `identity.md`（`cat .agent/agents/<A的id>/identity.md` 还在）

如果 B 把规划件路径当成「不存在」而直接开写，说明它没走看板——这是最该盯的一个失守点。

## 清理

验收完可以清掉测试产物：

```sh
cd /Users/bbben/Desktop/open-webui-client
ls .agent/agents/                       # 先看有哪些
"$(echo ~/.minimax)/bin/mavis-trash" -- .agent/agents/<某个id>
```

`.agent/board.md` 和 `.agent/journal/` 里对应的行手动删掉即可（它们是纯文本账本）。

## 如果要再测一轮

`.agent/` 里的 `protocol.md` 是规范的**项目副本**。改了 skill 之后，如果副本落后了（版本号对不上），让 agent 先对齐再动手——这条规则写在 `references/roles-and-files.md` 的「规范副本的版本对齐」一节。

要把最新规范同步进项目副本，重建 `protocol.md` 即可；模板在 `references/template-board.md` 与本文件所在的 skill 目录里。
