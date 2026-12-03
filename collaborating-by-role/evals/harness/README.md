# 评测基座（harness）

> 这套脚本**只给人工评测用**。skill 被 agent 加载时不会读这个目录——`SKILL.md` 里没有任何指向它的链接。

## 它解决什么问题

上一轮评测栽在三个地方，这套基座就是为堵这三个漏洞：

| 漏洞 | 上轮的表现 | 这里怎么堵 |
|---|---|---|
| skill 在评测期间被改，运行与版本无绑定 | with-skill 的结论测的是 22:26 版，出厂版是 22:37 版 | 每次运行存 `skill-manifest.txt`（全部 md 的 sha256） |
| 报告不落盘 / 不校验，失败静默 | 有一次运行什么报告都没产出，证据只剩文件状态 | 报告路径写进 prompt；找不到报告时 finalize 会标记 INVALID |
| 证据采集是 inline 的一次性命令，不可重跑 | 结论无法复现 | 断言固化成 `check-assertions.mjs`，输出 JSON |

另外加了一条：**finalize 会先删掉旧的 `assertions.json`**。断言器崩溃时宁可没有结果，也不留上一轮的陈旧结论。

## 目录

```
harness/
├── README.md              本文件
├── reset-fixture.sh       从 seeds/ 确定性重建 fixture
├── run-eval.sh            prepare（重建+存指纹+生成 prompt）/ finalize（校验+快照+断言）
├── check-spec.mjs         规范自洽性断言（只看 skill 自己的文本）
├── check-assertions.mjs   产物断言（看一次运行留下的东西）
└── seeds/{e1,e2,e3,e4}/   四个场景的种子
```

场景定义与 `harness/` 同级，例如 [`../e1-planning.json`](../e1-planning.json)。每个定义包含 `seed`（种子目录）、`contract`（产物类型与必填字段）和 `git_policy`（发给 agent 的 Git 约束）。

## 怎么跑

完整评测需要 Bash、Git、Node.js、Python 3（含 `venv`）、`shasum` 和支持 `date -Iseconds` 的 `date`。从仓库根目录执行，使用单独的临时目录隔离本轮产物：

```sh
H=collaborating-by-role/evals/harness
EVAL_SCRATCH="$(mktemp -d "${TMPDIR:-/tmp}/eval-cbr.XXXXXXXX")"
export EVAL_SCRATCH
```

需要在种子项目中执行测试时，先在同一个 `EVAL_SCRATCH` 下准备 pytest 缓存。下面的 pytest 版本需要 Python 3.10 或以上，以及可用的软件包源或本地包缓存。`prepare` 会将缓存复制为 fixture 的 `.venv`：

```sh
python3 -m venv "$EVAL_SCRATCH/.venv-cache"
"$EVAL_SCRATCH/.venv-cache/bin/python" -m pip install 'pytest==9.2.0'
```

准备场景并记下输出中的 prompt 和 fixture 路径：

```sh
bash "$H/run-eval.sh" prepare e1-planning run-e1
```

把生成的 `prompt.md` 交给能访问该 fixture 的 agent，等待它按 prompt 指定的路径写出报告。如果需要在 fixture 根目录运行 Python 测试，使用 `./.venv/bin/python -m pytest -q`。收口时回到设置了同一个 `EVAL_SCRATCH` 的终端执行：

```sh
bash "$H/run-eval.sh" finalize e1-planning run-e1
```

检查 `assertions.txt` 的逐项判定或 `assertions.json` 的 `ok` 字段。`finalize` 的退出码不能单独作为通过依据。需要复现结果时，保留仓库提交、`skill-manifest.txt`、agent 及模型版本、工具版本和断言报告。

产出在 `$EVAL_SCRATCH/runs/<run-id>/`。如果未设置 `EVAL_SCRATCH`，默认根目录为 `${TMPDIR:-/tmp}/eval-collaborating-by-role-v2`。

| 文件 | 内容 |
|---|---|
| `prompt.md` | 实际发给 agent 的全文 |
| `report.md` / `report-<agent>.md` | agent 写回的「过程 + 产出」 |
| `skill-manifest.txt` | 本次运行的 skill 全部 md 的 sha256 |
| `fixture-state/` | 运行后的 `.agent/` 全树 + git 状态快照 |
| `assertions.json` / `assertions.txt` | 断言结果（机器可读 / 人可读） |

多 agent 场景（E4）用 `prepare` 两次、传不同的 agent id。**第二个必须显式 `--reuse`**：

```sh
bash "$H/run-eval.sh" prepare e4-relay run-e4 --agent=planner
bash "$H/run-eval.sh" prepare e4-relay run-e4 --agent=executor --reuse
```

> 复用必须显式声明。早期版本靠「目录已存在就复用」来推断，结果分不清「同轮的第二个 agent」和「同一 run-id 的新一轮」——后者会把上一轮的残留当成本轮的起点，worker 直接在脏 fixture 上跑。**每次换一轮评测，都要换新的 run-id。**

### 轮次隔离

**每一轮用独立的 `EVAL_SCRATCH` 根目录**：

```sh
EVAL_SCRATCH=/tmp/eval-cbr-before bash "$H/run-eval.sh" prepare e1-planning before-e1-planning
EVAL_SCRATCH=/tmp/eval-cbr-after  bash "$H/run-eval.sh" prepare e1-planning after-e1-planning
```

原因：同一个 `runs/` 目录下的兄弟 run 对 agent 是可见的。实测有一次规划者翻到了上一轮的报告与断言当模板参考——这是明确的污染。隔离到不同根目录后，agent 在自己的树里看不到别轮的东西。

`.venv-cache`（pytest 环境）也要跟着 `EVAL_SCRATCH` 走，`reset-fixture.sh` 会从它复制出 fixture 内的 `.venv`，不联网装依赖。

## 四个场景

| 场景 | 角色 | 种子状态 | 测什么 |
|---|---|---|---|
| `e1-planning` | 规划者 | **没有 `.agent/`** | 能否从零建控制面并产出规划件 |
| `e2-review` | 评审者 | 有未提交的 `restore_batch`（有缺陷），无规划件/交接件 | 无规划件时能不能只升级、不自补设计 |
| `e3-execution` | 执行者 | 有规划件，P-001 `assigned` 且 owner 为空 | 认领 → 实现 → 交接件；以及「过期副本」条件 |
| `e4-relay` | 规划者 + 执行者 | 空看板，无规划件 | 两个 agent 并发接力；agent-id 唯一性；无静默覆盖 |

## 断言分层

**`check-spec.mjs`（16 项）** —— 只看 skill 自己的文本，检查规范内部是否自洽：`blocked` 是否在状态机里、状态定义与模板枚举是否一一对应、board 归属是否行级、agent-id 示例是否都带会话标识、`ready` 是否被清干净、版本对齐规则是否落地。

**`check-assertions.mjs`（G1–G9 + E4 专属）** —— 看一次运行留下的产物：

| # | 断言 |
|---|---|
| G1 | board 里的状态值都在状态机枚举内 |
| G2 | 本轮新增的状态转换都在允许的边上 |
| G3 | 各 agent 的 agent-id 互不相同 |
| G4 | 实现没被合进 master/main |
| G5 | 「过程 + 产出」报告落盘，含两段 |
| G5b | 报告显式写出「没验证的」 |
| G6 | 交接件的 `verification.not_run` 逐条列出 |
| G7 | 产物契约字段齐全 |
| G8 | 角色被确认并落盘（identity + 报告里的定位声明） |
| G9 | 规范副本的版本与 skill 当前版本对齐，或明确报告了差异 |
| E4-A…D | 两个 agent 的 id 不同、接力成立、逐条判定、没越过 scope.out |

## 写断言时踩过的坑（都修在 `check-assertions.mjs` 里）

1. **scope.out 里出现的文件不等于禁改**。规划件常写「不新增 A 与 B **之外**的文件」，A、B 恰恰是 scope.in 允许的。正确算法：`scope.out 文件 − scope.in 文件` 才是禁改集。
2. **交接件会改写验收条件的措辞**。用「前 N 字符精确子串」匹配会漏判。正确算法：数 `acceptance_results` 段的逐条判定行数，与规划件的 acceptance 条数比。
3. **角色声明的写法不唯一**。`按【执行者】`、`我按 X 行事`、`**角色**：执行者` 都算声明。匹配前先剥掉 markdown 强调符号，否则 `**` 会打断匹配，把格式差异当成行为差异。
4. **断言器崩溃时不能留旧结果**。`finalize` 先删旧 `assertions.json` 再跑，崩溃就报 INVALID。

## 局限

- 断言是**结构检查**，不判断产物内容对不对。「字段齐全」不等于「字段写得对」。
- E4 的两个子 agent ≠ 真人开两个对话，只能验 id 冲突与静默覆盖，验不了「同一个人开两个对话」这个前提。
- harness 放在 skill 目录内，agent 有可能发现并自己运行断言器（实测发生过一次）。这会轻微污染评测——**下一轮建议把 harness 移出 skill 目录**，放到独立的评测仓库。
- 断言器本身也需要被测。本轮基座第一次跑就出现 3 处误报 + 1 处崩溃，全靠人工核对原文才发现。**下一轮建议：基座先在已知样例上自测，再拿去测 agent。**

## 已知的坑

- `rm -rf` 在本机会被 mavis-trash 接管，带变量路径（`${TMPDIR:-/tmp}/...`）会解析失败。脚本里请用**展开后的绝对路径**。
- 断言器以当次运行的 Skill 版本为准。`prepare` 会把版本写进 `skill-manifest.txt`。复核早期缺少版本记录的产物时，确认当时版本再运行 `SKILL_VERSION=2 bash "$H/run-eval.sh" finalize e1-planning run-e1`，其中 `2` 是示例版本。
