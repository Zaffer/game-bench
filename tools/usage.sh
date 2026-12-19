#!/usr/bin/env bash
# Prints the plan usage lines (5-hour session, week, Fable week) with their reset times.
# Used between work batches to decide whether to park and set a wake-up timer.
cd "${TMPDIR:-/tmp}" 2>/dev/null || true
timeout 90 claude -p "/usage" --model haiku 2>&1 | grep -E '^Current (session|week)' || echo "usage: unavailable"
date '+now: %F %T %Z'
