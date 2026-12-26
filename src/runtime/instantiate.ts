// Making an instance of a declared kind. Scenario setup, the `create` effect,
// and referee authoring all come through here, so nothing can enter state
// that the ruleset does not declare.

import { RuleError, type Registry } from '../compile/program.ts';
import { NotYet, Session, dehydrate, invalid, normalize, type World } from './session.ts';
import { apply, own, type State, type Value } from './state.ts';

/** The complete, validated fields of a new `kind` instance, or a RuleError saying why it cannot exist. */
export function instantiate(
  registry: Registry, world: World, state: State, kindName: string, id: string, given: Record<string, unknown>,
): Record<string, Value> {
  const kind = registry.kinds.get(kindName);
  if (!kind) throw new RuleError('missing', `the ruleset declares no kind "${kindName}"`);
  if (state.entities[id]) throw new RuleError('not-allowed', `an entity "${id}" already exists`);
  for (const name of Object.keys(given)) {
    if (!kind.fields.has(name)) throw new RuleError('missing', `${kindName} has no field "${name}"`);
  }
  const fields: Record<string, Value> = {};
  const check = (name: string, value: unknown, against: State) => {
    const reason = invalid(registry, world, against, kind.fields.get(name)!.type, value);
    if (reason) throw new RuleError('invalid-value', `${kindName}.${name}: ${reason}`);
    fields[name] = value as Value;
  };
  for (const spec of kind.fields.values()) {
    if (spec.name in given) check(spec.name, normalize(spec.type, given[spec.name]), state);
    else if (spec.default !== undefined) fields[spec.name] = spec.default;
    else if (!spec.init) throw new RuleError('invalid-value', `${kindName} needs "${spec.name}"`);
  }
  // An init that reads a field with none yet waits for that one, whichever is written first.
  const start = (name: string, asking: readonly string[]): void => {
    if (asking.includes(name)) {
      throw new RuleError('cycle', `${kindName}.${asking[0]}: init cycle: ${[...asking.slice(asking.indexOf(name)), name].join(' -> ')}, so none of them can be worked out first`);
    }
    for (;;) {
      const draft = apply(state, { t: 'create', id, kind: kindName, fields: { ...fields } });
      const session = new Session(registry, draft, world);
      let value: Value;
      try {
        value = dehydrate(session.eval(kind.fields.get(name)!.init!, { self: session.handle(id, kindName) }));
      } catch (error) {
        if (!(error instanceof NotYet) || error.entity !== id) throw error;
        start(error.field, [...asking, name]);
        continue;
      }
      return check(name, value, draft);
    }
  };
  const waiting = [...kind.fields.values()].filter((spec) => !(spec.name in fields)).map(({ name }) => name);
  for (const name of waiting) if (!(name in fields)) start(name, []);
  if (waiting.length < 2) return fields;
  // What was worked out comes last, in the order written, whichever was first.
  return Object.fromEntries([...Object.keys(fields).filter((name) => !waiting.includes(name)), ...waiting].map((name) => [name, fields[name]]));
}

/**
 * The id core gives a new entity of `kind`. A public kind's counts the entities of its kind, which everyone sees.
 * Any other kind's counts the ids core gave to that kind, so neither what a scenario names nor what is of another
 * kind moves it: a rule may tell an agent such an id, and what an unseen enemy carries would show in it. An entrant
 * brings the ids another match gave, so a number already taken is passed over, as is one in `kept`.
 */
export function newEntityId(registry: Registry, state: State, kind: string, kept?: ReadonlySet<string>): string {
  let count = registry.kinds.get(kind)?.public ? (own(state.kindIds, kind) ?? 0) + 1 : (own(state.givenIds, kind) ?? 0) + 1;
  while (state.entities[`${kind}#${count}`] || kept?.has(`${kind}#${count}`)) count++;
  return `${kind}#${count}`;
}
