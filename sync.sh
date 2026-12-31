#!/bin/sh
# Brings this folder and GitHub in step: takes in what the robot wrote, then sends your changes.
#   sh sync.sh                              send my changes
#   sh sync.sh ~/Downloads/porua-update.zip put in a new version first, then send it
# On Windows: double-click sync.cmd, or drop the zip on it.
# Lessons, tests and book lists are written by the robot on GitHub. For those, GitHub's copy always wins, so nothing is lost.
say() { printf '\n%s\n' "$*"; }
stop() { say "$*"; exit 1; }
# Everything is inside one function, because a new version may replace this very file while it runs.
main() {
zip=$1; case "$zip" in ''|/*|?:*) ;; *) zip="$PWD/$zip" ;; esac
cd "$(dirname "$0")" || exit 1
ROBOT="data/packs data/books.json data/catalog.json data/extra.json data/status.json data/tests-status.json data/said data/videos.json data/site.json data/settings.json"
git rev-parse --is-inside-work-tree >/dev/null 2>&1 && [ -z "$(git rev-parse --show-prefix)" ] || stop "This folder is not connected to GitHub yet. README.md, 'Keep your computer and GitHub in step', shows how."
git remote get-url origin >/dev/null 2>&1 || stop "This folder has no GitHub address yet. Run: git remote add origin https://github.com/YOURNAME/porua.git"
[ "$(git symbolic-ref --short HEAD 2>/dev/null)" = main ] || stop "You are not on the main branch. Run: git checkout main"
git fetch -q origin || stop "GitHub could not be reached. Check the internet and your GitHub login, then try again."
if [ -n "$zip" ]; then
  [ -f "$zip" ] || stop "Cannot find $zip"
  if command -v unzip >/dev/null 2>&1; then unzip -oq "$zip"; else tar -xf "$zip"; fi || stop "The zip could not be opened."
  [ -d porua ] && [ -f porua/index.html ] && stop "That is the full porua.zip. Use porua-update.zip here, and delete the new 'porua' folder inside this one."
fi
if git rev-parse -q --verify origin/main >/dev/null; then
  for p in $ROBOT; do git cat-file -e "origin/main:$p" 2>/dev/null && git checkout -q origin/main -- "$p"; done
fi
[ -d .github/workflows ] || git checkout -q HEAD -- .github 2>/dev/null
[ -d .github/workflows ] || stop "The hidden .github folder is missing here. Copy it from porua.zip first. Without it the robot cannot run."
git add -A
if git diff --cached --quiet; then say "No changes of yours to send."; else
  git --no-pager diff --cached --stat | tail -6
  git commit -qm "${MSG:-Update Porua}" || stop "Git needs your name once. Run these two, then try again:
  git config --global user.name \"Your name\"
  git config --global user.email \"you@example.com\""
fi
for i in 1 2 3; do
  if git rev-parse -q --verify origin/main >/dev/null; then
    git rebase -q origin/main || { git rebase --abort; stop "The same lines were changed here and on GitHub, so nothing was sent and nothing is lost. Ask for help with this message."; }
  fi
  if git push -q -u origin main; then say "Done. This folder and GitHub are the same now. The site updates in a few minutes."; exit 0; fi
  sleep 3; git fetch -q origin # the robot may have saved something a moment ago
done
stop "GitHub did not accept the push. Read the lines above. Nothing is lost, and you can try again."
}
main "$@"; exit
