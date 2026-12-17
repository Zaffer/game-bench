#!/usr/bin/env bash
set -eu
for suite in angler anticipation bindings buffer calling cards course court crescent duel ferry garden grid lenses loft melody net observatory orrery perimeter pip reef route sailing salvage storage stroll team tempest threads watch works; do
  bun "tests/$suite.js"
done
