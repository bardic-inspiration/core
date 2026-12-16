// Compile-time static checks (INV-2): syntactic checks run after resolution
// to refuse static derived-value cycles, misplaced `done` effects, and
// unconditional recursion in procedures or signal reactions.

import type { CompileErrorCode, Fx, Registry } from './program.ts';

type Report = (code: CompileErrorCode, path: string, message: string) => void;

/** Collects every `<root>.<name>` property access in a parsed CEL AST. */
function collectRootReads(node: unknown, root: string, into: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectRootReads(item, root, into);
    return;
  }
  const ast = node as { op?: unknown; args?: unknown };
  if (
    (ast.op === '.' || ast.op === '.?') &&
    Array.isArray(ast.args) &&
    ast.args.length === 2 &&
    typeof ast.args[1] === 'string' &&
    ast.args[0] &&
    typeof ast.args[0] === 'object' &&
    (ast.args[0] as { op?: unknown; args?: unknown }).op === 'id' &&
    (ast.args[0] as { op?: unknown; args?: unknown }).args === root
  ) {
    into.add(ast.args[1]);
  }
  if (ast.args !== undefined) collectRootReads(ast.args, root, into);
}

/** Collects every `self.<name>` property access in a parsed CEL AST. */
export function collectSelfReads(node: unknown, into: Set<string>): void {
  collectRootReads(node, 'self', into);
}

/** Collects every `game.<name>` property access in a parsed CEL AST. */
export function collectGameReads(node: unknown, into: Set<string>): void {
  collectRootReads(node, 'game', into);
}

/** Finds directed cycles in `graph`, returning each cycle as `[start, ..., start]`. */
function findCycles(graph: ReadonlyMap<string, ReadonlySet<string>>): string[][] {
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
      issue('invalid', procDone, `"done" in procedure "${procName}" is reachable from flow or a reaction without a repeat: true prompt`);
    }
  }

  // 3. Unconditional recursion (procedures and signal reactions).
  const procGraph = new Map<string, Set<string>>();
  for (const [name, proc] of registry.procedures) {
    const edges = new Set<string>();
    for (const fx of registry.blocks.get(proc.do) ?? []) {
      if (fx.op === 'call') edges.add(fx.procedure);
    }
    procGraph.set(name, edges);
  }
  for (const cycle of findCycles(procGraph)) {
    issue('cycle', `procedures.${cycle[0]}`, `unconditional procedure recursion: ${cycle.join(' -> ')}`);
  }

  const signalGraph = new Map<string, Set<string>>();
  for (const [name, signal] of registry.signals) {
    const edges = new Set<string>();
    for (const reaction of signal.reactions) {
      if (reaction.when) continue;
      for (const fx of registry.blocks.get(reaction.do) ?? []) {
        if (fx.op === 'emit') edges.add(fx.signal);
      }
    }
    signalGraph.set(name, edges);
  }
  for (const cycle of findCycles(signalGraph)) {
    issue('cycle', `signals.${cycle[0]}`, `unconditional signal recursion: ${cycle.join(' -> ')}`);
  }
}
