import React from 'react';
import type { LocaleSummary } from '../../../shared/types';

interface ToolbarProps {
  locales: LocaleSummary[];
  locale: string;
  ui: Record<string, string>;
  seed: string;
  likes: number;
  reviews: number;
  viewMode: 'table' | 'gallery';
  onLocaleChange: (locale: string) => void;
  onSeedChange: (seed: string) => void;
  onRandomSeed: () => void;
  onLikesChange: (likes: number) => void;
  onReviewsChange: (reviews: number) => void;
  onViewModeChange: (mode: 'table' | 'gallery') => void;
}

const inputCls =
  'bg-surface-container-high text-on-surface border border-outline-variant rounded-[6px] px-2.5 py-1.5 font-mono text-[12px] font-medium tabular-nums focus:outline-none focus:border-primary';

export const Toolbar: React.FC<ToolbarProps> = ({
  locales, locale, ui, seed, likes, reviews, viewMode,
  onLocaleChange, onSeedChange, onRandomSeed, onLikesChange, onReviewsChange, onViewModeChange,
}) => {
  const [likesText, setLikesText] = React.useState(String(likes));
  const [reviewsText, setReviewsText] = React.useState(String(reviews));

  const handleNum = (setText: (s: string) => void, onNum: (n: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setText(raw);
    if (raw === '') { onNum(0); return; }
    const v = parseFloat(raw);
    if (!Number.isNaN(v)) onNum(Math.max(0, Math.min(10, v)));
  };

  return (
    <header className="sticky top-0 z-40 bg-surface-container-low border-b border-outline-variant">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-4">
        <div className="flex items-center shrink-0">
          <span className="font-headline text-[19px] font-semibold text-on-surface tracking-tight">{ui.appTitle || 'Blockbuster'}</span>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <label htmlFor="lang-select" className="text-[12px] font-medium text-on-surface-variant">{ui.localeLabel || 'Language'}</label>
            <select
              id="lang-select"
              value={locale}
              onChange={(e) => onLocaleChange(e.target.value)}
              className="bg-surface-container-high text-on-surface border border-outline-variant rounded-[6px] px-2.5 py-1.5 text-[13px] font-semibold focus:outline-none focus:border-primary cursor-pointer"
            >
              {locales.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="seed-input" className="text-[12px] font-medium text-on-surface-variant">{ui.seedLabel || 'Seed'}</label>
            <div className="flex items-center">
              <input
                id="seed-input"
                type="text"
                inputMode="numeric"
                value={seed}
                onChange={(e) => onSeedChange(e.target.value)}
                placeholder={ui.seedPlaceholder || '64-bit seed'}
                className="w-44 bg-surface-container-high text-on-surface border border-outline-variant rounded-l-[6px] px-2.5 py-1.5 font-mono text-[12px] tabular-nums focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={onRandomSeed}
                aria-label={ui.randomSeed || 'Randomize seed'}
                className="inline-flex items-center justify-center px-2.5 py-1.5 bg-surface-container-highest text-on-surface border border-l-0 border-outline-variant rounded-r-[6px] hover:text-primary cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">shuffle</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="likes-input" className="text-[12px] font-medium text-on-surface-variant">{ui.likesLabel || 'Avg Likes'}</label>
            <input id="likes-input" type="number" min={0} max={10} step={0.1} value={likesText} onChange={handleNum(setLikesText, onLikesChange)} onBlur={() => setLikesText(String(likes))} className={`w-20 ${inputCls}`} />
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="reviews-input" className="text-[12px] font-medium text-on-surface-variant">{ui.reviewsLabel || 'Avg Reviews'}</label>
            <input id="reviews-input" type="number" min={0} max={10} step={0.1} value={reviewsText} onChange={handleNum(setReviewsText, onReviewsChange)} onBlur={() => setReviewsText(String(reviews))} className={`w-20 ${inputCls}`} />
          </div>

          <div role="group" aria-label="View mode" className="inline-flex items-center rounded-[6px] bg-surface-container-high p-1 border border-outline-variant shrink-0">
            {([['table', 'table_rows', ui.tableView || 'Table'], ['gallery', 'grid_view', ui.galleryView || 'Gallery']] as const).map(([mode, icon, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewMode === mode}
                onClick={() => onViewModeChange(mode)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] text-[13px] font-semibold cursor-pointer ${
                  viewMode === mode ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{icon}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
};
