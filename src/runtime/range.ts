import type { RangeSpec } from './match.ts';

/** The same requirement for a step written as a number and one computed in play. */
export function stepProblem(type: RangeSpec['type'], step: number): string | undefined {
  if (!Number.isFinite(step) || step <= 0) return `a step must be finite and above 0, got ${step}`;
  if (type === 'int' && !Number.isInteger(step)) return `an int step must be a whole number, got ${step}`;
}

function stepTolerance(spec: RangeSpec): number {
  const step = spec.step!;
  const scale = Math.max(1, Math.abs(spec.min / step), Math.abs(spec.max / step));
  return 1e-12 * scale;
}

function decimalPlaces(n: number): number {
  const s = String(n);
  if (s.includes('e') || s.includes('E')) return -1;
  const dot = s.indexOf('.');
  return dot === -1 ? 0 : s.length - dot - 1;
}

/** Number of aligned steps in `[spec.min, spec.max]` for a stepped range. */
export function stepCount(spec: RangeSpec): number {
  const step = spec.step!;
  const k = (spec.max - spec.min) / step;
  return Math.floor(k + stepTolerance(spec)) + 1;
}

/** Value at step `index` from `spec.min`, avoiding decimal float drift and clamped to `[min, max]`. */
export function stepValue(spec: RangeSpec, index: number): number {
  const step = spec.step!;
  let value: number;
  if (spec.type === 'int') {
    value = spec.min + index * step;
  } else {
    const dMin = decimalPlaces(spec.min);
    const dStep = decimalPlaces(step);
    const places = dMin >= 0 && dStep >= 0 ? Math.max(dMin, dStep) : -1;
    if (places > 0 && places <= 10) {
      const scale = 10 ** places;
      const scaled = spec.min * scale + index * (step * scale);
      value = Math.abs(scaled) <= Number.MAX_SAFE_INTEGER
        ? Math.round(scaled) / scale
        : spec.min + index * step;
    } else {
      value = spec.min + index * step;
    }
  }
  return Math.min(spec.max, Math.max(spec.min, value));
}

/** Whether `v` is aligned to `spec.step` from `spec.min` within floating-point tolerance. */
export function isStepAligned(v: number, spec: RangeSpec): boolean {
  if (spec.step === undefined) return true;
  if (spec.type === 'int') return (v - spec.min) % spec.step === 0;
  const k = (v - spec.min) / spec.step;
  return Math.abs(k - Math.round(k)) <= stepTolerance(spec);
}

/** Clamps `raw` to `[spec.min, spec.max]` and snaps to the nearest aligned step (ties toward `min`, never above `max`). */
export function snapToStep(raw: number, spec: RangeSpec): number {
  const clamped = Number.isNaN(raw) ? spec.min : Math.min(spec.max, Math.max(spec.min, raw));
  if (spec.step === undefined) return clamped;
  const maxIndex = stepCount(spec) - 1;
  const tol = stepTolerance(spec);
  const k = (clamped - spec.min) / spec.step;
  const lo = Math.min(maxIndex, Math.max(0, Math.floor(k + tol)));
  const hi = Math.min(maxIndex, lo + 1);
  if (lo === hi) return stepValue(spec, lo);
  return k - lo <= 0.5 + tol ? stepValue(spec, lo) : stepValue(spec, hi);
}
