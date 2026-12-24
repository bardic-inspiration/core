// Spike for #189. Throwaway: writes variants of the 5e slice under spike/189/out/.
//   footprint  a creature covers squares[size] by squares[size] cells, anchored at its lowest corner
//   vertical   the slice unchanged, on a vertical space of LEVELS levels, everyone on level 0
//   altitude   the slice on its flat space, with height as a field and a fly intent
// Each is made from the shipped slice by exact text replacement, so the diff is the finding.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SLICE = fileURLToPath(new URL('../../rulesets/dnd-5e-2024-slice', import.meta.url));
const OUT = fileURLToPath(new URL('./out', import.meta.url));
const LEVELS = Number(process.env.LEVELS ?? 6);

type Edit = [from: string, to: string, count?: number];
const sites: Record<string, number> = {};

function apply(name: string, text: string, edits: Edit[]): string {
  for (const [from, to, count = 1] of edits) {
    const found = text.split(from).length - 1;
    if (found !== count) throw new Error(`${name}: expected ${count} of ${JSON.stringify(from)}, found ${found}`);
    text = text.split(from).join(to);
    sites[name] = (sites[name] ?? 0) + found;
  }
  return text;
}

function variant(name: string, ruleset: (text: string) => string, others: (file: string, text: string) => string = (_f, t) => t): void {
  const dir = join(OUT, name);
  rmSync(dir, { recursive: true, force: true });
  cpSync(SLICE, dir, { recursive: true });
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const file of walk(dir)) {
    let text = readFileSync(file, 'utf8').split('dnd-5e-2024-slice').join(`spike-${name}`);
    text = file.endsWith('ruleset.yaml') && !file.includes('extensions') ? ruleset(text) : others(file, text);
    writeFileSync(file, text);
  }
}

// ---- footprint -------------------------------------------------------------------------------

// The cells of an n by n footprint anchored at `pos`.
const cellsOf = (pos: string, n: string): string => `range(${n} * ${n}).map(i, ${pos}.offset(i % ${n}, i / ${n}))`;
// In the rules, over the state.
const gap = (a: string, b: string): string => `${a}.cells.map(fa, ${b}.cells.map(fb, distance(fa, fb)).min()).min()`;
const gapCell = (cell: string, b: string): string => `${b}.cells.map(fb, distance(${cell}, fb)).min()`;
const sees = (a: string, b: string): string => `${a}.cells.exists(fa, ${b}.cells.exists(fb, lineOfSight(fa, fb)))`;
// In a gate, over what the agent was told.
const MINE = cellsOf('reports.me[0].fields.pos', 'reports.known[0].fields.squares');
const theirs = (c: string): string => cellsOf(`${c}.pos`, `${c}.squares`);
const fits = (at: string): string => `${cellsOf(at, 'reports.known[0].fields.squares')}.all(f, inBounds(f))`;
const overlaps = (at: string, n: string, c: string): string =>
  `(${at}.x < ${c}.pos.x + ${c}.squares && ${c}.pos.x < ${at}.x + ${n} && ${at}.y < ${c}.pos.y + ${c}.squares && ${c}.pos.y < ${at}.y + ${n})`;
const ME = 'reports.known[0].fields';

const footprint = (text: string): string => apply('footprint', text, [
  ['  sizeRank: {', '  squares: { tiny: 1, small: 1, medium: 1, large: 2, huge: 3, gargantuan: 4 }\n  sizeRank: {'],
  ['      pb: { type: int, value: "tables.proficiencyByCr[self.cr]" }',
    '      pb: { type: int, value: "tables.proficiencyByCr[self.cr]" }\n'
    + '      squares: { type: int, value: "tables.squares[self.size]" }\n'
    + `      cells: { type: "list<cell>", value: "${cellsOf('self.pos', 'self.squares')}" }`],
  ['c.able && distance(c.pos, self.pos) <= 5)"', `c.able && ${gap('c', 'self')} <= 5)"`],
  // What an agent is told: how many squares wide it is, and each creature it sees.
  ['fields: { self: string, side: string, speed: int,', 'fields: { self: string, side: string, squares: int, speed: int,'],
  ['fields: { side: string, pos: cell, hp: int,', 'fields: { side: string, pos: cell, squares: int, hp: int,'],
  ['!recallOf(who).known.exists(k, k.fields.side == who.side &&', '!recallOf(who).known.exists(k, k.fields.side == who.side && k.fields.squares == who.squares &&'],
  ['                side: who.side\n', '                side: who.side\n                squares: who.squares\n'],
  ['                        pos: c.pos\n', '                        pos: c.pos\n                        squares: c.squares\n'],
  ['&& r.fields.pos == c.pos && ', '&& r.fields.pos == c.pos && r.fields.squares == c.squares && '],
  // Sight and distance in the rules.
  ['(c.id == who.id || lineOfSight(who.pos, c.pos))', `(c.id == who.id || ${sees('who', 'c')})`],
  ['(c.defeated && lineOfSight(who.pos, c.pos)) || distance(who.pos, r.fields.pos) <= 5', `(c.defeated && ${sees('who', 'c')}) || ${gapCell('r.fields.pos', 'who')} <= 5`],
  ['&& lineOfSight(c.pos, caster.pos)', `&& ${sees('c', 'caster')}`],
  ['s.form == \'counter\' && distance(c.pos, caster.pos) <= s.range', `s.form == 'counter' && ${gap('c', 'caster')} <= s.range`],
  ['- let: { span: "distance(attacker.pos, target.pos)" }', `- let: { span: "${gap('attacker', 'target')}" }`],
  ['&& c.able && distance(c.pos, target.pos) <= 5))', `&& c.able && ${gap('c', 'target')} <= 5))`],
  // Movement: the whole footprint must fit where it goes, and the dearest square it enters is the price.
  ['      - "reports.me[0].fields.movement >= tables.squareCost[cellAt(to).terrain]"\n      - "!reports.contact.exists(c, c.fields.pos == to)"',
    `      - "${fits('to')}"\n`
    + `      - "to.x == reports.me[0].fields.pos.x || to.y == reports.me[0].fields.pos.y || (${fits('cell(to.x, reports.me[0].fields.pos.y)')} && ${fits('cell(reports.me[0].fields.pos.x, to.y)')})"\n`
    + `      - "reports.me[0].fields.movement >= ${cellsOf('to', `${ME}.squares`)}.map(f, tables.squareCost[cellAt(f).terrain]).max()"\n`
    + `      - "!reports.contact.exists(c, c.key != ${ME}.self && ${overlaps('to', `${ME}.squares`, 'c.fields')})"`],
  ['&& distance(c.pos, actor.pos) <= c.reach && distance(c.pos, to) > c.reach && lineOfSight(c.pos, actor.pos))',
    `&& ${gap('c', 'actor')} <= c.reach && c.cells.map(fa, ${cellsOf('to', 'actor.squares')}.map(fb, distance(fa, fb)).min()).min() > c.reach && ${sees('c', 'actor')})`],
  ['actor.movement: "actor.movement - tables.squareCost[cellAt(to).terrain]"', `actor.movement: "actor.movement - ${cellsOf('to', 'actor.squares')}.map(f, tables.squareCost[cellAt(f).terrain]).max()"`],
  // Targeting, from what the agent was told.
  ['cel.bind(there, reports.contact.filter(c, c.key == target)[0].fields.pos,\n          (me.attacksLeft > 0 || me.action > 0) && distance(me.pos, there) <= weapon.maxRange && lineOfSight(me.pos, there)))',
    `cel.bind(there, ${theirs('reports.contact.filter(c, c.key == target)[0].fields')},\n          (me.attacksLeft > 0 || me.action > 0) && ${MINE}.exists(fa, there.exists(fb, distance(fa, fb) <= weapon.maxRange && lineOfSight(fa, fb)))))`],
  ['cel.bind(there, reports.contact.filter(c, c.key == target)[0].fields.pos,\n          distance(here, there) <= spell.range && lineOfSight(here, there)))',
    `cel.bind(there, ${theirs('reports.contact.filter(c, c.key == target)[0].fields')},\n          ${MINE}.exists(fa, there.exists(fb, distance(fa, fb) <= spell.range && lineOfSight(fa, fb)))))`],
  ['.filter(p, reports.contact.exists(c, distance(p, c.fields.pos) <= spell.radius))"', `.filter(p, reports.contact.exists(c, ${theirs('c.fields')}.exists(fb, distance(p, fb) <= spell.radius)))"`],
  ['in: "all.creature.filter(c, !c.defeated && distance(at, c.pos) <= spell.radius)"', `in: "all.creature.filter(c, !c.defeated && ${gapCell('at', 'c')} <= spell.radius)"`],
  ['&& distance(reports.me[0].fields.pos, c.fields.pos) <= spell.range\n', `&& ${MINE}.exists(fa, distance(fa, c.fields.pos) <= spell.range)\n`],
  ['.filter(p, !reports.contact.exists(c, c.fields.pos == p))" }', `.filter(p, p != reports.me[0].fields.pos && ${fits('p')} && !reports.contact.exists(c, c.key != ${ME}.self && ${overlaps('p', `${ME}.squares`, 'c.fields')}))" }`],
  ['- "distance(reports.me[0].fields.pos, reports.contact.filter(c, c.key == caster)[0].fields.pos) <= spell.range"',
    `- "${MINE}.exists(fa, ${theirs('reports.contact.filter(c, c.key == caster)[0].fields')}.exists(fb, distance(fa, fb) <= spell.range))"`],
]);

// ---- vertical --------------------------------------------------------------------------------

const vertical = (text: string): string => apply('vertical', text, [
  ['  increment: 5\n', '  increment: 5\n  vertical: true\n'],
  // Nobody flies: a step stays on its level. The domain is still all 26 neighbours.
  ['      - "reports.me[0].fields.able && !reports.me[0].fields.prone"\n      - "reports.me[0].fields.movement',
    '      - "reports.me[0].fields.able && !reports.me[0].fields.prone"\n      - "to.z == reports.me[0].fields.pos.z"\n      - "reports.me[0].fields.movement'],
]);

const lift = (file: string, text: string): string => {
  if (file.includes('/behaviors/')) return text.split('cell(floorDiv(space.width, 2), floorDiv(space.height, 2))').join('cell(floorDiv(space.width, 2), floorDiv(space.height, 2), 0)');
  if (file.includes('/maps/')) {
    const rows = text.slice(text.indexOf('rows:\n') + 6).trimEnd().split('\n');
    const air = `  - [${rows.map((r) => `'${'.'.repeat(r.trim().length - 4)}'`).join(', ')}]`;
    const ground = `  - [${rows.map((r) => r.trim().slice(2)).join(', ')}]`;
    return `${text.slice(0, text.indexOf('rows:\n') + 6)}${[ground, ...Array(LEVELS - 1).fill(air)].join('\n')}\n`;
  }
  if (file.includes('/scenarios/')) {
    return text
      .replace(/pos: \[(\d+), (\d+)\]/g, 'pos: [$1, $2, 0]')
      .replace(/space: \{ width: (\d+), height: (\d+) \}/, `space: { width: $1, height: $2, levels: ${LEVELS} }`);
  }
  return text;
};

// ---- altitude --------------------------------------------------------------------------------

// Height as a field, in feet above the ground. Distance takes the greater of the ground distance and the
// difference in height, as a vertical space's would. Sight stays the map's, so nothing is seen over a wall.
const far = (a: string, b: string): string => `max(distance(${a}.pos, ${b}.pos), abs(${a}.altitude - ${b}.altitude))`;
const altitude = (text: string): string => apply('altitude', text, [
  ['      pos: cell\n      attacksPerAction', '      pos: cell\n      altitude: { type: int, default: 0, doc: Feet above the ground. }\n      flySpeed: { type: int, default: 0 }\n      attacksPerAction'],
  ['c.able && distance(c.pos, self.pos) <= 5)"', `c.able && ${far('c', 'self')} <= 5)"`],
  ['- let: { span: "distance(attacker.pos, target.pos)" }', `- let: { span: "${far('attacker', 'target')}" }`],
  ['&& c.able && distance(c.pos, target.pos) <= 5))', `&& c.able && ${far('c', 'target')} <= 5))`],
  ['s.form == \'counter\' && distance(c.pos, caster.pos) <= s.range', `s.form == 'counter' && ${far('c', 'caster')} <= s.range`],
  ['in: "all.creature.filter(c, !c.defeated && distance(at, c.pos) <= spell.radius)"', 'in: "all.creature.filter(c, !c.defeated && max(distance(at, c.pos), c.altitude) <= spell.radius)"'],
  ['&& distance(c.pos, actor.pos) <= c.reach && distance(c.pos, to) > c.reach &&', `&& ${far('c', 'actor')} <= c.reach && max(distance(c.pos, to), abs(c.altitude - actor.altitude)) > c.reach &&`],
  // Told: its own height, and each creature's it sees.
  ['      pos: cell\n      hp: int\n      movement: int', '      pos: cell\n      altitude: int\n      flySpeed: int\n      hp: int\n      movement: int'],
  ['            pos: who.pos\n', '            pos: who.pos\n            altitude: who.altitude\n            flySpeed: who.flySpeed\n'],
  ['fields: { side: string, pos: cell, hp: int,', 'fields: { side: string, pos: cell, altitude: int, hp: int,'],
  ['                        pos: c.pos\n', '                        pos: c.pos\n                        altitude: c.altitude\n'],
  ['&& r.fields.pos == c.pos && ', '&& r.fields.pos == c.pos && r.fields.altitude == c.altitude && '],
  ['(me.attacksLeft > 0 || me.action > 0) && distance(me.pos, there) <= weapon.maxRange',
    '(me.attacksLeft > 0 || me.action > 0) && max(distance(me.pos, there), abs(me.altitude - reports.contact.filter(c, c.key == target)[0].fields.altitude)) <= weapon.maxRange'],
  // Two creatures may share a square at different heights.
  ['      - "!reports.contact.exists(c, c.fields.pos == to)"', '      - "!reports.contact.exists(c, c.fields.pos == to && c.fields.altitude == reports.me[0].fields.altitude)"'],
  ['  dash:\n', `  fly:
    doc: Rise or sink 5 feet, for 5 feet of movement. Only a creature with a Fly Speed may leave the ground.
    actor: creature
    params:
      by: { type: int, in: "[-5, 5]" }
    gate:
      - "reports.me[0].fields.able && reports.me[0].fields.flySpeed > 0 && reports.me[0].fields.movement >= 5"
      - "reports.me[0].fields.altitude + by >= 0 && reports.me[0].fields.altitude + by <= 60"
    effects:
      - set: { actor.altitude: "actor.altitude + by", actor.movement: "actor.movement - 5" }
      - call: refresh
        with: { who: actor }

  dash:\n`],
  ['castStep, move, dash,', 'castStep, move, fly, dash,'],
]);

// One more scenario for a variant, made from worg-vs-scout.
function scenario(name: string, id: string, edits: Edit[]): void {
  const dir = join(OUT, name, 'scenarios');
  const text = readFileSync(join(dir, 'worg-vs-scout.yaml'), 'utf8');
  writeFileSync(join(dir, `${id}.yaml`), apply(`${name}/${id}`, text, [['scenario: { id: worg-vs-scout,', `scenario: { id: ${id},`], ...edits]));
}

mkdirSync(OUT, { recursive: true });
variant('baseline', (t) => t);
variant('footprint', footprint);
variant('vertical', vertical, lift);
variant('altitude', altitude);
// The worg at each size, with and without a footprint. Its hit points follow its size in both.
for (const name of ['baseline', 'footprint']) {
  for (const size of ['medium', 'huge', 'gargantuan']) scenario(name, `${size}-vs-scout`, [['size: large,', `size: ${size},`]]);
}
// A scout 10 feet up, which a bite with a reach of 5 feet cannot touch.
scenario('altitude', 'scout-aloft', [['pos: [20, 6], attacksPerAction: 2', 'pos: [20, 6], attacksPerAction: 2, altitude: 10']]);
// The same scout with a Fly Speed, which may rise and sink.
scenario('altitude', 'scout-flying', [['pos: [20, 6], attacksPerAction: 2', 'pos: [20, 6], attacksPerAction: 2, altitude: 10, flySpeed: 30']]);
scenario('vertical', 'scout-aloft', [['pos: [20, 6, 0], attacksPerAction: 2', 'pos: [20, 6, 2], attacksPerAction: 2']]);
console.log('sites changed in ruleset.yaml:', sites);
