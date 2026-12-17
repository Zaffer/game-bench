#!/usr/bin/env bash
set -eu
for suite in angler anticipation bindings buffer calling cards course court crescent duel fencing ferry foundry garden grid lenses loft melody net observatory orrery perimeter pip reef reel relight resonance route sailing salvage storage stroll team tempest threads watch works; do
  bun "tests/$suite.js"
done
