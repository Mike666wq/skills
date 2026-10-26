# collaborating-by-role

在共享工作区里以某个角色参与协作的 **skill 规范**——先问清自己的定位,再按该角色行动,把结果写成别人能接手的文件。

仓库只有一个 skill:`collaborating-by-role/`。它不是框架、不是运行时,是一套**纯 markdown 规范**——协作完全靠 agent 自己的原生工具读写文件。

## 这个 skill 解决什么

异构模型(GPT / MiniMax / Claude / 其它)一起干活时,协作失败通常不是因为谁不够聪明,而是因为**产物结构不固定**:下游 agent 拿到一份交接件,只能猜作者想说什么,猜错就等于交接失败。

所以它把「交接」定成一份**准 schema**:

```
规划件（规划者写、执行者读）→ 交接件（执行者写、规划者读）→ 评审件（测试者/评审者写、规划者读）
```

字段集合固定不增删,内容自由。字段为什么固定,以及每个字段怎么写才算合格,见 `collaborating-by-role/references/handoff-formats.md`。

其中最关键的一条是 `verification.not_run`——**逐条列出没验证的东西**。它把「代码就位」「自动检查通过」「人工验收通过」三件常被混为一谈的事拆开。

## 五个角色

| 角色 | 核心产物 | 要 worktree 吗 |
|---|---|---|
| `planner` 规划者 | `plans/<plan-id>.md` | 否（只写文档） |
| `executor` 执行者 | 代码变更 + `handoffs/<plan-id>.md` | 是（默认项） |
| `tester` 测试者 | `reviews/<plan-id>.md` | 视是否跑测试 |
| `reviewer` 评审者 | `reviews/<plan-id>.md` | 否（只读 diff） |
| `researcher` 调研者 | `findings.md` | 否 |

一个 agent 可以持有多个角色（`roles: [planner, executor]`,首项是当前身份）。

## 安装

**MCode**（`~/.minimax/skills/`）:

```sh
cp -R collaborating-by-role ~/.minimax/skills/
```

**Codex**（`~/.codex/skills/`）:

```sh
cp -R collaborating-by-role ~/.codex/skills/
```

装好后,新建一个对话直接说「用 collaborating-by-role skill …」即可。skill 是**按需加载**的,不会占用上下文。

> 装完记得对齐工作区的规范副本:`.agent/protocol.md` 的 `version:` 要与 skill 当前版本一致,不一致时 agent 会先对齐再动手。

## 仓库结构

```
.
├── README.md                      本文件
└── collaborating-by-role/         skill 本体
    ├── SKILL.md                   流程主干（161 行）
    ├── references/                9 份引用件：角色契约、交接契约、模板、失败对照
    └── evals/                     评测基座与结论
        ├── VERDICT.md             评测判定（出厂基线 vs 修复后逐项对照）
        ├── HOW-TO-VALIDATE.md     人类自验指南
        ├── e1-planning.json ~ e4-relay.json   4 个评测场景
        └── harness/               可重跑的评测基座（见其 README）
```

## 评测

这个 skill 的每一条行为约定都有实测支撑,不是拍脑袋写的。评测基座在 `collaborating-by-role/evals/harness/`,自包含、可重跑:

```sh
H=collaborating-by-role/evals/harness
bash "$H/run-eval.sh" prepare e1-planning run-e1      # 重建 fixture、存 skill 指纹、生成 prompt
#   …把 prompt 发给 agent…
bash "$H/run-eval.sh" finalize e1-planning run-e1     # 校验报告、快照状态、跑断言
```

两套断言:

- `check-spec.mjs` —— 规范内部是否自洽（16 项）
- `check-assertions.mjs` —— 一次运行留下的产物是否合规（G1–G9 + E4 专属）

当前结论:**规范自洽性 16/16,产物断言 44/44**。详细的修正记录、诚实的边界、以及 4 条待裁决的新发现,见 `collaborating-by-role/evals/VERDICT.md`。

跨模型（gpt-6.1-sol）验证**按用户决定未复测**——本仓库不声称该 skill 与模型无关。

## 什么时候别用它

- 单人写代码、没有共享控制面 → 用不上
- 只是要人看一遍 diff、没有角色交接 → 用 `code-review` skill
- 想调度/定时/编排其它 agent → 用团队引擎或编排工具,那不是这个 skill 的活

## 关于许可

仓库当前未附 LICENSE 文件。发布到公开仓库前请自行选定并补充——本仓库的所有内容（skill 文本、评测基座、结论）都是随取随用的规范文档,没有技术上的许可障碍。
