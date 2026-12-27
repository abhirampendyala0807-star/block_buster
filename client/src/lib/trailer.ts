import type { ColorGrade, MovieRecord, TextOverlayCue, TrailerClipSegment } from '../../../shared/types';
import { TrailerAudioSynth } from './audio';

const freezeCache = new Map<string, string>();
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function easeInOut(t: number) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  v: HTMLVideoElement,
  w: number,
  h: number,
  zoom: number,
  panX: number,
  g: ColorGrade
) {
  if (v.readyState < 2 || !v.videoWidth) {
    ctx.fillStyle = '#07090c';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  ctx.save();
  ctx.filter = `brightness(${g.brightness}) contrast(${g.contrast}) saturate(${g.saturate}) hue-rotate(${g.hueRotate}deg) sepia(${g.sepia})`;
  ctx.translate(w / 2 + panX * w, h / 2);
  ctx.scale(zoom, zoom);
  const s = Math.max(w / v.videoWidth, h / v.videoHeight);
  ctx.drawImage(v, (-v.videoWidth * s) / 2, (-v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
  ctx.restore();
}

function drawFinish(ctx: CanvasRenderingContext2D, w: number, h: number, g: ColorGrade, letterbox: boolean) {
  ctx.filter = 'none';
  if (g.tintAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = g.tintAlpha * 0.75;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = g.tintColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${clamp(g.vignette, 0.2, 0.65)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  if (letterbox) {
    const bar = Math.round(h * 0.1);
    ctx.fillStyle = '#07090c';
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
  }
}

function drawTitleBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  size: number,
  font: string,
  accent: string,
  barW: number,
  label?: string,
  labelColor = '#99aabb',
  labelY = -44
) {
  if (label) {
    ctx.font = '600 17px "Montserrat", sans-serif';
    ctx.fillStyle = labelColor;
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillText(label, 0, labelY);
  }
  ctx.font = `700 ${size}px ${font}`;
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);

  const lineH = size * 1.1;
  const startY = -((lines.length - 1) * lineH) / 2;
  ctx.shadowColor = 'rgba(0,0,0,0.88)';
  ctx.shadowBlur = size > 60 ? 24 : 14;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#f8fafc';
  lines.forEach((line, i) => ctx.fillText(line, 0, startY + i * lineH));

  if (barW > 0) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = accent;
    ctx.fillRect(-barW / 2, startY + lines.length * lineH * 0.55 + (size > 60 ? 18 : 10), barW, size > 60 ? 3 : 2.5);
  }
}

function drawCue(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cue: TextOverlayCue,
  elapsed: number,
  font: string,
  accent: string,
  isTitle: boolean,
  studio?: string
) {
  const t = elapsed - cue.startTime;
  if (t < 0 || t > cue.duration) return;
  const p = clamp(t / cue.duration, 0, 1);
  const enter = clamp(t / 0.45, 0, 1);
  const exit = isTitle ? 0 : clamp((t - (cue.duration - 0.35)) / 0.35, 0, 1);
  const y = !isTitle && cue.position === 'lower-third' ? h * 0.76 : isTitle ? h * 0.48 : h * 0.5;

  let scale = 1;
  let dx = 0;
  let dy = 0;
  let spacing = isTitle ? 3 : 6;
  if (cue.style === 'fade-scale') scale = 0.94 + easeOut(enter) * 0.06 + p * 0.025;
  else if (cue.style === 'kinetic-slide') dx = (1 - easeOut(enter)) * -64 + exit * 48;
  else if (cue.style === 'tracking-expand') spacing = 2 + p * (isTitle ? 10 : 12);
  else dy = (1 - easeOut(enter)) * 22;

  ctx.save();
  ctx.globalAlpha = clamp(easeOut(enter) * (1 - easeInOut(exit)), 0, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!isTitle) {
    const scrim = ctx.createLinearGradient(0, y - 80, 0, y + 80);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(0.5, 'rgba(7,9,12,0.52)');
    scrim.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, y - 80, w, 160);
  }
  ctx.translate(w / 2 + dx, y + dy);
  ctx.scale(scale, scale);
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  }
  drawTitleBlock(
    ctx,
    cue.text,
    w * 0.78,
    isTitle ? (cue.text.length > 26 ? 64 : 84) : 44,
    font,
    accent,
    isTitle ? 140 * easeOut(enter) : 0,
    isTitle ? studio : cue.subtext,
    isTitle ? '#99aabb' : accent,
    isTitle ? -92 : -44
  );
  ctx.restore();
}

function loadVideo(src: string, seek = 0): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous';
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = src;

    let done = false;
    const ok = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(v);
    };
    const timer = window.setTimeout(ok, 6000);

    v.addEventListener('loadeddata', () => {
      if (seek > 0 && Math.abs(v.currentTime - seek) > 0.08) {
        v.addEventListener('seeked', ok, { once: true });
        try {
          v.currentTime = Math.min(seek, Math.max(0, (v.duration || 3) - 0.1));
        } catch {
          ok();
        }
      } else {
        ok();
      }
    }, { once: true });

    v.addEventListener('error', () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error(src));
    }, { once: true });

    v.load();
  });
}

export async function generateFreezeFrameUrl(movie: MovieRecord): Promise<string> {
  const ff = movie.trailer.freezeFrame;
  const key = `${movie.index}|${movie.title}|${ff.clipId}|${ff.timestamp}`;
  if (freezeCache.has(key)) return freezeCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (ff.file) {
    try {
      const v = await loadVideo(ff.file, ff.timestamp);
      drawCover(ctx, v, 640, 360, 1.04, 0, ff.colorGrade);
      v.src = '';
      v.load();
    } catch {
      ctx.fillStyle = '#0f1317';
      ctx.fillRect(0, 0, 640, 360);
    }
  }

  drawFinish(ctx, 640, 360, ff.colorGrade, ff.letterbox);
  const scrim = ctx.createLinearGradient(0, 140, 0, 360);
  scrim.addColorStop(0, 'rgba(0,0,0,0.05)');
  scrim.addColorStop(0.6, 'rgba(7,9,12,0.52)');
  scrim.addColorStop(1, 'rgba(7,9,12,0.86)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, 640, 360);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(320, 186);
  drawTitleBlock(ctx, movie.title, 540, 38, ff.fontFamily, ff.accentColor, 88);
  ctx.restore();

  const url = canvas.toDataURL('image/jpeg', 0.86);
  if (freezeCache.size >= 200) {
    const oldest = freezeCache.keys().next().value;
    if (oldest) freezeCache.delete(oldest);
  }
  freezeCache.set(key, url);
  return url;
}

export class TrailerPlayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private synth = new TrailerAudioSynth();
  private videos: HTMLVideoElement[] = [];
  private rafId: number | null = null;
  private running = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
  }

  private preload(clips: TrailerClipSegment[]): Promise<HTMLVideoElement[]> {
    return Promise.all(
      clips.map(async (seg) => {
        if (!seg.file) return document.createElement('video');
        try {
          const v = await loadVideo(seg.file, seg.clipOffset);
          v.loop = true;
          v.playbackRate = seg.playbackRate;
          return v;
        } catch {
          return document.createElement('video');
        }
      })
    );
  }

  private renderFrame(movie: MovieRecord, elapsed: number) {
    const { trailer } = movie;
    const { width: w, height: h } = this.canvas;
    const ctx = this.ctx;
    ctx.fillStyle = '#07090c';
    ctx.fillRect(0, 0, w, h);

    const segIdx = Math.max(0, trailer.clips.findIndex((c) => elapsed >= c.startTime && elapsed < c.startTime + c.duration));
    const seg = trailer.clips[segIdx] ?? trailer.clips[trailer.clips.length - 1];
    const segT = Math.max(0, elapsed - seg.startTime);
    const segP = clamp(segT / seg.duration, 0, 1);

    this.videos.forEach((v, i) => {
      if (!v?.src) return;
      if (i === segIdx || (i === segIdx - 1 && segT < seg.transitionDuration)) {
        if (v.paused) v.play().catch(() => {});
      } else if (!v.paused) {
        v.pause();
      }
    });

    const zoom = seg.zoomStart + (seg.zoomEnd - seg.zoomStart) * segP;
    const panX = seg.panXStart + (seg.panXEnd - seg.panXStart) * segP;
    const inTrans = seg.transitionDuration > 0 && segT < seg.transitionDuration;
    const transP = inTrans ? clamp(segT / seg.transitionDuration, 0, 1) : 1;

    if (inTrans && segIdx > 0 && seg.transitionIn === 'crossfade' && this.videos[segIdx - 1]) {
      const prev = trailer.clips[segIdx - 1];
      drawCover(ctx, this.videos[segIdx - 1], w, h, prev.zoomEnd, prev.panXEnd, prev.colorGrade);
    }
    if (this.videos[segIdx]) {
      ctx.save();
      if (inTrans && seg.transitionIn === 'crossfade') ctx.globalAlpha = easeInOut(transP);
      drawCover(ctx, this.videos[segIdx], w, h, zoom, panX, seg.colorGrade);
      ctx.restore();
    }
    if (inTrans && seg.transitionIn === 'dip-black') {
      ctx.fillStyle = `rgba(7,9,12,${1 - easeOut(transP)})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawFinish(ctx, w, h, seg.colorGrade, trailer.letterbox);

    if (elapsed >= trailer.overlays.title.startTime) {
      const bg = easeOut(clamp((elapsed - trailer.overlays.title.startTime) / 0.45, 0, 1));
      ctx.fillStyle = `rgba(7,9,12,${bg * 0.78})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawCue(ctx, w, h, trailer.overlays.comingSoon, elapsed, trailer.fontFamily, trailer.accentColor, false);
    drawCue(ctx, w, h, trailer.overlays.actor, elapsed, trailer.fontFamily, trailer.accentColor, false);
    drawCue(ctx, w, h, trailer.overlays.title, elapsed, trailer.fontFamily, trailer.accentColor, true, trailer.studioCredit);

    const likesT = elapsed - trailer.overlays.likesCallout.startTime;
    if (likesT >= 0 && likesT <= trailer.overlays.likesCallout.duration) {
      const enter = easeOut(clamp(likesT / 0.4, 0, 1));
      ctx.save();
      ctx.globalAlpha = enter;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 19px "Montserrat", sans-serif';
      ctx.fillStyle = trailer.accentColor;
      ctx.fillText(
        `★  ${movie.likes} ${trailer.overlays.likesCallout.suffix}   ·   ${movie.year}   ·   ${movie.genre.toUpperCase()}`,
        w / 2,
        h * 0.72 + (1 - enter) * 10
      );
      ctx.restore();
    }

    if (elapsed > trailer.duration - 0.45) {
      ctx.fillStyle = `rgba(7,9,12,${clamp((elapsed - (trailer.duration - 0.45)) / 0.45, 0, 1) * 0.92})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private runLoop(movie: MovieRecord, onProgress?: (e: number, d: number) => void, signal?: AbortSignal): Promise<void> {
    const startTs = performance.now();
    return new Promise((resolve, reject) => {
      const tick = (now: number) => {
        if (signal?.aborted) {
          this.stop();
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        if (!this.running) {
          resolve();
          return;
        }
        const elapsed = (now - startTs) / 1000;
        if (elapsed >= movie.trailer.duration) {
          this.renderFrame(movie, movie.trailer.duration - 0.01);
          onProgress?.(movie.trailer.duration, movie.trailer.duration);
          resolve();
          return;
        }
        this.renderFrame(movie, elapsed);
        onProgress?.(elapsed, movie.trailer.duration);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  public async play(
    movie: MovieRecord,
    cb: { muted?: boolean; onProgress?: (e: number, d: number) => void; onEnded?: () => void } = {}
  ) {
    this.stop();
    this.running = true;
    this.canvas.width = movie.trailer.width;
    this.canvas.height = movie.trailer.height;
    this.videos = await this.preload(movie.trailer.clips);
    if (!this.running) {
      this.cleanup();
      return;
    }
    this.synth.start(movie.trailer.audio, movie.trailer.duration, { muted: cb.muted });
    await this.runLoop(movie, cb.onProgress);
    const done = this.running;
    this.stop();
    if (done) cb.onEnded?.();
  }

  public async recordToBlob(movie: MovieRecord, signal?: AbortSignal): Promise<{ blob: Blob; ext: string }> {
    this.stop();
    this.running = true;
    this.canvas.width = 1280;
    this.canvas.height = 720;
    this.videos = await this.preload(movie.trailer.clips);
    if (signal?.aborted) {
      this.stop();
      throw new DOMException('Aborted', 'AbortError');
    }

    const audio = this.synth.start(movie.trailer.audio, movie.trailer.duration, { captureOnly: true });
    const stream = new MediaStream([
      ...this.canvas.captureStream(30).getVideoTracks(),
      ...(audio?.getAudioTracks() ?? []),
    ]);
    const candidates = [
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' },
      { mime: 'video/mp4', ext: 'mp4' },
    ];
    const chosen = candidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) ?? { mime: '', ext: 'webm' };
    const rec = chosen.mime
      ? new MediaRecorder(stream, { mimeType: chosen.mime, videoBitsPerSecond: 2_500_000 })
      : new MediaRecorder(stream);

    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const done = new Promise<{ blob: Blob; ext: string }>((res, rej) => {
      rec.onstop = () => res({ blob: new Blob(chunks, { type: chosen.mime || 'video/webm' }), ext: chosen.ext });
      rec.onerror = () => rej(new Error('MediaRecorder error'));
    });

    rec.start(250);
    try {
      await this.runLoop(movie, undefined, signal);
    } finally {
      if (rec.state !== 'inactive') rec.stop();
      this.stop();
    }
    return done;
  }

  public setMuted(muted: boolean) {
    this.synth.setMuted(muted);
  }

  private cleanup() {
    for (const v of this.videos) {
      try {
        v.pause();
        v.src = '';
        v.load();
      } catch {
        // ignore cleanup error
      }
    }
    this.videos = [];
  }

  public stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.synth.stop();
    this.cleanup();
  }
}
