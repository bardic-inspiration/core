// Core's own exp, ln and pow. ECMAScript lets each engine approximate
// Math.exp and its kin, so a score computed with them can differ in the last
// bit between engines and change a choice. These use only arithmetic,
// comparisons, Math.floor, Math.round and Math.abs, which every engine
// computes to the same bits (INV-3). Changing an algorithm here changes
// replays; tests/math.test.ts pins golden values.

import { RuleError } from '../compile/program.ts';

// ln 2 in two parts: the high one has enough trailing zeros that a binary
// exponent times it is exact.
const LN2_HI = 6.9314718036912381649e-1;
const LN2_LO = 1.90821492927058770002e-10;
const INV_LN2 = 1.4426950408889634;
const SQRT2 = 1.4142135623730951;
const SQRT1_2 = 0.7071067811865476;

/** 2 to a whole power from -1022 to 1023, exactly. */
function twoTo(k: number): number {
  let factor = k < 0 ? 0.5 : 2;
  let product = 1;
  for (let left = Math.abs(k); left > 0; left = Math.floor(left / 2)) {
    if (left % 2 === 1) product *= factor;
    factor *= factor;
  }
  return product;
}

/** `value` (between 0.5 and 2 in size) times 2 to the whole power `k`, rounded once. */
function scale(value: number, k: number): number {
  if (k > 1100) return value * Infinity;
  if (k < -1100) return value * 0;
  if (k > 1000) return value * twoTo(k - 1000) * twoTo(1000);
  // The first product is exact, so only the second can round to a subnormal.
  if (k < -1000) return value * twoTo(k + 1000) * twoTo(-1000);
  return value * twoTo(k);
}

/** A positive finite `x` as `mantissa * 2^exponent`, the mantissa in [√½, √2). Exact. */
function split(x: number): { mantissa: number; exponent: number } {
  let mantissa = x;
  let exponent = 0;
  for (let step = 512; step >= 1; step /= 2) {
    const factor = twoTo(step);
    while (mantissa >= factor) {
      mantissa /= factor;
      exponent += step;
    }
    while (mantissa * factor < 2) {
      mantissa *= factor;
      exponent -= step;
    }
  }
  while (mantissa >= SQRT2) {
    mantissa /= 2;
    exponent += 1;
  }
  while (mantissa < SQRT1_2) {
    mantissa *= 2;
    exponent -= 1;
  }
  return { mantissa, exponent };
}

/** e to the power `x`. */
export function exp(x: number): number {
  if (x !== x) return x;
  if (x > 710) return Infinity;
  if (x < -746) return 0;
  // e^x = 2^k * e^r with |r| <= ln 2 / 2, where the Taylor series converges fast.
  const k = Math.round(x * INV_LN2);
  const r = x - k * LN2_HI - k * LN2_LO;
  let tail = 1;
  for (let n = 14; n >= 2; n--) tail = 1 + (r / n) * tail;
  return scale(1 + r * tail, k);
}

/** The natural logarithm: -Infinity at 0, NaN below it. */
export function ln(x: number): number {
  if (x === 0) return -Infinity;
  if (!(x > 0)) return NaN;
  if (x === Infinity) return x;
  const { mantissa, exponent } = split(x);
  // ln m = 2 atanh(s) = 2 (s + s³/3 + s⁵/5 + ...), with |s| < 0.172.
  const s = (mantissa - 1) / (mantissa + 1);
  const square = s * s;
  let series = 0;
  for (let n = 25; n >= 3; n -= 2) series = square * (1 / n + series);
  return exponent * LN2_HI + (2 * s + (2 * s * series + exponent * LN2_LO));
}

/** `(high + low) * 2^exponent`: about twice a double's precision, with no overflow. */
interface Wide {
  high: number;
  low: number;
  exponent: number;
}

/** The rounding error of `a * b`, exactly (Dekker), for mantissas near 1. */
function productError(a: number, b: number, product: number): number {
  const aBig = 134217729 * a;
  const aHigh = aBig - (aBig - a);
  const aLow = a - aHigh;
  const bBig = 134217729 * b;
  const bHigh = bBig - (bBig - b);
  const bLow = b - bHigh;
  return aHigh * bHigh - product + aHigh * bLow + aLow * bHigh + aLow * bLow;
}

function multiply(a: Wide, b: Wide): Wide {
  const product = a.high * b.high;
  const rest = productError(a.high, b.high, product) + a.high * b.low + a.low * b.high;
  let high = product + rest;
  let low = rest - (high - product);
  let exponent = a.exponent + b.exponent;
  if (high >= SQRT2) {
    high /= 2;
    low /= 2;
    exponent += 1;
  } else if (high < SQRT1_2) {
    high *= 2;
    low *= 2;
    exponent -= 1;
  }
  return { high, low, exponent };
}

/**
 * `x` to the whole power `y`, for `x` positive and finite, by repeated
 * squaring. Plain doubles would lose about one bit each time the exponent
 * doubles, so each product keeps its rounding error.
 */
function wholePower(x: number, y: number): number {
  const { mantissa, exponent } = split(x);
  let square: Wide = { high: mantissa, low: 0, exponent };
  let result: Wide = { high: 1, low: 0, exponent: 0 };
  for (let left = Math.abs(y); left > 0; left = Math.floor(left / 2)) {
    if (left % 2 === 1) result = multiply(result, square);
    if (left > 1) square = multiply(square, square);
  }
  if (y >= 0) return scale(result.high + result.low, result.exponent);
  const inverse = 1 / result.high;
  const product = inverse * result.high;
  const missed = 1 - product - productError(inverse, result.high, product) - inverse * result.low;
  return scale(inverse + inverse * missed, -result.exponent);
}

/**
 * `x` to the power `y`. A whole `y` multiplies, so any `x` may take it; any
 * other `y` needs `x` of 0 or more.
 */
export function pow(x: number, y: number): number {
  if (y === 0) return 1;
  if (x !== x || y !== y) {
    if (x < 0) throw refused(x, y);
    return NaN;
  }
  const whole = Math.abs(y) < Infinity && y === Math.floor(y);
  const odd = whole && Math.abs(y % 2) === 1;
  if (x === 0 || Math.abs(x) === Infinity) {
    if (x < 0 && !whole) throw refused(x, y);
    const huge = (x === 0) === y < 0;
    // An odd power keeps the sign, a zero's included.
    const negative = odd && (x < 0 || Object.is(x, -0));
    const size = huge ? Infinity : 0;
    return negative ? -size : size;
  }
  if (x < 0) {
    if (!whole) throw refused(x, y);
    return odd ? -wholePower(-x, y) : wholePower(-x, y);
  }
  return whole ? wholePower(x, y) : exp(y * ln(x));
}

function refused(x: number, y: number): RuleError {
  return new RuleError('invalid-value', `pow(${x}, ${y}): a negative base needs a whole-number exponent`);
}
