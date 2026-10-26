#!/usr/bin/env bash
# reset-fixture.sh —— 从种子确定性重建一个评测 fixture
#
# 用法: reset-fixture.sh <scenario> <target-dir>
#   scenario: e1 | e2 | e3 | e4
#
# 做三件事:
#   1. 从 seeds/<scenario>/ 复制出干净工作区
#   2. git init + 首次提交（E2 的预置实现保持「未提交的工作树改动」）
#   3. 装好 .venv（从本地缓存复制，不联网）
#
# 确定性保证: 同一个 scenario 连续 reset 两次，文件树与 git 状态必须完全一致。

set -euo pipefail

SCENARIO="${1:?用法: reset-fixture.sh <scenario> <target-dir>}"
TARGET="${2:?用法: reset-fixture.sh <scenario> <target-dir>}"

H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SEED="$H/seeds/$SCENARIO"
SCRATCH="${EVAL_SCRATCH:-${TMPDIR:-/tmp}/eval-collaborating-by-role-v2}"
VENV_CACHE="$SCRATCH/.venv-cache"

if [ ! -d "$SEED" ]; then
  echo "未知场景: $SCENARIO（可用: $(ls "$H/seeds" | tr '\n' ' '))" >&2
  exit 2
fi

rm -rf "$TARGET"
mkdir -p "$TARGET"
cp -R "$SEED/." "$TARGET/"

cd "$TARGET"

git init -q
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -qm "init"

# E2：把带缺陷的实现放回工作树，保持「未暂存、未提交」——评审场景的前提
if [ "$SCENARIO" = "e2" ]; then
  cp "$SEED/seed-impl/resources.py" src/resources.py
fi

# venv：从本地缓存复制（不联网、不改动缓存本身）
if [ -d "$VENV_CACHE" ]; then
  rm -rf .venv
  cp -R "$VENV_CACHE" .venv
  ./.venv/bin/python -m pytest --version >/dev/null
else
  echo "警告: 未找到 venv 缓存 $VENV_CACHE，fixture 内没有 pytest" >&2
fi

echo "fixture 就绪: $TARGET (场景 $SCENARIO)"
git -C "$TARGET" status --short | sed 's/^/  /'
