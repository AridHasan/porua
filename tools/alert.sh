#!/bin/sh
# Opens one issue when a step failed. GitHub emails the owner about it.
gh issue list --state open --search "Autopilot needs a look in:title" --json number -q '.[0].number' | grep -q . || gh issue create --title "Autopilot needs a look" --body "A step failed: $1. The site keeps working with what it has. Details: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
