'use client';

import { useEffect, useRef, useState } from 'react';
import { generateStudyContent, type StudyAttachment, type StudyRequest } from '@/lib/ai';
import { STORAGE_KEYS } from '@/lib/storage';
import { MAX_STUDY_MATERIAL_CHARACTERS } from '@/lib/limits';
import { generateId } from '@/lib/utils';
import { renderMarkdown } from '@/lib/markdown';
import { downloadStudyDocx, downloadStudyPdf, studyExportFilename } from '@/lib/study-export';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { FlashCard as SavedFlashCard, StudyFile, StudySession } from '@/lib/types';

type TaskType = Extract<StudyRequest['taskType'], 'revise' | 'flashcards' | 'exam-answer'>;

const tasks: { id: TaskType; title: string; description: string }[] = [
  { id: 'revise', title: 'Revision summary', description: 'Understand key ideas in your notes.' },
  { id: 'flashcards', title: 'Flashcards', description: 'Practice with questions and answers.' },
  { id: 'exam-answer', title: 'Exam answer', description: 'Build a mark-targeted answer from your notes.' },
];

const refinements = [
  { label: 'Simpler', prompt: 'Rewrite this in simpler language, keeping the important ideas.' },
  { label: 'Shorter', prompt: 'Make this more concise while preserving essential information.' },
  { label: 'More detailed', prompt: 'Expand this with more explanation, using only the supplied notes.' },
];

export default function AssistantPage() {
  const [mounted, setMounted] = useState(false);
  const [material, setMaterial] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('revise');
  const [topic, setTopic] = useState('');
  const [marks, setMarks] = useState('5');
  const [includeExamples, setIncludeExamples] = useState(true);
  const [includeDiagram, setIncludeDiagram] = useState(false);
  const [includeFlowchart, setIncludeFlowchart] = useState(false);
  const [result, setResult] = useState('');
  const [flashcards, setFlashcards] = useState<SavedFlashCard[]>([]);
  const [cardRatings, setCardRatings] = useState<Record<number, 'known' | 'practice'>>({});
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [exportError, setExportError] = useState('');
  const [fileStatus, setFileStatus] = useState('');
  const [attachments, setAttachments] = useState<StudyAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const resultContentRef = useRef<HTMLDivElement>(null);
  const [sessions, setSessions] = useLocalStorage<StudySession[]>(STORAGE_KEYS.STUDY_SESSIONS, []);
  const [studyFiles, setStudyFiles] = useLocalStorage<StudyFile[]>(STORAGE_KEYS.FILES, []);

  useEffect(() => {
    setMounted(true);
    folderInputRef.current?.setAttribute('webkitdirectory', '');
    folderInputRef.current?.setAttribute('directory', '');
  }, []);

  useEffect(() => {
    const resultElement = resultContentRef.current;
    if (!resultElement) return;
    const blocks = Array.from(resultElement.querySelectorAll<HTMLElement>('pre.code-block'));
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

          // Some model responses put a concept diagram and a flowchart in one
          // Mermaid fence, or omit the fence language. Split and recognize both.
          const lines = source.split('\n');
          const starts = lines.reduce<number[]>((indices, line, lineIndex) => {
            if (/^\s*(?:graph|flowchart)\s+(?:TB|TD|BT|RL|LR)\s*$/i.test(line)) indices.push(lineIndex);
            return indices;
          }, []);
          if (language !== 'mermaid' && starts.length === 0) continue;

          const boundaries = starts.length ? starts : [0];
          const definitions = boundaries.map((start, index) =>
            lines.slice(start, boundaries[index + 1] ?? lines.length)
              .join('\n')
              .replace(/^\s*-{3,}\s*$/gm, '')
              .trim(),
          ).filter(Boolean);
          const rendered: string[] = [];
          for (const definition of definitions) {
            try {
              const { svg } = await mermaid.render(`notesnest-diagram-${Date.now()}-${diagramNumber++}`, definition);
              rendered.push(svg);
            } catch {
              // Leave invalid diagrams as source so the study content is not lost.
              rendered.length = 0;
              break;
            }
          }
          if (cancelled) return;
          if (rendered.length) {
            const visual = document.createElement('div');
            visual.className = 'mermaid-output';
            visual.setAttribute('role', 'group');
            visual.setAttribute('aria-label', 'Generated study diagrams');
            visual.innerHTML = rendered.join('');
            block.replaceWith(visual);
          }
        }
      } catch {
        // Mermaid is optional at runtime; the source remains available in the result.
      }
    })();

    return () => { cancelled = true; };
  }, [result]);

  const handleMaterialFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const files = Array.from(fileList);
    setFileStatus(`Reading ${files.length} ${files.length === 1 ? 'file' : 'files'}…`);
    setError('');
    const loaded: string[] = [];
    const newAttachments: StudyAttachment[] = [];
    const rejected: string[] = [];
    let attachmentBytes = attachments.reduce((total, item) => total + item.size, 0);

    for (const file of files) {
      const extension = file.name.split('.').pop()?.toLowerCase();
      try {
        let text = '';
        if (extension === 'txt' || extension === 'md' || extension === 'csv') {
          text = await file.text();
        } else if (['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif'].includes(extension || '')) {
          if (newAttachments.length + attachments.length >= 10) {
            rejected.push(`${file.name} (10-file limit)`);
            continue;
          }
          if (file.size > 10_000_000 || attachmentBytes + file.size > 15_000_000) {
            rejected.push(`${file.name} (file-size limit)`);
            continue;
          }
          const mimeType = extension === 'pdf' ? 'application/pdf'
            : extension === 'png' ? 'image/png'
              : extension === 'webp' ? 'image/webp'
                : extension === 'gif' ? 'image/gif' : 'image/jpeg';
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read file'));
            reader.onerror = () => reject(new Error('Could not read file'));
            reader.readAsDataURL(file);
          });
          newAttachments.push({ fileName: file.webkitRelativePath || file.name, mimeType, dataUrl, size: file.size });
          attachmentBytes += file.size;
          continue;
        } else {
          rejected.push(file.name);
          continue;
        }

        if (!text.trim()) {
          rejected.push(`${file.name} (no readable text)`);
          continue;
        }
        loaded.push(`--- ${file.webkitRelativePath || file.name} ---\n${text.trim()}`);
      } catch {
        rejected.push(`${file.name} (could not read)`);
      }
    }

    if (loaded.length) {
      const combined = [material.trim(), ...loaded].filter(Boolean).join('\n\n');
      setMaterial(combined.slice(0, MAX_STUDY_MATERIAL_CHARACTERS));
      setResult('');
      setSaved(false);
    }
    if (newAttachments.length) {
      setAttachments((previous) => [...previous, ...newAttachments]);
      setResult('');
      setSaved(false);
    }
    const added = loaded.length + newAttachments.length;
    setFileStatus(added
      ? `Added ${added} ${added === 1 ? 'file' : 'files'}${rejected.length ? `; skipped ${rejected.join(', ')}` : ''}.`
      : `No readable supported files were added${rejected.length ? `: ${rejected.join(', ')}` : '.'}`);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (folderInputRef.current) folderInputRef.current.value = '';
  };

  const generate = async (refinement?: string) => {
    if ((!material.trim() && attachments.length === 0) || !topic.trim()) {
      setError('Add notes or a supported file, then enter a topic to continue.');
      return;
    }
    if (taskType === 'exam-answer' && (!Number.isInteger(Number(marks)) || Number(marks) < 1 || Number(marks) > 100)) {
      setError('Enter a mark value from 1 to 100.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const response = await generateStudyContent({
        material: material.trim(), attachments, taskType, topic: topic.trim(),
        marks: taskType === 'exam-answer' ? Number(marks) : undefined,
        includeExamples: taskType === 'exam-answer' ? includeExamples : undefined,
        includeDiagram: taskType !== 'flashcards' ? includeDiagram : undefined,
        includeFlowchart: taskType !== 'flashcards' ? includeFlowchart : undefined,
        refinement, previousResult: refinement ? result : undefined,
      });
      if (response.error) {
        setError(response.error);
        return;
      }
      if (taskType === 'flashcards') {
        if (!response.flashcards?.length) {
          setError('No flashcards were returned. Please try generating them again.');
          return;
        }
        const cards = response.flashcards.map((card) => ({ ...card, id: generateId(), known: false }));
        setFlashcards(cards);
        setCardRatings({});
        setActiveCardIndex(0);
        setAnswerRevealed(false);
        setResult(JSON.stringify(response.flashcards));
      } else {
        setFlashcards([]);
        setCardRatings({});
        setResult(response.content);
      }
      setSaved(false);
    } catch {
      setError('Could not generate a response. Your notes are still here; please try again.');
    } finally {
      setBusy(false);
    }
  };

  const saveResult = () => {
    if (!result.trim() || saved) return;
    if (taskType === 'flashcards') {
      if (!flashcards.length) return;
      const now = new Date().toISOString();
      const deck: StudyFile = {
        id: generateId(),
        name: `${topic.trim() || 'Study'} flashcards`,
        type: 'flashcards',
        folderId: '',
        content: JSON.stringify({ cards: flashcards.map((card, index) => ({ ...card, known: cardRatings[index] === 'known' })) }),
        createdAt: now,
        updatedAt: now,
      };
      setStudyFiles((previous) => [...previous, deck]);
      setSaved(true);
      return;
    }
    const session: StudySession = {
      id: generateId(), materialContent: [material.trim(), attachments.length ? `Attached files: ${attachments.map((file) => file.fileName).join(', ')}` : ''].filter(Boolean).join('\n\n'), taskType,
      topic: topic.trim(), marks: taskType === 'exam-answer' ? Number(marks) : undefined,
      result, refinements: [], createdAt: new Date().toISOString(),
    };
    setSessions((previous) => [...previous, session]);
    setSaved(true);
  };

  const openStudySession = (session: StudySession) => {
    if (session.taskType !== 'revise' && session.taskType !== 'exam-answer') return;
    setMaterial(session.materialContent.slice(0, MAX_STUDY_MATERIAL_CHARACTERS));
    setAttachments([]);
    setTaskType(session.taskType);
    setTopic(session.topic ?? '');
    setMarks(String(session.marks ?? 5));
    setResult(session.result);
    setFlashcards([]);
    setCardRatings({});
    setActiveCardIndex(0);
    setAnswerRevealed(false);
    setError('');
    setSaved(true);
    window.setTimeout(() => document.getElementById('result-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  const historySessions = sessions
    .filter((session) => session.taskType === 'revise' || session.taskType === 'exam-answer')
    .slice()
    .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));

  const exportResult = async (format: 'pdf' | 'docx') => {
    const taskTitle = tasks.find((task) => task.id === taskType)?.title ?? 'Study result';
    const title = `${topic.trim() || 'Study material'} — ${taskTitle}${taskType === 'exam-answer' ? ` (${marks} marks)` : ''}`;
    const content = taskType === 'flashcards'
      ? flashcards.map((card, index) => {
          const rating = cardRatings[index];
          const progress = rating ? `\n\nProgress: ${rating === 'known' ? 'Known' : 'Need practice'}` : '';
          return `## Card ${index + 1}\n\n**Question:** ${card.question}\n\n**Answer:** ${card.answer}${progress}`;
        }).join('\n\n')
      : result;

    if (!content.trim()) return;
    setExportError('');
    setExporting(format);
    try {
      const filename = studyExportFilename(title, format);
      if (format === 'pdf') await downloadStudyPdf(title, content, filename);
      else await downloadStudyDocx(title, content, filename);
    } catch {
      setExportError(`Could not create the ${format === 'pdf' ? 'PDF' : 'Word'} file. Please try again.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <main className="min-h-screen px-4 py-8" style={{ backgroundColor: 'var(--color-background)' }}>
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 text-center">
          <h1 className="text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>Study Assistant</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>Turn your notes into focused revision material.</p>
        </header>

        <div className="mb-6 rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: 'var(--color-nav-active-bg)', borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}>
          NotesNest uses Gemini’s free tier. Your notes and attached files are sent to Google only when you choose Generate; free-tier prompts may be used to improve Google products. Handwriting can be misread, so review the result. Never paste your API key into this page.
        </div>

        <section className="card rounded-2xl p-5 sm:p-7" aria-labelledby="material-title">
          <h2 id="material-title" className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>1. Add your study notes</h2>
          <label htmlFor="study-material" className="mb-2 mt-4 block text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Paste text from your notes</label>
          <textarea
            id="study-material" value={material} maxLength={MAX_STUDY_MATERIAL_CHARACTERS} rows={8}
            onChange={(event) => setMaterial(event.target.value)}
            placeholder="Paste a topic or section from your notes here…"
            className="w-full resize-y rounded-xl border px-4 py-3 text-sm leading-6 outline-none focus:ring-2"
            style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.gif"
            multiple
            className="sr-only"
            aria-label="Choose study files"
            onChange={(event) => void handleMaterialFiles(event.target.files)}
          />
          <input
            ref={folderInputRef}
            type="file"
            accept=".pdf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.gif"
            multiple
            className="sr-only"
            aria-label="Choose a folder of study materials"
            onChange={(event) => void handleMaterialFiles(event.target.files)}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm">
              Add files
            </button>
            <button type="button" onClick={() => folderInputRef.current?.click()} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm">
              Add a folder
            </button>
            <span className="self-center text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              PDFs are read page by page; diagrams, charts, and flowcharts are interpreted with their labels and connections. Scans are read visually. Also accepts images, TXT, Markdown, or CSV. Up to 10 visual files, 15 MB total.
            </span>
          </div>
          {fileStatus && <p role="status" className="mt-2 text-xs" style={{ color: 'var(--color-text-secondary)' }}>{fileStatus}</p>}
          {attachments.length > 0 && (
            <ul className="mt-3 space-y-2" aria-label="Attached visual study materials">
              {attachments.map((attachment, index) => (
                <li key={`${attachment.fileName}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}>
                  <span className="min-w-0 truncate">{attachment.fileName} <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>({Math.ceil(attachment.size / 1024)} KB)</span></span>
                  <button type="button" onClick={() => setAttachments((previous) => previous.filter((_, itemIndex) => itemIndex !== index))} className="btn btn-ghost shrink-0 rounded-md px-2 py-1 text-xs" aria-label={`Remove ${attachment.fileName}`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-1 text-right text-xs" style={{ color: 'var(--color-text-secondary)' }}>{material.length.toLocaleString('en-US')} / {MAX_STUDY_MATERIAL_CHARACTERS.toLocaleString('en-US')} characters</div>
        </section>

        <section className="card mt-5 rounded-2xl p-5 sm:p-7" aria-labelledby="task-title">
          <h2 id="task-title" className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>2. Choose what you want to make</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {tasks.map((task) => (
              <button key={task.id} type="button" aria-pressed={taskType === task.id}
                onClick={() => { setTaskType(task.id); setResult(''); setFlashcards([]); setCardRatings({}); setError(''); setSaved(false); }}
                className="rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2"
                style={{ backgroundColor: taskType === task.id ? 'var(--color-nav-active-bg)' : 'var(--color-surface)', borderColor: taskType === task.id ? 'var(--color-primary)' : 'var(--color-border)', color: 'var(--color-text)' }}>
                <span className="block text-sm font-semibold">{task.title}</span>
                <span className="mt-1 block text-xs leading-5" style={{ color: 'var(--color-text-secondary)' }}>{task.description}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="study-topic" className="mb-2 block text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>{taskType === 'exam-answer' ? 'Question or topic' : 'Topic'}</label>
              <input id="study-topic" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder={taskType === 'exam-answer' ? 'e.g. Explain how photosynthesis works' : 'e.g. Semiconductor diodes'}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:ring-2"
                style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
              {taskType === 'exam-answer' && <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>Enter the full exam question for a more focused answer.</p>}
            </div>
            {taskType === 'exam-answer' && <div>
              <label htmlFor="answer-marks" className="mb-2 block text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>Marks</label>
              <input id="answer-marks" type="number" min={1} max={100} value={marks} onChange={(event) => setMarks(event.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:ring-2"
                style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
              <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>The answer length and detail will adapt to the marks.</p>
            </div>}
          </div>
          {taskType === 'exam-answer' && <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}>
            <input type="checkbox" checked={includeExamples} onChange={(event) => setIncludeExamples(event.target.checked)} className="mt-0.5 accent-[var(--color-primary)]" />
            <span><span className="block font-medium">Explain with examples</span><span className="mt-1 block text-xs" style={{ color: 'var(--color-text-secondary)' }}>Adds clearly labeled Example lines and explains how they support the answer.</span></span>
          </label>}
          {taskType !== 'flashcards' && <fieldset className="mt-4 rounded-xl border p-3" style={{ borderColor: 'var(--color-border)' }}>
            <legend className="px-1 text-sm font-medium" style={{ color: 'var(--color-text)' }}>Optional visuals</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--color-text)' }}>
                <input type="checkbox" checked={includeDiagram} onChange={(event) => setIncludeDiagram(event.target.checked)} className="accent-[var(--color-primary)]" />
                Include a diagram
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: 'var(--color-text)' }}>
                <input type="checkbox" checked={includeFlowchart} onChange={(event) => setIncludeFlowchart(event.target.checked)} className="accent-[var(--color-primary)]" />
                Include a flowchart
              </label>
            </div>
          </fieldset>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => generate()} disabled={busy || !mounted} className="btn btn-primary rounded-xl px-5 py-3 text-sm font-semibold disabled:cursor-wait disabled:opacity-60">
              {busy ? 'Preparing your study material…' : 'Generate'}
            </button>
            <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Responses should be based on your notes.</span>
          </div>
          {error && <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">{error}</p>}
        </section>

        {result && <section className="card mt-5 rounded-2xl p-5 sm:p-7" aria-labelledby="result-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="result-title" className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>Your {tasks.find((task) => task.id === taskType)?.title.toLowerCase()}</h2>
            {saved && <span className="text-sm font-medium" style={{ color: 'var(--color-primary)' }}>Saved to study materials</span>}
          </div>
          {taskType === 'flashcards' && flashcards.length > 0 ? <div className="mt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              <span>Card {activeCardIndex + 1} of {flashcards.length}</span>
              <span aria-live="polite">Known: {Object.values(cardRatings).filter((rating) => rating === 'known').length} · Need practice: {Object.values(cardRatings).filter((rating) => rating === 'practice').length}</span>
            </div>
            <div className="min-h-52 rounded-xl border p-5 sm:p-7" style={{ backgroundColor: 'var(--color-background)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}>
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>{answerRevealed ? 'Answer' : 'Question'}</p>
              <p className="mt-3 whitespace-pre-wrap text-base leading-7">{answerRevealed ? flashcards[activeCardIndex].answer : flashcards[activeCardIndex].question}</p>
              <button type="button" onClick={() => setAnswerRevealed((revealed) => !revealed)} className="btn btn-ghost mt-5 rounded-lg border px-3 py-2 text-sm" aria-expanded={answerRevealed}>
                {answerRevealed ? 'Show question' : 'Reveal answer'}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button type="button" onClick={() => { setActiveCardIndex((index) => Math.max(0, index - 1)); setAnswerRevealed(false); }} disabled={activeCardIndex === 0} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Previous</button>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setCardRatings((ratings) => ({ ...ratings, [activeCardIndex]: 'practice' }))} aria-pressed={cardRatings[activeCardIndex] === 'practice'} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm" style={cardRatings[activeCardIndex] === 'practice' ? { borderColor: 'var(--color-primary)', backgroundColor: 'var(--color-nav-active-bg)' } : undefined}>Need practice</button>
                <button type="button" onClick={() => setCardRatings((ratings) => ({ ...ratings, [activeCardIndex]: 'known' }))} aria-pressed={cardRatings[activeCardIndex] === 'known'} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm" style={cardRatings[activeCardIndex] === 'known' ? { borderColor: 'var(--color-primary)', backgroundColor: 'var(--color-nav-active-bg)' } : undefined}>Known</button>
              </div>
              <button type="button" onClick={() => { setActiveCardIndex((index) => Math.min(flashcards.length - 1, index + 1)); setAnswerRevealed(false); }} disabled={activeCardIndex === flashcards.length - 1} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Next</button>
            </div>
          </div> : <div ref={resultContentRef} className="markdown-result mt-4 rounded-xl px-4 py-4 text-sm leading-7" style={{ backgroundColor: 'var(--color-background)', color: 'var(--color-text)' }} dangerouslySetInnerHTML={{ __html: renderMarkdown(result) }} />}
          <div className="mt-4 flex flex-wrap gap-2">
            {taskType !== 'flashcards' && refinements.map((item) => <button key={item.label} type="button" onClick={() => generate(item.prompt)} disabled={busy} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm disabled:opacity-50">{item.label}</button>)}
            <button type="button" onClick={() => void exportResult('pdf')} disabled={exporting !== null} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm disabled:opacity-50">{exporting === 'pdf' ? 'Preparing PDF…' : 'Download PDF'}</button>
            <button type="button" onClick={() => void exportResult('docx')} disabled={exporting !== null} className="btn btn-ghost rounded-lg border px-3 py-2 text-sm disabled:opacity-50">{exporting === 'docx' ? 'Preparing Word file…' : 'Download Word'}</button>
            <button type="button" onClick={saveResult} disabled={saved} className="btn btn-primary rounded-lg px-3 py-2 text-sm disabled:opacity-60">{saved ? 'Saved' : 'Save result'}</button>
            <button type="button" onClick={() => { setResult(''); setFlashcards([]); setCardRatings({}); setSaved(false); }} className="btn btn-ghost rounded-lg px-3 py-2 text-sm">Clear result</button>
          </div>
          {exportError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{exportError}</p>}
        </section>}

        <section className="card mt-5 rounded-2xl p-5 sm:p-7" aria-labelledby="history-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="history-title" className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>Study history</h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>Reopen saved revision summaries and exam answers.</p>
            </div>
            {mounted && <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>{historySessions.length} saved {historySessions.length === 1 ? 'result' : 'results'}</span>}
          </div>
          {!mounted ? <p className="mt-4 text-sm" style={{ color: 'var(--color-text-secondary)' }}>Loading saved history…</p>
            : historySessions.length === 0 ? <p className="mt-4 rounded-xl border p-4 text-sm" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}>Saved summaries and exam answers will appear here. Use “Save result” after generating an answer.</p>
              : <ul className="mt-4 space-y-3">
                {historySessions.map((session) => {
                  const isExamAnswer = session.taskType === 'exam-answer';
                  return <li key={session.id} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="min-w-0">
                      <p className="font-medium" style={{ color: 'var(--color-text)' }}>{session.topic || (isExamAnswer ? 'Exam answer' : 'Revision summary')}</p>
                      <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>{isExamAnswer ? `Exam answer${session.marks ? ` · ${session.marks} marks` : ''}` : 'Revision summary'} · {new Date(session.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
                      <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm" style={{ color: 'var(--color-text-secondary)' }}>{session.result}</p>
                    </div>
                    <button type="button" onClick={() => openStudySession(session)} className="btn btn-ghost shrink-0 self-start rounded-lg border px-3 py-2 text-sm sm:self-center" style={{ borderColor: 'var(--color-border)' }}>Open result</button>
                  </li>;
                })}
              </ul>}
          <p className="mt-4 text-xs" style={{ color: 'var(--color-text-secondary)' }}>Flashcard decks are saved separately in Files.</p>
        </section>

        <p className="mt-5 text-center text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          {mounted ? `${sessions.length} saved study ${sessions.length === 1 ? 'result' : 'results'} · ${studyFiles.filter((file) => file.type === 'flashcards').length} saved flashcard ${studyFiles.filter((file) => file.type === 'flashcards').length === 1 ? 'deck' : 'decks'}` : 'Loading saved results…'}
        </p>
      </div>
    </main>
  );
}
