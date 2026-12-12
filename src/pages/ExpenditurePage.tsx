import { useMemo, useState } from 'react';
import { ChevronUp, CircleCheck, CirclePlus, CircleX, Undo2 } from 'lucide-react';
import { ErpDataGrid, type GridAction, type GridColumn, type GridFilter } from '../components/ErpDataGrid';
import { departmentLookup, ownerLookup, paymentMethods, projectLookup, requestTypeOptions } from '../data/lookups';
import { requestViews, type RequestView } from '../data/selectors';
import type { ExpenditureRow } from '../data/types';
import { currency, missingField, today } from '../format';
import { useStore } from '../store';
import { currentUser, useWorkspace } from '../workspace';
import { amountColumn, renderStatus, requestInfoColumns, yearFilter } from './shared';

const isOpen = (row: ExpenditureRow) => row.status === '작성중' || row.status === '반려';

const filters: GridFilter<RequestView>[] = [
  yearFilter('2025', '예산'),
  { name: 'type', label: '품의유형', group: '품의', type: 'select', options: requestTypeOptions },
  { name: 'budgetDepartment', label: '예산부서', group: '예산', type: 'lookup', lookup: departmentLookup },
  { name: 'projectName', label: '세부사업', group: '예산', type: 'lookup', lookup: projectLookup },
  { name: 'owner', label: '담당자', group: '품의', type: 'lookup', lookup: ownerLookup },
  { name: 'requestNo', label: '품의번호', group: '품의', },
  { name: 'name', label: '품의명', group: '품의', },
  { name: 'date', label: '품의일자', group: '품의', type: 'date-range' },
];

const requestColumns: GridColumn<RequestView>[] = [
  ...requestInfoColumns,
  { key: 'budgetDepartment', label: '예산부서', width: 100, align: 'center' },
  { key: 'projectName', label: '세부사업', width: 200 },
  { key: 'detailName', label: '세목', width: 120 },
  { key: 'owner', label: '담당자', width: 70, align: 'center' },
  amountColumn('amount', '품의액', 100),
  amountColumn('executed', '집행액', 100),
  amountColumn('pending', '결의 진행액', 100),
  amountColumn('remaining', '미집행액', 100),
];

export function ExpenditurePage() {
  const { data, insert, patch, remove, save, submitExpenditure, withdraw } = useStore();
  const { notify, confirm } = useWorkspace();
  const [openId, setOpenId] = useState<number | null>(null);
  const [addedId, setAddedId] = useState<number>();

  const views = useMemo(() => requestViews(data).filter((row) => row.status === '승인' && row.amount > 0), [data]);
  const request = views.find((row) => row.id === openId);
  const details = useMemo(() => data.expenditures.filter((row) => row.requestId === openId), [data.expenditures, openId]);

  function problemOf(row: ExpenditureRow): string | undefined {
    const missing = missingField(row, [['date', '지출일'], ['payee', '거래처'], ['method', '지급방법'], ['owner', '담당자']]);
    const parent = views.find(({ id }) => id === row.requestId);
    const name = parent ? `품의번호 ${parent.requestNo}` : '지출결의';
    if (missing) return `${name}: ${missing} 항목을 입력해 주세요.`;
    if (row.amount <= 0) return `${name}: 지출액을 입력해 주세요.`;
    if (parent && isOpen(row)) {
      // 반려된 행은 진행액에서 빠져 있으므로 다시 올릴 때 더해서 봅니다.
      const planned = parent.executed + parent.pending + (row.status === '반려' ? row.amount : 0);
      if (planned > parent.amount) return `${name}: 지출액 합계가 품의액보다 ${currency(planned - parent.amount)}원 많습니다.`;
    }
    return undefined;
  }

  function add() {
    if (!request) return;
    setAddedId(insert('expenditures', {
      requestId: request.id, date: today(), payee: '', method: '계좌이체', amount: Math.max(0, request.remaining - request.pending),
      owner: currentUser.name, status: '작성중', note: '', isNew: true,
    }));
  }

  async function removeRows(targets: ExpenditureRow[]) {
    if (targets.length === 0) return notify('삭제할 지출결의를 선택해 주세요.');
    if (!targets.every(isOpen)) return notify('결재 중이거나 승인된 지출결의는 삭제할 수 없습니다.');
    if (!await confirm(`선택한 지출결의 ${targets.length}건을 삭제할까요?`, '삭제')) return;
    remove('expenditures', targets.map((row) => row.id));
    notify(`${targets.length}건을 삭제했습니다.`);
  }

  function saveRows() {
    const problem = data.expenditures.filter((row) => row.status === '작성중').map(problemOf).find(Boolean);
    if (problem) return notify(problem);
    notify(save('expenditures') ? '지출결의를 저장했습니다.' : '브라우저 저장소에 저장하지 못했습니다.');
  }

  async function submit(targets: ExpenditureRow[]) {
    if (targets.length === 0) return notify('승인을 요청할 지출결의를 선택해 주세요.');
    if (!targets.every(isOpen)) return notify('작성중이거나 반려된 지출결의만 승인을 요청할 수 있습니다.');
    const problem = targets.map(problemOf).find(Boolean);
    if (problem) return notify(problem);
    if (!await confirm(`선택한 지출결의 ${targets.length}건의 승인을 요청할까요?`, '승인요청')) return;
    targets.forEach(submitExpenditure);
    notify('승인을 요청했습니다. 승인되면 전표가 자동으로 만들어집니다.');
  }

  function recall(targets: ExpenditureRow[]) {
    const pending = targets.filter((row) => row.status === '결재중');
    if (pending.length === 0) return notify('결재 중인 지출결의를 선택해 주세요.');
    pending.forEach((row) => withdraw('지출결의', row.id));
    notify(`${pending.length}건을 회수했습니다.`);
  }

  const columns: GridColumn<ExpenditureRow>[] = [
    { key: 'id', label: '결의번호', width: 64, align: 'center' },
    { key: 'status', label: '결재상태', width: 64, align: 'center', render: renderStatus },
    { key: 'date', label: '지출일', required: true, width: 116, align: 'center', edit: { type: 'date' } },
    { key: 'payee', label: '거래처', required: true, width: 200, edit: { type: 'text' } },
    { key: 'method', label: '지급방법', required: true, width: 100, align: 'center', edit: { type: 'select', options: paymentMethods } },
    { ...amountColumn<ExpenditureRow>('amount', '지출액', 110), required: true, edit: { type: 'number' } },
    { key: 'owner', label: '담당자', required: true, width: 80, align: 'center', lookup: ownerLookup, onLookup: (row, { name }) => patch('expenditures', row.id, { owner: name }) },
    { key: 'note', label: '비고', width: 240, edit: { type: 'text' } },
  ];

  const actions: GridAction<ExpenditureRow>[] = [
    { label: '추가', icon: <CirclePlus />, tone: 'green', onClick: add },
    { label: '삭제', icon: <CircleX />, tone: 'red', onClick: removeRows },
    { label: '저장', icon: <CircleCheck />, tone: 'green', onClick: saveRows },
    { label: '승인요청', icon: <CircleCheck />, tone: 'red', onClick: submit },
    { label: '회수', icon: <Undo2 />, tone: 'red', onClick: recall },
    { label: '접기', icon: <ChevronUp />, onClick: () => setOpenId(null) },
  ];

  return (
    <div className="grid-stack">
      <ErpDataGrid
        rowKey="id" rows={views} columns={requestColumns} filters={filters} height={292} resizable exportName="지출결의 대상 품의"
        onRowClick={(row) => { if (row.id !== openId) { setOpenId(row.id); setAddedId(undefined); } }} onSearch={() => setOpenId(null)}
        emptyMessage="승인된 품의가 없습니다."
      />
      {request ? (
        <div className="detail-panel" key={request.id}>
          <ErpDataGrid
            headerTone="blue" rowIndicator checkable rowKey="id" rows={details} columns={columns} actions={actions}
            title="지출결의" description={`${request.name} · 미집행액 ${currency(request.remaining)}원`} exportName="지출결의"
            selectedKey={addedId} isNew={(row) => row.isNew === true} isEditable={isOpen}
            onEdit={(row, changes) => patch('expenditures', row.id, changes)}
            emptyMessage="등록된 지출결의가 없습니다. 추가를 눌러 등록해 주세요."
          />
        </div>
      ) : <p className="detail-hint">승인된 품의를 누르면 지출결의가 아래에 펼쳐집니다.</p>}
    </div>
  );
}
