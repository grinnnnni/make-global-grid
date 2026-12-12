import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChevronDown } from 'lucide-react';
import { ConfirmDialog, PageTabs, SideMenu, UserMenu, type Confirmation } from './layout';
import { findMenuPath, menus } from './menu';
import type { DocumentRow } from './data/types';
import { pages } from './pages';
import { useStore } from './store';
import { currentUser, WorkspaceContext, type Workspace } from './workspace';

const HOME_PAGE = '품의 등록';
const documentPages: Record<DocumentRow['status'], string> = { 임시저장: '임시 보관함', 결재중: '결재 대기함', 승인: '결재 완료함', 반려: '반려함' };

function App() {
  const { data, dirty, saveFailed } = useStore();
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<number>();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [topMenu, setTopMenu] = useState(menus[0].title);
  const [sideOpen, setSideOpen] = useState(true);
  const [tabs, setTabs] = useState([HOME_PAGE]);
  const [page, setPage] = useState<string | undefined>(HOME_PAGE);
  const [draftId, setDraftId] = useState<number | null>(null);
  const [linkedDocument, setLinkedDocument] = useState<DocumentRow | null>(null);

  // 브라우저 탭과 인쇄물의 제목에 지금 보는 화면 이름이 나오게 합니다.
  useEffect(() => { document.title = page ? `GovGrid | ${page}` : 'GovGrid'; }, [page]);

  const currentMenu = menus.find((menu) => menu.title === topMenu) ?? menus[0];
  const waiting = data.documents.filter((row) => row.status === '결재중' && row.approver === currentUser.name).length;

  /** 화면을 보여주고 왼쪽 메뉴도 그 화면이 속한 대메뉴로 맞춥니다. */
  function showPage(name: string | undefined) {
    setPage(name);
    const [menu] = name ? findMenuPath(name) : [];
    if (menu) setTopMenu(menu);
  }

  function openPage(name: string) {
    setTabs((current) => current.includes(name) ? current : [...current, name]);
    showPage(name);
  }

  const workspace = useMemo((): Workspace => ({
    notify(message) {
      window.clearTimeout(noticeTimer.current);
      setNotice(message);
      noticeTimer.current = window.setTimeout(() => setNotice(''), 3500);
    },
    confirm: (message, label = '확인') => new Promise((resolve) => {
      setConfirmation({ message, label, resolve: (confirmed) => { setConfirmation(null); resolve(confirmed); } });
    }),
    openPage,
    draftId,
    openDraft: setDraftId,
    openDocument(document) {
      setLinkedDocument(document);
      openPage(documentPages[document.status]);
    },
    linkedDocument,
    clearLinkedDocument: () => setLinkedDocument(null),
  }), [draftId, linkedDocument]);

  // 같은 대메뉴를 다시 누르면 왼쪽 메뉴를 접거나 폅니다.
  function selectTopMenu(title: string) {
    setSideOpen((open) => title === topMenu ? !open : true);
    setTopMenu(title);
  }

  function closeTab(name: string) {
    const index = tabs.indexOf(name);
    const rest = tabs.filter((tab) => tab !== name);
    setTabs(rest);
    if (page === name) showPage(rest[Math.min(index, rest.length - 1)]);
  }

  async function closeAllTabs() {
    const message = `열려 있는 탭 ${tabs.length}개를 모두 닫을까요? 작성 중인 기안 내용과 검색 조건은 사라집니다.`;
    if (!await workspace.confirm(message, '모두 닫기')) return;
    setTabs([]);
    showPage(undefined);
  }

  return (
    <WorkspaceContext.Provider value={workspace}>
      <div className="app-shell">
        <header className="topbar">
          <button type="button" className="brand" aria-label="GovGrid 처음 화면" onClick={() => workspace.openPage(HOME_PAGE)}>
            <span className="brand__mark"><span /></span>
            <span>gov<span>grid</span></span>
          </button>
          <div className="topbar__divider" />
          <nav className="global-nav" aria-label="대메뉴">
            {menus.map(({ title }) => (
              <button
                key={title}
                type="button"
                className={`global-nav__item ${title === topMenu ? 'is-current' : ''}`}
                aria-expanded={title === topMenu && sideOpen}
                onClick={() => selectTopMenu(title)}
              >
                {title}<ChevronDown size={12} />
              </button>
            ))}
          </nav>
          <div className="topbar__spacer" />
          <button className="topbar-icon topbar-icon--notice" type="button" aria-label={`결재할 문서 ${waiting}건`} onClick={() => workspace.openPage('결재 대기함')}>
            <Bell size={18} />{waiting > 0 && <i>{waiting}</i>}
          </button>
          <UserMenu />
        </header>

        <div className="app-body">
          <SideMenu menu={currentMenu} page={page} tabs={tabs} open={sideOpen} onToggle={() => setSideOpen(!sideOpen)} />
          <div className="app-content">
            <PageTabs tabs={tabs} page={page} onSelect={showPage} onClose={closeTab} onCloseAll={closeAllTabs} />
            {/* 탭을 옮겨도 입력하던 내용이 남도록 열린 화면은 숨기기만 합니다. */}
            {tabs.map((tab) => {
              const Page = pages[tab];
              return (
                <main className="workspace" key={tab} hidden={tab !== page}>
                  <div className="page-heading">
                    <div>
                      <div className="breadcrumb">{findMenuPath(tab).join(' / ') || '사용자'}</div>
                      <h1>{tab}</h1>
                    </div>
                    <div className={`save-state ${dirty.length > 0 || saveFailed ? 'is-dirty' : ''}`}>
                      {saveFailed ? '브라우저 저장소를 쓸 수 없어 새로고침하면 사라집니다' : dirty.length > 0 ? '저장하지 않은 변경이 있습니다' : '모두 저장됨'}
                    </div>
                  </div>
                  <Page />
                </main>
              );
            })}
            {tabs.length === 0 && <p className="page-empty">왼쪽 메뉴에서 화면을 선택해 주세요.</p>}
          </div>
        </div>
        {notice && <div className="toast" role="status">{notice}</div>}
        {confirmation && <ConfirmDialog {...confirmation} />}
      </div>
    </WorkspaceContext.Provider>
  );
}

export default App;
