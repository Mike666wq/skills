# 授权范围与第三方声明

根目录的 [MIT 许可证](LICENSE) 仅适用于以下路径中由 bbben 有权授权的自有源码、原创文档和脚本。本声明适用于随本声明分发的版本。

- `README.md`、`.gitignore` 与 `collaborating-by-role/SKILL.md`。
- `collaborating-by-role/references/` 下的角色契约 `roles-*.md`、`conversation-flow.md` 和 `handoff-formats.md`。
- `collaborating-by-role/evals/HOW-TO-VALIDATE.md` 与 `collaborating-by-role/evals/harness/README.md`。
- `collaborating-by-role/evals/harness/` 下的 `check-assertions.mjs`、`check-spec.mjs`、`reset-fixture.sh` 和 `run-eval.sh`。

## 当前排除项

以下路径或类别未获本次 MIT 授权。已有的原版权、署名和许可声明继续有效，分发时应保留原文。

| 路径或类别 | 排除原因 |
| --- | --- |
| `collaborating-by-role/references/pitfalls.md` | 含归于 `planning-with-files` 作者的引文。引文来源版本及适用条款待核实，整份文件暂列排除。 |
| `collaborating-by-role/references/template-*.md` | 模板的来源及贡献授权待核实。 |
| `collaborating-by-role/evals/e[1-4]-*.json` 和 `collaborating-by-role/evals/harness/seeds/` | 评测场景、种子项目、预置实现、测试和 `.agent/` 样例的来源及贡献授权待核实。 |
| `collaborating-by-role/evals/VERDICT.md` | 含先前运行报告的摘录，相关来源及复用授权待核实。 |
| 外部工具与评测依赖 | pytest 9.2.0 由其发行方按 MIT 提供，使用和分发适用该发行包的原许可与版权。pytest、本地虚拟环境及其传递依赖由使用者另行安装，各组件适用各自的原许可。 |

分发整个 Skill 目录前，请逐项核对这些排除项各自的授权。历史版本、评测产物及已发布制品应按其各自的授权资料核对。
