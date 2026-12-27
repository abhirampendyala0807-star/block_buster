import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CreditsInfo, LocaleSummary, MovieRecord, MoviesResponse } from '../../shared/types';
import { Toolbar } from './components/Toolbar';
import { TableView } from './components/TableView';
import { GalleryView } from './components/GalleryView';
import { exportMoviesToZip } from './lib/exportZip';

const random64BitSeed = () => crypto.getRandomValues(new BigUint64Array(1))[0].toString();

const App: React.FC = () => {
  const [locales, setLocales] = useState<LocaleSummary[]>([]);
  const [locale, setLocale] = useState('en-US');
  const [seed, setSeed] = useState('42');
  const [likes, setLikes] = useState(3.7);
  const [reviews, setReviews] = useState(2.5);
  const [viewMode, setViewMode] = useState<'table' | 'gallery'>('table');
  const [tablePage, setTablePage] = useState(1);
  const [tableMovies, setTableMovies] = useState<MovieRecord[]>([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [galleryMovies, setGalleryMovies] = useState<MovieRecord[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const galleryNextRef = useRef(1);
  const galleryBusyRef = useRef(false);
  const galleryAbortRef = useRef<AbortController | null>(null);
  const [credits, setCredits] = useState<CreditsInfo | null>(null);
  const [exportState, setExportState] = useState<{ active: boolean; current: number; total: number; title: string } | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const ui = (locales.find((l) => l.code === locale) ?? locales[0])?.ui ?? {};

  const fetchBatch = useCallback(async (extra: Record<string, string>, signal?: AbortSignal) => {
    const qs = new URLSearchParams({ locale, seed, likes: String(likes), reviews: String(reviews), ...extra });
    return ((await (await fetch(`/api/movies?${qs}`, { signal })).json()) as MoviesResponse).movies;
  }, [locale, seed, likes, reviews]);

  useEffect(() => {
    fetch('/api/locales').then((r) => r.json()).then((d) => setLocales(d.locales)).catch(() => {});
    fetch('/api/credits').then((r) => r.json()).then(setCredits).catch(() => {});
  }, []);

  const paramKey = `${locale}|${seed}|${likes}|${reviews}`;
  const prevKeyRef = useRef(paramKey);
  useEffect(() => {
    if (prevKeyRef.current !== paramKey) {
      prevKeyRef.current = paramKey;
      setTablePage(1);
      setGalleryMovies([]);
      galleryNextRef.current = 1;
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [paramKey]);

  useEffect(() => {
    const ctrl = new AbortController();
    setTableLoading(true);
    fetchBatch({ page: String(tablePage), pageSize: '10' }, ctrl.signal)
      .then((m) => { setTableMovies(m); setTableLoading(false); })
      .catch((e) => { if (e.name !== 'AbortError') setTableLoading(false); });
    return () => ctrl.abort();
  }, [fetchBatch, tablePage]);

  const loadGallery = useCallback(async (reset = false) => {
    if (galleryBusyRef.current && !reset) return;
    if (reset) galleryAbortRef.current?.abort();
    const ctrl = new AbortController();
    galleryAbortRef.current = ctrl;
    galleryBusyRef.current = true;
    setGalleryLoading(true);
    const startIndex = reset ? 1 : galleryNextRef.current;
    try {
      const m = await fetchBatch({ startIndex: String(startIndex), limit: '12' }, ctrl.signal);
      setGalleryMovies((prev) => (reset ? m : [...prev, ...m]));
      galleryNextRef.current = startIndex + m.length;
    } catch (e) {
      if ((e as Error).name !== 'AbortError') console.error(e);
    } finally {
      if (galleryAbortRef.current === ctrl) {
        galleryBusyRef.current = false;
        setGalleryLoading(false);
      }
    }
  }, [fetchBatch]);

  useEffect(() => { if (viewMode === 'gallery') { galleryNextRef.current = 1; loadGallery(true); } }, [viewMode, loadGallery]);

  const handleExportZip = async () => {
    if (!tableMovies.length) return;
    const ctrl = new AbortController();
    exportAbortRef.current = ctrl;
    setExportState({ active: true, current: 0, total: tableMovies.length, title: tableMovies[0].title });
    try {
      await exportMoviesToZip(tableMovies, seed, tablePage, (info) => setExportState({ active: true, ...info }), ctrl.signal);
    } catch (e) { if ((e as Error).name !== 'AbortError') console.error(e); }
    finally { setExportState(null); exportAbortRef.current = null; }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <Toolbar locales={locales} locale={locale} ui={ui} seed={seed} likes={likes} reviews={reviews} viewMode={viewMode}
        onLocaleChange={setLocale} onSeedChange={setSeed} onRandomSeed={() => setSeed(random64BitSeed())}
        onLikesChange={setLikes} onReviewsChange={setReviews} onViewModeChange={setViewMode} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-8">
        {viewMode === 'table' ? (
          <TableView movies={tableMovies} page={tablePage} resetKey={`${locale}|${seed}`} loading={tableLoading} ui={ui} exportState={exportState}
            onPageChange={setTablePage} onExportZip={handleExportZip} onCancelExport={() => exportAbortRef.current?.abort()} />
        ) : (
          <GalleryView movies={galleryMovies} loading={galleryLoading} ui={ui} onLoadMore={() => loadGallery(false)} />
        )}
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-low py-5 text-[12px] text-on-surface-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <p className="font-semibold text-on-surface">{ui.creditsTitle || 'Video Clip Sources & Licenses'}</p>
            <p className="mt-0.5 max-w-3xl">{ui.creditsBody}</p>
          </div>
          {credits && <div className="shrink-0 font-mono text-[11px] text-primary tabular-nums">{credits.count} clips · {credits.totalSizeMB} MB</div>}
        </div>
      </footer>
    </div>
  );
};

export default App;
