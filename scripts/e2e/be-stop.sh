#!/bin/sh
# Stops the be: kills whatever listens on port 8000 (not pkill -f, which can match the calling shell).
for pid in $(ss -ltnp | grep ':8000 ' | grep -o 'pid=[0-9]*' | cut -d= -f2); do
  kill "$pid"
done
sleep 1
