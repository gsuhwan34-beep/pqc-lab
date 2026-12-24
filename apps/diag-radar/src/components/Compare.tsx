import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { toolById } from '../data/tools';
import type { Tool } from '../data/types';
import { ACCESS_LABEL, GROUP_LABEL, TYPE_LABEL } from '../data/types';
import { MAX_PICKS } from '../lib/picks';
import { FactList, SourceLink } from './ui';

const ROWS: readonly { label: string; render: (t: Tool) => ReactNode }[] = [
  { label: '한 줄 설명', render: (t) => t.summary },
  { label: '보는 곳', render: (t) => t.types.map((k) => TYPE_LABEL[k]).join(', ') },
  {
    label: '비용·제공 방식',
    render: (t) => (
      <>
        <strong>{ACCESS_LABEL[t.access]}</strong>
        {t.accessText && <span className="sub">{t.accessText}</span>}
      </>
    ),
  },
  { label: 'CBOM', render: (t) => t.cbomText },
  {
    label: '시점',
    render: (t) => (t.date ? `${t.date.iso.replaceAll('-', '.')} ${t.date.text}`.trim() : '확인 안 됨'),
  },
  { label: '근거', render: (t) => <FactList facts={t.facts} /> },
  {
    label: '출처',
    render: (t) => (
      <span className="stack">
        {t.sources.map((s) => (
          <SourceLink key={s.url} source={s} />
        ))}
      </span>
    ),
  },
];

interface Props {
  picks: readonly string[];
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export function Compare({ picks, open, onOpen, onClose, onRemove, onClear }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const tools = picks.map(toolById).filter((t): t is Tool => t !== undefined);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <>
      {tools.length > 0 && (
        <div className="tray no-print" role="region" aria-label="비교할 도구">
          <ul>
            {tools.map((t) => (
              <li key={t.id}>
                <span>{t.name}</span>
                <button type="button" aria-label={`${t.name} 빼기`} onClick={() => onRemove(t.id)}>
                  ×
                </button>
              </li>
            ))}
          </ul>
          <span className="tray-hint">{tools.length < 2 ? '하나 더 고르면 비교할 수 있습니다' : `${tools.length} / ${MAX_PICKS}`}</span>
          <button type="button" className="btn btn-primary" disabled={tools.length < 2} onClick={onOpen}>
            나란히 비교
          </button>
          <button type="button" className="linkish" onClick={onClear}>
            모두 빼기
          </button>
        </div>
      )}
      <dialog
        ref={dialog}
        className="compare"
        aria-labelledby="compare-title"
        onClose={onClose}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="compare-inner">
          <header>
            <h2 id="compare-title">고른 도구 나란히 보기</h2>
            <button type="button" className="btn" onClick={onClose}>
              닫기
            </button>
          </header>
          <div className="compare-scroll">
            <table>
              <thead>
                <tr>
                  <td />
                  {tools.map((t) => (
                    <th key={t.id} scope="col">
                      <span className="tool-maker">
                        {t.maker}, {GROUP_LABEL[t.group]}
                      </span>
                      {t.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    {tools.map((t) => (
                      <td key={t.id}>{r.render(t)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </dialog>
    </>
  );
}
