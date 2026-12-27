#!/bin/sh
# Direct and relay rooms, and strangers meeting online, all at the same time. Usage: sh test/net-all.sh [screenshot dir]
node test/net.test.mjs p2p "$1" & A=$!; node test/net.test.mjs relay "$1" & B=$!; node test/online.test.mjs group "$1" & C=$!; node test/online.test.mjs few "$1" & D=$!
wait $A; W=$?; wait $B; X=$?; wait $C; Y=$?; wait $D; Z=$?; exit $((W + X + Y + Z))
