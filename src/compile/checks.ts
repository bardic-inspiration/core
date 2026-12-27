// Compile-time static checks (INV-2): syntactic checks run after resolution
// to refuse static derived-value cycles, misplaced `done` effects, and
// unconditional recursion in procedures or signal reactions.

import type { CompileErrorCode, Fx, Registry } from './program.ts';

type Report = (code: CompileErrorCode, path: string, message: string) => void;

/** Collects every property read on `aliases` (including `cel.bind` aliases and `[]` indexing) in a parsed CEL AST. */
function collectRootReads(node: unknown, aliases: ReadonlySet<string>, into: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectRootReads(item, aliases, into);
    return;
  }
  const ast = node as { op?: unknown; args?: unknown };
  if (
    ast.op === 'rcall' &&
    Array.isArray(ast.args) &&
    ast.args[0] === 'bind' &&
    ast.args[1] &&
    typeof ast.args[1] === 'object' &&
    (ast.args[1] as { op?: unknown; args?: unknown }).op === 'id' &&
    (ast.args[1] as { op?: unknown; args?: unknown }).args === 'cel' &&
    Array.isArray(ast.args[2]) &&
    ast.args[2].length === 3
  ) {
    const [varNode, initNode, bodyNode] = ast.args[2] as [
      { op?: unknown; args?: unknown },
      { op?: unknown; args?: unknown },
      unknown,
    ];
    collectRootReads(initNode, aliases, into);
    let innerAliases = aliases;
    if (varNode?.op === 'id' && typeof varNode.args === 'string') {
      const next = new Set(aliases);
      if (initNode?.op === 'id' && typeof initNode.args === 'string' && aliases.has(initNode.args)) {
        next.add(varNode.args);
      } else {
        next.delete(varNode.args);
      }
      innerAliases = next;
    }
    collectRootReads(bodyNode, innerAliases, into);
    return;
  }
  if (
    (ast.op === '.' || ast.op === '.?') &&
    Array.isArray(ast.args) &&
    ast.args.length === 2 &&
    typeof ast.args[1] === 'string' &&
    ast.args[0] &&
    typeof ast.args[0] === 'object' &&
    (ast.args[0] as { op?: unknown; args?: unknown }).op === 'id' &&
    typeof (ast.args[0] as { op?: unknown; args?: unknown }).args === 'string' &&
    aliases.has((ast.args[0] as { op?: unknown; args: string }).args)
  ) {
    into.add(ast.args[1]);
  } else if (
    (ast.op === '[]' || ast.op === '[?]') &&
    Array.isArray(ast.args) &&
    ast.args.length === 2 &&
    ast.args[0] &&
    typeof ast.args[0] === 'object' &&
    (ast.args[0] as { op?: unknown; args?: unknown }).op === 'id' &&
    typeof (ast.args[0] as { op?: unknown; args?: unknown }).args === 'string' &&
    aliases.has((ast.args[0] as { op?: unknown; args: string }).args) &&
    ast.args[1] &&
    typeof ast.args[1] === 'object' &&
    (ast.args[1] as { op?: unknown; args?: unknown }).op === 'value' &&
    typeof (ast.args[1] as { op?: unknown; args?: unknown }).args === 'string'
  ) {
    into.add((ast.args[1] as { op?: unknown; args: string }).args);
  }
  if (ast.args !== undefined) collectRootReads(ast.args, aliases, into);
}

/** Collects every `self.<name>` (and aliased/indexed) property access in a parsed CEL AST. */
export function collectSelfReads(node: unknown, into: Set<string>): void {
  collectRootReads(node, new Set(['self']), into);
}

/** Collects every `cell.<name>` property access in a parsed CEL AST: the layers a space rule reads. */
export function collectCellReads(node: unknown, into: Set<string>): void {
  collectRootReads(node, new Set(['cell']), into);
}

/**
 * Whether a space rule uses `cell` other than to name one of its layers, as in `[cell].exists(c, c.trap)` or
 * `dyn(cell)[name]`: such a rule may read any layer, so every layer counts as read.
 */
export function readsWholeCell(node: unknown, aliases: ReadonlySet<string> = new Set(['cell'])): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some((item) => readsWholeCell(item, aliases));
  const ast = node as { op?: unknown; args?: unknown };
  const isAlias = (item: unknown): boolean => {
    const id = item as { op?: unknown; args?: unknown } | undefined;
    return id?.op === 'id' && typeof id.args === 'string' && aliases.has(id.args);
  };
  const args = Array.isArray(ast.args) ? ast.args : [];
  const bind = ast.op === 'rcall' && args[0] === 'bind' && (args[1] as { op?: unknown; args?: unknown } | undefined)?.op === 'id'
    && (args[1] as { args?: unknown }).args === 'cel' && Array.isArray(args[2]) && args[2].length === 3;
  if (bind) {
    // `cel.bind(c, cell, ...)` makes `c` another name for the cell, read layer by layer like `cell` itself.
    const [varNode, initNode, bodyNode] = args[2] as [{ op?: unknown; args?: unknown }, unknown, unknown];
    const inner = new Set(aliases);
    if (varNode?.op === 'id' && typeof varNode.args === 'string') {
      if (isAlias(initNode)) inner.add(varNode.args);
      else inner.delete(varNode.args);
    }
    return (!isAlias(initNode) && readsWholeCell(initNode, aliases)) || readsWholeCell(bodyNode, inner);
  }
  if ((ast.op === '.' || ast.op === '.?') && args.length === 2 && typeof args[1] === 'string' && isAlias(args[0])) return false;
  if ((ast.op === '[]' || ast.op === '[?]') && args.length === 2 && isAlias(args[0])) {
    const index = args[1] as { op?: unknown; args?: unknown } | undefined;
    if (index?.op === 'value' && typeof index.args === 'string') return false;
  }
  if (isAlias(ast)) return true;
  return ast.args !== undefined && readsWholeCell(ast.args, aliases);
}

/** Collects the name of every function a parsed CEL AST calls. */
export function collectCalls(node: unknown, into: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectCalls(item, into);
    return;
  }
  const ast = node as { op?: unknown; args?: unknown };
  if (ast.op === 'call' && Array.isArray(ast.args) && typeof ast.args[0] === 'string') into.add(ast.args[0]);
  if (ast.args !== undefined) collectCalls(ast.args, into);
}

/** Collects every name a parsed CEL AST reads that no macro in it binds. */
export function collectFreeNames(node: unknown, into: Set<string>, bound: ReadonlySet<string> = new Set()): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectFreeNames(item, into, bound);
    return;
  }
  const ast = node as { op?: unknown; args?: unknown };
  if (ast.op === 'id' && typeof ast.args === 'string') {
    if (!bound.has(ast.args)) into.add(ast.args);
    return;
  }
  if (ast.op === 'rcall' && Array.isArray(ast.args) && ['bind', 'all', 'exists', 'exists_one', 'filter', 'map'].includes(ast.args[0] as string)) {
    const [method, receiver, [variable, ...rest]] = ast.args as [string, unknown, { args?: unknown }[]];
    const inner = new Set([...bound, String(variable?.args)]);
    collectFreeNames(receiver, into, bound);
    // What `cel.bind` binds a name to is outside the name's scope.
    if (method === 'bind') collectFreeNames(rest.shift(), into, bound);
    collectFreeNames(rest, into, inner);
    return;
  }
  if (ast.args !== undefined) collectFreeNames(ast.args, into, bound);
}

/** Finds directed cycles in `graph`, returning each cycle as `[start, ..., start]`. */
export function findCycles(graph: ReadonlyMap<string, ReadonlySet<string>>): string[][] {
  const color = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const cycles: string[][] = [];

  const dfs = (node: string) => {
    color.set(node, 1);
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      if (!graph.has(next)) continue;
      const state = color.get(next) ?? 0;
      if (state === 1) {
        const at = stack.indexOf(next);
        cycles.push([...stack.slice(at), next]);
      } else if (state === 0) {
        dfs(next);
      }
    }
    stack.pop();
    color.set(node, 2);
  };

  for (const node of graph.keys()) {
    if ((color.get(node) ?? 0) === 0) dfs(node);
  }
  return cycles;
}

/** Runs all compile-time static checks on a resolved registry. */
export function checkStatic(
  registry: Registry,
  derivedReads: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>>,
  initReads: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>>,
  issue: Report,
): void {
  // 0. A ruleset with a `prompt` effect must declare at least one agent kind.
  const hasAgentKind = [...registry.kinds.values()].some((kind) => kind.agent !== undefined);
  if (!hasAgentKind) {
    let promptPath: string | null = null;
    for (const [blockId, list] of registry.blocks) {
      for (let i = 0; i < list.length; i++) {
        if (list[i].op === 'prompt') {
          promptPath = `${blockId}.${i}.prompt`;
          break;
        }
      }
      if (promptPath) break;
    }
    if (promptPath) {
      issue('invalid', promptPath, 'a ruleset with a prompt effect must declare at least one agent kind');
    }
  }

  // 1. Static derived-value cycles (same-kind `self.<derived>` reads).
  for (const [kindName, readsByDerived] of derivedReads) {
    const kind = registry.kinds.get(kindName);
    if (!kind) continue;
    const graph = new Map<string, Set<string>>();
    for (const name of kind.derived.keys()) {
      const edges = new Set<string>();
      for (const read of readsByDerived.get(name) ?? []) {
        if (kind.derived.has(read)) edges.add(read);
      }
      graph.set(name, edges);
    }
    for (const cycle of findCycles(graph)) {
      issue('cycle', `kinds.${kindName}.derived.${cycle[0]}`, `derived value cycle: ${cycle.join(' -> ')}`);
    }
  }

  // A circle of `init`s, each read by the last, straight or through derived values: none of them can have a value first.
  for (const [kindName, readsByField] of initReads) {
    const derived = derivedReads.get(kindName);
    const graph = new Map([...readsByField, ...(derived ?? [])].filter(([name]) => readsByField.has(name) || !registry.kinds.get(kindName)!.fields.has(name)));
    for (const cycle of findCycles(graph)) {
      const at = cycle.findIndex((name) => readsByField.has(name));
      if (at < 0) continue;
      const round = [...cycle.slice(at, -1), ...cycle.slice(0, at), cycle[at]];
      issue('cycle', `kinds.${kindName}.fields.${cycle[at]}.init`, `init cycle: ${round.join(' -> ')}, so none of them can be worked out first`);
    }
  }

  // 2. Misplaced `done: true`.
  const walkBlock = (blockId: string, visit: (fx: Fx, blockId: string, index: number) => void) => {
    const list = registry.blocks.get(blockId);
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const fx = list[i];
      visit(fx, blockId, i);
      if (fx.op === 'if') {
        walkBlock(fx.then, visit);
        if (fx.else) walkBlock(fx.else, visit);
      } else if (fx.op === 'each' || fx.op === 'while') {
        walkBlock(fx.do, visit);
      } else if (fx.op === 'prompt' && fx.ifNone) {
        walkBlock(fx.ifNone, visit);
      }
    }
  };

  const findDone = (blockId: string): string | null => {
    let found: string | null = null;
    walkBlock(blockId, (fx, id, index) => {
      if (found === null && fx.op === 'done') found = `${id}.${index}`;
    });
    return found;
  };

  const repeatOfferedIntents = new Set<string>();
  for (const list of registry.blocks.values()) {
    for (const fx of list) {
      if (fx.op === 'prompt' && fx.repeat) {
        for (const intent of fx.offer) repeatOfferedIntents.add(intent);
      }
    }
  }

  const flowDone = findDone('flow');
  if (flowDone) {
    issue('invalid', flowDone, '"done" is only allowed inside an intent offered by a repeat: true prompt');
  }

  for (const signal of registry.signals.values()) {
    for (const reaction of signal.reactions) {
      const reactionDone = findDone(reaction.do);
      if (reactionDone) {
        issue('invalid', reactionDone, '"done" is only allowed inside an intent offered by a repeat: true prompt');
      }
    }
  }

  for (const intent of registry.intents.values()) {
    if (repeatOfferedIntents.has(intent.name)) continue;
    const intentDone = findDone(intent.effects);
    if (intentDone) {
      issue('invalid', intentDone, `"done" in intent "${intent.name}" is never offered by a repeat: true prompt`);
    }
  }

  const unsafeProcedures = new Set<string>();
  const queue: string[] = [];
  const collectCalls = (blockId: string) => {
    walkBlock(blockId, (fx) => {
      if (fx.op === 'call' && !unsafeProcedures.has(fx.procedure)) {
        unsafeProcedures.add(fx.procedure);
        queue.push(fx.procedure);
      }
    });
  };
  collectCalls('flow');
  for (const signal of registry.signals.values()) {
    for (const reaction of signal.reactions) collectCalls(reaction.do);
  }
  for (const intent of registry.intents.values()) {
    if (!repeatOfferedIntents.has(intent.name)) collectCalls(intent.effects);
  }
  while (queue.length > 0) {
    const procName = queue.shift()!;
    const proc = registry.procedures.get(procName);
    if (proc) collectCalls(proc.do);
  }
  for (const procName of unsafeProcedures) {
    const proc = registry.procedures.get(procName);
    if (!proc) continue;
    const procDone = findDone(proc.do);
    if (procDone) {
      issue('invalid', procDone, `"done" in procedure "${procName}" is reachable outside a repeat: true prompt`);
    }
  }

  // What the flow reaches without passing through a repeating prompt: `done` there would have nothing to end.
  const outside = new Set<string>();
  const reached: { block: string; intent?: string; procedure?: string }[] = [{ block: 'flow' }];
  const reachBlock = (block: string, from: { intent?: string; procedure?: string } = {}) => {
    if (outside.has(block)) return;
    outside.add(block);
    reached.push({ block, ...from });
  };
  for (const { block, intent, procedure } of reached) {
    walkBlock(block, (fx) => {
      if (fx.op === 'call') reachBlock(registry.procedures.get(fx.procedure)!.do, { procedure: fx.procedure });
      else if (fx.op === 'emit') for (const reaction of registry.signals.get(fx.signal)!.reactions) reachBlock(reaction.do);
      else if (fx.op === 'prompt' && !fx.repeat) {
        for (const offered of fx.offer) {
          const spec = registry.intents.get(offered);
          if (spec) reachBlock(spec.effects, { intent: offered });
        }
      }
    });
    // The checks above refuse one in the flow, in a reaction, in an intent no repeating prompt offers and in what those call.
    const refused = intent !== undefined ? !repeatOfferedIntents.has(intent) : procedure === undefined || unsafeProcedures.has(procedure);
    const stray = refused ? null : findDone(block);
    if (stray) {
      const what = intent !== undefined ? `intent "${intent}"` : `procedure "${procedure}"`;
      issue('invalid', stray, `"done" in ${what} has no repeat: true prompt above it when a prompt that does not repeat leads to it from the flow`);
    }
  }

  // 3. Unconditional recursion (procedures, signal reactions, and cross-mechanism cycles).
  const recursionGraph = new Map<string, Set<string>>();
  for (const [name, proc] of registry.procedures) {
    const edges = new Set<string>();
    for (const fx of registry.blocks.get(proc.do) ?? []) {
      if (fx.op === 'call') edges.add(`proc:${fx.procedure}`);
      else if (fx.op === 'emit') edges.add(`signal:${fx.signal}`);
    }
    recursionGraph.set(`proc:${name}`, edges);
  }
  for (const [name, signal] of registry.signals) {
    const edges = new Set<string>();
    for (const reaction of signal.reactions) {
      if (reaction.when) continue;
      for (const fx of registry.blocks.get(reaction.do) ?? []) {
        if (fx.op === 'emit') edges.add(`signal:${fx.signal}`);
        else if (fx.op === 'call') edges.add(`proc:${fx.procedure}`);
      }
    }
    recursionGraph.set(`signal:${name}`, edges);
  }
  for (const cycle of findCycles(recursionGraph)) {
    const allProcs = cycle.every((n) => n.startsWith('proc:'));
    const allSignals = cycle.every((n) => n.startsWith('signal:'));
    if (allProcs) {
      const names = cycle.map((n) => n.slice(5));
      issue('cycle', `procedures.${names[0]}`, `unconditional procedure recursion: ${names.join(' -> ')}`);
    } else if (allSignals) {
      const names = cycle.map((n) => n.slice(7));
      issue('cycle', `signals.${names[0]}`, `unconditional signal recursion: ${names.join(' -> ')}`);
    } else {
      const first = cycle[0];
      const path = first.startsWith('proc:') ? `procedures.${first.slice(5)}` : `signals.${first.slice(7)}`;
      const labels = cycle.map((n) => (n.startsWith('proc:') ? `procedure ${n.slice(5)}` : `signal ${n.slice(7)}`));
      issue('cycle', path, `unconditional recursion: ${labels.join(' -> ')}`);
    }
  }
}
