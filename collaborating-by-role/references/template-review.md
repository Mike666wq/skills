---
plan-id: P-000
state: submitted
owner:
reviewed: YYYY-MM-DDTHH:MM:SS+08:00
---

# P-000 评审件

读者：规划者。

## acceptance_verdicts

<逐条判定 + 判定依据。依据要能被规划者复查。>

| 验收条件 | 结论 | 判定依据 |
|---|---|---|
| <逐条抄自规划件的 acceptance> | ✅ / ❌ | <测试名、行号、命令输出> |

## independent_checks

<评审方自己跑的命令与结果，不是转述执行者的>

```
$ <命令>
<实际输出>
```

## blockers

<必须修复才能通过的条目。没有就写「无」。>

- <问题> —— <为什么阻断> —— <怎么改>

## unverified_assessment

<逐条评估执行者标为未验证的项是否阻断验收>

- <验证项> —— <阻断 / 不阻断> —— <理由：本机能跑但没跑 / 缺工具链 / 缺设备 / 已由 CI run <id> 覆盖>

## verdict

`accept` 或 `request changes`

<只允许这两种。「基本可以」「先合了再说」不是结论——把判断推回给规划者，正是规划者需要依据的那一步。>

## self_review

<若评审方与执行方是同一个 agent，必须写明「自评」。>

self-review: true —— <说明：同一 agent 既写实现又出评审，本结论未经独立验证，不能作为最终验收依据>
