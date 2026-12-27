# Blockbuster

Movie catalog and procedural trailer generator built with Express, TypeScript, React, and Vite. One server serves the API, the built frontend, and the video clips—no database.

## Running locally

```bash
npm install
npm run build
npm test
npm start
```

Open `http://localhost:3001`.

To rebuild the 3s 720p clip library from scratch (requires `ffmpeg` and `curl`):

```bash
npm run build-clips
```

## How generation works

- Seeds are normalized as unsigned 64-bit integers (`BigInt`).
- Each movie is generated from its 1-based sequence index, so Table View (paginated) and Gallery View (infinite scroll) always return the same movie for the same index.
- Separate SHA-256 -> `seedrandom` streams are derived per field (`core`, `likes`, `reviews-count`, `review-item|r`, `trailer`). Changing likes only updates like counts; changing reviews only adds or removes reviews.
- Fractional averages (`0`–`10`) are turned into integer counts probabilistically (`floor(avg) + (rng() < avg % 1 ? 1 : 0)`).
- All locale vocabularies and UI labels live in `server/locales/*.json` (`en-US.json`, `de-DE.json`). Adding another language is just dropping in a new JSON file.
- Trailers are assembled from a server-generated JSON recipe (3 clips from `server/data/clips.json`, color grade, zoom/pan, transitions, text overlays, and a Web Audio score recipe) and rendered on `<canvas>`. The Export ZIP button records each trailer on the current table page with `MediaRecorder` and bundles them with `JSZip`.

## Clip credits

- Tears of Steel — Blender Foundation (CC BY 3.0)
- Sintel — Blender Foundation (CC BY 3.0)
- Big Buck Bunny — Blender Foundation (CC BY 3.0)
- Stock clips — Pexels (Pexels License)
