#!/bin/sh
# Ends older runs of the robot that are still open, so they do not pile up or share the free limits with this one.
# A run you start yourself (or a new version) replaces every older run. The daily one only ends runs that have been open for more than 5 hours 45 minutes.
W="repos/$GITHUB_REPOSITORY/actions"; me=${GITHUB_RUN_ID:-0}; all=1
[ "$GITHUB_EVENT_NAME" = schedule ] && all=0; case "${ONLY:-everything}" in everything|lessons|reset) ;; *) all=0 ;; esac
open() { for s in in_progress queued pending waiting requested; do gh api "$W/workflows/autopilot.yml/runs?status=$s&per_page=50" -q '.workflow_runs[] | "\(.id) \(.run_started_at)"' 2>/dev/null; done | sort -u; }
old() { open | while read -r id at; do [ -n "$id" ] && [ "$id" -lt "$me" ] || continue; age=$(( ($(date +%s) - $(date -d "$at" +%s)) / 60 )); if [ $all = 1 ] || [ $age -ge 345 ]; then echo "$id $age"; fi; done; }
list=$(old); [ -n "$list" ] || { echo "No older runs are open."; exit 0; }
echo "$list" | while read -r id age; do echo "Ending run $id, open for $age minutes"; gh api -X POST "$W/runs/$id/cancel" >/dev/null 2>&1 || gh api -X POST "$W/runs/$id/force-cancel" >/dev/null 2>&1; done
# Give them time to save what they had written, then stop them for good.
i=0; while [ $i -lt "${WAIT_TURNS:-20}" ]; do sleep "${WAIT_SECONDS:-12}"; [ -z "$(old)" ] && { echo "They have ended."; exit 0; }; i=$((i + 1)); done
old | while read -r id age; do echo "Run $id did not end, forcing it"; gh api -X POST "$W/runs/$id/force-cancel" >/dev/null 2>&1; done; exit 0
