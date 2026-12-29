// The 5e fights that hold its behaviors to docs/decisions.md "What scoring is held to": one body under each profile in
// turn, and two that watch the same enemies, one of whom sees less of them.

import { compileBehaviors, type Behaviors, type BehaviorSetDoc, type Scenario } from '../src/index.ts';
import { readProject } from '../src/node.ts';
import { readContent, readYaml } from '../src/load.ts';
import { loadScenario } from './helpers.ts';
import { BASE, NAME, registry } from './dnd-table.ts';

const ruleset = { id: NAME, version: registry.version };
const { company } = (readYaml(`rulesets/${NAME}/behaviors/default.yaml`) as { behaviors: Record<string, Record<string, unknown>> }).behaviors;
/**
 * What a watcher does: it asks what each enemy it remembers will do next, walks two squares on its first turn and stands
 * still from then on. It learns as `company` does. Both walk as far, so that neither is asked more often before there is
 * anything to go by.
 */
const watcher = (way: string) => ({
  memory: company.memory, priors: company.priors,
  intents: {
    endTurn: "1.0 + recall.contact.filter(c, c.fields.side != reports.known[0].fields.side).map(c, predict(c.key, 'cast')).sum() * 0.0",
    move: `cel.bind(at, reports.me[0].fields.pos, to.x == at.x && to.z == at.z && ${way} ? 5 : 0)`,
  },
});
const watchers = {
  format: 5, behaviorSet: { id: 'skirmish' }, ruleset,
  behaviors: {
    // The shipped behaviors all choose the best, so this one has the draw. 20 is 2 Hit Points of what an attack should do.
    wavering: { extends: 'hunter', select: { mode: 'weighted', top: 3, temperature: 20 } },
    sentry: watcher('to.y < at.y && at.y > 2'),
    lurker: watcher('to.y > at.y && at.y < 8'),
  },
};

/** The shipped behaviors, and the three above. */
export function skirmishBehaviors(): Behaviors {
  const sets = readProject(`rulesets/${NAME}`).behaviors as Record<string, BehaviorSetDoc>;
  const { default: first, ...rest } = sets;
  return compileBehaviors(registry, [first, ...Object.values(rest).filter((set) => !set.extensions?.length), watchers as unknown as BehaviorSetDoc]);
}

const weapon = (id: string, fields: Record<string, unknown>) => ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 6, damageType: 'slashing', ...fields } });
const SWORD = weapon('sword', { die: 8 });
const BOW = weapon('bow', { ranged: true, range: 80, longRange: 320, ammunition: 'arrow', properties: ['ammunition'] });
const arrows = { ammo: { none: 0, arrow: 40, bolt: 0, bullet: 0, needle: 0 } };
const creature = (id: string, seat: string, side: string, x: number, y: number, fields: Record<string, unknown> = {}) =>
  ({ id, kind: 'creature', fields: { name: id, seat, side, ...BASE, pos: [x, y, 0], ...fields } });

/** Two raiders under a profile and two guards, each with a sword and a bow, `squares` apart on open ground. */
export function skirmish(profile: string, squares: number): Scenario {
  const body = { statedAc: 13, ...arrows };
  const who = [
    creature('r1', 'raiders', 'raiders', 1, 2, body), creature('r2', 'raiders', 'raiders', 1, 5, body),
    creature('g1', 'guards', 'guards', 1 + squares, 3, body), creature('g2', 'guards', 'guards', 1 + squares, 5, body),
  ];
  return loadScenario(registry, {
    format: 5, scenario: { id: 'skirmish' }, ruleset,
    seats: { raiders: { behavior: profile }, guards: { behavior: 'defender' } }, space: { width: squares + 5, height: 7, levels: 2 },
    entities: [SWORD, BOW, ...who],
    links: who.flatMap(({ id }) => ['sword', 'bow'].map((to) => ({ rel: 'wields', from: id, to }))),
    end: [
      { when: '!all.creature.exists(c, c.fighting && all.creature.exists(d, d.fighting && d.side != c.side))', outcome: { result: "'win'" } },
      { at: 'round', when: 'game.round > 8', outcome: { result: "'draw'" } },
    ],
    limits: { maxDecisions: 2000 },
  });
}

/** How far apart the skirmish of a seed starts: 60 to 75 feet, so that no one distance decides how a profile shows. */
export const squaresOf = (seed: number): number => 12 + (seed % 4);

/**
 * A worg and a ghoul that hunt as a pack, and a spider and a ghast that waver, six squares apart. Their attacks are their
 * own bodies', and the ghoul and the ghast have two each, one harder than the other, so that there is one to choose.
 */
export function den(): Scenario {
  const beast = (id: string, block: string, seat: string, x: number, y: number) => ({ id, from: block, fields: { seat, side: seat, pos: [x, y, 0] } });
  return loadScenario(registry, {
    format: 5, scenario: { id: 'den' }, ruleset, seats: { worgs: { behavior: 'packHunter' }, spiders: { behavior: 'wavering' } },
    space: { width: 12, height: 7, levels: 2 },
    entities: [
      beast('w1', 'worg', 'worgs', 2, 2), beast('w2', 'ghoul', 'worgs', 2, 4),
      beast('s1', 'giant-spider', 'spiders', 8, 2), beast('s2', 'ghast', 'spiders', 8, 4),
    ],
    end: [{ when: 'all.creature.filter(c, c.fighting).size() < 3 || game.round > 4', outcome: { result: "'over'" } }],
    limits: { maxDecisions: 2000 },
  }, { content: readContent(registry, NAME) });
}

/** An archer and a mage shoot at a sentry, who stays in the open, and a lurker, who goes behind a wall when its turn comes. */
export function ambush(): Scenario {
  const tough = { hitDice: 40, statedAc: 18 };
  const open = '...............';
  const rows = [open, open, open, open, open, open, open, '.########......', open, open, open];
  return loadScenario(registry, {
    format: 5, scenario: { id: 'ambush' }, ruleset, map: 'corner',
    seats: { sentry: { behavior: 'sentry' }, lurker: { behavior: 'lurker' }, archer: { behavior: 'sniper' }, mage: { behavior: 'artillery' } },
    entities: [
      BOW, { id: 'fire-bolt', kind: 'spell', fields: readContent(registry, NAME).entries.get('fire-bolt')!.fields },
      { id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } },
      creature('sentry', 'sentry', 'us', 0, 4, tough), creature('lurker', 'lurker', 'us', 0, 6, tough),
      creature('archer', 'archer', 'them', 12, 4, arrows), creature('mage', 'mage', 'them', 12, 6, { castsAs: 13 }),
    ],
    links: [{ rel: 'wields', from: 'archer', to: 'bow' }, { rel: 'knows', from: 'mage', to: 'fire-bolt' }, { rel: 'holds', from: 'mage', to: 'pouch' }],
    end: [{ at: 'round', when: 'game.round > 6', outcome: { result: "'draw'" } }],
    limits: { maxDecisions: 2000 },
  }, { maps: { corner: { format: 5, map: { id: 'corner' }, ruleset, levels: 3, legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [rows, rows, rows] } } } as never);
}
