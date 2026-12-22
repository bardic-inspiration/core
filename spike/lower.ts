// SPIKE: runs a format 4 document on the format 3 runtime. A report is an
// entity only its observer sees, so a gate reads its own agent's reports.
// Nothing here refuses a gate that reads the world as well, as format 4's
// compiler would: the documents are written to stay within their evidence.
// toFormat4Log turns the resulting log back into the entries format 4 writes.
const V = 'rR';
const kindOf = (report: string) => `rep_${report}`;

export function lower(doc4: any): any {
  const doc = structuredClone(doc4);
  const reports = doc.reports ?? {};
  delete doc.reports;
  doc.format = 3;
  const agent = Object.keys(doc.kinds).find((k) => doc.kinds[k].agent)!;
  const contact = Object.entries<any>(reports).filter(([, r]) => r.subject).map(([name]) => name);
  const expr = (s: string): string => s
    .replace(/\btargets\((\w+)\)/g, (_, p) => `all.${kindOf(contact[0])}.filter(${V}, ${V}.rTo == actor && ${V}.key == ${p}).map(${V}, ${V}.subject)`)
    .replace(/\breports\.(\w+)/g, (_, r) => `all.${kindOf(r)}`)
    .replace(/\.fields\./g, '.');
  for (const [name, spec] of Object.entries<any>(reports)) {
    doc.kinds[kindOf(name)] = {
      visible: 'viewer == self.rTo',
      fields: { rTo: agent, key: 'string', ...(spec.subject ? { subject: spec.subject } : {}), ...spec.fields },
    };
  }
  doc.signals = { ...doc.signals, 'rep.withdraw': { params: { to: agent, report: 'string', key: 'string' } } };
  const effects = (list: any[]): any[] => list.flatMap((fx) => {
    if (fx.observe) {
      const { to, report, key, with: fields, subject } = fx.observe;
      return [
        { let: { rTo: expr(to), rKey: expr(key) } },
        { each: 'rOld', in: `all.${kindOf(report)}.filter(${V}, ${V}.rTo == rTo && ${V}.key == rKey)`, do: [{ destroy: 'rOld' }] },
        { create: { kind: kindOf(report), fields: { rTo: 'rTo', key: 'rKey', ...(subject ? { subject } : {}), ...walk(fields) } } },
      ];
    }
    if (fx.withdraw) {
      const { to, report, key } = fx.withdraw;
      return [
        { let: { rTo: expr(to) } },
        { each: 'rOld', in: `all.${kindOf(report)}.filter(${V}, ${V}.rTo == rTo${key ? ` && ${V}.key == ${expr(key)}` : ''})`,
          do: [{ emit: 'rep.withdraw', with: { to: 'rTo', report: `'${report}'`, key: 'rOld.key' } }, { destroy: 'rOld' }] },
      ];
    }
    if (fx.prompt) return [walk({ prompt: { ...fx.prompt, with: { ...fx.prompt.with, actor: fx.prompt.agent } } })];
    return [walk(fx)];
  });
  const walk = (node: any): any => {
    if (typeof node === 'string') return expr(node);
    if (Array.isArray(node)) return node.some((item) => item && typeof item === 'object' && !Array.isArray(item)) ? effects(node) : node.map(walk);
    if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, walk(v)]));
    return node;
  };
  for (const intent of Object.values<any>(doc.intents)) {
    intent.params = Object.fromEntries([['actor', intent.actor], ...Object.entries<any>(intent.params ?? {}).map(([name, p]) => [name,
      p.contact ? { type: 'string', in: `all.${kindOf(p.contact)}.map(${V}, ${V}.key)` }
        : typeof p === 'object' ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k === 'in' ? expr(v as string) : v])) : p])]);
    delete intent.actor;
    if (intent.gate) intent.gate = [intent.gate].flat().map(expr);
    intent.effects = effects(intent.effects);
  }
  for (const procedure of Object.values<any>(doc.procedures ?? {})) procedure.do = effects(procedure.do);
  for (const reaction of doc.reactions ?? []) reaction.do = effects(reaction.do);
  doc.flow = effects(doc.flow);
  return doc;
}

export const lowerExpression = (source: string) => source.replace(/\breports\.(\w+)/g, (_, r) => `all.${kindOf(r)}`).replace(/\.fields\./g, '.');

export function toFormat4Log(log: readonly any[]): any[] {
  const out: any[] = [];
  for (const event of log) {
    if (event.t === 'perceive') continue;
    if (event.t === 'signal' && event.name === 'rep.withdraw') {
      out.push({ seq: 0, t: 'withdraw', agent: event.args.to, report: event.args.report, key: event.args.key, cause: event.cause });
    } else if (event.t === 'create' && event.kind.startsWith('rep_')) {
      const { rTo: to, key, subject, ...fields } = event.fields;
      out.push({ seq: 0, t: 'observe', agent: to, report: event.kind.slice(4), key, fields, ...(subject ? { subject: { id: subject, created: 0 } } : {}), cause: event.cause });
    } else if (event.t === 'destroy' && event.id.startsWith('rep_')) continue;
    else if (event.t === 'intent') { const { actor: _a, ...params } = event.params; out.push({ ...event, params }); }
    else out.push(event);
  }
  return out;
}

/** Per agent, the most `reports` holds at any point of a format 4 log, and what `recall` holds at its end. */
export function evidence(log4: any[]): Record<string, { reports: number; reportBytes: number; recall: number; recallBytes: number }> {
  const size = (m: Map<string, string>) => [...m.values()].reduce((n, v) => n + v.length, 0);
  const held: Record<string, { reports: Map<string, string>; recall: Map<string, string>; peak: [number, number] }> = {};
  for (const e of log4) {
    if (e.t !== 'observe' && e.t !== 'withdraw') continue;
    const mine = (held[e.agent] ??= { reports: new Map(), recall: new Map(), peak: [0, 0] });
    const id = `${e.report}\0${e.key}`;
    if (e.t === 'withdraw') mine.reports.delete(id);
    else { const v = JSON.stringify({ key: e.key, fields: e.fields }); mine.reports.set(id, v); mine.recall.set(id, v); }
    const now = size(mine.reports);
    if (now > mine.peak[1]) mine.peak = [mine.reports.size, now];
  }
  return Object.fromEntries(Object.entries(held).map(([a, h]) => [a, { reports: h.peak[0], reportBytes: h.peak[1], recall: h.recall.size, recallBytes: size(h.recall) }]));
}
