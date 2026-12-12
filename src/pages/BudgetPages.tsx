import { useMemo, useState } from 'react';
import { ChevronUp, CircleCheck, CirclePlus, CircleX } from 'lucide-react';
import { ErpDataGrid, type GridAction, type GridColumn } from '../components/ErpDataGrid';
import {
  accountLookup, accountTypeLookup, accountUnitLookup, budgetTypes, budgetUnitLookup, departmentLookup, detailLookup,
  expenseTypes, itemLookup, nameOf, projectLookup, years,
} from '../data/lookups';
import { budgetViews, requestViews, type BudgetView, type RequestView } from '../data/selectors';
import type { ExpenditureRow } from '../data/types';
import { missingField, today } from '../format';
import { useStore } from '../store';
import { useWorkspace } from '../workspace';
import { amountColumn, budgetBaseColumns, budgetFilters, renderRate } from './shared';

export function BudgetEntryPage() {
  const { data, insert, patch, remove, save } = useStore();
  const { notify, confirm } = useWorkspace();
  const [addedId, setAddedId] = useState<number>();
  const rows = useMemo(() => budgetViews(data), [data]);
  const filters = useMemo(() => budgetFilters('2025'), []);

  function add() {
    setAddedId(insert('budgets', {
      year: '2025', budgetType: '당해예산', budgetUnit: '', department: '', accountUnit: '회계단위명', accountType: '일반회계',
      projectCode: '', projectName: '', expenseType: '자본', itemCode: '', itemName: '', accountCode: '', accountName: '',
      detailCode: '', detailName: '', entryDate: today(), annualBudget: 0, allocated: 0, isNew: true,
    }));
    notify('맨 위에 새 행을 추가했습니다. 내용을 채운 뒤 저장해 주세요.');
  }

  async function removeRows(targets: BudgetView[]) {
    if (targets.length === 0) return notify('삭제할 행을 선택해 주세요.');
    if (targets.some((row) => data.requests.some((request) => request.budgetId === row.id))) return notify('품의가 등록된 예산은 삭제할 수 없습니다.');
    if (!await confirm(`선택한 예산 ${targets.length}건을 삭제할까요?`, '삭제')) return;
    remove('budgets', targets.map((row) => row.id));
    notify(`${targets.length}건을 삭제했습니다.`);
  }

  function saveRows() {
    for (const row of rows) {
      const missing = missingField(row, [['budgetUnit', '예산단위'], ['department', '예산부서'], ['projectName', '세부사업'], ['itemName', '세항'], ['detailName', '세목'], ['entryDate', '등록일자']]);
      if (missing) return notify(`${row.department || '새 예산'} 행의 ${missing} 항목을 입력해 주세요.`);
      if (row.annualBudget < row.requested) return notify(`${row.department} ${row.detailName}: 예산현액이 품의요구액보다 적습니다.`);
    }
    notify(save('budgets') ? '예산을 저장했습니다.' : '브라우저 저장소에 저장하지 못했습니다.');
  }

  const columns: GridColumn<BudgetView>[] = [
    { key: 'year', label: '회계연도', width: 64, align: 'center', edit: { type: 'select', options: years } },
    { key: 'budgetType', label: '예산구분', width: 78, align: 'center', edit: { type: 'select', options: budgetTypes } },
    { key: 'budgetUnit', label: '예산단위', required: true, width: 110, lookup: budgetUnitLookup, onLookup: (row, { name }) => patch('budgets', row.id, { budgetUnit: name }) },
    { key: 'department', label: '예산부서', required: true, width: 100, lookup: departmentLookup, onLookup: (row, { name }) => patch('budgets', row.id, { department: name }) },
    { key: 'projectCode', label: '세부사업', required: true, width: 93, align: 'center', span: 2 },
    { key: 'projectName', label: '세부사업명', width: 190, lookup: projectLookup, onLookup: (row, { code, name }) => patch('budgets', row.id, { projectCode: code, projectName: name }) },
    { key: 'expenseType', label: '비용/자본구분', width: 93, align: 'center', edit: { type: 'select', options: expenseTypes } },
    { key: 'itemCode', label: '세항', required: true, width: 46, align: 'center', span: 2 },
    { key: 'itemName', label: '세항명', width: 110, lookup: itemLookup, onLookup: (row, { code, name }) => patch('budgets', row.id, { itemCode: code, itemName: name }) },
    { key: 'accountCode', label: '목', width: 50, align: 'center', span: 2 },
    { key: 'accountName', label: '목명', width: 120 },
    { key: 'detailCode', label: '세목', required: true, width: 56, align: 'center', span: 2 },
    {
      // 세목을 고르면 목도 함께 정해집니다.
      key: 'detailName', label: '세목명', width: 120, lookup: detailLookup, onLookup: (row, { code, name }) => patch('budgets', row.id, {
        detailCode: code, detailName: name, accountCode: code.slice(0, 5), accountName: nameOf(accountLookup, code.slice(0, 5)),
      }),
    },
    { ...amountColumn<BudgetView>('annualBudget', '예산현액', 100), edit: { type: 'number' } },
    { ...amountColumn<BudgetView>('allocated', '배정액', 100), edit: { type: 'number' } },
    amountColumn('requested', '품의요구액', 100),
    { key: 'accountUnit', label: '회계단위', width: 130, lookup: accountUnitLookup, onLookup: (row, { name }) => patch('budgets', row.id, { accountUnit: name }) },
    { key: 'accountType', label: '회계구분', width: 80, lookup: accountTypeLookup, onLookup: (row, { name }) => patch('budgets', row.id, { accountType: name }) },
    { key: 'entryDate', label: '등록일자', width: 112, align: 'center', edit: { type: 'date' } },
  ];

  const actions: GridAction<BudgetView>[] = [
    { label: '추가', icon: <CirclePlus />, tone: 'green', onClick: add },
    { label: '삭제', icon: <CircleX />, tone: 'red', onClick: removeRows },
    { label: '저장', icon: <CircleCheck />, tone: 'green', onClick: saveRows },
  ];

  return (
    <ErpDataGrid
      headerTone="blue" checkable rowKey="id" rows={rows} columns={columns} filters={filters} actions={actions}
      height={440} resizable exportName="예산 등록" selectedKey={addedId} isNew={(row) => row.isNew === true}
      onEdit={(row, changes) => patch('budgets', row.id, changes)}
    />
  );
}

export function BudgetListPage() {
  const { data } = useStore();
  const rows = useMemo(() => budgetViews(data), [data]);
  const filters = useMemo(() => budgetFilters('2025'), []);
  const columns: GridColumn<BudgetView>[] = [
    { key: 'year', label: '회계연도', width: 60, align: 'center' },
    ...budgetBaseColumns,
    amountColumn('annualBudget', '예산현액'),
    amountColumn('allocated', '배정액(a)'),
    amountColumn('requested', '품의요구액'),
    amountColumn('executed', '집행액'),
    amountColumn('balance', '예산잔액'),
  ];
  return <ErpDataGrid headerTone="blue" rowKey="id" rows={rows} columns={columns} filters={filters} height={460} resizable exportName="예산 조회" />;
}

type ExecutionDetail = ExpenditureRow & { requestNo: number; requestName: string };

export function BudgetExecutionPage() {
  const { data } = useStore();
  const [openId, setOpenId] = useState<number | null>(null);
  const rows = useMemo(() => budgetViews(data), [data]);
  const filters = useMemo(() => budgetFilters('2025'), []);
  const open = rows.find((row) => row.id === openId);

  const details = useMemo((): ExecutionDetail[] => {
    const requests = new Map(data.requests.filter((row) => row.budgetId === openId).map((row) => [row.id, row]));
    return data.expenditures.flatMap((row) => {
      const request = requests.get(row.requestId);
      return request && row.status === '승인' ? [{ ...row, requestNo: request.requestNo, requestName: request.name }] : [];
    });
  }, [data, openId]);

  const columns: GridColumn<BudgetView>[] = [
    ...budgetBaseColumns,
    amountColumn('annualBudget', '예산현액'),
    amountColumn('executed', '집행액'),
    amountColumn('balance', '예산잔액'),
    { key: 'rate', label: '집행률', width: 150, render: renderRate },
  ];
  const detailColumns: GridColumn<ExecutionDetail>[] = [
    { key: 'date', label: '지출일', width: 90, align: 'center' },
    { key: 'requestNo', label: '품의번호', width: 70, align: 'center' },
    { key: 'requestName', label: '품의명', width: 280 },
    { key: 'payee', label: '거래처', width: 180 },
    { key: 'method', label: '지급방법', width: 90, align: 'center' },
    { key: 'owner', label: '담당자', width: 90, align: 'center' },
    amountColumn('amount', '지출액', 110),
  ];

  return (
    <div className="grid-stack">
      <ErpDataGrid
        rowKey="id" rows={rows} columns={columns} filters={filters} height={300} resizable exportName="예산 집행 현황"
        onRowClick={(row) => setOpenId(row.id)} onSearch={() => setOpenId(null)}
      />
      {open ? (
        <div className="detail-panel" key={open.id}>
          <ErpDataGrid
            headerTone="blue" rowKey="id" rows={details} columns={detailColumns} title="집행 내역"
            description={`${open.department} · ${open.accountName} · ${open.detailName} (${details.length}건)`}
            actions={[{ label: '접기', icon: <ChevronUp />, onClick: () => setOpenId(null) }]}
            emptyMessage="승인된 지출 내역이 없습니다."
          />
        </div>
      ) : <p className="detail-hint">예산 항목을 누르면 집행 내역이 아래에 펼쳐집니다.</p>}
    </div>
  );
}

/** 승인된 품의 중 아직 다 집행하지 않은 건 */
export function UnexecutedRequestPage() {
  const { data } = useStore();
  const { openPage } = useWorkspace();
  const rows = useMemo(() => requestViews(data)
    .filter((row) => row.status === '승인' && row.remaining > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.requestNo - b.requestNo), [data]);

  // 예산 화면과 검색 항목이 같고, 예산부서만 다른 열을 봅니다.
  const filters = useMemo(() => [
    ...budgetFilters('2025').filter(({ name }) => name !== 'expenseType' && name !== 'entryDate').map((filter) => ({
      ...filter,
      name: (filter.name === 'department' ? 'budgetDepartment' : filter.name) as keyof RequestView & string,
      getValue: undefined,
      match: undefined,
    })),
    { name: 'type' as const, label: '품의유형', group: '품의', type: 'select' as const, options: [...new Set(data.requests.map((row) => row.type))].map((value) => ({ label: value, value })) },
    { name: 'requestNo' as const, label: '품의번호', group: '품의', },
    { name: 'owner' as const, label: '담당자', group: '품의', },
    { name: 'date' as const, label: '품의일자', group: '품의', type: 'date-range' as const },
  ], [data.requests]);

  const columns: GridColumn<RequestView>[] = [
    { key: 'date', label: '품의일', width: 84, align: 'center' },
    { key: 'type', label: '품의유형', width: 94, align: 'center' },
    { key: 'name', label: '품의명', width: 260 },
    { key: 'requestNo', label: '품의번호', width: 64, align: 'center' },
    { key: 'budgetUnit', label: '예산단위', width: 112 },
    { key: 'budgetDepartment', label: '예산부서', width: 100 },
    { key: 'accountUnit', label: '회계단위', width: 140 },
    { key: 'accountType', label: '회계구분', width: 80 },
    { key: 'projectName', label: '세부사업', width: 190 },
    { key: 'accountName', label: '목', width: 110 },
    { key: 'detailName', label: '세목', width: 110 },
    { key: 'owner', label: '담당자', width: 70, align: 'center' },
    amountColumn('amount', '품의액', 100),
    amountColumn('executed', '집행액', 100),
    amountColumn('remaining', '미집행액', 100),
  ];

  return (
    <ErpDataGrid
      headerTone="blue" rowIndicator rowKey="id" rows={rows} columns={columns} filters={filters} height={460} resizable
      exportName="품의 미집행 현황" actions={[{ label: '지출결의 등록', icon: <CirclePlus />, tone: 'green', onClick: () => openPage('지출결의 등록') }]}
      emptyMessage="미집행 품의가 없습니다."
    />
  );
}
