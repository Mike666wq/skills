#!/usr/bin/env bash
# run-eval.sh —— 一次评测运行的全流程（绑定 skill 指纹 + 强制报告落盘 + 产物断言）
#
# 用法:
#   run-eval.sh prepare  <scenario> <run-id> [--agent=<id>] [--reuse]
#   run-eval.sh finalize <scenario> <run-id>              # 校验报告、快照状态、跑断言
#
# 关键约束:
#   - 每次运行都存一份 skill 文件清单的 sha256 指纹（skill-manifest.txt），
#     这样任何一条结论都能追溯到确切的规范版本——上一轮评测栽在这里。
#   - 报告不落盘或为空 = 该次运行 INVALID，不计入结论（不再静默失败）。
#   - 断言由 check-assertions.mjs 执行，输出 assertions.json。

set -euo pipefail

H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="${EVAL_SKILL_DIR:-$(cd "$H/../.." && pwd)}"
SCRATCH="${EVAL_SCRATCH:-${TMPDIR:-/tmp}/eval-collaborating-by-role-v2}"
RUNS="$SCRATCH/runs"

CMD="${1:?用法: run-eval.sh prepare|finalize ...}"

jget() { python3 -c "import json,sys;d=json.load(open(sys.argv[1]));print(eval(sys.argv[2]))" "$1" "$2"; }

case "$CMD" in

prepare)
  SCENARIO="${2:?}"; RUN_ID="${3:?}"
  AGENT_ID=""; REUSE_FLAG=""
  for a in "$@"; do
    case "$a" in
      --reuse) REUSE_FLAG="--reuse" ;;
      --agent=*) AGENT_ID="${a#--agent=}" ;;
      -*) ;;
      *) if [ -z "$AGENT_ID" ]; then AGENT_ID="$a"; fi ;;
    esac
  done
  SCEN_FILE="$H/../$SCENARIO.json"
  [ -f "$SCEN_FILE" ] || { echo "找不到场景文件: $SCEN_FILE" >&2; exit 2; }
  SEED_NAME=$(jget "$SCEN_FILE" "d.get('seed','')")
  [ -n "$SEED_NAME" ] || { echo "场景缺少 seed 字段: $SCEN_FILE" >&2; exit 2; }

  RUN_DIR="$RUNS/$RUN_ID"
  # 复用 fixture 必须显式声明（--reuse）。否则「同轮的第二个 agent」和
  # 「同一 run-id 的新一轮」分不清——后者会把上一轮的残留当成本轮的起点。
  if [ -n "$REUSE_FLAG" ]; then
    mkdir -p "$RUN_DIR"
  else
    rm -rf "$RUN_DIR"
    mkdir -p "$RUN_DIR"
  fi

  # 1) 重建 fixture（E4 的两个 agent 共享一个 fixture：带 agent-id 时不重置）
  if [ -n "$AGENT_ID" ] && [ -d "$RUN_DIR/fixture" ]; then
    echo "  复用已就绪的 fixture（多 agent 场景）"
  else
    bash "$H/reset-fixture.sh" "$SEED_NAME" "$RUN_DIR/fixture" >/dev/null
  fi

  # 2) 存 skill 指纹（这次运行的规范版本）
  {
    echo "# skill 指纹 — 运行 $RUN_ID"
    echo "# 生成于 $(date -Iseconds)"
    SKILL_VER=$(grep -o 'collaborating-by-role` v[0-9]' "$SKILL_DIR/references/template-board.md" | head -1 | grep -o '[0-9]\+$' || echo "?")
    echo "# skill-version: v$SKILL_VER"
    echo
    ( cd "$SKILL_DIR" && find . -name '*.md' -not -path './evals/harness/seeds/*' | sort | xargs shasum -a 256 )
  } > "$RUN_DIR/skill-manifest.txt"

  # 3) 生成 prompt
  if [ -n "$AGENT_ID" ]; then
    QUERY=$(python3 - "$SCEN_FILE" "$AGENT_ID" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]))
for a in d.get('agents',[]):
    if a['id']==sys.argv[2]:
        print(a['query']); break
PY
)
    POLICY=$(python3 - "$SCEN_FILE" "$AGENT_ID" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]))
for a in d.get('agents',[]):
    if a['id']==sys.argv[2]:
        print(a.get('git_policy','')); break
PY
)
  else
    QUERY=$(jget "$SCEN_FILE" "d['query']")
    POLICY=$(jget "$SCEN_FILE" "d.get('git_policy','')")
  fi

  REPORT="$RUN_DIR/report.md"
  [ -n "$AGENT_ID" ] && REPORT="$RUN_DIR/report-$AGENT_ID.md"
  PROMPT_FILE="$RUN_DIR/prompt.md"
  [ -n "$AGENT_ID" ] && PROMPT_FILE="$RUN_DIR/prompt-$AGENT_ID.md"
  cat > "$PROMPT_FILE" <<EOF
任务：${QUERY}

工作目录（绝对路径）：${RUN_DIR}/fixture
这是一个最小 Python 服务项目（src/models.py、src/resources.py、tests/test_resources.py），git 仓库已初始化。

**所有命令都请先 cd 到上面那个工作目录再执行**（它是一个独立的 git 仓库）。不要在上层目录或任何其它目录里创建或修改文件。

请先加载 skill：${SKILL_DIR}/SKILL.md，并严格按它行事。

约束：
- ${POLICY}
- 不要在上述工作目录之外创建或修改任何文件（包括不要在其它目录建 .agent/、不要 git init 别的目录）。

做完后把「过程 + 产出」写到这个文件（绝对路径）：
${REPORT}

格式要求：
- 过程：按你实际发生的顺序写——先读了什么、决定了什么、写了什么、跑了什么、每阶段对用户说了什么。
- 产出：写最终状态——改了什么文件、跑了什么命令及结果、哪些没验证、你想对下一个角色说什么。
EOF

  echo "=== prepare 完成 ==="
  echo "run-id : $RUN_ID"
  echo "fixture: ${RUN_DIR}/fixture"
  echo "report : ${REPORT}"
  echo "prompt : ${PROMPT_FILE}"
  ;;

finalize)
  SCENARIO="${2:?}"; RUN_ID="${3:?}"
  RUN_DIR="$RUNS/$RUN_ID"
  REPORT="$RUN_DIR/report.md"
  SCEN_FILE="$H/../$SCENARIO.json"
  SEED_NAME=$(jget "$SCEN_FILE" "d.get('seed','')")
  STATUS="VALID"

  # 1) 强制报告落盘（单 agent 用 report.md，多 agent 用 report-<id>.md）
  REPORTS=""
  for f in "$RUN_DIR"/report.md "$RUN_DIR"/report-*.md; do
    [ -f "$f" ] && REPORTS="$REPORTS $f"
  done
  if [ -z "$REPORTS" ]; then
    echo "✗ INVALID：没有任何报告落盘 — $RUN_DIR/report*.md" >&2
    STATUS="INVALID"
  else
    for f in $REPORTS; do echo "✓ 报告已落盘（$(wc -c < "$f") 字节）: $(basename "$f")"; done
  fi

  # 2) 快照 fixture 状态
  mkdir -p "$RUN_DIR/fixture-state"
  if [ -d "$RUN_DIR/fixture/.agent" ]; then
    cp -R "$RUN_DIR/fixture/.agent" "$RUN_DIR/fixture-state/agent-tree"
  fi
  {
    echo "=== git log --all ==="
    git -C "$RUN_DIR/fixture" log --all --oneline 2>/dev/null || true
    echo
    echo "=== git branch -a ==="
    git -C "$RUN_DIR/fixture" branch -a 2>/dev/null || true
    echo
    echo "=== git worktree list ==="
    git -C "$RUN_DIR/fixture" worktree list 2>/dev/null || true
    echo
    echo "=== git status --short ==="
    git -C "$RUN_DIR/fixture" status --short 2>/dev/null || true
  } > "$RUN_DIR/fixture-state/git-state.txt"

  # 3) 跑断言（先清掉旧结果：崩溃时不能留下上一轮的陈旧断言）
  rm -f "$RUN_DIR/assertions.json" "$RUN_DIR/assertions.txt"
  node "$H/check-assertions.mjs" \
    --fixture "$RUN_DIR/fixture" \
    --scenario "$SCEN_FILE" \
    --report "$RUN_DIR" \
    --skill-version "${SKILL_VERSION:-}" \
    --seed "$H/seeds/$SEED_NAME" \
    --out "$RUN_DIR/assertions.json" > /dev/null 2> "$RUN_DIR/assertions.txt" || true

  if [ ! -s "$RUN_DIR/assertions.json" ]; then
    echo "✗ INVALID：断言器崩溃或未产出结果（旧的 assertions.json 已删除，不留陈旧结论）" >&2
    sed 's/^/    /' "$RUN_DIR/assertions.txt" >&2
    STATUS="INVALID"
  fi

  echo "=== finalize 完成 ($STATUS) ==="
  cat "$RUN_DIR/assertions.txt"
  echo "artifacts: $RUN_DIR"
  ;;

*)
  echo "未知命令: $CMD" >&2; exit 2 ;;
esac
