#!/usr/bin/env bash
set -eu
for suite in angler bindings court duel ferry lenses melody net pip route storage team threads watch works; do
  bun "tests/$suite.js"
done
