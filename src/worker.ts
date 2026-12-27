// Worker thread entry for `simulateInWorkers` (`src/node.ts`).
// Each worker imports the caller's setup module once, validates and resolves
// the simulation plan, and executes match indices dispatched by the main thread.

import { parentPort, workerData } from 'node:worker_threads';
import { CompileError, type CompileIssue } from './compile/program.ts';
import { prepareSimulation, runPreparedMatch, type PreparedSimulation, type SimulateOptions, type SimResult } from './simulate.ts';
import { takeParsed, type ParsedFile } from './yaml.ts';

export interface WorkerInitData {
  setupUrl: string;
  seeds: (string | number)[];
  /** The YAML files the main thread has parsed, which a setup that reads them need not parse again. */
  parsed: ReadonlyMap<string, ParsedFile>;
}

export type MainToWorkerMessage =
  | { type: 'run'; index: number }
  | { type: 'stop' };

export type WorkerToMainMessage =
  | { type: 'ready'; scenarios: number; drivers: number }
  | { type: 'result'; index: number; result: SimResult }
  | { type: 'compileError'; issues: CompileIssue[] }
  | { type: 'fatalError'; name: string; message: string; stack?: string };

const port = parentPort;
if (!port) throw new Error('src/worker.ts must run inside a Node worker thread');

const send = (message: WorkerToMainMessage) => port.postMessage(message);

const reportError = (error: unknown) => {
  if (error instanceof CompileError) {
    send({ type: 'compileError', issues: error.issues });
  } else if (error instanceof Error) {
    send({ type: 'fatalError', name: error.name, message: error.message, stack: error.stack });
  } else {
    send({ type: 'fatalError', name: 'Error', message: String(error) });
  }
};

async function start(): Promise<void> {
  const { setupUrl, seeds, parsed } = workerData as WorkerInitData;
  takeParsed(parsed);
  const mod = (await import(setupUrl)) as { default?: () => Omit<SimulateOptions, 'seeds'> | Promise<Omit<SimulateOptions, 'seeds'>> };
  if (typeof mod.default !== 'function') {
    throw new Error(`setup module "${setupUrl}" must have a default export function`);
  }
  const setupOptions = await mod.default();
  const plan: PreparedSimulation = prepareSimulation({ ...setupOptions, seeds, keepMatch: false });
  const perScenario = plan.driverNames.length * plan.seeds.length;

  port!.on('message', (message: MainToWorkerMessage) => {
    if (message.type === 'stop') {
      port!.close();
      return;
    }
    try {
      const s = Math.floor(message.index / perScenario);
      const rem = message.index % perScenario;
      const d = Math.floor(rem / plan.seeds.length);
      const k = rem % plan.seeds.length;
      const result = runPreparedMatch(plan, s, d, k, false);
      send({ type: 'result', index: message.index, result });
    } catch (error) {
      reportError(error);
      port!.close();
    }
  });

  send({ type: 'ready', scenarios: plan.scenarios.length, drivers: plan.driverNames.length });
}

start().catch((error) => {
  reportError(error);
  port.close();
});
