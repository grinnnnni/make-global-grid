import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { DocumentRow } from './data/types';

export const currentUser = { name: '김민지', team: '경영혁신팀', code: '20170003' };

export type Workspace = {
  notify: (message: string) => void;
  /** 확인을 누르면 true */
  confirm: (message: string, confirmLabel?: string) => Promise<boolean>;
  openPage: (name: string) => void;
  /** 기안 작성 화면에서 이어 쓸 임시저장 문서 */
  draftId: number | null;
  openDraft: (id: number | null) => void;
  /** 문서 상태에 맞는 결재함을 열고 그 문서를 펼칩니다. */
  openDocument: (document: DocumentRow) => void;
  /** 결재함이 펼쳐야 할 문서. 펼친 뒤에는 clearLinkedDocument로 비웁니다. */
  linkedDocument: DocumentRow | null;
  clearLinkedDocument: () => void;
};

export const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error('WorkspaceContext 안에서만 쓸 수 있습니다.');
  return workspace;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog className="modal" ref={ref} aria-label={title} onClose={onClose}>
      <div className="modal__head">
        <h2>{title}</h2>
        <button type="button" aria-label="닫기" onClick={() => ref.current?.close()}><X size={16} /></button>
      </div>
      {children}
    </dialog>
  );
}
