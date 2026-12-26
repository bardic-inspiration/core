#!/bin/bash
# Throwaway: runs a tool over a list of arguments, 3 at a time, output per line of the list.
tool=$1; shift; list=$1; out=$2; mkdir -p $out; rm -f $out/*
nl -ba "$list" | while read i args; do echo "$i $args"; done | xargs -P ${P:-3} -L1 bash -c 'i=$0; timeout 900 node --experimental-strip-types --no-warnings scripts/dev-248/'$tool' "$@" > '$out'/$i.txt 2>&1'
