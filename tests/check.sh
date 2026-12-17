#!/usr/bin/env bash
set -eu
for suite in angler anticipation bindings buffer calling captain cards contact course court crescent duel fencing ferry foundry garden grid lenses loft melody net observatory orrery perimeter pip reef reel relight resonance route sailing salvage siren storage stroll team tempest threads watch works; do
  bun "tests/$suite.js"
done
