import JSZip from 'jszip';
import type { MovieRecord } from '../../../shared/types';
import { TrailerPlayer } from './trailer';

function sanitizeFilename(title: string): string {
  return title.normalize('NFKD').replace(/[^\p{L}\p{N}\s\-_]/gu, '').trim().replace(/\s+/g, '_') || 'trailer';
}

export async function exportMoviesToZip(
  movies: MovieRecord[],
  seed: string,
  page: number,
  onProgress: (info: { current: number; total: number; title: string }) => void,
  signal?: AbortSignal
): Promise<void> {
  const zip = new JSZip();
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const player = new TrailerPlayer(canvas);
  const used = new Map<string, number>();

  try {
    for (let i = 0; i < movies.length; i++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const movie = movies[i];
      onProgress({ current: i + 1, total: movies.length, title: movie.title });
      const { blob, ext } = await player.recordToBlob(movie, signal);
      const base = sanitizeFilename(movie.title);
      const n = used.get(base) ?? 0;
      used.set(base, n + 1);
      zip.file(n === 0 ? `${base}.${ext}` : `${base}_${n + 1}.${ext}`, blob);
    }

    const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `blockbuster_seed-${seed}_page-${page}.zip` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } finally {
    player.stop();
  }
}
