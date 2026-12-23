// What each worker thread of a batch builds: the experiment its URL names
// (`?experiment=<path>`), as `simulateInWorkers` wants it.

import type { WorkerSetup } from '../src/node.ts';
import { loadExperiment } from './batch.ts';

const setup: WorkerSetup = () => {
  const { registry, behaviors, scenarios, drivers } = loadExperiment(new URL(import.meta.url).searchParams.get('experiment')!);
  return { registry, behaviors, scenarios, drivers };
};

export default setup;
