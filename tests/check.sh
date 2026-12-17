#!/usr/bin/env bash
set -eu
for suite in angler bindings buffer calling course court crescent duel ferry grid lenses loft melody net observatory pip reef route sailing salvage storage stroll team tempest threads watch works; do
  bun "tests/$suite.js"
done
