#!/bin/sh
# Direct and relay rooms at the same time.
node test/net.test.mjs p2p "$1" & A=$!; node test/net.test.mjs relay "$1" & B=$!
wait $A; X=$?; wait $B; Y=$?; exit $((X + Y))
