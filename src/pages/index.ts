import type { ComponentType } from 'react';
import { AccountLedgerPage, GeneralLedgerPage, VoucherEntryPage, VoucherListPage } from './AccountingPages';
import { ApprovedPage, DraftBoxPage, DraftPage, PendingPage, RejectedPage } from './ApprovalPages';
import { BudgetEntryPage, BudgetExecutionPage, BudgetListPage, UnexecutedRequestPage } from './BudgetPages';
import { ExpenditurePage } from './ExpenditurePage';
import { ProfilePage } from './ProfilePage';
import { DepartmentPage, MonthlyPage, SettlementPage } from './ReportPages';
import { RequestPage } from './RequestPage';

export const PROFILE_PAGE = '내 프로필';

/** 상세메뉴 이름(menu.ts)과 화면을 잇습니다. */
export const pages: Record<string, ComponentType> = {
  '예산 등록': BudgetEntryPage,
  '예산 조회': BudgetListPage,
  '품의 등록': RequestPage,
  '품의 미집행 현황': UnexecutedRequestPage,
  '지출결의 등록': ExpenditurePage,
  '예산 집행 현황': BudgetExecutionPage,
  '기안 작성': DraftPage,
  '임시 보관함': DraftBoxPage,
  '결재 대기함': PendingPage,
  '결재 완료함': ApprovedPage,
  '반려함': RejectedPage,
  '전표 등록': VoucherEntryPage,
  '전표 조회': VoucherListPage,
  '총계정원장': GeneralLedgerPage,
  '계정별원장': AccountLedgerPage,
  '부서별 집행 현황': DepartmentPage,
  '월별 집행 추이': MonthlyPage,
  '결산 보고서': SettlementPage,
  [PROFILE_PAGE]: ProfilePage,
};
