import { useEffect, useRef, useState } from 'react';
import { EDITION } from '../data/news';
import { buildDigest } from '../lib/digest';
import { useActiveSection } from './useActiveSection';

export type PrintMode = 'brief' | 'full';

const NAV = [
  { id: 'headlines', label: '주요 소식' },
  { id: 'types', label: '네 종류' },
  { id: 'trio', label: '국내 3종 비교' },
  { id: 'experiment', label: '놓침 실험' },
  { id: 'registry', label: '전체 도구' },
  { id: 'sources', label: '출처와 한계' },
] as const;

const NAV_IDS = NAV.map((n) => n.id);

/** 내 컴퓨터에서만 열리는 주소는 공유 문구에 넣지 않는다. */
const shareableUrl = () => {
  const { protocol, hostname, origin, pathname } = window.location;
  const local = hostname === 'localhost' || hostname === '127.0.0.1';
  return protocol === 'https:' && !local ? origin + pathname : undefined;
};

interface Props {
  dark: boolean;
  onToggleTheme: () => void;
  onPrint: (mode: PrintMode) => void;
  onToast: (message: string) => void;
}

export function Masthead({ dark, onToggleTheme, onPrint, onToast }: Props) {
  const active = useActiveSection(NAV_IDS);

  const copyDigest = async () => {
    try {
      await navigator.clipboard.writeText(buildDigest(shareableUrl()));
      onToast('요약을 복사했습니다. 메신저에 붙여 넣으세요.');
    } catch {
      onToast('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.');
    }
  };

  return (
    <>
      <header className="masthead wrap">
        <div>
          <p className="nameplate">
            PQC 진단툴 <span className="nameplate-issue">2026.12</span> 마켓 워치
          </p>
          <p className="dateline">
            {EDITION.asOfText} <span aria-hidden="true">/</span> 공개 자료 조사
          </p>
        </div>
        <div className="actions no-print">
          <button type="button" className="btn" onClick={copyDigest}>
            요약 복사
          </button>
          <PrintMenu onPrint={onPrint} />
          <button type="button" className="btn btn-icon" onClick={onToggleTheme} aria-label={dark ? '밝은 화면으로 바꾸기' : '어두운 화면으로 바꾸기'}>
            <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
              <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" />
            </svg>
          </button>
        </div>
      </header>
      <nav className="nav no-print" aria-label="섹션 이동">
        <ul className="wrap">
          {NAV.map((n) => (
            <li key={n.id}>
              <a href={`#${n.id}`} aria-current={active === n.id ? 'true' : undefined}>
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function PrintMenu({ onPrint }: { onPrint: (mode: PrintMode) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (mode: PrintMode) => {
    setOpen(false);
    onPrint(mode);
  };

  return (
    <div className="menu" ref={root}>
      <button ref={trigger} type="button" className="btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        인쇄 · PDF
      </button>
      {open && (
        <div className="menu-panel">
          <button type="button" onClick={() => choose('brief')}>
            <strong>한 장 요약</strong>
            <span>주요 소식, 국내 3종, 놓침 실험을 A4 1장에</span>
          </button>
          <button type="button" onClick={() => choose('full')}>
            <strong>전체 브리핑</strong>
            <span>지금 걸러 놓은 도구 표까지 모두</span>
          </button>
        </div>
      )}
    </div>
  );
}
