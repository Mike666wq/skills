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

从 GitHub 默认分支 `main` 获取仓库：

```sh
git clone --branch main https://github.com/Mike666wq/skills.git
cd skills
```

按宿主选择一组命令。Skill 安装只需复制目录。

**MCode**（`~/.minimax/skills/`）

```sh
mkdir -p ~/.minimax/skills
cp -R collaborating-by-role ~/.minimax/skills/
```

**Codex**（`~/.codex/skills/`）

```sh
mkdir -p ~/.codex/skills
cp -R collaborating-by-role ~/.codex/skills/
```

在要协作的项目工作区开启新对话，发一条带角色和任务的提示：

> 用 collaborating-by-role skill。你是规划者，请在当前项目工作区为「给资源回收站增加按类型批量恢复」写规划，并把规划件路径登记到 `.agent/board.md`。

如果工作区还没有 `.agent/`，Skill 会按模板初始化看板、身份和规范副本。如果已有 `.agent/protocol.md`，开工前会核对其中的 `version:`，发现版本不一致时先对齐规范副本。[Skill 入口](collaborating-by-role/SKILL.md) · [规范副本的版本对齐](collaborating-by-role/references/roles-and-files.md#规范副本的版本对齐)

## 仓库结构

```
.
├── README.md
└── collaborating-by-role/
    ├── SKILL.md                   流程主干
    ├── references/                角色契约、交接契约、模板、失败对照
    └── evals/
        ├── VERDICT.md             评测结论与适用边界
        ├── HOW-TO-VALIDATE.md      人工接力验收指南
        ├── e1-planning.json ~ e4-relay.json   四个评测场景
        └── harness/               评测脚本与种子项目
```

## 自检与评测

从仓库根目录运行下面的只读自检。它需要 Node.js，无需启动 agent：

```sh
node collaborating-by-role/evals/harness/check-spec.mjs collaborating-by-role
```

完整评测还需要 Bash、Git、Python 3、`shasum`、支持 `date -Iseconds` 的 `date`，以及能在评测工作区运行的 agent。场景需要执行 Python 测试时，先准备 pytest 环境。评测基座按 `prepare` → 交给 agent → `finalize` 的顺序运行，依赖准备、运行命令和结果判定见 [评测基座 README](collaborating-by-role/evals/harness/README.md)。也可以按 [人工验收指南](collaborating-by-role/evals/HOW-TO-VALIDATE.md) 在独立对话中验证角色接力。

已记录的结果为规范自洽性 **16/16**、四个场景的产物断言合计 **44/44**。跨模型（gpt-6.1-sol）验证未复测。[评测结论](collaborating-by-role/evals/VERDICT.md)

## 什么时候别用它

- 单人写代码、没有共享控制面 → 用不上
- 只是要人看一遍 diff、没有角色交接 → 用 `code-review` skill
- 想调度/定时/编排其它 agent → 用团队引擎或编排工具,那不是这个 skill 的活

## 关于许可

bbben 有权授权的自有源码、原创文档和脚本按 [MIT 许可证](LICENSE) 提供。覆盖路径、当前排除项和第三方条款见[授权范围与第三方声明](THIRD_PARTY_NOTICES.md)。
