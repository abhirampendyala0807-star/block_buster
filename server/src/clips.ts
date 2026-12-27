import fs from 'node:fs';
import path from 'node:path';
import type { ClipManifest } from '../../shared/types.js';

let cached: ClipManifest | null = null;
let cachedMtime = 0;

export function getClipManifest(): ClipManifest {
  const p = path.resolve(process.cwd(), 'server/data/clips.json');
  if (!fs.existsSync(p)) return { version: 1, count: 0, totalSizeMB: 0, sources: [], clips: [] };
  const mtime = fs.statSync(p).mtimeMs;
  if (!cached || mtime !== cachedMtime) {
    cached = JSON.parse(fs.readFileSync(p, 'utf-8')) as ClipManifest;
    cachedMtime = mtime;
  }
  return cached;
}
