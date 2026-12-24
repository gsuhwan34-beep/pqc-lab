import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Handy, SourcesSection } from './components/Closing';
import { Compare } from './components/Compare';
import { Experiment } from './components/Experiment';
import { Headlines } from './components/Headlines';
import { Lead } from './components/Lead';
import type { PrintMode } from './components/Masthead';
import { Masthead } from './components/Masthead';
import { Registry } from './components/Registry';
import { Trio } from './components/Trio';
import { Types } from './components/Types';
import { TOOLS } from './data/tools';
import type { ToolType } from './data/types';
import type { Filters } from './lib/filter';
import { EMPTY_FILTERS, filtersFromQuery, filtersToQuery } from './lib/filter';
import { MAX_PICKS, parsePicks, readStore, togglePick, writeStore } from './lib/picks';

const KNOWN_IDS: ReadonlySet<string> = new Set(TOOLS.map((t) => t.id));

const query = () => (typeof window === 'undefined' ? '' : window.location.search);

const initialDark = () => {
  const saved = readStore('theme');
  if (saved) return saved === 'dark';
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
};

export function App() {
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(query()));
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [picks, setPicks] = useState<string[]>(() => parsePicks(readStore('picks'), KNOWN_IDS));
  const [comparing, setComparing] = useState(false);
  const [dark, setDark] = useState(initialDark);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3200);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    writeStore('picks', JSON.stringify(picks));
  }, [picks]);

  // 걸러 본 상태를 주소에 남겨 링크로 공유할 수 있게 한다.
  useEffect(() => {
    const q = filtersToQuery(filters);
    try {
      history.replaceState(null, '', `${location.pathname}${q ? `?${q}` : ''}${location.hash}`);
    } catch {
      // file://로 열면 주소를 바꾸지 못하는 브라우저가 있다
    }
  }, [filters]);

  const toggleTheme = () => {
    setDark(!dark);
    writeStore('theme', dark ? 'light' : 'dark');
  };

  const print = (mode: PrintMode) => {
    const root = document.documentElement;
    root.dataset.print = mode;
    window.addEventListener('afterprint', () => delete root.dataset.print, { once: true });
    window.print();
  };

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' });

  const openTool = (id: string) => {
    flushSync(() => {
      setFilters(EMPTY_FILTERS);
      setShowAll(true);
      setOpenIds((prev) => new Set(prev).add(id));
    });
    scrollTo(`tool-${id}`);
  };

  const pickType = (type: ToolType) => {
    flushSync(() => setFilters({ ...EMPTY_FILTERS, type }));
    scrollTo('registry');
  };

  const toggleOpen = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const onTogglePick = (id: string) => {
    const result = togglePick(picks, id);
    setPicks(result.picks);
    if (result.full) notify(`비교는 ${MAX_PICKS}개까지 담을 수 있습니다. 하나를 빼고 다시 골라 주세요.`);
  };

  const shareView = async () => {
    try {
      const base = location.href.split(/[?#]/)[0] ?? '';
      await navigator.clipboard.writeText(`${base}?${filtersToQuery(filters)}#registry`);
      notify('지금 걸러 놓은 결과의 링크를 복사했습니다.');
    } catch {
      notify('복사하지 못했습니다. 주소창의 주소를 직접 복사해 주세요.');
    }
  };

  return (
    <>
      <a className="skip" href="#headlines">
        본문으로 건너뛰기
      </a>
      <Masthead dark={dark} onToggleTheme={toggleTheme} onPrint={print} onToast={notify} />
      <main>
        <Lead onOpenTool={openTool} />
        <Headlines onOpenTool={openTool} />
        <Types onPickType={pickType} />
        <Trio />
        <Experiment />
        <Registry
          filters={filters}
          onFilters={setFilters}
          openIds={openIds}
          onToggleOpen={toggleOpen}
          picks={picks}
          onTogglePick={onTogglePick}
          showAll={showAll}
          onShowAll={() => setShowAll(true)}
          onShare={shareView}
        />
        <Handy />
        <SourcesSection />
      </main>
      <Compare
        picks={picks}
        open={comparing}
        onOpen={() => setComparing(true)}
        onClose={() => setComparing(false)}
        onRemove={onTogglePick}
        onClear={() => setPicks([])}
      />
      <div className="toast no-print" role="status">
        {toast && <span>{toast}</span>}
      </div>
    </>
  );
}
