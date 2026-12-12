/** 품의와 지출결의의 결재 상태 */
export type ApprovalStatus = '작성중' | '결재중' | '승인' | '반려';

export type BudgetRow = {
  id: number;
  year: string;
  budgetType: string;
  budgetUnit: string;
  department: string;
  accountUnit: string;
  accountType: string;
  projectCode: string;
  projectName: string;
  expenseType: string;
  itemCode: string;
  itemName: string;
  accountCode: string;
  accountName: string;
  detailCode: string;
  detailName: string;
  entryDate: string;
  annualBudget: number;
  allocated: number;
  /** 추가했지만 아직 저장하지 않은 행 */
  isNew?: boolean;
};

export type IncomeDetail = { person: string; kind: string; amount: number; tax: number };

export type RequestRow = {
  id: number;
  /** 회계연도 안에서 매기는 품의번호 */
  requestNo: number;
  budgetId: number;
  draftNumber: string;
  incomeDetail: string;
  changed: string;
  type: string;
  name: string;
  date: string;
  amount: number;
  returned: number;
  owner: string;
  department: string;
  contract: string;
  contractType: string;
  note: string;
  status: ApprovalStatus;
  income?: IncomeDetail;
  isNew?: boolean;
};

export type ExpenditureRow = {
  id: number;
  requestId: number;
  date: string;
  payee: string;
  method: string;
  amount: number;
  owner: string;
  status: ApprovalStatus;
  note: string;
  isNew?: boolean;
};

export type DocumentRow = {
  id: number;
  category: '일반기안' | '품의' | '지출결의';
  title: string;
  drafter: string;
  team: string;
  approver: string;
  date: string;
  amount: number;
  content: string;
  status: '임시저장' | '결재중' | '승인' | '반려';
  opinion: string;
  decidedDate: string;
  /** 품의 또는 지출결의에서 올라온 문서면 그 행의 id */
  refId: number | null;
};

export type VoucherLine = {
  id: number;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  memo: string;
};

export type VoucherRow = {
  id: number;
  date: string;
  kind: string;
  summary: string;
  status: '미전기' | '전기';
  lines: VoucherLine[];
  /** 지출결의 승인으로 자동 생성된 전표면 그 지출결의의 id */
  expenditureId?: number;
  isNew?: boolean;
};

export type Data = {
  budgets: BudgetRow[];
  requests: RequestRow[];
  expenditures: ExpenditureRow[];
  documents: DocumentRow[];
  vouchers: VoucherRow[];
};

export type Table = keyof Data;
