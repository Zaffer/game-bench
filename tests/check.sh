#!/usr/bin/env bash
set -eu
for suite in angler bindings court duel ferry grid lenses melody net observatory pip reef route sailing storage team tempest threads watch works; do
  bun "tests/$suite.js"
done
