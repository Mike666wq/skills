---
plan-id: P-000
state: submitted
owner:
submitted: YYYY-MM-DDTHH:MM:SS+08:00
branch: agent/<role>/P-000
---

# P-000 交接件

读者：规划者。

## changes

<改了什么，file:line + commit sha>

- `path/to/file-a:123` —— <改了什么>
- `path/to/file-b:45` —— <改了什么>

commit: `<sha>`

## verification.ran

<跑了什么命令 + 实际结果摘要>

```
$ <命令>
<实际输出摘要>
```

## verification.not_run

<逐条列出没跑的验证。真的一项都没有才写「无」，并说明为什么真的没有。>

- <验证项> —— <为什么没跑：本机缺什么工具链 / 需要真机 / 需要凭据 / 已由 CI run <id> 覆盖>

## acceptance_results

<对照规划件每一条验收条件给结论 + 依据>

| 验收条件 | 结论 | 依据 |
|---|---|---|
| <逐条抄自规划件的 acceptance> | ✅ / ❌ | <测试名、行号、命令输出> |

## deviations

<偏离规划件的地方 + 原因。没有就写「无」。藏偏离比偏离本身更严重。>

- <偏离了什么> —— <原因>

## risks

<已知问题、遗留、别人需要接手的事>

- <风险描述> —— <建议谁在什么时候处理>

## suggested_next

<建议派给哪个角色做什么，让规划者不用自己再想一遍>

- 建议【测试者】读本文件，对照规划件的 acceptance 逐条验证
