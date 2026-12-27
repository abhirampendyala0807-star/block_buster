import React, { useEffect, useRef, useState } from 'react';
import type { MovieRecord } from '../../../shared/types';
import { generateFreezeFrameUrl, TrailerPlayer } from '../lib/trailer';

export const TrailerPreview: React.FC<{ movie: MovieRecord; ui: Record<string, string>; variant?: 'expanded' | 'card' }> = ({
  movie, ui, variant = 'expanded',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef<TrailerPlayer | null>(null);
  const [freezeUrl, setFreezeUrl] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'ended'>('idle');
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let off = false;
    generateFreezeFrameUrl(movie).then((u) => { if (!off) setFreezeUrl(u); });
    return () => { off = true; };
  }, [movie.index, movie.title, movie.trailer.freezeFrame.clipId]);

  useEffect(() => () => { playerRef.current?.stop(); playerRef.current = null; }, [movie.index, movie.title]);

  const handlePlay = async () => {
    if (!canvasRef.current) return;
    playerRef.current ??= new TrailerPlayer(canvasRef.current);
    setStatus('loading');
    setProgress(0);
    await playerRef.current.play(movie, {
      muted,
      onProgress: (e, t) => { setStatus('playing'); setProgress(t > 0 ? e / t : 0); },
      onEnded: () => { setStatus('ended'); setProgress(1); },
    });
  };
  const handleStop = () => { playerRef.current?.stop(); setStatus('idle'); setProgress(0); };

  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-surface-container-lowest group ${variant === 'expanded' ? 'rounded-[8px] border border-outline-variant' : ''}`}>
      <canvas ref={canvasRef} width={1280} height={720} className={`w-full h-full object-cover ${status === 'idle' ? 'hidden' : 'block'}`} />

      {status === 'idle' && (
        <>
          {freezeUrl
            ? <img src={freezeUrl} alt={`${movie.title} trailer frame`} className="w-full h-full object-cover" />
            : <div className="flex h-full w-full items-center justify-center p-4 font-headline text-[16px] text-on-surface-variant">{movie.title}</div>}
          <div className="absolute inset-0 bg-gradient-to-t from-scrim/85 via-scrim/15 to-transparent pointer-events-none" />
          {variant === 'expanded' ? (
            <>
              <button type="button" onClick={handlePlay} aria-label={`${ui.playTrailer || 'Play Trailer'} — ${movie.title}`} className="absolute inset-0 flex items-center justify-center cursor-pointer">
                <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-scrim/65 backdrop-blur-sm border border-on-surface/40 text-on-surface shadow-xl group-hover:bg-primary group-hover:text-on-primary group-hover:border-primary transition-all">
                  <span className="material-symbols-outlined material-symbols-filled text-[36px]">play_arrow</span>
                </span>
              </button>
              <span className="absolute bottom-3 right-3 pointer-events-none px-2 py-1 rounded-[4px] bg-scrim/80 text-primary font-mono text-[12px] tabular-nums">
                00:{String(Math.round(movie.trailer.duration)).padStart(2, '0')}
              </span>
            </>
          ) : (
            <>
              <span className="absolute top-2 left-2 px-2 py-1 rounded-[4px] bg-scrim/80 text-primary font-mono text-[12px] tabular-nums">#{String(movie.index).padStart(3, '0')}</span>
              <button type="button" onClick={handlePlay} aria-label={`${ui.playTrailer || 'Play Trailer'} — ${movie.title}`} className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-scrim/75 border border-on-surface/25 text-on-surface group-hover:bg-primary group-hover:text-on-primary group-hover:border-primary transition-colors cursor-pointer">
                <span className="material-symbols-outlined material-symbols-filled text-[16px]">play_arrow</span>
                <span className="text-[12px] font-medium">{ui.trailerShort || 'Trailer'}</span>
              </button>
            </>
          )}
        </>
      )}

      {status === 'loading' && <div className="absolute inset-0 flex items-center justify-center bg-scrim/60"><div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>}

      {status === 'ended' && (
        <div className="absolute inset-0 flex items-center justify-center gap-2.5 bg-scrim/55">
          <button type="button" onClick={handlePlay} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-primary text-on-primary text-[13px] font-semibold cursor-pointer">
            <span className="material-symbols-outlined text-[16px]">replay</span>{ui.replayTrailer || 'Replay'}
          </button>
          <button type="button" onClick={handleStop} className="px-3.5 py-2 rounded-[6px] bg-surface-container-high text-on-surface border border-outline-variant text-[13px] cursor-pointer">{ui.stopTrailer || 'Stop'}</button>
        </div>
      )}

      {(status === 'playing' || status === 'loading') && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim/90 via-scrim/45 to-transparent px-3 pb-2.5 pt-6">
          <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-bright/60"><div className="h-full bg-primary" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
          <div className="flex items-center justify-between text-[12px] text-on-surface">
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleStop} className="inline-flex items-center gap-1 rounded-[4px] bg-surface-container-high/90 px-2 py-1 hover:bg-surface-bright cursor-pointer">
                <span className="material-symbols-outlined material-symbols-filled text-[14px]">stop</span>{ui.stopTrailer || 'Stop'}
              </button>
              <button type="button" onClick={() => { const n = !muted; setMuted(n); playerRef.current?.setMuted(n); }} className="inline-flex items-center gap-1 rounded-[4px] bg-surface-container-high/90 px-2 py-1 hover:bg-surface-bright cursor-pointer">
                <span className="material-symbols-outlined text-[15px]">{muted ? 'volume_off' : 'volume_up'}</span>{muted ? ui.unmute || 'Unmute' : ui.mute || 'Mute'}
              </button>
            </div>
            <span className="font-mono text-[11px] text-primary tabular-nums">{(progress * movie.trailer.duration).toFixed(1)}s / {movie.trailer.duration.toFixed(1)}s</span>
          </div>
        </div>
      )}
    </div>
  );
};
