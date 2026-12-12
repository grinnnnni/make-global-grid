import { useMemo, useState, type FormEvent } from 'react';
import { ChevronUp, CircleCheck, CirclePlus, CircleX, ReceiptText, Undo2 } from 'lucide-react';
import { ErpDataGrid, type GridAction, type GridColumn } from '../components/ErpDataGrid';
import { ownerLookup, requestTypes, teamLookup } from '../data/lookups';
import { budgetViews, type BudgetView } from '../data/selectors';
import type { RequestRow } from '../data/types';
import { currency, missingField, money, today } from '../format';
import { useStore } from '../store';
import { currentUser, Modal, useWorkspace } from '../workspace';
import { amountColumn, budgetBaseColumns, budgetFilters, renderStatus } from './shared';

const isOpen = (row: RequestRow) => row.status === '작성중' || row.status === '반려';

export function RequestPage() {
  const { data, insert, patch, remove, save, submitRequest, withdraw } = useStore();
  const { notify, confirm } = useWorkspace();
  const [openId, setOpenId] = useState<number | null>(null);
  const [addedId, setAddedId] = useState<number>();
  const [incomeId, setIncomeId] = useState<number | null>(null);

  const budgets = useMemo(() => budgetViews(data), [data]);
  const filters = useMemo(() => budgetFilters('2024'), []);
  const budget = budgets.find((row) => row.id === openId);
  const details = useMemo(() => data.requests.filter((row) => row.budgetId === openId), [data.requests, openId]);
  const incomeRow = data.requests.find((row) => row.id === incomeId);

  function openBudget(row: BudgetView) {
    if (row.id === openId) return;
    setOpenId(row.id);
    setAddedId(undefined);
  }

  /** 저장하거나 올리면 안 되는 이유를 돌려줍니다. */
  function problemOf(row: RequestRow): string | undefined {
    const missing = missingField(row, [['type', '품의유형'], ['name', '품의명'], ['date', '품의일'], ['owner', '담당자'], ['department', '지출부서']]);
    if (missing) return `품의번호 ${row.requestNo}: ${missing} 항목을 입력해 주세요.`;
    const parent = budgets.find(({ id }) => id === row.budgetId);
    if (isOpen(row) && parent && parent.requested > parent.annualBudget) {
      return `${parent.department} ${parent.detailName}: 품의액 합계가 예산현액보다 ${currency(parent.requested - parent.annualBudget)}원 많습니다.`;
    }
    return undefined;
  }

  function add() {
    if (!budget) return;
    const years = new Map(data.budgets.map((row) => [row.id, row.year]));
    const lastNo = data.requests.filter((row) => years.get(row.budgetId) === budget.year).reduce((max, row) => Math.max(max, row.requestNo), 0);
    setAddedId(insert('requests', {
      requestNo: lastNo + 1, budgetId: budget.id, draftNumber: '', incomeDetail: 'N', changed: 'N', type: '일반', name: '', date: today(),
      amount: 0, returned: 0, owner: currentUser.name, department: currentUser.team, contract: 'N', contractType: '', note: '', status: '작성중', isNew: true,
    }));
  }

  async function removeRows(targets: RequestRow[]) {
    if (targets.length === 0) return notify('삭제할 품의를 선택해 주세요.');
    if (!targets.every(isOpen)) return notify('결재 중이거나 승인된 품의는 삭제할 수 없습니다.');
    if (!await confirm(`선택한 품의 ${targets.length}건을 삭제할까요?`, '삭제')) return;
    remove('requests', targets.map((row) => row.id));
    notify(`${targets.length}건을 삭제했습니다.`);
  }

  function saveRows() {
    const problem = data.requests.map(problemOf).find(Boolean);
    if (problem) return notify(problem);
    notify(save('requests') ? '품의를 저장했습니다.' : '브라우저 저장소에 저장하지 못했습니다.');
  }

  async function submit(targets: RequestRow[]) {
    if (targets.length === 0) return notify('승인을 요청할 품의를 선택해 주세요.');
    if (!targets.every(isOpen)) return notify('작성중이거나 반려된 품의만 승인을 요청할 수 있습니다.');
    const problem = targets.map(problemOf).find(Boolean);
    if (problem) return notify(problem);
    if (!await confirm(`선택한 품의 ${targets.length}건의 승인을 요청할까요?`, '승인요청')) return;
    targets.forEach(submitRequest);
    notify('승인을 요청했습니다. 결재 대기함에서 처리할 수 있습니다.');
  }

  function recall(targets: RequestRow[]) {
    const pending = targets.filter((row) => row.status === '결재중');
    if (pending.length === 0) return notify('결재 중인 품의를 선택해 주세요.');
    pending.forEach((row) => withdraw('품의', row.id));
    notify(`${pending.length}건을 회수했습니다.`);
  }

  function openIncome([row]: RequestRow[]) {
    if (!row) return notify('소득명세를 등록할 품의를 선택해 주세요.');
    if (row.type !== '기타/사업소득') return notify('품의유형이 기타/사업소득인 품의만 소득명세를 등록할 수 있습니다.');
    if (!isOpen(row)) return notify('결재 중이거나 승인된 품의는 고칠 수 없습니다.');
    setIncomeId(row.id);
  }

  const budgetColumns: GridColumn<BudgetView>[] = [
    ...budgetBaseColumns, amountColumn('annualBudget', '예산현액'), amountColumn('allocated', '배정액(a)'), amountColumn('requested', '품의요구액'),
  ];

  const requestColumns: GridColumn<RequestRow>[] = [
    { key: 'requestNo', label: '품의번호', width: 56, align: 'center' },
    { key: 'draftNumber', label: '기안번호', width: 56, align: 'center', edit: { type: 'text' } },
    { key: 'status', label: '결재상태', width: 60, align: 'center', render: renderStatus },
    { key: 'incomeDetail', label: '소득명세여부', width: 74, align: 'center' },
    { key: 'changed', label: '증감여부', width: 56, align: 'center', edit: { type: 'select', options: ['N', 'Y'] } },
    { key: 'type', label: '품의유형', required: true, width: 100, align: 'center', edit: { type: 'select', options: requestTypes } },
    { key: 'name', label: '품의명', required: true, width: 231, edit: { type: 'text' } },
    { key: 'date', label: '품의일', required: true, width: 112, align: 'center', edit: { type: 'date' } },
    { key: 'amount', label: '품의액', required: true, width: 93, align: 'right', render: money, edit: { type: 'number' } },
    { key: 'returned', label: '품의반납액', width: 80, align: 'right', render: money },
    { key: 'owner', label: '담당자', required: true, width: 70, align: 'center', lookup: ownerLookup, onLookup: (row, { name }) => patch('requests', row.id, { owner: name }) },
    { key: 'department', label: '지출부서', required: true, width: 86, align: 'center', lookup: teamLookup, onLookup: (row, { name }) => patch('requests', row.id, { department: name }) },
    { key: 'contract', label: '계약유무', width: 56, align: 'center', edit: { type: 'select', options: ['N', 'Y'] } },
    { key: 'contractType', label: '계약구분', width: 80, align: 'center', edit: { type: 'select', options: ['', '수의계약', '일반경쟁', '제한경쟁'] } },
    { key: 'note', label: '비고', width: 220, edit: { type: 'text' } },
  ];

  const requestActions: GridAction<RequestRow>[] = [
    { label: '추가', icon: <CirclePlus />, tone: 'green', onClick: add },
    { label: '삭제', icon: <CircleX />, tone: 'red', onClick: removeRows },
    { label: '저장', icon: <CircleCheck />, tone: 'green', onClick: saveRows },
    { label: '소득명세등록', icon: <ReceiptText />, tone: 'green', onClick: openIncome },
    { label: '승인요청', icon: <CircleCheck />, tone: 'red', onClick: submit },
    { label: '회수', icon: <Undo2 />, tone: 'red', onClick: recall },
    { label: '접기', icon: <ChevronUp />, onClick: () => setOpenId(null) },
  ];

  return (
    <div className="grid-stack">
      <ErpDataGrid
        rowKey="id" rows={budgets} columns={budgetColumns} filters={filters} height={292} resizable exportName="품의 등록 예산"
        onRowClick={openBudget} onSearch={() => setOpenId(null)}
      />
      {budget ? (
        <div className="detail-panel" key={budget.id}>
          <ErpDataGrid
            headerTone="blue" rowIndicator checkable rowKey="id" rows={details} columns={requestColumns} actions={requestActions}
            title="품의 상세" description={`${budget.department} · ${budget.accountName} · ${budget.detailName} (${details.length}건)`}
            exportName="품의 상세" selectedKey={addedId} isNew={(row) => row.isNew === true} isEditable={isOpen}
            onEdit={(row, changes) => patch('requests', row.id, changes)}
            emptyMessage="등록된 품의가 없습니다. 추가를 눌러 등록해 주세요."
          />
        </div>
      ) : <p className="detail-hint">예산 항목을 누르면 품의 상세가 아래에 펼쳐지고, 거기서 품의를 추가하거나 삭제할 수 있습니다.</p>}
      {incomeRow && (
        <IncomeDialog
          row={incomeRow}
          onClose={() => setIncomeId(null)}
          onSave={(income) => {
            patch('requests', incomeRow.id, { income, incomeDetail: 'Y', amount: income.amount });
            setIncomeId(null);
            notify('소득명세를 반영했습니다. 저장을 눌러 확정해 주세요.');
          }}
        />
      )}
    </div>
  );
}

type Income = NonNullable<RequestRow['income']>;

function IncomeDialog({ row, onClose, onSave }: { row: RequestRow; onClose: () => void; onSave: (income: Income) => void }) {
  const [income, setIncome] = useState<Income>(row.income ?? { person: '', kind: '기타소득', amount: row.amount, tax: 0 });
  const change = (changes: Partial<Income>) => setIncome((current) => ({ ...current, ...changes }));
  const digits = (value: string) => Number(value.replace(/[^0-9]/g, ''));

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave(income);
  }

  return (
    <Modal title="소득명세 등록" onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label><span>소득자명</span><input required value={income.person} onChange={(event) => change({ person: event.target.value })} /></label>
        <label><span>소득구분</span><select value={income.kind} onChange={(event) => change({ kind: event.target.value })}><option>기타소득</option><option>사업소득</option></select></label>
        <label><span>지급액</span><input inputMode="numeric" value={currency(income.amount)} onChange={(event) => change({ amount: digits(event.target.value) })} /></label>
        <label><span>원천징수세액</span><input inputMode="numeric" value={currency(income.tax)} onChange={(event) => change({ tax: digits(event.target.value) })} /></label>
        <p className="form-grid__result">실지급액 <strong>{currency(Math.max(0, income.amount - income.tax))}원</strong></p>
        <div className="form-actions"><button type="button" className="button" onClick={onClose}>취소</button><button type="submit" className="button button--primary" disabled={income.tax > income.amount}>반영</button></div>
      </form>
    </Modal>
  );
}
