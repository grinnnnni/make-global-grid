import { useRef, useState, type KeyboardEvent } from 'react';

export type CellEdit = { type: 'text' | 'number' | 'date' } | { type: 'select'; options: string[] };

export type CellEditorProps = {
  edit: CellEdit;
  label: string;
  value: unknown;
  onCommit: (value: string | number) => void;
};

/** 그리드 칸 안의 입력기. 입력한 값은 칸을 벗어나거나 Enter를 누를 때 반영되고, Esc를 누르면 취소됩니다. */
export function CellEditor({ edit, label, value, onCommit }: CellEditorProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  if (edit.type === 'select') {
    return (
      <select className="cell-input" aria-label={label} value={String(value ?? '')} onChange={(event) => onCommit(event.target.value)}>
        {!edit.options.includes(String(value ?? '')) && <option value={String(value ?? '')}>{String(value ?? '')}</option>}
        {edit.options.map((option) => <option key={option}>{option}</option>)}
      </select>
    );
  }

  const isNumber = edit.type === 'number';
  const shown = isNumber ? Number(value ?? 0).toLocaleString('ko-KR') : String(value ?? '');

  function commit() {
    const next = draft;
    setDraft(null);
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    if (next === null) return;
    const parsed = isNumber ? Number(next.replace(/[^0-9]/g, '')) : next.trim();
    if (parsed !== value) onCommit(parsed);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') cancelled.current = true;
    if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
  }

  return (
    <input
      className="cell-input"
      aria-label={label}
      type={edit.type === 'date' ? 'date' : 'text'}
      inputMode={isNumber ? 'numeric' : undefined}
      value={draft ?? shown}
      onFocus={(event) => { if (isNumber) event.currentTarget.select(); }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={handleKey}
    />
  );
}
