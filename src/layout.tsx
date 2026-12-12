import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleUserRound, FilePen, Inbox, PencilLine, RotateCcw, X } from 'lucide-react';
import type { TopMenu } from './menu';
import { PROFILE_PAGE } from './pages';
import { useStore } from './store';
import { currentUser, Modal, useWorkspace } from './workspace';

type SideMenuProps = { menu: TopMenu; page?: string; tabs: string[]; open: boolean; onToggle: () => void };

export function SideMenu({ menu, page, tabs, open, onToggle }: SideMenuProps) {
  const { openPage } = useWorkspace();
  const [closed, setClosed] = useState<string[]>([]);
  const icon = <menu.icon className="side-menu__icon" size={16} aria-hidden="true" />;

  if (!open) {
    return (
      <aside className="side-menu side-menu--closed">
        <button type="button" aria-label={`${menu.title} 메뉴 펼치기`} title="메뉴 펼치기" onClick={onToggle}>
          <i><ChevronsRight size={17} strokeWidth={1.75} /></i>{icon}<span>{menu.title}</span>
        </button>
      </aside>
    );
  }
  return (
    <aside className="side-menu">
      <div className="side-menu__head">
        <h2>{icon}{menu.title}</h2>
        <button type="button" aria-label="왼쪽 메뉴 접기" title="메뉴 접기" onClick={onToggle}><ChevronsLeft size={17} strokeWidth={1.75} /></button>
      </div>
      <nav aria-label={`${menu.title} 상세메뉴`}>
        {menu.sections.map((section) => {
          const expanded = !closed.includes(section.title);
          return (
            <section key={section.title}>
              <button
                type="button"
                className={`side-menu__group ${!expanded && page && section.items.includes(page) ? 'has-current' : ''}`}
                aria-expanded={expanded}
                onClick={() => setClosed((titles) => expanded ? [...titles, section.title] : titles.filter((title) => title !== section.title))}
              >
                <ChevronDown size={12} />{section.title}
              </button>
              {expanded && section.items.map((item) => (
                <button key={item} type="button" className={`side-menu__item ${tabs.includes(item) ? 'is-open' : ''}`} title={tabs.includes(item) && item !== page ? '탭으로 열려 있음' : undefined} aria-current={item === page ? 'page' : undefined} onClick={() => openPage(item)}>
                  <i />{item}
                </button>
              ))}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}

type PageTabsProps = { tabs: string[]; page?: string; onSelect: (tab: string) => void; onClose: (tab: string) => void; onCloseAll: () => void };

export function PageTabs({ tabs, page, onSelect, onClose, onCloseAll }: PageTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  function measure() {
    const list = listRef.current;
    if (!list) return;
    const left = list.scrollLeft > 1;
    const right = list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
    setEdges((before) => before.left === left && before.right === right ? before : { left, right });
  }

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  // 새로 열거나 고른 탭이 가려져 있으면 보이는 곳까지 옮깁니다.
  useEffect(() => {
    listRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    measure();
  }, [tabs, page]);

  const move = (direction: number) => listRef.current?.scrollBy({ left: direction * 300, behavior: 'smooth' });
  const overflowing = edges.left || edges.right;

  return (
    <div className="page-tabs">
      {overflowing && <button type="button" className="page-tabs__move" aria-label="왼쪽 탭 보기" disabled={!edges.left} onClick={() => move(-1)}><ChevronLeft size={16} /></button>}
      <div className="page-tabs__list" ref={listRef} onScroll={measure}>
        {tabs.map((tab) => (
          <div className={`page-tab ${tab === page ? 'is-active' : ''}`} key={tab}>
            <button type="button" aria-current={tab === page ? 'page' : undefined} onClick={() => onSelect(tab)}>{tab}</button>
            <button className="page-tab__close" type="button" aria-label={`${tab} 탭 닫기`} onClick={() => onClose(tab)}><X size={12} /></button>
          </div>
        ))}
      </div>
      {overflowing && <button type="button" className="page-tabs__move" aria-label="오른쪽 탭 보기" disabled={!edges.right} onClick={() => move(1)}><ChevronRight size={16} /></button>}
      {tabs.length > 0 && <button type="button" className="page-tabs__close-all" onClick={onCloseAll}><X size={13} />모두 닫기</button>}
    </div>
  );
}

export function UserMenu() {
  const { data, reset } = useStore();
  const { openPage, openDraft, confirm, notify } = useWorkspace();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const waiting = data.documents.filter((row) => row.status === '결재중' && row.approver === currentUser.name).length;
  const drafts = data.documents.filter((row) => row.status === '임시저장' && row.drafter === currentUser.name).length;

  function go(page: string) {
    setOpen(false);
    openPage(page);
  }

  async function restore() {
    setOpen(false);
    if (!await confirm('지금까지 추가하거나 고친 내용이 모두 사라지고 처음 예시 데이터로 돌아갑니다. 계속할까요?', '되돌리기')) return;
    openDraft(null);
    reset();
    notify('예시 데이터로 되돌렸습니다.');
  }

  return (
    <div
      className="user-menu"
      ref={rootRef}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        buttonRef.current?.focus();
      }}
    >
      <button type="button" className="user-menu__button" ref={buttonRef} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="avatar" aria-hidden="true">{currentUser.name.slice(-2)}</span><span className="user-menu__name">{currentUser.name}</span><ChevronDown size={13} />
      </button>
      {open && (
        <div className="user-menu__panel">
          <div className="user-menu__who">
            <span className="avatar avatar--medium" aria-hidden="true">{currentUser.name.slice(-2)}</span>
            <span><strong>{currentUser.name}</strong>{currentUser.team}</span>
          </div>
          <button type="button" onClick={() => go(PROFILE_PAGE)}><CircleUserRound size={15} />내 프로필</button>
          <button type="button" onClick={() => go('결재 대기함')}><Inbox size={15} />결재할 문서<b>{waiting}</b></button>
          <button type="button" onClick={() => go('임시 보관함')}><FilePen size={15} />임시 보관함<b>{drafts}</b></button>
          <button type="button" onClick={() => go('기안 작성')}><PencilLine size={15} />기안 작성</button>
          <hr />
          <button type="button" onClick={restore}><RotateCcw size={15} />예시 데이터로 되돌리기</button>
        </div>
      )}
    </div>
  );
}

export type Confirmation = { message: string; label: string; resolve: (confirmed: boolean) => void };

export function ConfirmDialog({ message, label, resolve }: Confirmation) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => buttonRef.current?.focus(), []);
  return (
    <Modal title="확인" onClose={() => resolve(false)}>
      <p className="modal__message">{message}</p>
      <div className="form-actions modal__actions">
        <button type="button" className="button" onClick={() => resolve(false)}>취소</button>
        <button type="button" className="button button--primary" ref={buttonRef} onClick={() => resolve(true)}>{label}</button>
      </div>
    </Modal>
  );
}
