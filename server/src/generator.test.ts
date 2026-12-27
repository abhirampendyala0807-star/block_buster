import assert from 'node:assert/strict';
import { getLocale } from './locales.js';
import { normalizeSeed } from './rng.js';
import { generateMovieBatch } from './generator.js';

const en = getLocale('en-US');
const de = getLocale('de-DE');

// 64-bit seed stability
const maxSeed = normalizeSeed('18446744073709551615');
assert.equal(maxSeed, '18446744073709551615');
assert.deepEqual(
  generateMovieBatch({ seed: maxSeed, locale: en, startIndex: 1, count: 20, avgLikes: 3.7, avgReviews: 2.5 }),
  generateMovieBatch({ seed: maxSeed, locale: en, startIndex: 1, count: 20, avgLikes: 3.7, avgReviews: 2.5 })
);

// Table page 2 matches gallery slice 11..20
assert.deepEqual(
  generateMovieBatch({ seed: '987654321098765', locale: en, startIndex: 11, count: 10, avgLikes: 3.7, avgReviews: 2.5 }),
  generateMovieBatch({ seed: '987654321098765', locale: en, startIndex: 1, count: 20, avgLikes: 3.7, avgReviews: 2.5 }).slice(10, 20)
);

// Likes only change likes
const l0 = generateMovieBatch({ seed: '42', locale: en, startIndex: 1, count: 20, avgLikes: 0, avgReviews: 2.5 });
const l10 = generateMovieBatch({ seed: '42', locale: en, startIndex: 1, count: 20, avgLikes: 10, avgReviews: 2.5 });
for (let i = 0; i < 20; i++) {
  assert.equal(l0[i].likes, 0);
  assert.equal(l10[i].likes, 10);
  assert.deepEqual({ ...l0[i], likes: 0 }, { ...l10[i], likes: 0 });
}

// Reviews only add/remove reviews
const r1 = generateMovieBatch({ seed: '42', locale: en, startIndex: 1, count: 20, avgLikes: 3.7, avgReviews: 1 });
const r4 = generateMovieBatch({ seed: '42', locale: en, startIndex: 1, count: 20, avgLikes: 3.7, avgReviews: 4 });
for (let i = 0; i < 20; i++) {
  assert.equal(r1[i].reviews.length, 1);
  assert.equal(r4[i].reviews.length, 4);
  assert.deepEqual(r1[i].reviews[0], r4[i].reviews[0]);
  assert.deepEqual({ ...r1[i], reviews: [] }, { ...r4[i], reviews: [] });
}

// Fractional averages
const sampleSize = 2000;
for (const target of [0, 0.5, 3.7, 10]) {
  const batch = generateMovieBatch({ seed: '123456789012345', locale: en, startIndex: 1, count: sampleSize, avgLikes: target, avgReviews: target });
  const lo = Math.floor(target);
  const hi = Math.ceil(target);
  let lSum = 0;
  let rSum = 0;
  for (const m of batch) {
    assert.ok(m.likes === lo || m.likes === hi);
    assert.ok(m.reviews.length === lo || m.reviews.length === hi);
    lSum += m.likes;
    rSum += m.reviews.length;
  }
  const tol = target === 0 || target === 10 ? 0 : 0.08;
  assert.ok(Math.abs(lSum / sampleSize - target) <= tol);
  assert.ok(Math.abs(rSum / sampleSize - target) <= tol);
  console.log(`avg=${target} -> likes=${(lSum / sampleSize).toFixed(3)}, reviews=${(rSum / sampleSize).toFixed(3)}`);
}

// Locales & trailer duration
const deRun = generateMovieBatch({ seed: '42', locale: de, startIndex: 1, count: 5, avgLikes: 3.7, avgReviews: 2.5 });
assert.notEqual(l0[0].title, deRun[0].title);
assert.ok(deRun[0].trailer.duration >= 5 && deRun[0].trailer.duration <= 10);
assert.ok(deRun[0].trailer.studioCredit.length > 0);
console.log('all checks passed');
