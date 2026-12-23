// Summarizes the rows `npm run batch` writes, for each variant and driver side
// by side. It counts and averages, and judges nothing.
//   npm run stats -- <rows.jsonl> [--json]
// What each number means is in docs/batches.md.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { SeatRecord } from '../src/index.ts';
import type { BatchRow } from './batch.ts';

/** How often something happened, of the matches that ended. */
export interface Share {
  count: number;
  share: number;
  /** The 95% interval of the share. */
  low: number;
  high: number;
}

/** A number, over the matches that have it. */
export interface Spread {
  n: number;
  mean: number;
  median: number;
  /** The sample standard deviation; null for a single match. */
  sd: number | null;
  min: number;
  max: number;
}

export interface BatchStats {
  variant: string;
  driver: string;
  matches: number;
  /** Matches with an error or a failure. */
  failed: number;
  failures: Record<string, number>;
  outcomes: Record<string, Share>;
  winners: Record<string, Share>;
  decisions: Spread;
  outcomeFields: Record<string, Spread>;
  measures: Record<string, Spread>;
  /** What each seat did, added up over the matches. */
  seats: Record<string, SeatRecord>;
}

const round = (value: number, places = 4): number => Number(value.toFixed(places));
const sorted = <T>(record: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const keysOf = (records: object[]): string[] => [...new Set(records.flatMap((record) => Object.keys(record)))].sort();

/** The 95% interval of a share, by Wilson's score, which holds up near 0 and 1 and for few matches. */
export function interval(count: number, n: number): [low: number, high: number] {
  if (n === 0) return [0, 1];
  const z = 1.96;
  const share = count / n;
  const middle = share + (z * z) / (2 * n);
  const reach = z * Math.sqrt((share * (1 - share)) / n + (z * z) / (4 * n * n));
  const scale = 1 + (z * z) / n;
  return [round(Math.max(0, (middle - reach) / scale)), round(Math.min(1, (middle + reach) / scale))];
}

function spread(values: number[]): Spread {
  const n = values.length;
  if (n === 0) return { n, mean: 0, median: 0, sd: null, min: 0, max: 0 };
  const ordered = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const middle = Math.floor(n / 2);
  return {
    n,
    mean: round(mean),
    median: round(n % 2 === 1 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2),
    sd: n === 1 ? null : round(Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1))),
    min: ordered[0],
    max: ordered[n - 1],
  };
}

/** The rows of a batch file. Refused at the first line that is not one. */
export function readRows(text: string): BatchRow[] {
  const rows = text.split('\n').flatMap((line, index): BatchRow[] => {
    if (!line) return [];
    let row: Partial<BatchRow> | null = null;
    try {
      row = JSON.parse(line);
    } catch { /* refused below */ }
    if (typeof row?.variant !== 'string' || typeof row.driver !== 'string' || !Array.isArray(row.failures)) {
      throw new Error(`line ${index + 1} is not a match written by \`npm run batch\``);
    }
    return [row as BatchRow];
  });
  if (rows.length === 0) throw new Error('there are no rows');
  return rows;
}

/** One summary for each variant and driver, in the order they were played. */
export function summarizeRows(rows: readonly BatchRow[]): BatchStats[] {
  const groups = new Map<string, BatchRow[]>();
  for (const row of rows) {
    const key = JSON.stringify([row.variant, row.driver]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const counted = [...groups.values()].map((group) => {
    const ended = group.flatMap((row) => (row.record ? [{ ...row, record: row.record }] : []));
    const outcomes: Record<string, number> = {};
    const winners: Record<string, number> = {};
    const failures: Record<string, number> = {};
    const seats: Record<string, SeatRecord> = {};
    const add = (into: Record<string, number>, key: string, n = 1) => {
      into[key] = (into[key] ?? 0) + n;
    };
    for (const { record: { outcome, seats: played } } of ended) {
      add(outcomes, [outcome.result, outcome.winner].filter((part) => part !== undefined && part !== null).join(': ') || 'unknown');
      if (outcome.winner !== undefined && outcome.winner !== null) add(winners, String(outcome.winner));
      for (const [id, { driver, decisions, intents }] of Object.entries(played)) {
        const seat = (seats[id] ??= { driver, decisions: 0, intents: {} });
        seat.decisions += decisions;
        for (const [intent, n] of Object.entries(intents)) add(seat.intents, intent, n);
      }
    }
    for (const row of group) {
      for (const failure of new Set(row.failures)) add(failures, failure);
      if (row.error) add(failures, `${row.error.code}: ${row.error.message}`);
    }
    return { group, ended, outcomes, winners, failures, seats };
  });

  // What one variant never came to is a share of 0, not a gap, when another did.
  const allOutcomes = keysOf(counted.map((one) => one.outcomes));
  const allWinners = keysOf(counted.map((one) => one.winners));

  return counted.map(({ group, ended, outcomes, winners, failures, seats }) => {
    const shares = (counts: Record<string, number>, names: string[]): Record<string, Share> =>
      Object.fromEntries(names.map((name) => {
        const count = counts[name] ?? 0;
        const [low, high] = interval(count, ended.length);
        return [name, { count, share: ended.length === 0 ? 0 : round(count / ended.length), low, high }];
      }));
    const spreads = (records: Record<string, unknown>[], skip: string[] = []): Record<string, Spread> =>
      Object.fromEntries(keysOf(records).filter((name) => !skip.includes(name)).flatMap((name) => {
        const values = records.map((record) => record[name]).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
        return values.length === 0 ? [] : [[name, spread(values)]];
      }));
    return {
      variant: group[0].variant,
      driver: group[0].driver,
      matches: group.length,
      failed: group.filter((row) => row.error || row.failures.length > 0).length,
      failures: sorted(failures),
      outcomes: shares(outcomes, allOutcomes),
      winners: shares(winners, allWinners),
      decisions: spread(ended.map((row) => row.record.decisions)),
      outcomeFields: spreads(ended.map((row) => row.record.outcome), ['result', 'winner']),
      measures: spreads(ended.map((row) => row.measures ?? {})),
      seats: Object.fromEntries(Object.entries(seats).map(([id, seat]) => [id, { ...seat, intents: sorted(seat.intents) }])),
    };
  });
}

/** The summaries as one Markdown table: a column for each variant and driver. */
export function renderStats(stats: readonly BatchStats[]): string {
  const percent = (share: number) => Math.round(share * 100);
  const showShare = (share?: Share) => (share ? `${percent(share.share)}% (${percent(share.low)}–${percent(share.high)})` : '');
  const showSpread = (of?: Spread) =>
    of && of.n > 0
      ? `${round(of.mean, 2)} (median ${round(of.median, 2)}, sd ${of.sd === null ? '–' : round(of.sd, 2)}, ${round(of.min, 2)}–${round(of.max, 2)})`
      : '';

  const severalDrivers = new Set(stats.map((one) => one.driver)).size > 1;
  const table: string[][] = [['', ...stats.map((one) => (severalDrivers ? `${one.variant} / ${one.driver}` : one.variant))]];
  const line = (name: string, cell: (one: BatchStats) => string | number) => table.push([name, ...stats.map((one) => String(cell(one)))]);
  const section = (prefix: string, of: (one: BatchStats) => object, cell: (one: BatchStats, name: string) => string | number) => {
    for (const name of keysOf(stats.map(of))) line(`${prefix}${name}`, (one) => cell(one, name));
  };

  line('matches', (one) => one.matches);
  line('failed', (one) => one.failed);
  section('failure: ', (one) => one.failures, (one, name) => one.failures[name] ?? 0);
  section('outcome: ', (one) => one.outcomes, (one, name) => showShare(one.outcomes[name]));
  section('winner: ', (one) => one.winners, (one, name) => showShare(one.winners[name]));
  line('decisions', (one) => showSpread(one.decisions));
  section('outcome.', (one) => one.outcomeFields, (one, name) => showSpread(one.outcomeFields[name]));
  section('measures.', (one) => one.measures, (one, name) => showSpread(one.measures[name]));
  for (const seat of keysOf(stats.map((one) => one.seats))) {
    line(`${seat}: driver`, (one) => one.seats[seat]?.driver ?? '');
    line(`${seat}: decisions`, (one) => one.seats[seat]?.decisions ?? '');
    section(`${seat}: `, (one) => one.seats[seat]?.intents ?? {}, (one, intent) => (one.seats[seat] ? one.seats[seat].intents[intent] ?? 0 : ''));
  }

  const cells = table.map((row) => row.map((cell) => cell.replaceAll('|', '\\|').replaceAll('\n', ' ')));
  const widths = cells[0].map((_, column) => Math.max(3, ...cells.map((row) => row[column].length)));
  const show = (row: string[]) => `| ${row.map((cell, column) => cell.padEnd(widths[column])).join(' | ')} |`;
  return [show(cells[0]), `|${widths.map((width) => '-'.repeat(width + 2)).join('|')}|`, ...cells.slice(1).map(show), ''].join('\n');
}

function main(): void {
  let stats: BatchStats[];
  let json: boolean;
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean', default: false } } });
    if (positionals.length !== 1) throw new Error('usage: npm run stats -- <rows.jsonl> [--json]');
    json = values.json;
    stats = summarizeRows(readRows(readFileSync(positionals[0], 'utf8')));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
  process.stdout.write(json ? `${JSON.stringify(stats, null, 2)}\n` : renderStats(stats));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
