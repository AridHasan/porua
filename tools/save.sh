#!/bin/sh
# Commits data changes, if any, on top of whatever is on GitHub now. Usage: save.sh "message" path...
m="$1"; shift; export GIT_TERMINAL_PROMPT=0; T=; command -v timeout >/dev/null 2>&1 && T='timeout -k 5 120'
git config user.name "porua-bot"; git config user.email "porua-bot@users.noreply.github.com"
t=$(mktemp -d); git add "$@"; git diff --cached --name-only > "$t/list"; [ -s "$t/list" ] || exit 0
cp tools/merge.mjs "$t/merge.mjs"
while read -r f; do [ -f "$f" ] && mkdir -p "$t/mine/$(dirname "$f")" && cp "$f" "$t/mine/$f"; done < "$t/list"
for i in 1 2 3 4 5; do
  $T git fetch -q origin main && git reset -q --hard origin/main || { sleep 5; continue; }
  while read -r f; do [ -f "$t/mine/$f" ] || { case $f in data/said/*|data/packs/*/p/*) rm -f "$f" ;; esac; continue; }; mkdir -p "$(dirname "$f")"; node "$t/merge.mjs" "$t/mine/$f" "$f" "$t/one" "$f" && mv "$t/one" "$f"; done < "$t/list"
  git add "$@"; git diff --cached --quiet && exit 0
  git commit -qm "$m" && $T git push -q origin HEAD:main && exit 0
  sleep $((i * 4))
done; exit 1
