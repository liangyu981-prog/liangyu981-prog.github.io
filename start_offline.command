#!/bin/sh
cd "$(dirname "$0")" || exit 1
python3 offline_server.py
status=$?
if [ "$status" -ne 0 ]; then
  printf "\nCould not start the offline game. Check that Python 3 is installed.\n"
  read -r
fi
