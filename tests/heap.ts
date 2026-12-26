// Run in every test process before each file (vitest.config.ts): how much garbage it may hold.
//
// A worker plays many matches and compiles big rulesets. Left to itself, and where the machine has the memory, V8 lets a
// heap grow to several times what is in use before it collects. Every worker sees the same machine, and together they
// ran out of it. So a heap here grows to half as much again as is in use. The flag holds for the threads of
// `simulateInWorkers` as well, which would refuse it on their command line.

import { setFlagsFromString } from 'node:v8';

setFlagsFromString('--heap-growing-percent=50');
