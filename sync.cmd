@echo off
rem Double-click to send your changes to GitHub. Drop porua-update.zip on this file to put in a new version first.
set "Z=%~1"
if defined Z set "Z=%Z:\=/%"
cd /d "%~dp0"
if defined Z (git -c "alias.go=!sh ./sync.sh" go "%Z%") else (git -c "alias.go=!sh ./sync.sh" go)
pause
