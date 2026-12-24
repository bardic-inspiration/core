// Prints how the recorded matches differ from another commit's, as Markdown
// for a pull request's Testing section. It plays nothing: it reads the files
// under data/matches/ here and as they stood where this branch left the base.
// A base from before the records were split holds data/matches.jsonl.
//   npm run sim:diff -- [<base>]          (the base defaults to origin/main)

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalJson } from '../src/hash.ts';
import { recordFiles } from './measure.ts';

/** What the comparison reads of a record. The rest is compared whole, so either side may be from an older core. */
interface Row {
  ruleset: string;
  scenario: string;
  version: string;
  seed: string;
  outcome: Record<string, unknown>;
  logHash: string;
}

/** The records of a `matches.jsonl`, by scenario and then seed. */
function byScenario(text: string): Map<string, Map<string, Row>> {
  const out = new Map<string, Map<string, Row>>();
  for (const line of text.split('\n')) {
    if (!line) continue;
    const row = JSON.parse(line) as Row;
    const name = `${row.ruleset}/${row.scenario}`;
    if (!out.has(name)) out.set(name, new Map());
    out.get(name)!.set(row.seed, row);
  }
  return out;
}

/** Whether two records tell of different play: anything but the ruleset's version and the log's hash. */
const playsApart = (a: Row, b: Row): boolean =>
  canonicalJson({ ...a, version: '', logHash: '' }) !== canonicalJson({ ...b, version: '', logHash: '' });

/** How often each outcome came up, by name, so that before and after line up. */
function outcomes(rows: Iterable<Row>): string {
  const counts = new Map<string, number>();
  for (const { outcome } of rows) {
    const label = ['result', 'winner'].flatMap((key) => (key in outcome ? [String(outcome[key])] : [])).join(': ') || 'unknown';
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const sorted = [...counts].sort(([a], [b]) => (a < b ? -1 : 1));
  return sorted.map(([label, n]) => `${label} ${n}`).join(', ') || 'none';
}

const versions = (rows: Iterable<Row>): string => [...new Set([...rows].map((row) => row.version))].join(', ');

/** The Markdown that says how `after` differs from `before`, each the text of a `matches.jsonl`. */
export function diffRecords(before: string, after: string): string {
  const [old, now] = [byScenario(before), byScenario(after)];
  const changes: string[] = [];
  const results: string[] = [];
  let total = 0;
  let changed = 0;
  for (const name of new Set([...old.keys(), ...now.keys()])) {
    const [was, is] = [old.get(name) ?? new Map<string, Row>(), now.get(name) ?? new Map<string, Row>()];
    const seeds = [...new Set([...was.keys(), ...is.keys()])];
    let differ = 0;
    let apart = 0;
    for (const seed of seeds) {
      const [a, b] = [was.get(seed), is.get(seed)];
      if (a && b && canonicalJson(a) === canonicalJson(b)) continue;
      differ++;
      if (!a || !b || playsApart(a, b)) apart++;
    }
    total += seeds.length;
    changed += differ;
    if (differ === 0) continue;
    const [from, to] = [versions(was.values()), versions(is.values())];
    const version = !to ? 'removed' : !from ? `new, ${to}` : from === to ? to : `${from} → ${to}`;
    changes.push(`| \`${name}\` | ${version} | ${differ} of ${seeds.length} | ${apart} |`);
    if (apart > 0) results.push(`| \`${name}\` | ${outcomes(was.values())} | ${outcomes(is.values())} |`);
  }
  if (changed === 0) return 'No recorded match changed.\n';
  return [
    `${changed} of ${total} recorded matches changed.`, '',
    '| Scenario | Version | Changed | In more than version and hash |', '|---|---|---|---|', ...changes, '',
    ...(results.length > 0 ? ['| Outcomes | Before | After |', '|---|---|---|', ...results, ''] : []),
  ].join('\n');
}

function main(): void {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const base = process.argv[2] ?? 'origin/main';
  const git = (...args: string[]): string => {
    const { status, stdout, stderr } = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (status === 0) return stdout;
    console.error(`cannot compare with "${base}": ${stderr.trim() || `git ${args[0]} found nothing in common`}`);
    process.exit(1);
  };
  // Where the branch left the base, so that what the base has changed since is not counted.
  const from = git('merge-base', '--end-of-options', base, 'HEAD').trim();
  const paths = git('ls-tree', '-r', '--name-only', from, '--', 'data/matches', 'data/matches.jsonl').split('\n').filter((path) => path.endsWith('.jsonl'));
  const before = paths.map((path) => git('show', `${from}:${path}`)).join('');
  const dir = join(root, 'data', 'matches');
  const after = recordFiles(dir).map((file) => readFileSync(join(dir, file), 'utf8')).join('');
  process.stdout.write(diffRecords(before, after));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
