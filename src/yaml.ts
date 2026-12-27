// Reading YAML files from disk, for `src/node.ts` and its workers. Parsing a big ruleset takes longer than compiling
// it, and one process reads the same files many times over, so each file is parsed once.

import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

/** What a file held when it was last parsed. */
export interface ParsedFile {
  text: string;
  doc: unknown;
}

const parsed = new Map<string, ParsedFile>();

/** A file as parsed. It is parsed again when its text has changed. Everyone who reads it shares `doc`, so nobody may change it. */
export function parsedFile(path: string): ParsedFile {
  const text = readFileSync(path, 'utf8');
  let known = parsed.get(path);
  if (known?.text !== text) parsed.set(path, known = { text, doc: parse(text) });
  return known!;
}

/** Parses one YAML file from disk. Each caller gets a copy of its own, which it may change. */
export function readYaml(path: string): unknown {
  return structuredClone(parsedFile(path).doc);
}

/** Every file parsed so far, for a worker thread to start with. */
export const parsedFiles = (): ReadonlyMap<string, ParsedFile> => parsed;

/** Takes files another thread has parsed. */
export function takeParsed(files: ReadonlyMap<string, ParsedFile>): void {
  for (const [path, file] of files) parsed.set(path, file);
}
