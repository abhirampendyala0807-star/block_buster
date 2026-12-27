export interface LocaleSummary {
  code: string;
  name: string;
  ui: Record<string, string>;
}

export interface LocaleConfig extends LocaleSummary {
  fakerLocale: string;
  genres: string[];
  titlePatterns: string[];
  adjectives: string[];
  nouns: string[];
  verbs: string[];
  places: string[];
  titleSuffixes: string[];
  comingSoonLines: string[];
  studioNames?: string[];
  reviewOpenings: string[];
  reviewMiddles: string[];
  reviewClosings: string[];
  criticOutlets: string[];
}

export interface CreditsInfo {
  count: number;
  totalSizeMB: number;
}

export interface ClipInfo {
  id: string;
  file: string;
  source: string;
  credit: string;
  mood: string;
  duration: number;
  width: number;
  height: number;
  brightness: number;
  motion: number;
  sizeBytes: number;
}

export interface ClipManifest extends CreditsInfo {
  version: number;
  sources: Array<{ name: string; credit: string; url: string }>;
  clips: ClipInfo[];
}

export interface ReviewItem {
  id: string;
  author: string;
  outlet: string;
  rating: number;
  text: string;
}

export interface SeasonDetail {
  season: number;
  year: number;
  episodes: number;
}

export interface ColorGrade {
  name: string;
  brightness: number;
  contrast: number;
  saturate: number;
  hueRotate: number;
  sepia: number;
  tintColor: string;
  tintAlpha: number;
  vignette: number;
}

export type TransitionType = 'cut' | 'crossfade' | 'dip-black';
export type TextAnimStyle = 'fade-scale' | 'kinetic-slide' | 'tracking-expand' | 'split-curtain';

export interface TrailerClipSegment {
  clipId: string;
  file: string;
  startTime: number;
  duration: number;
  clipOffset: number;
  playbackRate: number;
  zoomStart: number;
  zoomEnd: number;
  panXStart: number;
  panXEnd: number;
  colorGrade: ColorGrade;
  transitionIn: TransitionType;
  transitionDuration: number;
}

export interface TextOverlayCue {
  text: string;
  subtext?: string;
  startTime: number;
  duration: number;
  style: TextAnimStyle;
  position: 'center' | 'lower-third';
}

export interface TrailerAudioRecipe {
  bpm: number;
  keyName: string;
  rootMidi: number;
  scaleIntervals: number[];
  chordProgression: number[];
  melodyNotes: Array<{
    step: number;
    degree: number;
    octaveOffset: number;
    durationSteps: number;
    velocity: number;
  }>;
  kickPattern: number[];
  impacts: Array<{
    time: number;
    type: 'braaam' | 'boom' | 'riser';
    intensity: number;
  }>;
}

export interface TrailerRecipe {
  duration: number;
  width: number;
  height: number;
  letterbox: boolean;
  fontFamily: string;
  accentColor: string;
  studioCredit: string;
  clips: TrailerClipSegment[];
  overlays: {
    comingSoon: TextOverlayCue;
    actor: TextOverlayCue;
    title: TextOverlayCue;
    likesCallout: { suffix: string; startTime: number; duration: number };
  };
  freezeFrame: {
    clipId: string;
    file: string;
    timestamp: number;
    colorGrade: ColorGrade;
    accentColor: string;
    fontFamily: string;
    letterbox: boolean;
  };
  audio: TrailerAudioRecipe;
}

export interface MovieRecord {
  index: number;
  title: string;
  actors: string[];
  year: number;
  genre: string;
  isSeries: boolean;
  seasons?: number;
  seasonDetails?: SeasonDetail[];
  likes: number;
  reviews: ReviewItem[];
  trailer: TrailerRecipe;
}

export interface MoviesResponse {
  seed: string;
  locale: string;
  avgLikes: number;
  avgReviews: number;
  page: number;
  pageSize: number;
  startIndex: number;
  movies: MovieRecord[];
}
