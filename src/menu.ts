import { Calculator, ChartColumn, Stamp, Wallet, type LucideIcon } from 'lucide-react';

export type MenuSection = { title: string; items: string[] };
export type TopMenu = { title: string; icon: LucideIcon; sections: MenuSection[] };

/** 대메뉴 > 중분류 > 상세메뉴 */
export const menus: TopMenu[] = [
  {
    title: '예산 관리',
    icon: Wallet,
    sections: [
      { title: '예산 편성', items: ['예산 등록', '예산 조회'] },
      { title: '품의', items: ['품의 등록', '품의 미집행 현황'] },
      { title: '집행', items: ['지출결의 등록', '예산 집행 현황'] },
    ],
  },
  {
    title: '전자 결재',
    icon: Stamp,
    sections: [
      { title: '기안', items: ['기안 작성', '임시 보관함'] },
      { title: '결재함', items: ['결재 대기함', '결재 완료함', '반려함'] },
    ],
  },
  {
    title: '회계',
    icon: Calculator,
    sections: [
      { title: '전표', items: ['전표 등록', '전표 조회'] },
      { title: '장부', items: ['총계정원장', '계정별원장'] },
    ],
  },
  {
    title: '통계·보고',
    icon: ChartColumn,
    sections: [
      { title: '예산 통계', items: ['부서별 집행 현황', '월별 집행 추이'] },
      { title: '보고서', items: ['결산 보고서'] },
    ],
  },
];

export function findMenuPath(page: string): string[] {
  for (const menu of menus) {
    const section = menu.sections.find(({ items }) => items.includes(page));
    if (section) return [menu.title, section.title];
  }
  return [];
}
