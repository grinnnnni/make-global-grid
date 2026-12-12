import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';

export type LookupRow = Record<string, string>;

export type LookupSource = {
  /** 팝업 제목 */
  title: string;
  columns: Array<{ key: string; label: string; width?: number }>;
  rows: LookupRow[];
  /** 선택했을 때 검색창에 들어갈 값의 키 */
  valueKey: string;
};

export type LookupDialogProps = {
  source: LookupSource;
  onSelect: (row: LookupRow) => void;
  onClose: () => void;
};

export function LookupDialog({ source, onSelect, onClose }: LookupDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    inputRef.current?.focus();
  }, []);

  const needle = keyword.trim().toLocaleLowerCase();
  const matches = source.rows.filter((row) => source.columns.some(({ key }) => (row[key] ?? '').toLocaleLowerCase().includes(needle)));

  // close()가 포커스를 원래 돋보기로 돌려주고, close 이벤트가 onClose를 부릅니다.
  const close = () => dialogRef.current?.close();

  function pick(row: LookupRow) {
    onSelect(row);
    close();
  }

  function pickOnEnter(event: KeyboardEvent, row: LookupRow | undefined) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || !row) return;
    event.preventDefault();
    pick(row);
  }

  return (
    <dialog
      ref={dialogRef}
      className="erp-lookup"
      aria-label={source.title}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <div className="erp-lookup__head">
        <h2>{source.title}</h2>
        <button type="button" aria-label="닫기" onClick={close}><X size={16} /></button>
      </div>
      <div className="erp-lookup__search">
        <Search size={14} />
        <input
          ref={inputRef}
          type="search"
          aria-label={`${source.title} 검색어`}
          placeholder="코드 또는 이름으로 찾기"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          onKeyDown={(event) => pickOnEnter(event, matches.length === 1 ? matches[0] : undefined)}
        />
      </div>
      <div className="erp-lookup__list">
        <table>
          <thead>
            <tr>{source.columns.map((column) => <th key={column.key} scope="col" style={{ width: column.width }}>{column.label}</th>)}</tr>
          </thead>
          <tbody>
            {matches.map((row) => (
              <tr key={source.columns.map(({ key }) => row[key]).join('|')} tabIndex={0} onClick={() => pick(row)} onKeyDown={(event) => pickOnEnter(event, row)}>
                {source.columns.map((column) => <td key={column.key}>{row[column.key]}</td>)}
              </tr>
            ))}
            {matches.length === 0 && <tr className="is-empty"><td colSpan={source.columns.length}>검색 결과가 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="erp-lookup__foot">
        <span>총 {matches.length}건 · 행을 누르면 바로 입력됩니다.</span>
        <button type="button" onClick={close}>닫기</button>
      </div>
    </dialog>
  );
}
