// SPIKE: thrown away. Loads the spike ruleset and builds positions for it.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { compile, loadScenario, type Registry, type Scenario } from '../../src/index.ts';
import { standardKit } from '../../src/kit.ts';

const here = new URL('.', import.meta.url);
export const readDoc = (name: string): any => parse(readFileSync(new URL(name, here), 'utf8'));

export const loadRules = (file = 'ruleset.yaml'): Registry => compile({ kit: standardKit, base: readDoc(file) });

export const maps = { international: readDoc('maps/international.yaml'), brazilian: readDoc('maps/brazilian.yaml') };

export type Piece = { owner: 'white' | 'black'; x: number; y: number; king: boolean };

export const END = [
  { at: 'blocked', when: "game.blocked != ''", outcome: { result: "'win'", winner: "seats.filter(s, s != game.blocked).first()" } },
  { when: 'game.repeated', outcome: { result: "'draw'", why: "'repetition'" } },
  { when: 'game.quiet >= 50', outcome: { result: "'draw'", why: "'quiet'" } },
  { when: 'game.short > 0 && game.chased >= game.short', outcome: { result: "'draw'", why: "'chase'" } },
];

/** The opening position on a board of this size: `rows` rows of men each. */
export function opening(size: number): Piece[] {
  const rows = size === 10 ? 4 : 3;
  const pieces: Piece[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if ((x + y) % 2 !== 0) continue;
    if (y < rows) pieces.push({ owner: 'white', x, y, king: false });
    if (y >= size - rows) pieces.push({ owner: 'black', x, y, king: false });
  }
  return pieces;
}

export function scenarioDoc(size: number, pieces: Piece[], toMove: 'white' | 'black' = 'white', game: Record<string, unknown> = {}, end: unknown[] = END): unknown {
  return {
    format: 4,
    scenario: { id: 'position' },
    ruleset: { id: 'draughts', version: '0.1.0' },
    seats: { white: {}, black: {} },
    map: size === 10 ? 'international' : 'brazilian',
    game: { first: toMove, ...game },
    entities: pieces.map((p, i) => ({ id: `${p.owner[0]}${i}`, kind: 'piece', fields: { owner: p.owner, pos: [p.x, p.y], king: p.king } })),
    end,
  };
}

export const position = (registry: Registry, size: number, pieces: Piece[], toMove: 'white' | 'black' = 'white', game: Record<string, unknown> = {}): Scenario =>
  loadScenario(registry, scenarioDoc(size, pieces, toMove, game), { maps });
