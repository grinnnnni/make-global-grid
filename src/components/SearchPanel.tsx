import { ChevronDown, Search } from 'lucide-react';
import type { LookupRow, LookupSource } from './LookupDialog';

export type GridFilter<T> = {
  name: keyof T & string;
  label: string;
  /** 같은 이름끼리 한 줄로 묶고 왼쪽에 이름표를 붙입니다. */
  group?: string;
  type?: 'text' | 'select' | 'date-range' | 'lookup';
  placeholder?: string;
  options?: Array<{ label: string; value: string }>;
  /** type이 lookup일 때 돋보기를 누르면 뜨는 팝업의 내용 */
  lookup?: LookupSource;
  /** 처음 열었을 때와 초기화했을 때의 값 */
  defaultValue?: string;
  getValue?: (row: T) => unknown;
  /** 값 비교를 직접 정할 때 씁니다. 검색어가 비어 있으면 부르지 않습니다. */
  match?: (row: T, wanted: string) => boolean;
};

export type SearchPanelProps<T> = {
  filters: GridFilter<T>[];
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
  onSearch: () => void;
  onLookup: (source: LookupSource, onSelect: (row: LookupRow) => void) => void;
};

export function initialValues<T>(filters: GridFilter<T>[]): Record<string, string> {
  return Object.fromEntries(filters.flatMap((filter) => filter.defaultValue ? [[filter.name, filter.defaultValue]] : []));
}

export function matchesFilter<T>(filter: GridFilter<T>, row: T, values: Record<string, string>): boolean {
  const raw = String((filter.getValue ? filter.getValue(row) : row[filter.name]) ?? '');
  if (filter.type === 'date-range') {
    const from = values[`${filter.name}From`];
    const to = values[`${filter.name}To`];
    const date = raw.slice(0, 10);
    return (!from || date >= from) && (!to || date <= to);
  }
  const wanted = (values[filter.name] ?? '').trim();
  if (!wanted) return true;
  if (filter.match) return filter.match(row, wanted);
  // 팝업 목록에 있는 값이면 정확히 일치하는 행만, 직접 친 일부 글자면 포함하는 행을 찾습니다.
  const source = filter.lookup;
  if (filter.type === 'select' || source?.rows.some((item) => item[source.valueKey] === wanted)) return raw === wanted;
  return raw.toLocaleLowerCase().includes(wanted.toLocaleLowerCase());
}

export function SearchPanel<T>({ filters, values, onChange, onSearch, onLookup }: SearchPanelProps<T>) {
  function field(filter: GridFilter<T>) {
    const { name, label, lookup } = filter;
    const input = (key: string, type: string, ariaLabel?: string) => (
      <input type={type} aria-label={ariaLabel} placeholder={filter.placeholder} value={values[key] ?? ''} onChange={(event) => onChange(key, event.target.value)} />
    );
    if (filter.type === 'select') {
      return (
        <span className="select-wrap">
          <select value={values[name] ?? ''} onChange={(event) => onChange(name, event.target.value)}>
            <option value="">전체</option>
            {filter.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <ChevronDown size={14} />
        </span>
      );
    }
    if (filter.type === 'date-range') {
      return <span className="date-range">{input(`${name}From`, 'date', `${label} 시작일`)}<span>~</span>{input(`${name}To`, 'date', `${label} 종료일`)}</span>;
    }
    return (
      <span className={lookup ? 'lookup-field' : 'text-field'}>
        {input(name, 'search')}
        {lookup && (
          <button type="button" aria-label={`${label} 찾기`} onClick={() => onLookup(lookup, (picked) => onChange(name, picked[lookup.valueKey] ?? ''))}>
            <Search size={14} />
          </button>
        )}
      </span>
    );
  }

  const groups = new Map<string, GridFilter<T>[]>();
  for (const filter of filters) {
    const name = filter.group ?? '';
    groups.set(name, [...(groups.get(name) ?? []), filter]);
  }

  return (
    <div
      className="filter-panel"
      role="search"
      aria-label="검색 조건"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement && !event.nativeEvent.isComposing) onSearch();
      }}
    >
      {[...groups].map(([name, members]) => (
        <div className="filter-group" key={name} role={name ? 'group' : undefined} aria-label={name || undefined}>
          {name && <span className="filter-group__name">{name}</span>}
          <div className="filter-group__fields">
            {members.map((filter) => (
              <label className={`filter-field ${filter.type === 'date-range' ? 'filter-field--wide' : ''}`} key={filter.name}>
                <span className="filter-field__label">{filter.label}</span>
                {field(filter)}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
