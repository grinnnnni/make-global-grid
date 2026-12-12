import { ledgerAccounts } from './lookups';
import type { BudgetRow, Data, RequestRow } from './types';

const sum = <T,>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);

function groupSum<T>(rows: T[], key: (row: T) => number, pick: (row: T) => number): Map<number, number> {
  const totals = new Map<number, number>();
  for (const row of rows) totals.set(key(row), (totals.get(key(row)) ?? 0) + pick(row));
  return totals;
}

export type BudgetView = BudgetRow & { requested: number; executed: number; balance: number; rate: number };

const rateOf = (executed: number, budget: number) => budget > 0 ? executed / budget : 0;

/** 예산 + 품의요구액(반려 제외) + 집행액(승인된 지출결의) */
export function budgetViews(data: Data): BudgetView[] {
  const requested = groupSum(data.requests.filter((row) => row.status !== '반려'), (row) => row.budgetId, (row) => row.amount);
  const budgetOf = new Map(data.requests.map((row) => [row.id, row.budgetId]));
  const executed = groupSum(data.expenditures.filter((row) => row.status === '승인'), (row) => budgetOf.get(row.requestId) ?? -1, (row) => row.amount);
  return data.budgets.map((row) => {
    const spent = executed.get(row.id) ?? 0;
    return { ...row, requested: requested.get(row.id) ?? 0, executed: spent, balance: row.annualBudget - spent, rate: rateOf(spent, row.annualBudget) };
  });
}

export type RequestView = RequestRow & Pick<BudgetRow,
  'year' | 'budgetType' | 'budgetUnit' | 'accountUnit' | 'accountType' | 'projectName' | 'accountName' | 'detailName'> & {
  budgetDepartment: string;
  /** 승인된 지출액 */
  executed: number;
  /** 작성 또는 결재 중인 지출액 */
  pending: number;
  /** 아직 집행되지 않은 금액 */
  remaining: number;
};

export function requestViews(data: Data): RequestView[] {
  const budgets = new Map(data.budgets.map((row) => [row.id, row]));
  const executed = groupSum(data.expenditures.filter((row) => row.status === '승인'), (row) => row.requestId, (row) => row.amount);
  const pending = groupSum(data.expenditures.filter((row) => row.status === '작성중' || row.status === '결재중'), (row) => row.requestId, (row) => row.amount);
  return data.requests.flatMap((row) => {
    const budget = budgets.get(row.budgetId);
    if (!budget) return [];
    const spent = executed.get(row.id) ?? 0;
    return [{
      ...row,
      year: budget.year, budgetType: budget.budgetType, budgetUnit: budget.budgetUnit, budgetDepartment: budget.department,
      accountUnit: budget.accountUnit, accountType: budget.accountType, projectName: budget.projectName,
      accountName: budget.accountName, detailName: budget.detailName,
      executed: spent, pending: pending.get(row.id) ?? 0, remaining: row.amount - spent,
    }];
  });
}

export type Summary = { id: string; year: string; name: string; annualBudget: number; allocated: number; requested: number; executed: number; balance: number; rate: number };

export function summarizeBudgets(rows: BudgetView[], name: (row: BudgetView) => string): Summary[] {
  const groups = new Map<string, BudgetView[]>();
  for (const row of rows) {
    const key = `${row.year}|${name(row)}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([id, members]) => {
    const annualBudget = sum(members, (row) => row.annualBudget);
    const executed = sum(members, (row) => row.executed);
    return {
      id, year: members[0].year, name: name(members[0]), annualBudget, executed,
      allocated: sum(members, (row) => row.allocated),
      requested: sum(members, (row) => row.requested),
      balance: annualBudget - executed,
      rate: rateOf(executed, annualBudget),
    };
  });
}

export type MonthRow = { month: number; label: string; count: number; amount: number; cumulative: number; rate: number };

/** 지출일이 아니라 예산의 회계연도 기준으로 묶고, 월은 지출일에서 가져옵니다. */
export function monthlyExecution(data: Data, year: string): MonthRow[] {
  const requests = new Map(requestViews(data).map((row) => [row.id, row]));
  const spent = data.expenditures.filter((row) => row.status === '승인' && requests.get(row.requestId)?.year === year);
  const budget = sum(data.budgets.filter((row) => row.year === year), (row) => row.annualBudget);
  let cumulative = 0;
  return Array.from({ length: 12 }, (_, index) => {
    const rows = spent.filter((row) => Number(row.date.slice(5, 7)) === index + 1);
    const amount = sum(rows, (row) => row.amount);
    cumulative += amount;
    return { month: index + 1, label: `${index + 1}월`, count: rows.length, amount, cumulative, rate: rateOf(cumulative, budget) };
  });
}

export type VoucherLineView = {
  id: string; voucherId: number; year: string; date: string; kind: string; status: string; summary: string;
  accountCode: string; accountName: string; debit: number; credit: number; memo: string;
};

export function voucherLineViews(data: Data): VoucherLineView[] {
  return data.vouchers.flatMap((voucher) => voucher.lines.map((line) => ({
    ...line, id: `${voucher.id}-${line.id}`, voucherId: voucher.id, year: voucher.date.slice(0, 4),
    date: voucher.date, kind: voucher.kind, status: voucher.status, summary: voucher.summary,
  })));
}

export type LedgerLine = VoucherLineView & { balance: number };

/** 전기된 전표만 날짜순으로 쌓습니다. 수익과 비용은 해마다 0에서 다시 시작합니다. */
export function ledgerLines(data: Data): LedgerLine[] {
  const kinds = new Map(ledgerAccounts.map((account) => [account.code, account.kind]));
  const running = new Map<string, number>();
  return voucherLineViews(data)
    .filter((line) => line.status === '전기')
    .sort((a, b) => a.accountCode.localeCompare(b.accountCode) || a.date.localeCompare(b.date) || a.voucherId - b.voucherId)
    .map((line) => {
      const kind = kinds.get(line.accountCode);
      const key = kind === '자산' || kind === '부채' ? line.accountCode : `${line.accountCode}|${line.year}`;
      const change = kind === '자산' || kind === '비용' ? line.debit - line.credit : line.credit - line.debit;
      const balance = (running.get(key) ?? 0) + change;
      running.set(key, balance);
      return { ...line, balance };
    });
}

export type LedgerSummary = { id: string; year: string; accountCode: string; accountName: string; kind: string; opening: number; debit: number; credit: number; closing: number };

export function ledgerSummaries(data: Data): LedgerSummary[] {
  const lines = ledgerLines(data);
  const years = [...new Set(lines.map((line) => line.year))].sort().reverse();
  return years.flatMap((year) => ledgerAccounts.flatMap((account) => {
    const own = lines.filter((line) => line.accountCode === account.code);
    const current = own.filter((line) => line.year === year);
    const carries = account.kind === '자산' || account.kind === '부채';
    const opening = carries ? own.filter((line) => line.year < year).at(-1)?.balance ?? 0 : 0;
    if (current.length === 0 && opening === 0) return [];
    return [{
      id: `${year}-${account.code}`, year, accountCode: account.code, accountName: account.name, kind: account.kind, opening,
      debit: sum(current, (line) => line.debit), credit: sum(current, (line) => line.credit),
      closing: current.at(-1)?.balance ?? opening,
    }];
  }));
}
