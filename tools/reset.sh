#!/bin/sh
# Removes all lessons on GitHub. Not through save.sh, because that one joins lists and would bring the old lessons back.
export GIT_TERMINAL_PROMPT=0; git config user.name "porua-bot"; git config user.email "porua-bot@users.noreply.github.com"
for i in 1 2 3 4 5; do
  git fetch -q origin main && git reset -q --hard origin/main && node tools/reset.mjs || { sleep 5; continue; }
  git add -A data; git diff --cached --quiet && exit 0
  git commit -qm "Start from the beginning" && git push -q origin HEAD:main && exit 0
  sleep $((i * 4))
done; exit 1
