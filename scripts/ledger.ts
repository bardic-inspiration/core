// The coverage ledger of a ruleset, `ledger.yaml`: one unit for each rule of its source, and whether the ruleset
// models it. `npm run check` refuses a ledger that says more than the repo holds.

import { existsSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { parse } from 'yaml';

/** The chapters of the SRD 5.2, in book order. */
export const CHAPTERS = [
  'Playing the Game', 'Character Creation', 'Classes', 'Character Origins', 'Feats', 'Equipment', 'Spells',
  'Rules Glossary', 'Gameplay Toolbox', 'Magic Items', 'Monsters', 'Animals',
];
const MODES = ['combat', 'noncombat'];
/** `unbuilt` says nothing about how a unit ends: no one has reached it, and the check refuses it. */
const STATUSES = ['modelled', 'stubbed', 'referee', 'excluded', 'unbuilt'];

export interface Unit {
  id: string;
  chapter: string;
  mode: string;
  module: string;
  status: string;
  tests?: string[];
  reason?: string;
  page?: number;
  rule?: string;
}

export interface Ledger {
  format: number;
  ruleset: { id: string };
  /** Modules the spec names that `ruleset.yaml` does not list yet. */
  planned?: string[];
  units: Unit[];
}

export const readLedger = (path: string): Ledger => parse(readFileSync(path, 'utf8')) as Ledger;

// A test's title, where `it` or `test` starts its line, so that a commented-out, skipped or todo test holds nothing.
const TITLE = /^[ \t]*(?:it|test)(?:\.each\((?:[^()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*\))?\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/gm;

function titlesOf(file: string): Set<string> {
  if (!existsSync(file)) return new Set();
  return new Set([...readFileSync(file, 'utf8').matchAll(TITLE)].map((match) => match[2].replace(/\\(.)/g, '$1')));
}

/** Every fault of a ledger: `modules` are those `ruleset.yaml` lists, and `root` is where a test's path starts. */
export function checkLedger(ledger: Ledger, { modules, root }: { modules: string[]; root: string }): string[] {
  const faults: string[] = [];
  const known = new Set([...modules, ...(ledger.planned ?? [])]);
  const titles = new Map<string, Set<string>>();
  const exists = (reference: string): boolean => {
    const at = reference.indexOf('::');
    const file = reference.slice(0, at);
    if (at < 0 || !normalize(file).startsWith('tests/')) return false;
    if (!titles.has(file)) titles.set(file, titlesOf(join(root, file)));
    return titles.get(file)!.has(reference.slice(at + 2));
  };
  const seen = new Set<string>();
  (ledger.units ?? []).forEach((unit, index) => {
    const name = unit.id ?? `unit ${index + 1}`;
    const fault = (text: string) => faults.push(`${name}: ${text}`);
    if (typeof unit.id !== 'string' || unit.id === '') fault('has no id');
    else if (seen.has(unit.id)) fault('its id is listed twice');
    seen.add(unit.id);
    if (!CHAPTERS.includes(unit.chapter)) fault(`its chapter, ${unit.chapter}, is not one of the SRD's`);
    if (!MODES.includes(unit.mode)) fault(`its mode, ${unit.mode}, is not ${MODES.join(' or ')}`);
    if (!known.has(unit.module)) fault(`its module, ${unit.module}, is neither in ruleset.yaml nor planned`);
    if (!STATUSES.includes(unit.status)) fault(`its status, ${unit.status}, is not one of ${STATUSES.join(', ')}`);
    if (unit.status === 'unbuilt') fault('is unbuilt');
    if (unit.status === 'excluded' && !unit.reason) fault('is excluded with no reason');
    if (unit.status === 'modelled') {
      if (!unit.tests?.length) fault('is modelled and lists no test');
      for (const reference of unit.tests ?? []) if (!exists(reference)) fault(`names a test that does not exist: ${reference}`);
    }
  });
  return faults;
}

/** The share of units modelled, per chapter and per mode, and how many have each status. */
export function coverageLines(ledger: Ledger): string[] {
  const line = (name: string, units: Unit[]) => {
    const modelled = units.filter((unit) => unit.status === 'modelled').length;
    return `${name}: ${modelled} of ${units.length} modelled (${units.length === 0 ? 0 : Math.floor((100 * modelled) / units.length)}%)`;
  };
  return [
    ...CHAPTERS.map((chapter) => line(chapter, ledger.units.filter((unit) => unit.chapter === chapter))),
    ...MODES.map((mode) => line(mode, ledger.units.filter((unit) => unit.mode === mode))),
    STATUSES.map((status) => `${status} ${ledger.units.filter((unit) => unit.status === status).length}`).join(', '),
  ];
}
