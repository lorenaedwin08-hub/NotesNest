'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { MAX_STUDY_MATERIAL_CHARACTERS } from '@/lib/limits';
import { renderMarkdown } from '@/lib/markdown';
import { STORAGE_KEYS } from '@/lib/storage';
import type { FlashCard, Folder, StudyFile, StudySession } from '@/lib/types';
import { generateId } from '@/lib/utils';
import { getStudyFileBlob, removeStudyFileBlob, saveStudyFileBlob } from '@/lib/study-file-store';

type ManagedItem = {
  id: string;
  name: string;
  type: StudyFile['type'];
  folderId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  mimeType?: string;
  fileSize?: number;
  storageId?: string;
  source: 'file' | 'session';
};

type TypeFilter = 'all' | StudyFile['type'];

const typeFilters: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'note', label: 'Notes' },
  { value: 'summary', label: 'Summaries' },
  { value: 'exam-answer', label: 'Exam answers' },
  { value: 'flashcards', label: 'Flashcards' },
  { value: 'pdf', label: 'PDFs' },
  { value: 'image', label: 'Images' },
  { value: 'formatted', label: 'Formatted' },
];

const typeLabels: Record<StudyFile['type'], string> = {
  note: 'Note', summary: 'Revision summary', flashcards: 'Flashcards',
  'exam-answer': 'Exam answer', pdf: 'PDF', image: 'Image', formatted: 'Formatted',
};

const typeIcons: Record<StudyFile['type'], string> = {
  note: '📝', summary: '📘', flashcards: '🗂️', 'exam-answer': '✍️',
  pdf: '📕', image: '🖼️', formatted: '📄',
};

function readFlashcards(content: string): FlashCard[] {
  try {
    const value = JSON.parse(content) as { cards?: unknown } | unknown[];
    const cards = Array.isArray(value) ? value : (value as { cards?: unknown }).cards;
    if (!Array.isArray(cards)) return [];
    return cards.filter((card): card is FlashCard => Boolean(card) && typeof card === 'object'
      && typeof (card as FlashCard).question === 'string' && typeof (card as FlashCard).answer === 'string');
  } catch {
    return [];
  }
}

function formattedDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export default function FilesPage() {
  const [mounted, setMounted] = useState(false);
  const [studyFiles, setStudyFiles] = useLocalStorage<StudyFile[]>(STORAGE_KEYS.FILES, []);
  const [folders, setFolders] = useLocalStorage<Folder[]>(STORAGE_KEYS.FOLDERS, []);
  const [studySessions, setStudySessions] = useLocalStorage<StudySession[]>(STORAGE_KEYS.STUDY_SESSIONS, []);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [bulkFolderId, setBulkFolderId] = useState('');
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteName, setNoteName] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [status, setStatus] = useState('');
  const [selectedItem, setSelectedItem] = useState<ManagedItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<ManagedItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editFolderId, setEditFolderId] = useState('');
  const [assetUrl, setAssetUrl] = useState('');
  const [assetError, setAssetError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';
    setAssetUrl('');
    setAssetError('');
    if (selectedItem?.storageId) {
      void getStudyFileBlob(selectedItem.storageId).then((blob) => {
        if (!blob) throw new Error('This file is no longer available in local storage.');
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setAssetUrl(objectUrl);
      }).catch((error: unknown) => {
        if (!cancelled) setAssetError(error instanceof Error ? error.message : 'Could not open this file.');
      });
    }
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedItem?.storageId]);

  useEffect(() => {
    const preview = previewContentRef.current;
    if (!preview || selectedItem?.storageId || selectedItem?.type === 'flashcards') return;
    const blocks = Array.from(preview.querySelectorAll<HTMLElement>('pre.code-block'));
    if (!blocks.length) return;

    let cancelled = false;
    void (async () => {
      try {
        const { default: mermaid } = await import('mermaid');
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          htmlLabels: false,
          theme: document.documentElement.classList.contains('dark') ? 'dark' : 'default',
        });
        let diagramNumber = 0;
        for (const block of blocks) {
          const source = block.querySelector('code')?.textContent?.trim() ?? '';
          const language = block.dataset.lang?.trim().toLowerCase();
          if (!source || source.length > 12000 || /%%\s*\{/.test(source)) continue;
          const lines = source.split('\n');
          const starts = lines.reduce<number[]>((indices, line, lineIndex) => {
            if (/^\s*(?:graph|flowchart)\s+(?:TB|TD|BT|RL|LR)\s*$/i.test(line)) indices.push(lineIndex);
            return indices;
          }, []);
          if (language !== 'mermaid' && starts.length === 0) continue;
          const boundaries = starts.length ? starts : [0];
          const definitions = boundaries.map((start, index) => lines.slice(start, boundaries[index + 1] ?? lines.length)
            .join('\n').replace(/^\s*-{3,}\s*$/gm, '').trim()).filter(Boolean);
          const rendered: string[] = [];
          for (const definition of definitions) {
            try {
              const { svg } = await mermaid.render(`notesnest-file-diagram-${Date.now()}-${diagramNumber++}`, definition);
              rendered.push(svg);
            } catch {
              rendered.length = 0;
              break;
            }
          }
          if (cancelled) return;
          if (rendered.length) {
            const visual = document.createElement('div');
            visual.className = 'mermaid-output';
            visual.setAttribute('role', 'group');
            visual.setAttribute('aria-label', 'Study diagrams');
            visual.innerHTML = rendered.join('');
            block.replaceWith(visual);
          }
        }
      } catch {
        // Keep the saved Mermaid source visible if rendering is unavailable.
      }
    })();
    return () => { cancelled = true; };
  }, [selectedItem?.id, selectedItem?.content, selectedItem?.type, selectedItem?.storageId]);

  const items = useMemo<ManagedItem[]>(() => {
    const savedFiles = studyFiles.map((file) => ({ ...file, source: 'file' as const }));
    const savedSessions = studySessions.map((session) => ({
      id: session.id,
      name: session.name?.trim() || session.topic?.trim() || (session.taskType === 'exam-answer' ? 'Exam answer' : 'Revision summary'),
      type: session.taskType === 'revise' ? 'summary' as const
        : session.taskType === 'flashcards' ? 'flashcards' as const
          : session.taskType === 'exam-answer' ? 'exam-answer' as const : 'formatted' as const,
      folderId: session.folderId ?? '',
      content: session.result,
      createdAt: session.createdAt,
      updatedAt: session.createdAt,
      source: 'session' as const,
    }));
    return [...savedFiles, ...savedSessions].sort((first, second) =>
      Date.parse(second.updatedAt || second.createdAt) - Date.parse(first.updatedAt || first.createdAt));
  }, [studyFiles, studySessions]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesFolder = activeFolderId === null || item.folderId === activeFolderId;
      const matchesType = typeFilter === 'all' || item.type === typeFilter;
      const matchesQuery = !normalizedQuery || `${item.name} ${item.content}`.toLowerCase().includes(normalizedQuery);
      return matchesFolder && matchesType && matchesQuery;
    });
  }, [items, activeFolderId, typeFilter, query]);

  const openItem = (item: ManagedItem) => {
    setSelectedItem(item);
    setEditName(item.name);
    setEditFolderId(item.folderId);
    setAssetError('');
  };

  const createFolder = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = folderName.trim();
    if (!cleanName) return;
    if (folders.some((folder) => folder.name.toLowerCase() === cleanName.toLowerCase())) {
      setStatus('A folder with that name already exists.');
      return;
    }
    const folder: Folder = { id: generateId(), name: cleanName, createdAt: new Date().toISOString() };
    setFolders((previous) => [...previous, folder]);
    setFolderName('');
    setShowFolderForm(false);
    setActiveFolderId(folder.id);
    setStatus(`Created “${cleanName}”.`);
  };

  const createNote = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = noteName.trim() || 'Untitled note';
    if (!noteContent.trim()) {
      setStatus('Add some content before saving the note.');
      return;
    }
    const now = new Date().toISOString();
    const note: StudyFile = {
      id: generateId(), name: cleanName, type: 'note', folderId: activeFolderId ?? '',
      content: noteContent, createdAt: now, updatedAt: now,
    };
    setStudyFiles((previous) => [...previous, note]);
    setNoteName('');
    setNoteContent('');
    setShowNoteForm(false);
    setStatus(`Saved “${cleanName}”.`);
  };

  const importFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const uploaded = Array.from(fileList);
    const added: StudyFile[] = [];
    const skipped: string[] = [];
    let storedBytes = studyFiles.reduce((total, file) => total + (file.fileSize ?? 0), 0);

    for (const file of uploaded) {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      const isPdf = extension === 'pdf' || file.type === 'application/pdf';
      const isImage = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(extension) || file.type.startsWith('image/');
      const now = new Date().toISOString();

      if (isPdf || isImage) {
        if (file.size > 10_000_000 || storedBytes + file.size > 15_000_000) {
          skipped.push(`${file.name} (15 MB total storage limit)`);
          continue;
        }
        const storageId = generateId();
        try {
          await saveStudyFileBlob(storageId, file);
          added.push({
            id: generateId(), name: file.name, type: isPdf ? 'pdf' : 'image',
            folderId: activeFolderId ?? '', content: '', mimeType: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
            fileSize: file.size, storageId, createdAt: now, updatedAt: now,
          });
          storedBytes += file.size;
        } catch {
          skipped.push(`${file.name} (could not store locally)`);
        }
        continue;
      }

      if (!['txt', 'md', 'csv'].includes(extension) && !file.type.startsWith('text/')) {
        skipped.push(`${file.name} (unsupported type)`);
        continue;
      }
      try {
        const content = await file.text();
        if (!content.trim()) {
          skipped.push(`${file.name} (empty file)`);
        } else if (content.length > MAX_STUDY_MATERIAL_CHARACTERS) {
          skipped.push(`${file.name} (over ${MAX_STUDY_MATERIAL_CHARACTERS.toLocaleString('en-US')} characters)`);
        } else {
          added.push({
            id: generateId(), name: file.name, type: 'note', folderId: activeFolderId ?? '',
            content, mimeType: file.type || 'text/plain', fileSize: file.size,
            createdAt: now, updatedAt: now,
          });
        }
      } catch {
        skipped.push(`${file.name} (could not read)`);
      }
    }

    if (added.length) setStudyFiles((previous) => [...previous, ...added]);
    setStatus(`${added.length ? `Added ${added.length} ${added.length === 1 ? 'file' : 'files'}` : 'No files added'}${skipped.length ? `; skipped ${skipped.join(', ')}` : '.'}`);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const saveItemChanges = () => {
    if (!selectedItem) return;
    const cleanName = editName.trim();
    if (!cleanName) {
      setStatus('Enter a name for this item.');
      return;
    }
    const updatedAt = new Date().toISOString();
    if (selectedItem.source === 'file') {
      setStudyFiles((previous) => previous.map((file) => file.id === selectedItem.id
        ? { ...file, name: cleanName, folderId: editFolderId, updatedAt }
        : file));
    } else {
      setStudySessions((previous) => previous.map((session) => session.id === selectedItem.id
        ? { ...session, name: cleanName, folderId: editFolderId }
        : session));
    }
    setSelectedItem({ ...selectedItem, name: cleanName, folderId: editFolderId, updatedAt });
    setStatus(`Updated “${cleanName}”.`);
  };

  const deleteItem = () => {
    if (!itemToDelete) return;
    if (itemToDelete.source === 'file') {
      setStudyFiles((previous) => previous.filter((file) => file.id !== itemToDelete.id));
      if (itemToDelete.storageId) void removeStudyFileBlob(itemToDelete.storageId).catch(() => undefined);
    } else {
      setStudySessions((previous) => previous.filter((session) => session.id !== itemToDelete.id));
    }
    if (selectedItem?.id === itemToDelete.id) setSelectedItem(null);
    setStatus(`Deleted “${itemToDelete.name}”.`);
    setItemToDelete(null);
  };

  const deleteFolder = (folder: Folder) => {
    setStudyFiles((previous) => previous.map((file) => file.folderId === folder.id ? { ...file, folderId: '' } : file));
    setStudySessions((previous) => previous.map((session) => session.folderId === folder.id ? { ...session, folderId: '' } : session));
    setFolders((previous) => previous.filter((item) => item.id !== folder.id));
    if (activeFolderId === folder.id) setActiveFolderId(null);
    setStatus(`Deleted folder “${folder.name}”. Its items were moved to Unfiled.`);
  };

  const toggleItemSelection = (item: ManagedItem) => {
    const key = `${item.source}:${item.id}`;
    setSelectedItemIds((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleVisibleSelection = (checked: boolean) => {
    setSelectedItemIds((previous) => {
      const next = new Set(previous);
      for (const item of filteredItems) {
        const key = `${item.source}:${item.id}`;
        if (checked) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  };

  const moveSelectedItems = () => {
    if (!selectedItemIds.size) return;
    const fileIds = new Set([...selectedItemIds].filter((key) => key.startsWith('file:')).map((key) => key.slice(5)));
    const sessionIds = new Set([...selectedItemIds].filter((key) => key.startsWith('session:')).map((key) => key.slice(8)));
    const updatedAt = new Date().toISOString();
    setStudyFiles((previous) => previous.map((file) => fileIds.has(file.id) ? { ...file, folderId: bulkFolderId, updatedAt } : file));
    setStudySessions((previous) => previous.map((session) => sessionIds.has(session.id) ? { ...session, folderId: bulkFolderId } : session));
    const destination = folders.find((folder) => folder.id === bulkFolderId)?.name ?? 'Unfiled';
    setStatus(`Moved ${selectedItemIds.size} ${selectedItemIds.size === 1 ? 'item' : 'items'} to “${destination}”.`);
    setSelectedItemIds(new Set());
  };

  const openFolderCount = (folderId: string) => items.filter((item) => item.folderId === folderId).length;
  const flashcards = selectedItem?.type === 'flashcards' ? readFlashcards(selectedItem.content) : [];

  return (
    <main className="min-h-screen px-4 py-8" style={{ backgroundColor: 'var(--color-background)' }}>
      <div className="mx-auto max-w-5xl">
        <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>Files</h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>Your saved notes, AI answers, flashcards, PDFs, and images.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setShowFolderForm((open) => !open); setShowNoteForm(false); }} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--color-border)' }}>New folder</button>
            <button type="button" onClick={() => { setShowNoteForm((open) => !open); setShowFolderForm(false); }} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--color-border)' }}>New note</button>
            <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-primary rounded-lg px-3 py-2 text-sm">Upload files</button>
          </div>
          <input ref={fileInputRef} type="file" multiple accept=".pdf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.gif" className="sr-only" aria-label="Upload study files" onChange={(event) => void importFiles(event.target.files)} />
        </header>

        {showFolderForm && <form onSubmit={createFolder} className="card mb-4 flex flex-wrap items-end gap-3 rounded-xl p-4">
          <div className="min-w-48 flex-1"><label htmlFor="new-folder-name" className="mb-1 block text-sm font-medium" style={{ color: 'var(--color-text)' }}>Folder name</label><input id="new-folder-name" value={folderName} onChange={(event) => setFolderName(event.target.value)} autoFocus className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} /></div>
          <button type="submit" className="btn btn-primary rounded-lg px-4 py-2 text-sm">Create folder</button>
          <button type="button" onClick={() => setShowFolderForm(false)} className="btn btn-ghost rounded-lg px-3 py-2 text-sm">Cancel</button>
        </form>}

        {showNoteForm && <form onSubmit={createNote} className="card mb-4 rounded-xl p-4">
          <label htmlFor="new-note-name" className="mb-1 block text-sm font-medium" style={{ color: 'var(--color-text)' }}>Note title</label>
          <input id="new-note-name" value={noteName} onChange={(event) => setNoteName(event.target.value)} placeholder="e.g. Biology revision" className="mb-3 w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
          <label htmlFor="new-note-content" className="mb-1 block text-sm font-medium" style={{ color: 'var(--color-text)' }}>Content</label>
          <textarea id="new-note-content" value={noteContent} onChange={(event) => setNoteContent(event.target.value)} rows={6} placeholder="Write or paste your study notes…" className="w-full resize-y rounded-lg border px-3 py-2 text-sm leading-6" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
          <div className="mt-3 flex flex-wrap gap-2"><button type="submit" className="btn btn-primary rounded-lg px-4 py-2 text-sm">Save note</button><button type="button" onClick={() => setShowNoteForm(false)} className="btn btn-ghost rounded-lg px-3 py-2 text-sm">Cancel</button></div>
        </form>}

        {status && <p role="status" className="mb-4 rounded-lg border px-4 py-3 text-sm" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)', color: 'var(--color-text-secondary)' }}>{status}</p>}

        <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
          <aside className="card h-fit rounded-2xl p-4" aria-label="File folders">
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--color-text)' }}>Browse</h2>
            <div className="space-y-1">
              <button type="button" onClick={() => setActiveFolderId(null)} aria-pressed={activeFolderId === null} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm" style={{ backgroundColor: activeFolderId === null ? 'var(--color-nav-active-bg)' : 'transparent', color: 'var(--color-text)' }}><span>All files</span><span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>{mounted ? items.length : '—'}</span></button>
              <button type="button" onClick={() => setActiveFolderId('')} aria-pressed={activeFolderId === ''} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm" style={{ backgroundColor: activeFolderId === '' ? 'var(--color-nav-active-bg)' : 'transparent', color: 'var(--color-text)' }}><span>Unfiled</span><span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>{mounted ? openFolderCount('') : '—'}</span></button>
              {mounted && folders.slice().sort((first, second) => first.name.localeCompare(second.name)).map((folder) => <div key={folder.id} className="flex items-center gap-1">
                <button type="button" onClick={() => setActiveFolderId(folder.id)} aria-pressed={activeFolderId === folder.id} className="flex min-w-0 flex-1 items-center justify-between rounded-lg px-3 py-2 text-left text-sm" style={{ backgroundColor: activeFolderId === folder.id ? 'var(--color-nav-active-bg)' : 'transparent', color: 'var(--color-text)' }}><span className="truncate">📁 {folder.name}</span><span className="ml-2 text-xs" style={{ color: 'var(--color-text-secondary)' }}>{openFolderCount(folder.id)}</span></button>
                <button type="button" onClick={() => deleteFolder(folder)} aria-label={`Delete folder ${folder.name}; move its items to Unfiled`} title="Delete folder; keep its items" className="rounded-md px-2 py-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>×</button>
              </div>)}
            </div>
            {!folders.length && mounted && <p className="mt-3 text-xs" style={{ color: 'var(--color-text-secondary)' }}>Create folders to organize your study materials.</p>}
          </aside>

          <section className="min-w-0">
            <div className="card mb-4 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row">
              <label className="relative min-w-0 flex-1"><span className="sr-only">Search files</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search names and content…" className="w-full rounded-lg border py-2 pl-3 pr-9 text-sm" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} /><span aria-hidden="true" className="pointer-events-none absolute right-3 top-2 text-sm" style={{ color: 'var(--color-text-secondary)' }}>⌕</span></label>
              <label className="sm:w-48"><span className="sr-only">Filter by file type</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as TypeFilter)} className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}>{typeFilters.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}</select></label>
            </div>

            {mounted && filteredItems.length > 0 && <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--color-text)' }}>
                <input type="checkbox" checked={filteredItems.every((item) => selectedItemIds.has(`${item.source}:${item.id}`))} onChange={(event) => toggleVisibleSelection(event.target.checked)} className="accent-[var(--color-primary)]" />
                Select all {filteredItems.length} visible
              </label>
              {selectedItemIds.size > 0 && <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>{selectedItemIds.size} selected</span>
                <label><span className="sr-only">Move selected items to folder</span><select value={bulkFolderId} onChange={(event) => setBulkFolderId(event.target.value)} className="rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}><option value="">Unfiled</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>
                <button type="button" onClick={moveSelectedItems} className="btn btn-primary rounded-lg px-3 py-2 text-sm">Move selected</button>
              </div>}
            </div>}

            {!mounted ? <div className="card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--color-text-secondary)' }}>Loading your files…</div>
              : filteredItems.length === 0 ? <div className="card rounded-2xl p-8 text-center">
                <div className="mb-3 text-4xl">📂</div>
                <h2 className="font-semibold" style={{ color: 'var(--color-text)' }}>{items.length ? 'No matching files' : 'Your study files will appear here'}</h2>
                <p className="mx-auto mt-2 max-w-md text-sm" style={{ color: 'var(--color-text-secondary)' }}>{items.length ? 'Try another search or file type.' : 'Saved summaries, exam answers, flashcard decks, notes, and uploaded materials all show up here.'}</p>
                {!items.length && <a href="/assistant" className="btn btn-primary mt-4 inline-flex rounded-lg px-4 py-2 text-sm">Open Study Assistant</a>}
              </div> : <>
                <div className="mb-3 flex items-center justify-between text-xs" style={{ color: 'var(--color-text-secondary)' }}><span>{filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}</span><span>Newest first</span></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredItems.map((item) => <article key={`${item.source}-${item.id}`} className="card min-w-0 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                      <label className="mt-1 flex shrink-0 items-center" title={`Select ${item.name}`}><input type="checkbox" aria-label={`Select ${item.name}`} checked={selectedItemIds.has(`${item.source}:${item.id}`)} onChange={() => toggleItemSelection(item)} className="accent-[var(--color-primary)]" /></label>
                      <span aria-hidden="true" className="text-2xl">{typeIcons[item.type]}</span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-semibold" title={item.name} style={{ color: 'var(--color-text)' }}>{item.name}</h3>
                        <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>{typeLabels[item.type]}{item.fileSize ? ` · ${Math.max(1, Math.round(item.fileSize / 1024))} KB` : ''} · {formattedDate(item.updatedAt || item.createdAt)}</p>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-3 min-h-14 whitespace-pre-wrap text-sm" style={{ color: 'var(--color-text-secondary)' }}>{item.content || (item.type === 'pdf' ? 'PDF document' : item.type === 'image' ? 'Image file' : 'Saved study material')}</p>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="truncate text-xs" style={{ color: 'var(--color-text-secondary)' }}>{folders.find((folder) => folder.id === item.folderId)?.name ?? 'Unfiled'}</span>
                      <button type="button" onClick={() => openItem(item)} className="btn btn-ghost rounded-lg border px-3 py-1.5 text-sm" style={{ borderColor: 'var(--color-border)' }}>Open</button>
                    </div>
                  </article>)}
                </div>
              </>}
          </section>
        </div>
      </div>

      {selectedItem && <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedItem(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="file-preview-title" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
          <header className="flex items-start justify-between gap-3 border-b p-4 sm:p-5" style={{ borderColor: 'var(--color-border)' }}>
            <div className="min-w-0"><p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>{typeLabels[selectedItem.type]}</p><h2 id="file-preview-title" className="mt-1 break-words text-lg font-semibold" style={{ color: 'var(--color-text)' }}>{selectedItem.name}</h2></div>
            <button type="button" onClick={() => setSelectedItem(null)} aria-label="Close file preview" className="rounded-lg px-3 py-1 text-xl" style={{ color: 'var(--color-text-secondary)' }}>×</button>
          </header>
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {selectedItem.storageId ? assetUrl ? selectedItem.type === 'image'
              ? <img src={assetUrl} alt={selectedItem.name} className="mx-auto max-h-[55vh] max-w-full rounded-lg object-contain" />
              : <iframe src={assetUrl} title={selectedItem.name} className="h-[55vh] w-full rounded-lg border" style={{ borderColor: 'var(--color-border)' }} />
              : <p role={assetError ? 'alert' : 'status'} className="rounded-lg border p-4 text-sm" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}>{assetError || 'Opening file…'}</p>
              : selectedItem.type === 'flashcards' ? flashcards.length ? <div className="space-y-3">{flashcards.map((card, index) => <article key={card.id || `${index}-${card.question}`} className="rounded-xl border p-4" style={{ borderColor: 'var(--color-border)' }}><p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>Card {index + 1} · Question</p><p className="mt-2 whitespace-pre-wrap" style={{ color: 'var(--color-text)' }}>{card.question}</p><p className="mt-4 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>Answer</p><p className="mt-2 whitespace-pre-wrap" style={{ color: 'var(--color-text)' }}>{card.answer}</p>{typeof card.known === 'boolean' && <p className="mt-3 text-xs" style={{ color: 'var(--color-text-secondary)' }}>{card.known ? 'Known' : 'Needs practice'}</p>}</article>)}</div>
                : <p role="alert" className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>This flashcard deck could not be read.</p>
                : <div ref={previewContentRef} className="markdown-result rounded-xl p-4 text-sm leading-7" style={{ backgroundColor: 'var(--color-background)', color: 'var(--color-text)' }} dangerouslySetInnerHTML={{ __html: renderMarkdown(selectedItem.content) }} />}
          </div>
          <footer className="space-y-3 border-t p-4 sm:p-5" style={{ borderColor: 'var(--color-border)' }}>
            <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
              <label className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>Name<input value={editName} onChange={(event) => setEditName(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} /></label>
              <label className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>Folder<select value={editFolderId} onChange={(event) => setEditFolderId(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}><option value="">Unfiled</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <button type="button" onClick={() => setItemToDelete(selectedItem)} className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:text-red-300">Delete</button>
              <div className="flex gap-2"><button type="button" onClick={() => setSelectedItem(null)} className="btn btn-ghost rounded-lg px-3 py-2 text-sm">Close</button><button type="button" onClick={saveItemChanges} className="btn btn-primary rounded-lg px-4 py-2 text-sm">Save changes</button></div>
            </div>
          </footer>
        </section>
      </div>}

      <ConfirmDialog
        open={Boolean(itemToDelete)}
        title="Delete this saved item?"
        message={`“${itemToDelete?.name ?? ''}” will be permanently removed from this browser.`}
        confirmLabel="Delete item"
        variant="danger"
        onConfirm={deleteItem}
        onCancel={() => setItemToDelete(null)}
      />
    </main>
  );
}
