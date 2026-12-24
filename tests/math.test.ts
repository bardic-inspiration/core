import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RuleError } from '../src/compile/program.ts';
import { exp, ln, pow } from '../src/lib/math.ts';
import { nextRandom } from '../src/runtime/rng.ts';

/** The smallest normal number: below it a double cannot hold a relative 1e-12. */
const NORMAL = 2 ** -1022;

/** Asserts `actual` is within a relative 1e-12 of `expected`, or equal to it where that means nothing. */
function close(actual: number, expected: number, call: string): void {
  if (Object.is(actual, expected)) return;
  if (Math.abs(expected) < NORMAL) expect(Math.abs(actual - expected), call).toBeLessThan(1e-12 * NORMAL);
  else expect(Math.abs(actual / expected - 1), call).toBeLessThan(1e-12);
}

/** `count` seeded values in [low, high). */
function spread(seed: number, count: number, low: number, high: number): number[] {
  let position = seed;
  return Array.from({ length: count }, () => {
    const step = nextRandom(position);
    position = step.position;
    return low + step.value * (high - low);
  });
}

/** Positive numbers from the smallest to the largest, and many near 1. */
const POSITIVE = [
  5e-324, 1e-320, NORMAL, 1e-300, 1e-100, 1e-9, 0.1, 0.5, 0.7071067811865475, 0.7071067811865477, 1 - 2 ** -53,
  1, 1 + 2 ** -52, 1.4142135623730949, 1.4142135623730951, 2, Math.E, 10, 1e9, 1e100, 1e300, Number.MAX_VALUE,
  ...spread(1, 2000, -1070, 1023).map((power) => 2 ** power),
  ...spread(2, 2000, 0.5, 2),
];

describe('core math (INV-3)', () => {
  it('pins exp bit for bit', () => {
    expect([-745, -700, -20.5, -1, -1e-9, 0.5, 1, Math.LN2, 10, 100.25, 709.78].map(exp)).toEqual([
      5e-324, 9.85967654375977e-305, 1.2501528663867428e-9, 0.36787944117144233,
      0.999999999, 1.6487212707001282, 2.7182818284590455, 2,
      22026.465794806718, 3.451610733125924e+43, 1.7928227943945155e+308,
    ]);
  });

  it('pins ln bit for bit', () => {
    expect([5e-324, 1e-300, 1e-9, 0.1, 0.5, 1.0000001, 2, 10, 12345.678, 1e300, Number.MAX_VALUE].map(ln)).toEqual([
      -744.4400719213812, -690.7755278982137, -20.72326583694641, -2.3025850929940455,
      -0.6931471805599453, 9.999999505838703e-8, 0.6931471805599453, 2.302585092994046,
      9.421061321291832, 690.7755278982137, 709.782712893384,
    ]);
  });

  it('pins pow bit for bit', () => {
    const cases: [number, number][] = [
      [2, 0.5], [10, -0.5], [0.3, 2.7], [1e-200, 1.5], [1e200, 1.5], [7, 13.25],
      [3, 40], [1.1, -7], [-1.5, 11], [0.999999, 1_000_000], [1.0000001, -5_000_000], [10, -310],
    ];
    expect(cases.map(([x, y]) => pow(x, y))).toEqual([
      1.414213562373095, 0.3162277660168379, 0.038746045822494066, 9.9999999999991e-301,
      1.00000000000009e+300, 157597393414.11887, 12157665459056929000, 0.5131581182307065,
      -86.49755859375, 0.36787925722106646, 0.6065306746988325, 1e-310,
    ]);
  });

  it('keeps exp within a relative 1e-12 of Math.exp', () => {
    const inputs = [-746, -745.1, -709, -1e-300, 0, 1e-300, 1e-17, 709.782712893384, 709.8, 1000, ...spread(3, 4000, -745, 709), ...spread(4, 1000, -1, 1)];
    for (const x of inputs) close(exp(x), Math.exp(x), `exp(${x})`);
  });

  it('keeps ln within a relative 1e-12 of Math.log', () => {
    for (const x of POSITIVE) close(ln(x), Math.log(x), `ln(${x})`);
  });

  it('keeps pow within a relative 1e-12 of Math.pow', () => {
    const exponents = [-1e6, -1075, -1074, -310, -41, -7, -2.5, -2, -1, -0.5, -1e-9, 0, 1e-9, 0.5, 1, 1.5, 2, 3, 7, 41, 1023, 1024, 1e6, 1e18, 1e300];
    for (const x of POSITIVE.filter((_, i) => i < 22 || i % 40 === 0)) {
      for (const y of exponents) close(pow(x, y), Math.pow(x, y), `pow(${x}, ${y})`);
    }
    const powers = spread(5, 3000, -60, 60);
    spread(6, 3000, 0.01, 100).forEach((x, i) => {
      close(pow(x, powers[i]!), Math.pow(x, powers[i]!), `pow(${x}, ${powers[i]})`);
      const whole = Math.round(powers[i]!);
      close(pow(-x, whole), Math.pow(-x, whole), `pow(${-x}, ${whole})`);
    });
    for (const [x, y] of [[1 - 2 ** -53, 2 ** 60], [1 + 2 ** -52, 2 ** 61], [0.999999999, 3e11], [1.000000001, -6e11]] as const) {
      close(pow(x, y), Math.pow(x, y), `pow(${x}, ${y})`);
    }
  });

  it('raises to a whole number by multiplying, so a negative base keeps its sign by parity', () => {
    expect(pow(-2, 3)).toBe(-8);
    expect(pow(-2, 4)).toBe(16);
    expect(pow(-2, -3)).toBe(-0.125);
    expect(pow(-1, 2 ** 60)).toBe(1);
    expect(pow(3, 20)).toBe(3486784401);
    expect(pow(10, -2)).toBe(0.01);
    expect(pow(-7, 0)).toBe(1);
    expect(pow(0, 0)).toBe(1);
  });

  it('refuses a negative base to a power that is not a whole number', () => {
    for (const y of [0.5, -1.5, Infinity, NaN]) expect(() => pow(-8, y)).toThrow(RuleError);
    expect(() => pow(-8, 1 / 3)).toThrow(/pow/);
  });

  it('gives 0 for 0 to a positive power, and Infinity for 0 to a negative one', () => {
    for (const y of [1, 2, 0.5, 1e300]) expect(pow(0, y)).toBe(0);
    for (const y of [-1, -2, -0.5]) expect(pow(0, y)).toBe(Infinity);
  });

  it('answers non-finite and out-of-domain arguments as IEEE arithmetic does', () => {
    expect([exp(Infinity), exp(-Infinity), exp(NaN)]).toEqual([Infinity, 0, NaN]);
    expect([ln(0), ln(-1), ln(Infinity), ln(NaN)]).toEqual([-Infinity, NaN, Infinity, NaN]);
    for (const x of [-Infinity, -0, 0, Infinity]) {
      for (const y of [-3, -2, 2, 3]) expect(pow(x, y), `pow(${x}, ${y})`).toBe(Math.pow(x, y));
    }
    expect([pow(NaN, 2), pow(2, NaN), pow(NaN, 0)]).toEqual([NaN, NaN, 1]);
  });

  it('computes with nothing an engine may approximate', () => {
    const code = readFileSync(new URL('../src/lib/math.ts', import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code.match(/Math(?!\.(?:floor|round|abs)\b)[.[]\w*|\*\*/g)).toBeNull();
  });
});
