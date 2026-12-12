import { useMemo, useState } from 'react';
import { ArrowRightLeft, ChevronUp, CircleCheck, CirclePlus, CircleX, Printer, Undo2 } from 'lucide-react';
import { ErpDataGrid, type GridAction, type GridColumn, type GridFilter } from '../components/ErpDataGrid';
import { ledgerLookup, voucherKindOptions, voucherKinds, voucherStatusOptions } from '../data/lookups';
import { ledgerLines, ledgerSummaries, type LedgerLine, type LedgerSummary } from '../data/selectors';
import type { Data, VoucherLine, VoucherRow } from '../data/types';
import { currency, money, today } from '../format';
import { useStore } from '../store';
import { useWorkspace } from '../workspace';
import { amountColumn, renderStatus, StatusBadge, yearFilter } from './shared';

type VoucherView = VoucherRow & { year: string; debit: number; credit: number; source: string };

const sumOf = (lines: VoucherLine[], key: 'debit' | 'credit') => lines.reduce((sum, line) => sum + line[key], 0);
const isOpen = (row: VoucherRow) => row.status === '미전기';

function voucherViews(vouchers: VoucherRow[]): VoucherView[] {
  return vouchers.map((row) => ({
    ...row, year: row.date.slice(0, 4), debit: sumOf(row.lines, 'debit'), credit: sumOf(row.lines, 'credit'),
    source: row.expenditureId === undefined ? '직접입력' : `지출결의 ${row.expenditureId}`,
  }));
}

const voucherFilters: GridFilter<VoucherView>[] = [
  yearFilter('2025', '전표'),
  { name: 'kind', label: '전표구분', group: '전표', type: 'select', options: voucherKindOptions },
  { name: 'status', label: '전기상태', group: '전표', type: 'select', options: voucherStatusOptions },
  { name: 'lines', label: '계정과목', group: '내용', type: 'lookup', lookup: ledgerLookup, match: (row, wanted) => row.lines.some((line) => line.accountName.includes(wanted)) },
  { name: 'summary', label: '적요', group: '내용', },
  { name: 'date', label: '전표일자', group: '전표', type: 'date-range' },
];

function problemOf(voucher: VoucherRow): string | undefined {
  const name = `전표 ${voucher.id}번`;
  if (!voucher.date || !voucher.summary.trim()) return `${name}: 전표일자와 적요를 입력해 주세요.`;
  if (voucher.lines.length < 2) return `${name}: 차변과 대변을 한 줄씩 이상 입력해 주세요.`;
  if (voucher.lines.some((line) => !line.accountCode)) return `${name}: 계정과목을 선택해 주세요.`;
  if (voucher.lines.some((line) => line.debit + line.credit === 0)) return `${name}: 금액이 0원인 줄이 있습니다.`;
  const gap = sumOf(voucher.lines, 'debit') - sumOf(voucher.lines, 'credit');
  if (gap !== 0) return `${name}: 차변과 대변이 ${currency(Math.abs(gap))}원 차이 납니다.`;
  return undefined;
}

export function VoucherEntryPage() {
  const { data, insert, patch, put, remove, save } = useStore();
  const { notify, confirm } = useWorkspace();
  const [openId, setOpenId] = useState<number | null>(null);
  const [addedId, setAddedId] = useState<number>();
  const [addedLine, setAddedLine] = useState<number>();

  const rows = useMemo(() => voucherViews(data.vouchers), [data.vouchers]);
  const voucher = data.vouchers.find((row) => row.id === openId);

  function openVoucher(id: number) {
    if (id === openId) return;
    setOpenId(id);
    setAddedLine(undefined);
  }

  function add() {
    const blank = (id: number): VoucherLine => ({ id, accountCode: '', accountName: '', debit: 0, credit: 0, memo: '' });
    const id = insert('vouchers', { date: today(), kind: '대체', summary: '', status: '미전기', lines: [blank(1), blank(2)], isNew: true });
    setAddedId(id);
    openVoucher(id);
  }

  async function removeRows(targets: VoucherView[]) {
    if (targets.length === 0) return notify('삭제할 전표를 선택해 주세요.');
    if (!targets.every(isOpen)) return notify('전기된 전표는 전기취소한 뒤 삭제해 주세요.');
    if (targets.some((row) => row.expenditureId !== undefined)) return notify('지출결의에서 만들어진 전표는 삭제할 수 없습니다.');
    if (!await confirm(`선택한 전표 ${targets.length}건을 삭제할까요?`, '삭제')) return;
    remove('vouchers', targets.map((row) => row.id));
    notify(`${targets.length}건을 삭제했습니다.`);
  }

  function saveRows() {
    const problem = data.vouchers.filter(isOpen).map(problemOf).find(Boolean);
    if (problem) return notify(problem);
    notify(save('vouchers') ? '전표를 저장했습니다.' : '브라우저 저장소에 저장하지 못했습니다.');
  }

  /** 화면용 합계 열을 뺀 원래 전표를 찾아 상태를 바꿉니다. */
  function changeStatus(targets: VoucherView[], status: VoucherRow['status']) {
    const ids = new Set(targets.filter((row) => row.status !== status).map((row) => row.id));
    const originals = data.vouchers.filter((row) => ids.has(row.id));
    if (originals.length === 0) return notify(status === '전기' ? '전기할 미전기 전표를 선택해 주세요.' : '전기취소할 전표를 선택해 주세요.');
    const problem = status === '전기' ? originals.map(problemOf).find(Boolean) : undefined;
    if (problem) return notify(problem);
    originals.forEach((row) => put('vouchers', { ...row, status, isNew: undefined }));
    notify(status === '전기' ? `${originals.length}건을 전기했습니다. 원장에 반영됩니다.` : `${originals.length}건의 전기를 취소했습니다.`);
  }

  function changeLines(change: (lines: VoucherLine[]) => VoucherLine[]) {
    if (voucher) patch('vouchers', voucher.id, { lines: change(voucher.lines) });
  }

  const changeLine = (id: number, changes: Partial<VoucherLine>) =>
    changeLines((lines) => lines.map((line) => line.id === id ? { ...line, ...changes } : line));

  function addLine() {
    if (!voucher) return;
    if (!isOpen(voucher)) return notify('전기된 전표는 고칠 수 없습니다.');
    const id = voucher.lines.reduce((max, line) => Math.max(max, line.id), 0) + 1;
    changeLines((lines) => [...lines, { id, accountCode: '', accountName: '', debit: 0, credit: 0, memo: '' }]);
    setAddedLine(id);
  }

  function removeLines(targets: VoucherLine[]) {
    if (!voucher || targets.length === 0) return notify('삭제할 줄을 선택해 주세요.');
    if (!isOpen(voucher)) return notify('전기된 전표는 고칠 수 없습니다.');
    changeLines((lines) => lines.filter((line) => !targets.some(({ id }) => id === line.id)));
  }

  const columns: GridColumn<VoucherView>[] = [
    { key: 'id', label: '전표번호', width: 70, align: 'center' },
    { key: 'status', label: '전기상태', width: 70, align: 'center', render: renderStatus },
    { key: 'date', label: '전표일자', required: true, width: 120, align: 'center', edit: { type: 'date' } },
    { key: 'kind', label: '전표구분', width: 80, align: 'center', edit: { type: 'select', options: voucherKinds } },
    { key: 'summary', label: '적요', required: true, width: 380, edit: { type: 'text' } },
    { key: 'source', label: '발생', width: 100, align: 'center' },
    amountColumn('debit', '차변합계', 120),
    amountColumn('credit', '대변합계', 120),
  ];
  const lineColumns: GridColumn<VoucherLine>[] = [
    { key: 'id', label: '순번', width: 50, align: 'center' },
    { key: 'accountCode', label: '계정과목', required: true, width: 70, align: 'center', span: 2 },
    { key: 'accountName', label: '계정명', width: 210, lookup: ledgerLookup, onLookup: (row, { code, name }) => changeLine(row.id, { accountCode: code, accountName: name }) },
    { ...amountColumn<VoucherLine>('debit', '차변', 130), edit: { type: 'number' } },
    { ...amountColumn<VoucherLine>('credit', '대변', 130), edit: { type: 'number' } },
    { key: 'memo', label: '비고', width: 300, edit: { type: 'text' } },
  ];
  const actions: GridAction<VoucherView>[] = [
    { label: '추가', icon: <CirclePlus />, tone: 'green', onClick: add },
    { label: '삭제', icon: <CircleX />, tone: 'red', onClick: removeRows },
    { label: '저장', icon: <CircleCheck />, tone: 'green', onClick: saveRows },
    { label: '전기', icon: <ArrowRightLeft />, tone: 'green', onClick: (targets) => changeStatus(targets, '전기') },
    { label: '전기취소', icon: <Undo2 />, tone: 'red', onClick: (targets) => changeStatus(targets, '미전기') },
  ];

  return (
    <div className="grid-stack">
      <ErpDataGrid
        checkable rowKey="id" rows={rows} columns={columns} filters={voucherFilters} actions={actions} height={300} resizable exportName="전표"
        selectedKey={addedId} isNew={(row) => row.isNew === true} isEditable={isOpen} onEdit={(row, { date, kind, summary }) => patch('vouchers', row.id, {
          date: date ?? row.date, kind: kind ?? row.kind, summary: summary ?? row.summary,
        })}
        onRowClick={(row) => openVoucher(row.id)} onSearch={() => setOpenId(null)}
      />
      {voucher ? (
        <div className="detail-panel" key={voucher.id}>
          <ErpDataGrid
            headerTone="blue" rowIndicator checkable rowKey="id" rows={voucher.lines} columns={lineColumns}
            title="분개" description={problemOf(voucher) ?? `전표 ${voucher.id}번 · 차변과 대변이 일치합니다.`} selectedKey={addedLine}
            isEditable={() => isOpen(voucher)}
            onEdit={(row, changes) => changeLine(row.id, {
              ...changes,
              // 한 줄에는 차변과 대변 중 하나만 둡니다.
              ...(changes.debit ? { credit: 0 } : {}),
              ...(changes.credit ? { debit: 0 } : {}),
            })}
            actions={[
              { label: '행추가', icon: <CirclePlus />, tone: 'green', onClick: addLine },
              { label: '행삭제', icon: <CircleX />, tone: 'red', onClick: removeLines },
              { label: '접기', icon: <ChevronUp />, onClick: () => setOpenId(null) },
            ]}
            emptyMessage="행추가를 눌러 분개를 입력해 주세요."
          />
        </div>
      ) : <p className="detail-hint">전표를 누르면 분개가 아래에 펼쳐집니다.</p>}
    </div>
  );
}

const voucherColumns: GridColumn<VoucherView>[] = [
  { key: 'id', label: '전표번호', width: 70, align: 'center' },
  { key: 'date', label: '전표일자', width: 90, align: 'center' },
  { key: 'kind', label: '전표구분', width: 70, align: 'center' },
  { key: 'status', label: '전기상태', width: 70, align: 'center', render: renderStatus },
  { key: 'summary', label: '적요', width: 380 },
  { key: 'source', label: '발생', width: 100, align: 'center' },
  amountColumn('debit', '차변합계', 120),
  amountColumn('credit', '대변합계', 120),
];

/** 종이 전표 모양으로 한 건을 보여줍니다. */
function VoucherSlip({ voucher, data }: { voucher: VoucherRow; data: Data }) {
  const expenditure = data.expenditures.find((row) => row.id === voucher.expenditureId);
  const approval = expenditure && data.documents.find((row) => row.category === '지출결의' && row.refId === expenditure.id && row.status === '승인');
  return (
    <article className="detail-panel voucher-slip">
      <header>
        <h2>{voucher.kind}전표</h2>
        {approval && (
          <table className="voucher-slip__approval">
            <tbody>
              <tr><th scope="col">기안</th><th scope="col">승인</th></tr>
              <tr><td>{approval.drafter}<small>{approval.date}</small></td><td>{approval.approver}<small>{approval.decidedDate}</small></td></tr>
            </tbody>
          </table>
        )}
      </header>
      <dl className="document-meta">
        <div><dt>전표번호</dt><dd>{voucher.id}</dd></div>
        <div><dt>전표일자</dt><dd>{voucher.date}</dd></div>
        <div><dt>전기상태</dt><dd><StatusBadge value={voucher.status} /></dd></div>
        {expenditure && <div><dt>거래처</dt><dd>{expenditure.payee}</dd></div>}
        {expenditure && <div><dt>지급방법</dt><dd>{expenditure.method}</dd></div>}
        {expenditure && <div><dt>담당자</dt><dd>{expenditure.owner}</dd></div>}
      </dl>
      <p className="voucher-slip__summary"><strong>적요</strong>{voucher.summary}</p>
      <table className="voucher-slip__lines">
        <thead><tr><th scope="col">계정코드</th><th scope="col">계정과목</th><th scope="col">비고</th><th scope="col">차변</th><th scope="col">대변</th></tr></thead>
        <tbody>
          {voucher.lines.map((line) => (
            <tr key={line.id}>
              <td>{line.accountCode}</td><td>{line.accountName}</td><td>{line.memo}</td>
              <td>{line.debit ? currency(line.debit) : ''}</td><td>{line.credit ? currency(line.credit) : ''}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><th scope="row" colSpan={3}>합계</th><td>{currency(sumOf(voucher.lines, 'debit'))}</td><td>{currency(sumOf(voucher.lines, 'credit'))}</td></tr></tfoot>
      </table>
    </article>
  );
}

export function VoucherListPage() {
  const { data } = useStore();
  const { notify } = useWorkspace();
  const rows = useMemo(() => voucherViews(data.vouchers), [data.vouchers]);
  // 화면을 열자마자 전표가 보이도록 기본 조회연도의 첫 전표를 펼쳐 둡니다.
  const [firstId] = useState(() => rows.find((row) => row.year === '2025')?.id);
  const [openId, setOpenId] = useState<number | null>(firstId ?? null);
  const voucher = data.vouchers.find((row) => row.id === openId);

  return (
    <div className="grid-stack">
      <ErpDataGrid
        headerTone="blue" rowIndicator rowKey="id" rows={rows} columns={voucherColumns} filters={voucherFilters} height={300} resizable exportName="전표 조회"
        selectedKey={firstId} onRowClick={(row) => setOpenId(row.id)} onSearch={() => setOpenId(null)}
        actions={[{ label: '전표 인쇄', icon: <Printer />, onClick: () => voucher ? window.print() : notify('인쇄할 전표를 선택해 주세요.') }]}
      />
      {voucher ? <VoucherSlip key={voucher.id} voucher={voucher} data={data} /> : <p className="detail-hint">전표를 누르면 전표 내용이 아래에 펼쳐집니다.</p>}
    </div>
  );
}

const summaryFilters: GridFilter<LedgerSummary>[] = [
  yearFilter('2025'),
  { name: 'accountName', label: '계정과목', type: 'lookup', lookup: ledgerLookup },
  { name: 'kind', label: '계정구분', type: 'select', options: ['자산', '부채', '수익', '비용'].map((value) => ({ label: value, value })) },
];
const summaryColumns: GridColumn<LedgerSummary>[] = [
  { key: 'year', label: '회계연도', width: 70, align: 'center' },
  { key: 'kind', label: '계정구분', width: 70, align: 'center' },
  { key: 'accountCode', label: '계정과목', width: 70, align: 'center', span: 2 },
  { key: 'accountName', label: '계정명', width: 260 },
  // 계정마다 잔액 방향이 달라 이월액과 잔액은 합계를 내지 않습니다.
  { key: 'opening', label: '전기이월', width: 130, align: 'right', render: money },
  amountColumn('debit', '차변', 130),
  amountColumn('credit', '대변', 130),
  { key: 'closing', label: '잔액', width: 130, align: 'right', render: money },
];
type MonthlyLedger = { month: string; debit: number; credit: number };
const monthlyColumns: GridColumn<MonthlyLedger>[] = [
  { key: 'month', label: '월', width: 100, align: 'center' },
  amountColumn('debit', '차변', 160),
  amountColumn('credit', '대변', 160),
];

export function GeneralLedgerPage() {
  const { data } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = useMemo(() => ledgerSummaries(data), [data]);
  const open = rows.find((row) => row.id === openId);
  const monthly = useMemo((): MonthlyLedger[] => {
    if (!open) return [];
    const months = new Map<string, MonthlyLedger>();
    for (const line of ledgerLines(data)) {
      if (line.year !== open.year || line.accountCode !== open.accountCode) continue;
      const month = line.date.slice(0, 7);
      const before = months.get(month) ?? { month, debit: 0, credit: 0 };
      months.set(month, { month, debit: before.debit + line.debit, credit: before.credit + line.credit });
    }
    return [...months.values()];
  }, [data, open]);

  return (
    <div className="grid-stack">
      <ErpDataGrid
        rowKey="id" rows={rows} columns={summaryColumns} filters={summaryFilters} height={280} resizable exportName="총계정원장"
        onRowClick={(row) => setOpenId(row.id)} onSearch={() => setOpenId(null)} emptyMessage="전기된 전표가 없습니다."
      />
      {open ? (
        <div className="detail-panel" key={open.id}>
          <ErpDataGrid headerTone="blue" rowKey="month" rows={monthly} columns={monthlyColumns} title="월별 합계" description={`${open.year}년 · ${open.accountName}`} emptyMessage="이 해에 발생한 금액이 없습니다." />
        </div>
      ) : <p className="detail-hint">계정을 누르면 월별 합계가 아래에 펼쳐집니다.</p>}
    </div>
  );
}

const ledgerFilters: GridFilter<LedgerLine>[] = [
  { name: 'accountName', label: '계정과목', type: 'lookup', lookup: ledgerLookup, defaultValue: '보통예금' },
  yearFilter('2025'),
  { name: 'summary', label: '적요' },
  { name: 'date', label: '전표일자', type: 'date-range' },
];
const ledgerColumns: GridColumn<LedgerLine>[] = [
  { key: 'accountCode', label: '계정과목', width: 64, align: 'center', span: 2 },
  { key: 'accountName', label: '계정명', width: 170 },
  { key: 'date', label: '전표일자', width: 90, align: 'center' },
  { key: 'voucherId', label: '전표번호', width: 70, align: 'center' },
  { key: 'summary', label: '적요', width: 340 },
  amountColumn('debit', '차변', 120),
  amountColumn('credit', '대변', 120),
  { key: 'balance', label: '잔액', width: 130, align: 'right', render: money },
];

export function AccountLedgerPage() {
  const { data } = useStore();
  const rows = useMemo(() => ledgerLines(data), [data]);
  return <ErpDataGrid headerTone="blue" rowKey="id" rows={rows} columns={ledgerColumns} filters={ledgerFilters} height={480} resizable exportName="계정별원장" emptyMessage="전기된 전표가 없습니다." />;
}
