// Passive rule coverage tracking. A tracker is bound to one compiled Registry
// and accumulates hit counts across any number of Match, playMatch, and replay
// runs without altering state, decisions, or the log (INV-3, INV-4).

import { RuleError, type Registry } from '../compile/program.ts';

export interface IntentCoverage {
  offered: number;
  chosen: number;
}

export interface ProcedureCoverage {
  called: number;
}

export interface ReactionCoverage {
  triggered: number;
  matched: number;
}

export type BranchCoverage =
  | { op: 'if'; then: number; else: number }
  | { op: 'each'; entered: number; empty: number }
  | { op: 'while'; entered: number; skipped: number }
  | { op: 'prompt'; asked: number; ifNone: number };

export interface CoverageRatio {
  covered: number;
  total: number;
  ratio: number;
}

export interface CoverageSummary {
  intents: CoverageRatio;
  procedures: CoverageRatio;
  reactions: CoverageRatio;
  branches: CoverageRatio;
  overall: CoverageRatio;
}

export interface CoverageReport {
  intents: Record<string, IntentCoverage>;
  procedures: Record<string, ProcedureCoverage>;
  reactions: Record<string, ReactionCoverage>;
  branches: Record<string, BranchCoverage>;
  summary: CoverageSummary;
  uncovered: string[];
}

export interface CoverageTracker {
  readonly registry: Registry;
  report(): CoverageReport;
}

/** @internal Recording hooks used by Match. */
export interface CoverageSink {
  intentOffered(name: string): void;
  intentChosen(name: string): void;
  procedureCalled(name: string): void;
  reactionTriggered(signal: string, index: number): void;
  reactionMatched(signal: string, index: number): void;
  ifBranch(path: string, tookThen: boolean): void;
  eachBranch(path: string, entered: boolean): void;
  whileBranch(path: string, entered: boolean): void;
  promptBranch(path: string, asked: boolean): void;
}

const sinks = new WeakMap<CoverageTracker, CoverageSink>();

/** @internal Resolves the recording sink for a tracker after verifying its registry. */
export function resolveCoverageSink(registry: Registry, tracker: CoverageTracker): CoverageSink {
  if (tracker.registry !== registry) {
    throw new RuleError('wrong-registry', 'coverage tracker was created for another ruleset');
  }
  const sink = sinks.get(tracker);
  if (!sink) {
    throw new RuleError('wrong-registry', 'coverage tracker was not created by createCoverage');
  }
  return sink;
}

const ratio = (covered: number, total: number): CoverageRatio => ({
  covered,
  total,
  ratio: total === 0 ? 1 : covered / total,
});

/** Creates a passive rule coverage tracker for every compiled construct in `registry`. */
export function createCoverage(registry: Registry): CoverageTracker {
  const intents = new Map<string, IntentCoverage>();
  for (const name of registry.intents.keys()) {
    intents.set(name, { offered: 0, chosen: 0 });
  }

  const procedures = new Map<string, ProcedureCoverage>();
  for (const name of registry.procedures.keys()) {
    procedures.set(name, { called: 0 });
  }

  const reactions = new Map<string, ReactionCoverage>();
  for (const [signal, spec] of registry.signals) {
    for (let i = 0; i < spec.reactions.length; i++) {
      reactions.set(`${signal}.${i}`, { triggered: 0, matched: 0 });
    }
  }

  const branches = new Map<string, BranchCoverage>();
  for (const [blockId, effects] of registry.blocks) {
    effects.forEach((fx, index) => {
      const path = `${blockId}.${index}`;
      if (fx.op === 'if') branches.set(path, { op: 'if', then: 0, else: 0 });
      else if (fx.op === 'each') branches.set(path, { op: 'each', entered: 0, empty: 0 });
      else if (fx.op === 'while') branches.set(path, { op: 'while', entered: 0, skipped: 0 });
      else if (fx.op === 'prompt') branches.set(path, { op: 'prompt', asked: 0, ifNone: 0 });
    });
  }

  const sink: CoverageSink = {
    intentOffered(name) {
      const entry = intents.get(name);
      if (entry) entry.offered += 1;
    },
    intentChosen(name) {
      const entry = intents.get(name);
      if (entry) entry.chosen += 1;
    },
    procedureCalled(name) {
      const entry = procedures.get(name);
      if (entry) entry.called += 1;
    },
    reactionTriggered(signal, index) {
      const entry = reactions.get(`${signal}.${index}`);
      if (entry) entry.triggered += 1;
    },
    reactionMatched(signal, index) {
      const entry = reactions.get(`${signal}.${index}`);
      if (entry) entry.matched += 1;
    },
    ifBranch(path, tookThen) {
      const entry = branches.get(path);
      if (entry?.op === 'if') {
        if (tookThen) entry.then += 1;
        else entry.else += 1;
      }
    },
    eachBranch(path, entered) {
      const entry = branches.get(path);
      if (entry?.op === 'each') {
        if (entered) entry.entered += 1;
        else entry.empty += 1;
      }
    },
    whileBranch(path, entered) {
      const entry = branches.get(path);
      if (entry?.op === 'while') {
        if (entered) entry.entered += 1;
        else entry.skipped += 1;
      }
    },
    promptBranch(path, asked) {
      const entry = branches.get(path);
      if (entry?.op === 'prompt') {
        if (asked) entry.asked += 1;
        else entry.ifNone += 1;
      }
    },
  };

  const tracker: CoverageTracker = {
    registry,
    report(): CoverageReport {
      const uncovered: string[] = [];

      let intentsCovered = 0;
      let intentsTotal = 0;
      const intentsOut: Record<string, IntentCoverage> = {};
      for (const [name, counts] of intents) {
        intentsOut[name] = { ...counts };
        intentsTotal += 2;
        if (counts.offered > 0) intentsCovered += 1;
        else uncovered.push(`intents.${name}.offered`);
        if (counts.chosen > 0) intentsCovered += 1;
        else uncovered.push(`intents.${name}.chosen`);
      }

      let proceduresCovered = 0;
      let proceduresTotal = 0;
      const proceduresOut: Record<string, ProcedureCoverage> = {};
      for (const [name, counts] of procedures) {
        proceduresOut[name] = { ...counts };
        proceduresTotal += 1;
        if (counts.called > 0) proceduresCovered += 1;
        else uncovered.push(`procedures.${name}.called`);
      }

      let reactionsCovered = 0;
      let reactionsTotal = 0;
      const reactionsOut: Record<string, ReactionCoverage> = {};
      for (const [key, counts] of reactions) {
        reactionsOut[key] = { ...counts };
        reactionsTotal += 2;
        if (counts.triggered > 0) reactionsCovered += 1;
        else uncovered.push(`reactions.${key}.triggered`);
        if (counts.matched > 0) reactionsCovered += 1;
        else uncovered.push(`reactions.${key}.matched`);
      }

      let branchesCovered = 0;
      let branchesTotal = 0;
      const branchesOut: Record<string, BranchCoverage> = {};
      for (const [path, counts] of branches) {
        branchesOut[path] = { ...counts };
        branchesTotal += 2;
        if (counts.op === 'if') {
          if (counts.then > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.then`);
          if (counts.else > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.else`);
        } else if (counts.op === 'each') {
          if (counts.entered > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.entered`);
          if (counts.empty > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.empty`);
        } else if (counts.op === 'while') {
          if (counts.entered > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.entered`);
          if (counts.skipped > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.skipped`);
        } else {
          if (counts.asked > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.asked`);
          if (counts.ifNone > 0) branchesCovered += 1;
          else uncovered.push(`branches.${path}.ifNone`);
        }
      }

      const overallCovered = intentsCovered + proceduresCovered + reactionsCovered + branchesCovered;
      const overallTotal = intentsTotal + proceduresTotal + reactionsTotal + branchesTotal;

      return {
        intents: intentsOut,
        procedures: proceduresOut,
        reactions: reactionsOut,
        branches: branchesOut,
        summary: {
          intents: ratio(intentsCovered, intentsTotal),
          procedures: ratio(proceduresCovered, proceduresTotal),
          reactions: ratio(reactionsCovered, reactionsTotal),
          branches: ratio(branchesCovered, branchesTotal),
          overall: ratio(overallCovered, overallTotal),
        },
        uncovered,
      };
    },
  };

  sinks.set(tracker, sink);
  return tracker;
}
