import { it } from 'vitest';
import { table } from './dnd-table.ts';
it('x', async () => { try { await import('./dnd-table.ts'); table([{id:'a'}]); } catch (e: any) { console.log(JSON.stringify(e.issues ?? e.message, null, 1)); } });
