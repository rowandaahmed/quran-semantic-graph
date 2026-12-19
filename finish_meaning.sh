#!/bin/sh
# Collect the submitted Message Batch (its id is in data/verse_meaning_batch.json),
# then rebuild the fingerprints and the category report. Safe to run any time:
# it never submits a second batch while one is pending, and cached verses are
# never re-sent, so nothing is paid twice.
cd "$(dirname "$0")"
export CLAUDE_MODEL=claude-sonnet-5-5
PY=/opt/miniconda3/bin/python3
$PY build_verse_meaning.py --all --batch || exit 1
if [ -f data/verse_meaning_batch.json ]; then
  echo "Batch still running; run this script again later."
  exit 0
fi
$PY build_fingerprint.py && $PY build_category_report.py
