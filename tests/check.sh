#!/usr/bin/env bash
set -eu
for suite in angler bindings duel ferry lenses melody net pip route storage team watch works; do
  bun "tests/$suite.js"
done
