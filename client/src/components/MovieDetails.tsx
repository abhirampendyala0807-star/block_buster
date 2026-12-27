import React from 'react';
import type { MovieRecord } from '../../../shared/types';

export const MovieDetails: React.FC<{ movie: MovieRecord; ui: Record<string, string>; compact?: boolean }> = ({
  movie, ui, compact = false,
}) => (
  <div className="flex flex-col gap-2">
    {movie.isSeries && movie.seasonDetails && movie.seasonDetails.length > 0 && (
      <div className="flex flex-wrap gap-1.5 pb-1">
        {movie.seasonDetails.map((s) => (
          <span key={s.season} className="px-2 py-0.5 rounded-[4px] bg-surface-container border border-outline-variant font-mono text-[11px] text-on-surface-variant tabular-nums">
            {ui.seasonLabel || 'S'} {s.season} ({s.year}) · {s.episodes}ep
          </span>
        ))}
      </div>
    )}

    {compact ? (
      <span className="font-mono text-[12px] font-medium text-primary tabular-nums">
        {movie.likes} {ui.likesCount || 'Likes'} · {movie.reviews.length} {ui.reviewsCount || 'Reviews'}
      </span>
    ) : (
      <div className="flex items-center justify-between border-b border-outline-variant pb-1.5 text-[12px] font-medium text-on-surface-variant uppercase tracking-wider">
        <h4>{ui.popularReviews || 'Popular Reviews'}</h4>
        <span>{movie.reviews.length} {ui.entriesLabel || 'Entries'}</span>
      </div>
    )}

    {movie.reviews.length === 0 ? (
      <p className="py-2 text-[13px] text-on-surface-variant italic">{ui.noReviews || 'No reviews for this title.'}</p>
    ) : (
      <ul className={`divide-y divide-outline-variant overflow-y-auto pr-1 ${compact ? 'max-h-48' : 'max-h-72'}`}>
        {movie.reviews.map((rev) => (
          <li key={rev.id} className="py-2 first:pt-0 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold text-on-surface-variant truncate">
                {rev.author}{!compact && <span className="font-normal text-outline"> · {rev.outlet}</span>}
              </span>
              <span className="font-mono font-medium text-primary tabular-nums shrink-0">{rev.rating.toFixed(1)} / 5.0</span>
            </div>
            <p className="font-headline text-[14px] leading-[20px] text-on-surface">{rev.text}</p>
          </li>
        ))}
      </ul>
    )}
  </div>
);
