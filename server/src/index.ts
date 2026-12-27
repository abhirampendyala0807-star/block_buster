import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { getLocale, listLocaleSummaries } from './locales.js';
import { getClipManifest } from './clips.js';
import { normalizeSeed } from './rng.js';
import { generateMovieBatch } from './generator.js';

export function createApp() {
  const app = express();
  app.use(cors());

  app.use(
    '/clips',
    (_req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      next();
    },
    express.static(path.resolve(process.cwd(), 'public/clips'))
  );

  app.get('/api/health', (_req, res) => {
    const m = getClipManifest();
    res.json({ ok: true, clipsAvailable: m.count, totalClipsMB: m.totalSizeMB });
  });

  app.get('/api/locales', (_req, res) => res.json({ locales: listLocaleSummaries() }));

  app.get('/api/credits', (_req, res) => {
    const { count, totalSizeMB } = getClipManifest();
    res.json({ count, totalSizeMB });
  });

  app.get('/api/movies', (req, res) => {
    const locale = getLocale(String(req.query.locale ?? 'en-US'));
    const seed = normalizeSeed(req.query.seed ?? '42');
    const clamp10 = (v: unknown, fb: number) => {
      const n = Number(v ?? fb);
      return Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : 0;
    };
    const avgLikes = clamp10(req.query.likes, 3.7);
    const avgReviews = clamp10(req.query.reviews, 2.5);
    const pageSize = Math.max(1, Math.min(100, parseInt(String(req.query.pageSize ?? req.query.limit ?? 20), 10) || 20));
    const startIndex = req.query.startIndex !== undefined
      ? Math.max(1, parseInt(String(req.query.startIndex), 10) || 1)
      : (Math.max(1, parseInt(String(req.query.page ?? 1), 10) || 1) - 1) * pageSize + 1;
    const page = Math.floor((startIndex - 1) / pageSize) + 1;

    res.json({
      seed,
      locale: locale.code,
      avgLikes,
      avgReviews,
      page,
      pageSize,
      startIndex,
      movies: generateMovieBatch({ seed, locale, startIndex, count: pageSize, avgLikes, avgReviews }),
    });
  });

  const clientDist = path.resolve(process.cwd(), 'dist/client');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) =>
      req.path.startsWith('/api') || req.path.startsWith('/clips') ? next() : res.sendFile(path.join(clientDist, 'index.html'))
    );
  }
  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const PORT = Number(process.env.PORT ?? 3001);
  createApp().listen(PORT, () => console.log(`Blockbuster server running at http://localhost:${PORT}`));
}
