import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, FileSpreadsheet, RotateCcw, Search } from 'lucide-react';
import { CellEditor, type CellEdit } from './CellEditor';
import { exportCsv } from './exportCsv';
import { LookupDialog, type LookupRow, type LookupSource } from './LookupDialog';
import { SearchPanel, initialValues, matchesFilter, type GridFilter } from './SearchPanel';
import './ErpDataGrid.css';

export type { GridFilter } from './SearchPanel';

export type GridColumn<T> = {
  key: keyof T & string;
  label: string;
  /** 열 너비(px). 기본값 100 */
  width?: number;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  /** 헤더에 필수 표시(*)를 붙입니다. */
  required?: boolean;
  /** 이 헤더가 덮는 열 개수. 코드 + 명칭을 한 헤더로 묶을 때 2를 지정합니다. */
  span?: number;
  /** 지정하면 편집할 수 있는 행에서 칸이 입력기로 바뀝니다. 바뀐 값은 그리드의 onEdit으로 전달됩니다. */
  edit?: CellEdit;
  /** 지정하면 값 오른쪽에 돋보기 칸이 붙고, 누르면 이 내용으로 팝업이 뜹니다. */
  lookup?: LookupSource;
  /** 팝업에서 고른 값을 받습니다. */
  onLookup?: (row: T, picked: LookupRow) => void;
  /** 합계 행에 표시할 값. 조회된 전체 행을 받습니다. */
  summary?: (rows: T[]) => ReactNode;
  render?: (value: T[keyof T], row: T, rowIndex: number) => ReactNode;
};

export type GridAction<T> = {
  label: string;
  icon?: ReactNode;
  /** 아이콘 색상 */
  tone?: 'green' | 'red' | 'default';
  /** 체크한 행들을 받습니다. 체크한 행이 없으면 선택한 한 행을 받습니다. */
  onClick: (targets: T[]) => void;
};

export type ErpDataGridProps<T> = {
  rows: T[];
  columns: GridColumn<T>[];
  filters?: GridFilter<T>[];
  rowKey: keyof T & string;
  actions?: GridAction<T>[];
  title?: string;
  description?: string;
  /** 지정하면 페이지로 나누고, 생략하면 전체 행을 스크롤로 보여줍니다. */
  pageSize?: number;
  onSearch?: (values: Record<string, string>) => void;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  footer?: ReactNode;
  /** 헤더 색상: light(회색) 또는 blue(파란색) */
  headerTone?: 'light' | 'blue';
  /** 맨 왼쪽에 선택 행 표시 칸을 둡니다. */
  rowIndicator?: boolean;
  /** 행마다 체크박스를 둡니다. */
  checkable?: boolean;
  /** 그리드 높이(px). 넘치는 행은 헤더와 합계를 고정한 채 스크롤됩니다. */
  height?: number;
  /** 아래쪽 손잡이를 끌어 높이를 조절할 수 있게 합니다. height와 함께 사용합니다. */
  resizable?: boolean;
  /** 이 값이 바뀌면 해당 행을 선택하고 보이는 곳으로 스크롤합니다. */
  selectedKey?: string | number;
  /** edit 또는 lookup이 있는 열을 고칠 수 있는 행인지 정합니다. 생략하면 모든 행을 고칠 수 있습니다. */
  isEditable?: (row: T) => boolean;
  onEdit?: (row: T, changes: Partial<T>) => void;
  /** 저장 전 새 행이면 true. 검색 조건이나 정렬과 관계없이 맨 위에 보여줍니다. */
  isNew?: (row: T) => boolean;
  /** 지정하면 엑셀 버튼이 생기고, 조회된 행을 이 이름의 파일로 내려받습니다. */
  exportName?: string;
};

const DEFAULT_WIDTH = 100;
const CONTROL_WIDTH = 28;
const MIN_HEIGHT = 120;

type Key = string | number;
type SortState = { key: string; direction: 'asc' | 'desc' } | null;

export function ErpDataGrid<T extends Record<string, unknown>>({
  rows,
  columns,
  filters = [],
  rowKey,
  actions = [],
  title,
  description,
  pageSize,
  onSearch,
  onRowClick,
  emptyMessage = '조건에 맞는 데이터가 없습니다.',
  footer,
  headerTone = 'light',
  rowIndicator = false,
  checkable = false,
  height,
  resizable = false,
  selectedKey,
  isEditable = () => true,
  onEdit,
  isNew,
  exportName,
}: ErpDataGridProps<T>) {
  const [values, setValues] = useState(() => initialValues(filters));
  const [appliedValues, setAppliedValues] = useState(values);
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [activeRow, setActiveRow] = useState<Key | null>(selectedKey ?? null);
  const [checked, setChecked] = useState<ReadonlySet<Key>>(new Set());
  const [gridHeight, setGridHeight] = useState(height);
  const [lookup, setLookup] = useState<{ source: LookupSource; onSelect: (row: LookupRow) => void } | null>(null);
  const dragStart = useRef<{ y: number; height: number } | null>(null);
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  const keyOf = (row: T) => row[rowKey] as Key;

  useEffect(() => {
    if (selectedKey === undefined) return;
    setActiveRow(selectedKey);
    bodyRef.current?.querySelector(`[data-key="${selectedKey}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selectedKey]);

  // 지운 행의 체크가 남아 있다가 같은 번호의 새 행에 붙지 않게 합니다.
  useEffect(() => {
    const keys = new Set(rows.map((row) => row[rowKey] as Key));
    setChecked((current) => [...current].every((key) => keys.has(key)) ? current : new Set([...current].filter((key) => keys.has(key))));
  }, [rows, rowKey]);

  const filteredRows = useMemo(() => {
    const added = isNew ? rows.filter(isNew) : [];
    const matched = rows.filter((row) => !added.includes(row) && filters.every((filter) => matchesFilter(filter, row, appliedValues)));
    if (sort) {
      matched.sort((a, b) => {
        const left = a[sort.key];
        const right = b[sort.key];
        const comparison = typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left ?? '').localeCompare(String(right ?? ''), 'ko', { numeric: true });
        return sort.direction === 'asc' ? comparison : -comparison;
      });
    }
    return [...added, ...matched];
  }, [appliedValues, filters, isNew, rows, sort]);

  const pageCount = pageSize ? Math.max(1, Math.ceil(filteredRows.length / pageSize)) : 1;
  const currentPage = Math.min(page, pageCount);
  const visibleRows = pageSize ? filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize) : filteredRows;

  const checkedRows = filteredRows.filter((row) => checked.has(keyOf(row)));
  const targets = checkedRows.length > 0 ? checkedRows : filteredRows.filter((row) => keyOf(row) === activeRow);
  const allChecked = filteredRows.length > 0 && checkedRows.length === filteredRows.length;

  // 돋보기가 있는 열은 칸을 두 개 차지합니다.
  const cellSpan = (group: GridColumn<T>[]) => group.reduce((sum, column) => sum + (column.lookup ? 2 : 1), 0);
  const controlCount = (rowIndicator ? 1 : 0) + (checkable ? 1 : 0);

  // span으로 묶인 뒤쪽 열은 헤더를 따로 그리지 않습니다.
  const headers: Array<{ column: GridColumn<T>; colSpan: number }> = [];
  for (let index = 0; index < columns.length;) {
    const span = Math.max(1, columns[index].span ?? 1);
    headers.push({ column: columns[index], colSpan: cellSpan(columns.slice(index, index + span)) });
    index += span;
  }

  const cellCount = cellSpan(columns) + controlCount;
  const tableWidth = columns.reduce(
    (sum, column) => sum + (column.width ?? DEFAULT_WIDTH) + (column.lookup ? CONTROL_WIDTH : 0),
    controlCount * CONTROL_WIDTH,
  );
  const firstSummary = columns.findIndex((column) => column.summary);
  const summaryLabelSpan = cellSpan(columns.slice(0, Math.max(0, firstSummary))) + controlCount;

  function startResize(event: PointerEvent<HTMLDivElement>) {
    if (gridHeight === undefined) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { y: event.clientY, height: gridHeight };
  }

  function moveResize(event: PointerEvent<HTMLDivElement>) {
    if (!dragStart.current) return;
    setGridHeight(Math.max(MIN_HEIGHT, dragStart.current.height + event.clientY - dragStart.current.y));
  }

  function nudgeHeight(amount: number) {
    setGridHeight((current) => current === undefined ? current : Math.max(MIN_HEIGHT, current + amount));
  }

  function search(next: Record<string, string>) {
    setValues(next);
    setAppliedValues(next);
    setPage(1);
    setActiveRow(null);
    setChecked(new Set());
    onSearch?.(next);
  }

  function toggleSort(key: string) {
    setSort((current) => current?.key === key
      ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
      : { key, direction: 'asc' });
  }

  function toggleChecked(key: Key) {
    setChecked((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function cells(row: T, rowIndex: number) {
    const editable = isEditable(row);
    return columns.flatMap((column) => {
      const { key, edit, label } = column;
      const source = column.lookup;
      const editing = editable && edit !== undefined && onEdit !== undefined;
      return [
        <td className={`align-${column.align ?? 'left'} ${editing ? 'is-editing' : ''}`} key={key}>
          {editing
            ? <CellEditor edit={edit} label={label} value={row[key]} onCommit={(value) => onEdit(row, { [key]: value } as Partial<T>)} />
            : column.render ? column.render(row[key], row, rowIndex) : String(row[key] ?? '')}
        </td>,
        source && (
          <td className="lookup-cell" key={`${key}-lookup`}>
            {editable && (
              <button type="button" aria-label={`${label} 찾기`} onClick={() => setLookup({ source, onSelect: (picked) => column.onLookup?.(row, picked) })}>
                <Search size={13} />
              </button>
            )}
          </td>
        ),
      ];
    });
  }

  const hasToolbar = filters.length > 0 || actions.length > 0 || exportName !== undefined;

  return (
    <section className={`erp-grid erp-grid--${headerTone}`}>
      {hasToolbar && (
        <div className="grid-actions">
          {filters.length > 0 && (
            <>
              <button className="action-button action-button--search" type="button" onClick={() => search(values)}><Search />조회</button>
              <button className="action-button" type="button" onClick={() => search(initialValues(filters))}><RotateCcw />초기화</button>
            </>
          )}
          {actions.map((action) => (
            <button className={`action-button action-button--${action.tone ?? 'default'}`} key={action.label} type="button" onClick={() => action.onClick(targets)}>
              {action.icon}{action.label}
            </button>
          ))}
          {exportName !== undefined && (
            <button className="action-button action-button--green" type="button" onClick={() => exportCsv(exportName, columns, filteredRows)}><FileSpreadsheet />엑셀</button>
          )}
          {filters.length > 0 && (
            <button className="filter-toggle" type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
              검색조건 {filtersOpen ? '접기' : '펼치기'}<ChevronDown size={14} />
            </button>
          )}
        </div>
      )}

      {filters.length > 0 && filtersOpen && (
        <SearchPanel
          filters={filters}
          values={values}
          onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
          onSearch={() => search(values)}
          onLookup={(source, onSelect) => setLookup({ source, onSelect })}
        />
      )}

      {(title || description) && (
        <div className="grid-heading">
          {title && <h2>{title}</h2>}
          {description && <p>{description}</p>}
        </div>
      )}

      <div className="grid-frame">
        <div className="grid-scroll" role="region" aria-label={title ?? '데이터 그리드'} tabIndex={0} style={{ height: gridHeight }}>
          <table className="data-table" style={{ '--table-width': `${tableWidth}px` } as CSSProperties}>
            <colgroup>
              {rowIndicator && <col style={{ width: CONTROL_WIDTH }} />}
              {checkable && <col style={{ width: CONTROL_WIDTH }} />}
              {columns.flatMap((column) => [
                <col key={column.key} style={{ width: column.width ?? DEFAULT_WIDTH }} />,
                column.lookup && <col key={`${column.key}-lookup`} style={{ width: CONTROL_WIDTH }} />,
              ])}
            </colgroup>
            <thead>
              <tr>
                {rowIndicator && <th scope="col" aria-label="선택 행" />}
                {checkable && (
                  <th scope="col">
                    <input
                      type="checkbox"
                      aria-label="전체 선택"
                      checked={allChecked}
                      onChange={() => setChecked(allChecked ? new Set() : new Set(filteredRows.map(keyOf)))}
                    />
                  </th>
                )}
                {headers.map(({ column, colSpan }) => {
                  const sorted = sort?.key === column.key ? sort.direction : null;
                  const label = `${column.required ? '*' : ''}${column.label}`;
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      colSpan={colSpan}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    >
                      {column.sortable === false ? label : (
                        <button className="sort-button" type="button" onClick={() => toggleSort(column.key)}>
                          {label}
                          {sorted === 'asc' && <ArrowUp size={12} />}
                          {sorted === 'desc' && <ArrowDown size={12} />}
                        </button>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody ref={bodyRef}>
              {visibleRows.map((row, rowIndex) => {
                const key = keyOf(row);
                return (
                  <tr
                    key={key}
                    data-key={key}
                    className={`data-row ${activeRow === key ? 'is-selected' : ''} ${isNew?.(row) ? 'is-new' : ''}`}
                    onClick={() => { setActiveRow(key); onRowClick?.(row); }}
                  >
                    {rowIndicator && <td className="row-indicator" />}
                    {checkable && (
                      <td className="check-cell" onClick={(event) => event.stopPropagation()}>
                        <input type="checkbox" aria-label={`${rowIndex + 1}번째 행 선택`} checked={checked.has(key)} onChange={() => toggleChecked(key)} />
                      </td>
                    )}
                    {cells(row, rowIndex)}
                  </tr>
                );
              })}
              {visibleRows.length === 0 && (
                <tr><td className="empty-cell" colSpan={cellCount}>{emptyMessage}</td></tr>
              )}
              {/* 행이 적을 때 남는 높이를 채워 합계 행을 바닥에 붙입니다. */}
              {gridHeight !== undefined && <tr className="filler-row" aria-hidden="true"><td colSpan={cellCount} /></tr>}
            </tbody>
            {firstSummary >= 0 && (
              <tfoot>
                <tr>
                  {summaryLabelSpan > 0 && <td colSpan={summaryLabelSpan}>합계</td>}
                  {columns.slice(firstSummary).map((column) => (
                    <td key={column.key} colSpan={column.lookup ? 2 : 1}>{column.summary?.(filteredRows)}</td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {(pageSize || footer) && (
          <div className="grid-footer">
            <div className="grid-footer__summary">총 <strong>{filteredRows.length.toLocaleString()}</strong>건</div>
            {footer && <div className="grid-footer__custom">{footer}</div>}
            {pageSize && (
              <nav className="pagination" aria-label="페이지 이동">
                <button type="button" aria-label="이전 페이지" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>
                <span><strong>{currentPage}</strong><i>/</i>{pageCount}</span>
                <button type="button" aria-label="다음 페이지" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button>
              </nav>
            )}
          </div>
        )}
      </div>
      {resizable && gridHeight !== undefined && (
        <div
          className="grid-resizer"
          role="separator"
          aria-orientation="horizontal"
          aria-label="그리드 높이 조절"
          aria-valuenow={gridHeight}
          aria-valuemin={MIN_HEIGHT}
          tabIndex={0}
          onPointerDown={startResize}
          onPointerMove={moveResize}
          onPointerUp={() => { dragStart.current = null; }}
          onPointerCancel={() => { dragStart.current = null; }}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            nudgeHeight(event.key === 'ArrowDown' ? 20 : -20);
          }}
        />
      )}
      {lookup && <LookupDialog source={lookup.source} onSelect={lookup.onSelect} onClose={() => setLookup(null)} />}
    </section>
  );
}
