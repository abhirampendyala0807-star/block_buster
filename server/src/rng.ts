import crypto from 'node:crypto';
import seedrandom from 'seedrandom';

const MAX_UINT64 = 18446744073709551615n;

export function normalizeSeed(raw: unknown): string {
  const str = String(raw ?? '42').trim();
  if (/^\d+$/.test(str)) return (BigInt(str) & MAX_UINT64).toString();
  return crypto.createHash('sha256').update(str).digest().readBigUInt64BE(0).toString();
}

function deriveHash(seed: string, locale: string, index: number, field: string, sub?: number): Buffer {
  const key = sub !== undefined ? `${seed}|${locale}|${index}|${field}|${sub}` : `${seed}|${locale}|${index}|${field}`;
  return crypto.createHash('sha256').update(key).digest();
}

export function deriveRng(seed: string, locale: string, index: number, field: string, sub?: number): () => number {
  return seedrandom(deriveHash(seed, locale, index, field, sub).toString('hex'));
}

export function deriveFakerSeeds(seed: string, locale: string, index: number, field: string, sub?: number): number[] {
  const buf = deriveHash(seed, locale, index, field, sub);
  return [buf.readUInt32BE(0), buf.readUInt32BE(4), buf.readUInt32BE(8), buf.readUInt32BE(12)];
}

export function probabilisticCount(avg: number, rng: () => number): number {
  const clamped = Math.max(0, Math.min(10, Number.isFinite(avg) ? avg : 0));
  const base = Math.floor(clamped);
  const frac = clamped - base;
  return frac <= 0 ? base : base + (rng() < frac ? 1 : 0);
}

export const pick = <T>(arr: readonly T[], rng: () => number): T => arr[Math.floor(rng() * arr.length)];

export function pickUnique<T>(arr: readonly T[], count: number, rng: () => number): T[] {
  const pool = [...arr];
  const out: T[] = [];
  for (let i = 0; i < Math.min(count, pool.length); i++) {
    out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return out;
}

export const rangeFloat = (min: number, max: number, rng: () => number, d = 2) =>
  Number((min + rng() * (max - min)).toFixed(d));

export const rangeInt = (min: number, max: number, rng: () => number) =>
  min + Math.floor(rng() * (max - min + 1));
