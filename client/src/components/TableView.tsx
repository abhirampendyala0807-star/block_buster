import React, { useEffect, useState } from 'react';
import type { MovieRecord } from '../../../shared/types';
import { TrailerPreview } from './TrailerPreview';
import { MovieDetails } from './MovieDetails';

interface TableViewProps {
  movies: MovieRecord[];
  page: number;
  resetKey: string;
  loading: boolean;
  ui: Record<string, string>;
  exportState: { active: boolean; current: number; total: number; title: string } | null;
  onPageChange: (page: number) => void;
  onExportZip: () => void;
  onCancelExport: () => void;
}

export const TableView: React.FC<TableViewProps> = ({
  movies, page, resetKey, loading, ui, exportState, onPageChange, onExportZip, onCancelExport,
}) => {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  useEffect(() => { setExpanded(new Set()); }, [page, resetKey]);
  const toggle = (index: number) =>
    setExpanded((prev) => { const n = new Set(prev); n.has(index) ? n.delete(index) : n.add(index); return n; });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] md:text-[40px] leading-tight font-bold text-on-surface">{ui.catalogHeading || 'Film Catalog'}</h1>
          <p className="text-[14px] text-on-surface-variant">{ui.catalogSubheading}</p>
        </div>

        {exportState?.active ? (
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-[6px] bg-surface-container-high border border-primary/50 text-[13px] font-semibold">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <span className="font-mono text-primary tabular-nums">{ui.exporting || 'Exporting'} {exportState.current}/{exportState.total}</span>
            <span className="hidden max-w-[160px] truncate text-on-surface-variant sm:inline">{exportState.title}</span>
            <button type="button" onClick={onCancelExport} aria-label={ui.cancelExport || 'Cancel'} className="text-on-surface-variant hover:text-error cursor-pointer">
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onExportZip}
            disabled={movies.length === 0}
            className="inline-flex items-center px-4 py-2 rounded-[6px] bg-primary text-on-primary text-[13px] font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
          >
            <span>{ui.exportZip || 'Export ZIP'}</span>
          </button>
        )}
      </div>

      <div className="w-full overflow-x-auto rounded-[8px] border border-outline-variant bg-surface-container">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-high border-b border-outline-variant text-[12px] font-medium uppercase tracking-wider text-on-surface-variant">
            <tr>
              <th className="w-12 px-4 py-2.5"><span className="sr-only">{ui.expandDetails || 'Expand'}</span></th>
              <th className="w-16 px-4 py-2.5">{ui.colIndex || '#'}</th>
              <th className="px-4 py-2.5">{ui.colTitle || 'Title'}</th>
              <th className="px-4 py-2.5">{ui.colActors || 'Actors'}</th>
              <th className="w-24 px-4 py-2.5">{ui.colYear || 'Year'}</th>
              <th className="w-40 px-4 py-2.5">{ui.colGenre || 'Genre'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {loading && movies.length === 0
              ? Array.from({ length: 8 }, (_, i) => (
                  <tr key={i} className="animate-pulse"><td colSpan={6} className="px-4 py-4"><div className="h-5 w-full rounded bg-surface-container-high" /></td></tr>
                ))
              : movies.map((movie) => {
                  const isOpen = expanded.has(movie.index);
                  return (
                    <React.Fragment key={movie.index}>
                      <tr onClick={() => toggle(movie.index)} className={`cursor-pointer transition-colors ${isOpen ? 'bg-surface-container-high' : 'hover:bg-surface-container-high'}`}>
                        <td className="px-4 py-4">
                          <button type="button" aria-expanded={isOpen} onClick={(e) => { e.stopPropagation(); toggle(movie.index); }} className={`inline-flex items-center justify-center w-8 h-8 rounded-[6px] cursor-pointer ${isOpen ? 'bg-surface-container-highest text-primary' : 'text-on-surface-variant hover:text-primary'}`}>
                            <span className="material-symbols-outlined text-[18px]">{isOpen ? 'expand_more' : 'chevron_right'}</span>
                          </button>
                        </td>
                        <td className={`px-4 py-4 font-mono text-[14px] tabular-nums ${isOpen ? 'text-primary' : 'text-on-surface-variant'}`}>{String(movie.index).padStart(3, '0')}</td>
                        <td className="px-4 py-4 font-headline text-[18px] font-semibold text-on-surface">
                          <div className="flex items-center gap-2">
                            <span>{movie.title}</span>
                            {movie.isSeries && (
                              <span className="px-1.5 py-0.5 rounded-[4px] bg-surface-container-highest text-primary font-mono text-[11px] shrink-0">
                                {movie.seasons} {movie.seasons === 1 ? (ui.seasonLabel || 'Season') : (ui.seasonsLabel || 'Seasons')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[14px] text-on-surface-variant">{movie.actors.join(', ')}</td>
                        <td className="px-4 py-4 font-mono text-[14px] text-on-surface-variant tabular-nums">{movie.year}</td>
                        <td className="px-4 py-4"><span className="px-2 py-1 rounded-[4px] bg-surface-container-high text-on-surface-variant text-[12px] font-medium">{movie.genre}</span></td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-surface-container-low">
                          <td colSpan={6} className="p-6">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                              <div className="lg:col-span-7 flex flex-col gap-2">
                                <TrailerPreview movie={movie} ui={ui} variant="expanded" />
                                <div className="flex justify-between font-mono text-[11px] text-on-surface-variant">
                                  <span>{movie.trailer.duration.toFixed(1)}s · {movie.trailer.clips[0]?.colorGrade.name}</span>
                                  <span>{movie.trailer.audio.bpm} BPM · {movie.trailer.audio.keyName}</span>
                                </div>
                              </div>

                              <div className="lg:col-span-5 flex flex-col gap-4">
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <h3 className="font-headline text-[22px] font-semibold text-on-surface">{movie.title}</h3>
                                    <button type="button" onClick={() => toggle(movie.index)} className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant text-[12px] cursor-pointer">
                                      <span className="material-symbols-outlined text-[16px]">expand_less</span>
                                      <span>{ui.collapseDetails || 'Collapse'}</span>
                                    </button>
                                  </div>
                                  <p className="text-[14px] text-on-surface-variant">{movie.actors.join(', ')}</p>
                                  <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[12px] text-on-surface-variant">
                                    <span>{movie.year} · {movie.genre} ·</span>
                                    <span className="inline-flex items-center gap-1 text-primary">
                                      <span className="material-symbols-outlined material-symbols-filled text-[15px]">favorite</span>
                                      {movie.likes} {ui.likesCount || 'Likes'}
                                    </span>
                                  </div>
                                </div>
                                <div className="pt-2 border-t border-outline-variant"><MovieDetails movie={movie} ui={ui} /></div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
          </tbody>
        </table>
      </div>

      <nav aria-label="Catalog pagination" className="flex items-center justify-between pt-1">
        <span className="font-mono text-[14px] text-on-surface-variant tabular-nums">{ui.pageLabel || 'Page'} {page}</span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1 || loading} onClick={() => onPageChange(Math.max(1, page - 1))} className="inline-flex items-center gap-1 px-4 py-2 rounded-[6px] bg-surface-container-high text-on-surface border border-outline-variant text-[13px] font-semibold hover:border-primary disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed">
            <span className="material-symbols-outlined text-[16px]">chevron_left</span>{ui.prevPage || 'Previous'}
          </button>
          <button type="button" disabled={loading} onClick={() => onPageChange(page + 1)} className="inline-flex items-center gap-1 px-4 py-2 rounded-[6px] bg-surface-container-high text-on-surface border border-outline-variant text-[13px] font-semibold hover:border-primary cursor-pointer">
            {ui.nextPage || 'Next'}<span className="material-symbols-outlined text-[16px]">chevron_right</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
