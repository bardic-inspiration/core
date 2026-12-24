// core: rulesets as data, one generic runtime. See README.md.
//
// Nothing reachable from here touches Node: it runs as it is in a browser or
// a Web Worker. Reading files and running worker threads live in `node.ts`,
// which is not part of this entry.

export { FORMAT_VERSION } from './format.ts';
export type * from './format.ts';
export { compile } from './compile/resolve.ts';
export { compileBehaviors } from './compile/behaviors.ts';
export type { Behaviors } from './compile/behaviors.ts';
export { CompileError, RuleError } from './compile/program.ts';
export type {
  Registry, AddressInfo, BehaviorSpec, SelectSpec, CellLayerSpec, CompileErrorCode, CompileIssue, RuleErrorCode,
} from './compile/program.ts';
export { compileExpression } from './expression.ts';
export type { Expression, ExpressionOptions, EvaluateOptions } from './expression.ts';
export { exportEntities, loadScenario } from './runtime/export.ts';
export type { Scenario, ScenarioOptions } from './runtime/scenario.ts';
export { loadMap } from './runtime/map.ts';
export { loadContent } from './runtime/content.ts';
export type { ContentEntry, ContentLibrary } from './runtime/content.ts';
export { Match, findOptions } from './runtime/match.ts';
export type {
  Authored, Candidate, ChoiceExplanation, Decision, DomainTrace, Explanation, GateResult, IntentExplanation, MatchOptions, Option, OptionQuery,
  OptionScore, RangeSpec, SeatChoice, Snapshot,
} from './runtime/match.ts';
export type { Evidence, GoalScore, PublicEntity, PublicGrid, PublicMap, PublicPlane, Report, ScoreParts, Seat, SeatRequest, TermScore } from './runtime/request.ts';
export type { PredictionAsked } from './runtime/predict.ts';
export { RandomSeat, UtilitySeat, bindSeats } from './runtime/seats.ts';
export { replay, fork } from './runtime/replay.ts';
export { analyzeMatch, analyzeMatches } from './runtime/analyze.ts';
export type { AnalyzedMatch, AnalyzeOptions, IgnoredTerm, MatchAnalysis, PredictionScore, TermDominance } from './runtime/analyze.ts';
export type { ForkOptions, ReplayOptions } from './runtime/replay.ts';
export { apply, emptyState, fold } from './runtime/state.ts';
export type { Entity, GameEvent, State, Value } from './runtime/state.ts';
export { hashSeed, nextRandom, rollDice } from './runtime/rng.ts';
export { hashMap, hashScenario } from './hash.ts';
export { createCoverage } from './runtime/coverage.ts';
export type {
  BranchCoverage, CoverageRatio, CoverageReport, CoverageSummary, CoverageTracker, IntentCoverage, ProcedureCoverage, ReactionCoverage,
} from './runtime/coverage.ts';
export { hashLog, playMatch, summarize } from './record.ts';
export type { MatchRecord, PlayMatchOptions, SeatRecord } from './record.ts';
export { aggregate, simulate } from './simulate.ts';
export type { BatchSummary, DriverSpec, SeatBinding, SimError, SimResult, SimulateOptions } from './simulate.ts';
export { createGridHost, compareHosts } from './host/grid.ts';
export type { CellValues, HostCall, Place, Point, SpaceHost, SpaceMap } from './lib/functions.ts';
