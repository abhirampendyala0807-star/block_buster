import type {
  ColorGrade, LocaleConfig, MovieRecord, ReviewItem, SeasonDetail,
  TextAnimStyle, TrailerAudioRecipe, TrailerClipSegment, TrailerRecipe, TransitionType,
} from '../../shared/types.js';
import { getFakerForLocale } from './locales.js';
import { getClipManifest } from './clips.js';
import { deriveFakerSeeds, deriveRng, pick, pickUnique, probabilisticCount, rangeFloat, rangeInt } from './rng.js';

const COLOR_GRADES: ColorGrade[] = [
  { name: 'Teal & Orange', brightness: 1.02, contrast: 1.16, saturate: 1.22, hueRotate: -6, sepia: 0.06, tintColor: '#0e7490', tintAlpha: 0.12, vignette: 0.42 },
  { name: 'Neo-Noir Silver', brightness: 0.95, contrast: 1.28, saturate: 0.35, hueRotate: 0, sepia: 0.05, tintColor: '#1e293b', tintAlpha: 0.16, vignette: 0.54 },
  { name: 'Amber Dusk', brightness: 1.0, contrast: 1.14, saturate: 1.15, hueRotate: -10, sepia: 0.18, tintColor: '#d97706', tintAlpha: 0.13, vignette: 0.42 },
  { name: 'Arctic Steel', brightness: 0.98, contrast: 1.18, saturate: 0.8, hueRotate: 14, sepia: 0, tintColor: '#0284c7', tintAlpha: 0.14, vignette: 0.44 },
  { name: 'Crimson Heat', brightness: 0.96, contrast: 1.22, saturate: 1.18, hueRotate: -14, sepia: 0.08, tintColor: '#be123c', tintAlpha: 0.13, vignette: 0.48 },
  { name: 'Vintage 35mm', brightness: 1.02, contrast: 1.1, saturate: 0.88, hueRotate: -4, sepia: 0.24, tintColor: '#92400e', tintAlpha: 0.1, vignette: 0.4 },
  { name: 'Midnight Indigo', brightness: 0.93, contrast: 1.24, saturate: 1.06, hueRotate: 20, sepia: 0, tintColor: '#312e81', tintAlpha: 0.16, vignette: 0.52 },
  { name: 'Bleach Bypass', brightness: 1.04, contrast: 1.3, saturate: 0.54, hueRotate: 0, sepia: 0.06, tintColor: '#475569', tintAlpha: 0.1, vignette: 0.48 },
];

const TRANSITIONS: TransitionType[] = ['dip-black', 'crossfade', 'cut'];
const TEXT_STYLES: TextAnimStyle[] = ['fade-scale', 'tracking-expand', 'split-curtain', 'kinetic-slide'];
const FONTS = ['"Playfair Display", serif', '"Cinzel", serif', '"Bebas Neue", sans-serif', '"Montserrat", sans-serif', '"Oswald", sans-serif', '"Space Grotesk", sans-serif'];
const ACCENTS = ['#00E054', '#f59e0b', '#38bdf8', '#ef4444', '#10b981', '#eab308', '#a855f7'];
const SCALES: Record<string, number[]> = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11] };
const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function generateTitle(locale: LocaleConfig, rng: () => number): string {
  const noun = cap(pick(locale.nouns, rng));
  let noun2 = cap(pick(locale.nouns, rng));
  if (noun2 === noun && locale.nouns.length > 1) noun2 = cap(pick(locale.nouns.filter((n) => n !== noun), rng));
  return pick(locale.titlePatterns, rng)
    .replace('{adj}', cap(pick(locale.adjectives, rng)))
    .replace('{noun}', noun)
    .replace('{noun2}', noun2)
    .replace('{verb}', cap(pick(locale.verbs, rng)))
    .replace('{place}', pick(locale.places, rng))
    .replace('{suffix}', pick(locale.titleSuffixes, rng))
    .replace('{number}', String(rangeInt(3, 49, rng)))
    .replace(/\bA ([AEIOU])/g, 'An $1');
}

function generateCore(seed: string, locale: LocaleConfig, index: number) {
  const rng = deriveRng(seed, locale.code, index, 'core');
  const faker = getFakerForLocale(locale);
  faker.seed(deriveFakerSeeds(seed, locale.code, index, 'core-faker'));

  const title = generateTitle(locale, rng);
  const actors = Array.from({ length: rangeInt(2, 4, rng) }, () => `${faker.person.firstName()} ${faker.person.lastName()}`);
  const year = rangeInt(1978, 2026, rng);
  const genreIndex = Math.floor(rng() * locale.genres.length);
  const isSeries = rng() < 0.22;
  const seasons = isSeries ? rangeInt(1, 6, rng) : undefined;
  const seasonDetails: SeasonDetail[] | undefined =
    isSeries && seasons
      ? Array.from({ length: seasons }, (_, i) => ({
          season: i + 1,
          year: Math.min(2026, year + i),
          episodes: rangeInt(6, 12, rng),
        }))
      : undefined;
  return { index, title, actors, year, genre: locale.genres[genreIndex], genreIndex, isSeries, seasons, seasonDetails };
}

function generateReviews(seed: string, locale: LocaleConfig, index: number, avgReviews: number, actor: string, genre: string): ReviewItem[] {
  const count = probabilisticCount(avgReviews, deriveRng(seed, locale.code, index, 'reviews-count'));
  const faker = getFakerForLocale(locale);
  return Array.from({ length: count }, (_, r) => {
    const rng = deriveRng(seed, locale.code, index, 'review-item', r);
    faker.seed(deriveFakerSeeds(seed, locale.code, index, 'review-faker', r));
    return {
      id: `${index}-rev-${r + 1}`,
      author: `${faker.person.firstName()} ${faker.person.lastName()}`,
      outlet: pick(locale.criticOutlets, rng),
      rating: rangeFloat(2.5, 5.0, rng, 1),
      text: `${pick(locale.reviewOpenings, rng)} ${pick(locale.reviewMiddles, rng).replace('{actor}', actor).replace('{genre}', genre)} ${pick(locale.reviewClosings, rng)}`,
    };
  });
}

function generateAudio(rng: () => number, boundaries: number[], titleStart: number): TrailerAudioRecipe {
  const bpm = rangeInt(82, 132, rng);
  const rootMidi = rangeInt(36, 47, rng);
  const scaleName = pick(Object.keys(SCALES), rng);
  const scaleIntervals = SCALES[scaleName];
  const chordProgression = pick([[0, 5, 3, 4], [0, 3, 5, 4], [0, 2, 5, 4], [0, 6, 5, 4], [0, 4, 5, 3]], rng);
  const kickPattern = pick([[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0]], rng);

  const melodyNotes: TrailerAudioRecipe['melodyNotes'] = [];
  for (let step = 0, prev = pick([0, 2, 4], rng); step < 16; ) {
    if (rng() > (step % 4 === 0 ? 0.15 : 0.4)) {
      prev = (prev + pick([-2, -1, 0, 1, 2], rng) + scaleIntervals.length * 2) % scaleIntervals.length;
      const durationSteps = pick([2, 2, 3, 4], rng);
      melodyNotes.push({ step, degree: prev, octaveOffset: rng() < 0.25 ? 2 : 1, durationSteps, velocity: rangeFloat(0.6, 0.92, rng) });
      step += Math.min(durationSteps, 2);
    } else step += 1;
  }

  const impacts: TrailerAudioRecipe['impacts'] = [];
  if (boundaries.length >= 3) {
    impacts.push({ time: Number(Math.max(0.5, boundaries[2] - 0.55).toFixed(2)), type: 'riser', intensity: 0.55 });
    impacts.push({ time: boundaries[2], type: 'boom', intensity: 0.85 });
  }
  impacts.push({ time: titleStart, type: 'braaam', intensity: 0.85 });

  return { bpm, keyName: `${NOTES[rootMidi % 12]} ${scaleName}`, rootMidi, scaleIntervals, chordProgression, melodyNotes, kickPattern, impacts };
}

function generateTrailer(seed: string, locale: LocaleConfig, index: number, title: string, leadActor: string, genreIndex: number): TrailerRecipe {
  const rng = deriveRng(seed, locale.code, index, 'trailer');
  const all = getClipManifest().clips;
  const live = all.filter((c) => c.source === 'Tears of Steel' || c.source === 'Pexels Stock Video');
  const sintel = all.filter((c) => c.source === 'Sintel');
  const bbb = all.filter((c) => c.source === 'Big Buck Bunny');

  let pool = all;
  if ([2, 6, 9, 10].includes(genreIndex) && sintel.length >= 3) pool = rng() < 0.72 || live.length < 3 ? sintel : live;
  else if ([8, 12].includes(genreIndex) && bbb.length >= 3) pool = rng() < 0.55 || live.length < 3 ? bbb : live;
  else if (live.length >= 3) pool = live;

  let chosen = pool.length >= 3 ? pickUnique(pool, 3, rng) : all.length ? [all[0], all[0], all[0]] : [];
  if (pool.length >= 9) {
    const sorted = [...pool].sort((a, b) => a.motion - b.motion);
    const n = sorted.length;
    const c1 = pick(sorted.slice(0, Math.ceil(n * 0.42)), rng);
    const mid = sorted.slice(Math.floor(n * 0.28), Math.ceil(n * 0.72)).filter((c) => c.id !== c1.id);
    const c2 = pick(mid.length ? mid : pool, rng);
    const high = sorted.slice(Math.floor(n * 0.58)).filter((c) => c.id !== c1.id && c.id !== c2.id);
    chosen = [c1, c2, pick(high.length ? high : pool, rng)];
  }

  const baseGrade = pick(COLOR_GRADES, rng);
  const fontFamily = pick(FONTS, rng);
  const accentColor = pick(ACCENTS, rng);
  const letterbox = rng() < 0.7;
  const studioCredit = `${pick(locale.studioNames?.length ? locale.studioNames : locale.criticOutlets, rng).toUpperCase()} ${locale.ui.presentsLine || 'PRESENTS'}`;
  const durs = [rangeFloat(2.2, 2.5, rng), rangeFloat(2.1, 2.4, rng), rangeFloat(3.4, 3.8, rng)];
  const totalDuration = Number(durs.reduce((a, b) => a + b, 0).toFixed(2));

  const boundaries: number[] = [];
  let cursor = 0;
  const clips: TrailerClipSegment[] = durs.map((dur, i) => {
    boundaries.push(Number(cursor.toFixed(2)));
    cursor += dur;
    const tr: TransitionType = i === 0 ? 'dip-black' : pick(TRANSITIONS, rng);
    const zoomIn = i !== 1;
    return {
      clipId: chosen[i]?.id ?? `placeholder_${i}`,
      file: chosen[i]?.file ?? '',
      startTime: boundaries[i],
      duration: dur,
      clipOffset: rangeFloat(0, 0.3, rng),
      playbackRate: i === 0 ? rangeFloat(0.88, 1.0, rng) : i === 1 ? rangeFloat(0.95, 1.08, rng) : rangeFloat(1.0, 1.15, rng),
      zoomStart: zoomIn ? 1.0 : 1.09,
      zoomEnd: zoomIn ? rangeFloat(1.07, 1.12, rng, 3) : 1.01,
      panXStart: rangeFloat(-0.015, 0.015, rng, 3),
      panXEnd: rangeFloat(-0.015, 0.015, rng, 3),
      colorGrade: { ...baseGrade, brightness: rangeFloat(baseGrade.brightness - 0.02, baseGrade.brightness + 0.02, rng), contrast: rangeFloat(baseGrade.contrast - 0.02, baseGrade.contrast + 0.02, rng) },
      transitionIn: tr,
      transitionDuration: tr === 'cut' ? 0 : rangeFloat(0.32, 0.48, rng),
    };
  });

  const titleStart = Number((boundaries[2] + 1.5).toFixed(2));
  const freezeSeg = clips[rangeInt(0, 2, rng)];

  return {
    duration: totalDuration,
    width: 1280,
    height: 720,
    letterbox,
    fontFamily,
    accentColor,
    studioCredit,
    clips,
    overlays: {
      comingSoon: { text: pick(locale.comingSoonLines, rng), startTime: 0.45, duration: Number(Math.max(1.2, durs[0] - 0.7).toFixed(2)), style: pick(TEXT_STYLES, rng), position: 'center' },
      actor: { text: leadActor.toUpperCase(), subtext: locale.ui.starringPrefix || 'STARRING', startTime: Number((boundaries[1] + 0.4).toFixed(2)), duration: Number(Math.max(1.2, durs[1] - 0.65).toFixed(2)), style: pick(TEXT_STYLES, rng), position: rng() < 0.5 ? 'lower-third' : 'center' },
      title: { text: title, startTime: titleStart, duration: Number((totalDuration - titleStart).toFixed(2)), style: pick(TEXT_STYLES, rng), position: 'center' },
      likesCallout: { suffix: locale.ui.likesBadgeSuffix || 'LIKES', startTime: Number((titleStart + 0.45).toFixed(2)), duration: Number(Math.max(0.9, totalDuration - (titleStart + 0.45)).toFixed(2)) },
    },
    freezeFrame: { clipId: freezeSeg.clipId, file: freezeSeg.file, timestamp: rangeFloat(0.6, 2.2, rng), colorGrade: baseGrade, accentColor, fontFamily, letterbox },
    audio: generateAudio(rng, boundaries, titleStart),
  };
}

function generateMovie(seed: string, locale: LocaleConfig, index: number, avgLikes: number, avgReviews: number): MovieRecord {
  const { genreIndex, ...core } = generateCore(seed, locale, index);
  return {
    ...core,
    likes: probabilisticCount(avgLikes, deriveRng(seed, locale.code, index, 'likes')),
    reviews: generateReviews(seed, locale, index, avgReviews, core.actors[0] ?? '', core.genre),
    trailer: generateTrailer(seed, locale, index, core.title, core.actors[0] ?? '', genreIndex),
  };
}

export function generateMovieBatch(p: { seed: string; locale: LocaleConfig; startIndex: number; count: number; avgLikes: number; avgReviews: number }): MovieRecord[] {
  return Array.from({ length: p.count }, (_, i) => generateMovie(p.seed, p.locale, p.startIndex + i, p.avgLikes, p.avgReviews));
}
