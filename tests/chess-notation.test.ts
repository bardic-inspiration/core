// The shipped chess rules held to chess's own records: FEN positions and PGN games (tests/fixtures/chess/).

import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { Match, replay } from '../src/index.ts';
import { fromFen, parsePgn, playPgn, registry, resultOf, toFen } from './chess-notation.ts';

const data = (file: string) => readFileSync(new URL(`./fixtures/chess/${file}`, import.meta.url), 'utf8');

describe('chess: FEN', () => {
  it.each(parse(data('fen.yaml')) as string[])('loads %s and writes it back', (fen) => {
    const match = new Match(registry, fromFen(fen), 1);
    match.advance();
    expect(toFen(match.state)).toBe(fen);
  });
});

const games = ['games.pgn', 'special.pgn'].flatMap((file) => parsePgn(data(file)))
  .map((game) => ({ name: game.tags.White ? `${game.tags.White} v. ${game.tags.Black}` : game.tags.Event, game }));

describe('chess: PGN', () => {
  it('reads every game in the files', () => {
    expect(games).toHaveLength(10);
  });

  it.each(games)('replays $name to its result', ({ game }) => {
    const { match, scenario } = playPgn(game);
    expect(resultOf(match.outcome)).toBe(game.result);
    const again = replay(registry, scenario, match.log);
    again.advance();
    expect(again.outcome).toEqual(match.outcome);
    expect(again.state).toEqual(match.state);
  });
});
