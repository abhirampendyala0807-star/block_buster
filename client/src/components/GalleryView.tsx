import React, { useEffect, useRef, useState } from 'react';
import type { MovieRecord } from '../../../shared/types';
import { TrailerPreview } from './TrailerPreview';
import { MovieDetails } from './MovieDetails';

const GalleryCard: React.FC<{ movie: MovieRecord; ui: Record<string, string> }> = ({ movie, ui }) => {
  const [open, setOpen] = useState(false);
  return (
    <article className="bg-surface-container rounded-[8px] border border-outline-variant hover:border-primary/60 transition-colors overflow-hidden flex flex-col h-full">
      <TrailerPreview movie={movie} ui={ui} variant="card" />
      <div className="p-4 flex flex-col gap-1 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">{movie.title}</h2>
          <span className="font-mono text-[12px] text-on-surface-variant tabular-nums shrink-0">{movie.year}</span>
        </div>
        <p className="text-[14px] text-on-surface-variant">{movie.actors.join(', ')}</p>
        <div className="pt-3 mt-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-1 rounded-[4px] bg-surface-container-high text-on-surface-variant text-[12px] font-medium">{movie.genre}</span>
            {movie.isSeries && (
              <span className="px-1.5 py-1 rounded-[4px] bg-surface-container-highest text-primary font-mono text-[11px]">
                {movie.seasons} {movie.seasons === 1 ? (ui.seasonLabel || 'Season') : (ui.seasonsLabel || 'Seasons')}
              </span>
            )}
          </div>
          <button type="button" aria-expanded={open} onClick={() => setOpen((s) => !s)} className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline cursor-pointer">
            <span>{ui.colLikesReviews || 'Likes & Reviews'}</span>
            <span className="material-symbols-outlined text-[16px]">{open ? 'expand_less' : 'expand_more'}</span>
          </button>
        </div>
      </div>
      {open && <div className="px-4 pb-4 pt-3 border-t border-outline-variant bg-surface-container-low"><MovieDetails movie={movie} ui={ui} compact /></div>}
    </article>
  );
};

export const GalleryView: React.FC<{ movies: MovieRecord[]; loading: boolean; ui: Record<string, string>; onLoadMore: () => void }> = ({
  movies, loading, ui, onLoadMore,
}) => {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver((e) => { if (e[0]?.isIntersecting && !loading) onLoadMore(); }, { rootMargin: '320px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, [loading, onLoadMore]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[28px] md:text-[40px] leading-tight font-bold text-on-surface">{ui.galleryHeading || 'Screening Gallery'}</h1>
        <p className="text-[14px] text-on-surface-variant">{ui.gallerySubheading}</p>
      </div>
      <section aria-label="Movie gallery" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {movies.map((m) => <GalleryCard key={m.index} movie={m} ui={ui} />)}
      </section>
      <div ref={sentinelRef}>
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-surface-container rounded-[8px] border border-outline-variant overflow-hidden animate-pulse">
                <div className="aspect-video bg-surface-container-high" />
                <div className="p-4 space-y-2"><div className="h-5 w-2/3 rounded bg-surface-container-high" /><div className="h-4 w-4/5 rounded bg-surface-container-high" /></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
