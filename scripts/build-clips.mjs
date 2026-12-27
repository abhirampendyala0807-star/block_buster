#!/usr/bin/env node
// Downloads Blender open movies + Pexels clips, filters dark/static segments, and writes server/data/clips.json
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP_DIR = path.join(ROOT, '.tmp-sources');
const CLIPS_DIR = path.join(ROOT, 'public', 'clips');
const MANIFEST_PATH = path.join(ROOT, 'server', 'data', 'clips.json');
const CLIP_DUR = 3;
const CONCURRENCY = 6;

const BLENDER_SOURCES = [
  { id: 'tears_of_steel', name: 'Tears of Steel', url: 'https://download.blender.org/demo/movies/ToS/tears_of_steel_720p.mov', ext: '.mov', isZip: false, start: 18, trim: 85, count: 150, mood: 'scifi', creditUrl: 'https://mango.blender.org/' },
  { id: 'sintel', name: 'Sintel', url: 'https://download.blender.org/durian/movies/Sintel.2010.720p.mkv.zip', ext: '.mkv', isZip: true, start: 16, trim: 135, count: 150, mood: 'fantasy', creditUrl: 'https://durian.blender.org/' },
  { id: 'big_buck_bunny', name: 'Big Buck Bunny', url: 'https://download.blender.org/demo/movies/BBB/bbb_sunflower_1080p_30fps_normal.mp4.zip', ext: '.mp4', isZip: true, start: 22, trim: 75, count: 95, mood: 'adventure', creditUrl: 'https://peach.blender.org/' },
];

// [pexelsId, fps, mood]
const PEXELS_FALLBACK = [
  [3129671, 30, 'city'], [3129957, 25, 'abstract'], [856973, 25, 'nature'], [855564, 24, 'ocean'],
  [854671, 25, 'city'], [857195, 25, 'space'], [1409899, 25, 'ocean'], [1448735, 24, 'nature'],
  [2098989, 30, 'neon'], [2795405, 25, 'action'], [3045163, 25, 'city'], [3195394, 25, 'drama'],
  [3571264, 30, 'nature'], [4763824, 24, 'neon'], [5377684, 25, 'tech'], [1526909, 24, 'nature'],
  [1739010, 30, 'ocean'], [2169880, 30, 'nature'], [2491284, 24, 'city'], [2611250, 30, 'abstract'],
  [2887463, 25, 'city'], [3015510, 24, 'nature'], [3209828, 25, 'drama'], [3255275, 25, 'drama'],
  [854251, 25, 'fire'], [855029, 30, 'space'], [856056, 30, 'city'], [856974, 25, 'nature'],
  [1093662, 30, 'ocean'], [1851190, 25, 'space'],
].map(([id, fps, mood]) => ({
  id: `pexels_${id}`,
  url: `https://videos.pexels.com/video-files/${id}/${id}-hd_1280_720_${fps}fps.mp4`,
  mood,
}));

async function download(url, dest) {
  try { if ((await fs.stat(dest)).size > 50_000) return true; } catch {}
  try {
    await run('curl', ['-fsSL', '--retry', '2', '--max-time', '600', '-A', 'Mozilla/5.0', '-o', dest, url]);
    if ((await fs.stat(dest)).size < 50_000) { await fs.rm(dest, { force: true }); return false; }
    return true;
  } catch { await fs.rm(dest, { force: true }).catch(() => {}); return false; }
}

async function getDuration(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file]);
  return parseFloat(stdout.trim()) || 0;
}

async function analyze(file, startSec) {
  const size = 64 * 36;
  try {
    const { stdout } = await run('ffmpeg', ['-v', 'error', '-ss', startSec.toFixed(2), '-t', String(CLIP_DUR), '-i', file, '-vf', 'fps=1,scale=64:36,format=gray', '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1024 * 1024 });
    const n = Math.min(3, Math.floor(stdout.length / size));
    if (n < 2) return null;
    const frames = Array.from({ length: n }, (_, f) => stdout.subarray(f * size, (f + 1) * size));
    let meanSum = 0, stdSum = 0, motionSum = 0;
    for (let f = 0; f < n; f++) {
      let s = 0, v = 0;
      for (let i = 0; i < size; i++) s += frames[f][i];
      const mean = s / size;
      for (let i = 0; i < size; i++) v += (frames[f][i] - mean) ** 2;
      meanSum += mean;
      stdSum += Math.sqrt(v / size);
      if (f > 0) {
        let d = 0;
        for (let i = 0; i < size; i++) d += Math.abs(frames[f][i] - frames[f - 1][i]);
        motionSum += d / size;
      }
    }
    const brightness = meanSum / n, contrast = stdSum / n, motion = motionSum / (n - 1);
    if (brightness < 16 || brightness > 242 || contrast < 14 || motion < 2.8) return null;
    return { brightness: Math.round(brightness), motion: Number(motion.toFixed(2)) };
  } catch { return null; }
}

async function pool(items, worker) {
  const out = [];
  let idx = 0;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (idx < items.length) { const i = idx++; out[i] = await worker(items[i], i); }
  }));
  return out;
}

async function main() {
  await fs.mkdir(TMP_DIR, { recursive: true });
  await fs.mkdir(CLIPS_DIR, { recursive: true });
  await fs.mkdir(path.dirname(MANIFEST_PATH), { recursive: true });

  const candidates = [];
  for (const src of BLENDER_SOURCES) {
    let videoPath = path.join(TMP_DIR, `${src.id}${src.ext}`);
    console.log(`[download] ${src.name}...`);
    if (src.isZip) {
      const zipPath = path.join(TMP_DIR, `${src.id}.zip`);
      if (!(await download(src.url, zipPath))) continue;
      const dir = path.join(TMP_DIR, `${src.id}_dir`);
      await fs.mkdir(dir, { recursive: true });
      await run('unzip', ['-o', '-q', zipPath, '-d', dir]);
      const media = (await fs.readdir(dir)).find((f) => /\.(mkv|mp4|mov)$/i.test(f));
      if (!media) continue;
      videoPath = path.join(dir, media);
    } else if (!(await download(src.url, videoPath))) continue;

    const dur = await getDuration(videoPath);
    const span = Math.max(CLIP_DUR, dur - src.trim - src.start);
    const n = Math.floor(src.count * 1.35);
    for (let i = 0; i < n; i++) {
      candidates.push({ sourceId: src.id, source: src.name, credit: 'Blender Foundation (CC BY 3.0)', mood: src.mood, input: videoPath, startSec: src.start + (i * span) / n, max: src.count });
    }
  }

  await pool(PEXELS_FALLBACK, async (item) => {
    const dest = path.join(TMP_DIR, `${item.id}.mp4`);
    if (!(await download(item.url, dest))) return;
    const dur = await getDuration(dest);
    if (dur < CLIP_DUR + 0.5) return;
    for (const startSec of dur >= 9 ? [1.0, Math.min(dur - CLIP_DUR - 0.5, dur * 0.5)] : [0.5]) {
      candidates.push({ sourceId: item.id, source: 'Pexels Stock Video', credit: 'Pexels (Pexels License)', mood: item.mood, input: dest, startSec, max: 2 });
    }
  });

  const analyzed = await pool(candidates, async (c) => ({ ...c, stats: await analyze(c.input, c.startSec) }));
  const counts = new Map();
  const accepted = analyzed.filter((c) => {
    if (!c.stats) return false;
    const cur = counts.get(c.sourceId) || 0;
    if (cur >= c.max) return false;
    counts.set(c.sourceId, cur + 1);
    return true;
  });

  for (const f of await fs.readdir(CLIPS_DIR)) if (f.endsWith('.mp4')) await fs.rm(path.join(CLIPS_DIR, f), { force: true });
  console.log(`[encode] Encoding ${accepted.length} clips...`);

  const clips = await pool(accepted, async (item, i) => {
    const id = `clip_${String(i + 1).padStart(4, '0')}`;
    const outPath = path.join(CLIPS_DIR, `${id}.mp4`);
    await run('ffmpeg', ['-v', 'error', '-y', '-ss', item.startSec.toFixed(2), '-t', String(CLIP_DUR), '-i', item.input, '-an', '-vf', 'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=24', '-c:v', 'libx264', '-preset', 'fast', '-crf', '30', '-maxrate', '520k', '-bufsize', '1040k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outPath]);
    return { id, file: `/clips/${id}.mp4`, source: item.source, credit: item.credit, mood: item.mood, duration: CLIP_DUR, width: 1280, height: 720, ...item.stats, sizeBytes: (await fs.stat(outPath)).size };
  });

  const totalBytes = clips.reduce((a, c) => a + c.sizeBytes, 0);
  await fs.writeFile(MANIFEST_PATH, JSON.stringify({
    version: 1,
    count: clips.length,
    totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    sources: [...BLENDER_SOURCES.map((s) => ({ name: s.name, credit: 'Blender Foundation (CC BY 3.0)', url: s.creditUrl })), { name: 'Pexels Stock Footage', credit: 'Pexels (Pexels License)', url: 'https://www.pexels.com/videos/' }],
    clips,
  }, null, 2));
  await fs.rm(TMP_DIR, { recursive: true, force: true });
  console.log(`[done] ${clips.length} clips (${(totalBytes / 1048576).toFixed(2)} MB)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
