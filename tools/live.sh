#!/bin/sh
# Puts one small report on its own branch, always as a single commit, so the site can show progress without rebuilding.
# Usage: live.sh name [prompts.json] < report.json
set -e; export GIT_TERMINAL_PROMPT=0; T=; command -v timeout >/dev/null 2>&1 && T='timeout -k 5 60'   # a stalled upload must never hold up the robot
b=$(git hash-object -w --stdin); p=""; [ -n "$2" ] && [ -f "$2" ] && p=$(git hash-object -w "$2")
t=$({ printf '100644 blob %s\tlive.json\n' "$b"; [ -z "$p" ] || printf '100644 blob %s\tprompts.json\n' "$p"; } | git mktree)
c=$(git -c user.name=porua-bot -c user.email=porua-bot@users.noreply.github.com commit-tree "$t" -m "Progress")
$T git push -qf origin "$c:refs/heads/live-$1"
