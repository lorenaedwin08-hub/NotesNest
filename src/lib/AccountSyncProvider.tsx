'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { STORAGE_KEYS } from '@/lib/storage';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { clearStudyFileBlobs, getStudyFileBlob, saveStudyFileBlob } from '@/lib/study-file-store';
import type { StudyFile } from '@/lib/types';

type SyncStatus = 'disabled' | 'signed-out' | 'loading' | 'ready' | 'error';
type CloudValue = { user_id: string; key: string; value: unknown; updated_at: string };
interface AccountSyncContextValue {
  configured: boolean;
  status: SyncStatus;
  user: User | null;
  syncError: string;
  signOut: () => Promise<void>;
  retry: () => void;
}

const AccountSyncContext = createContext<AccountSyncContextValue | null>(null);
const SYNC_USER_KEY = 'notesnest-cloud-user-id';
const SYNC_KEYS = Object.values(STORAGE_KEYS);
const FILES_KEY = STORAGE_KEYS.FILES;

/**
 * The theme provider stores "light" and "dark" as plain strings.
 * All other NotesNest storage keys are JSON-encoded.
 */
function readLocalValue(key: string, raw: string): unknown {
  if (key === STORAGE_KEYS.THEME) {
    return raw === 'light' || raw === 'dark' ? raw : undefined;
  }
  return JSON.parse(raw) as unknown;
}

function parseLocalData(): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const key of SYNC_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const value = readLocalValue(key, raw);
        if (value !== undefined) data[key] = value;
      }
    } catch {
      // Skip corrupt local values; the other keys can still be synced.
    }
  }
  return data;
}

function mergeValue(cloudValue: unknown, localValue: unknown): unknown {
  if (Array.isArray(cloudValue) && Array.isArray(localValue)) {
    const rows = new Map<string, unknown>();
    for (const [index, item] of [...cloudValue, ...localValue].entries()) {
      const id = item && typeof item === 'object' && 'id' in item && typeof item.id === 'string'
        ? item.id
        : `row-${index}-${JSON.stringify(item)}`;
      rows.set(id, item);
    }
    return [...rows.values()];
  }
  return localValue ?? cloudValue;
}

function dispatchLocalChange(key: string, value: unknown) {
  window.dispatchEvent(new CustomEvent('notesnest-storage-change', { detail: { key, value } }));
}

function writeLocalValue(key: string, value: unknown) {
  if (value === undefined) localStorage.removeItem(key);
  else localStorage.setItem(key, key === STORAGE_KEYS.THEME ? String(value) : JSON.stringify(value));
  dispatchLocalChange(key, value);
}

function localFileIds(files: unknown): string[] {
  if (!Array.isArray(files)) return [];
  return files.flatMap((file) => file && typeof file === 'object' && 'storageId' in file && typeof file.storageId === 'string'
    ? [file.storageId]
    : []);
}

function defaultValue(key: string): unknown {
  if ([STORAGE_KEYS.EXAMS, STORAGE_KEYS.TASKS, STORAGE_KEYS.TIMER_SESSIONS, STORAGE_KEYS.REMINDERS,
    STORAGE_KEYS.FILES, STORAGE_KEYS.FOLDERS, STORAGE_KEYS.STUDY_SESSIONS].includes(key as never)) return [];
  return undefined;
}

export function AccountSyncProvider({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const [status, setStatus] = useState<SyncStatus>(configured ? 'loading' : 'disabled');
  const [user, setUser] = useState<User | null>(null);
  const [syncError, setSyncError] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const applyingRemote = useRef(false);
  const currentUserId = useRef<string | null>(null);
  const activeAccount = useRef<User | null>(null);
  const readyRef = useRef(false);
  const loadingAccountId = useRef<string | null>(null);
  const activeChannel = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);
  const syncTimers = useRef<Map<string, number>>(new Map());
  const knownFileIds = useRef<string[]>([]);

  useEffect(() => {
    if (!configured) {
      setStatus('disabled');
      return;
    }

    const supabase = createClient();
    let disposed = false;
    let hydrationVersion = 0;
    let sessionResolved = false;

    const syncBlobs = async (accountId: string, filesValue: unknown) => {
      const files = Array.isArray(filesValue) ? filesValue as StudyFile[] : [];
      const storage = supabase.storage.from('study-files');
      for (const file of files) {
        if (currentUserId.current !== accountId) return;
        if (!file.storageId) continue;
        const path = `${accountId}/${file.storageId}`;
        let localBlob: Blob | undefined;
        try { localBlob = await getStudyFileBlob(file.storageId); } catch { localBlob = undefined; }
        if (localBlob) {
          const { error } = await storage.upload(path, localBlob, { upsert: true, contentType: file.mimeType || localBlob.type || 'application/octet-stream' });
          if (error) throw error;
        } else {
          const { data, error } = await storage.download(path);
          if (error) throw error;
          await saveStudyFileBlob(file.storageId, data);
        }
      }
      knownFileIds.current = localFileIds(files);
    };

    const loadAccount = async (account: User) => {
      const version = ++hydrationVersion;
      setStatus('loading');
      setSyncError('');
      setUser(account);
      activeAccount.current = account;
      readyRef.current = false;
      loadingAccountId.current = account.id;
      try {
        const priorAccountId = localStorage.getItem(SYNC_USER_KEY);
        if (priorAccountId && priorAccountId !== account.id) {
          applyingRemote.current = true;
          for (const key of SYNC_KEYS) localStorage.removeItem(key);
          try { await clearStudyFileBlobs(); } catch { /* An empty cache can be rebuilt from private cloud storage. */ }
          applyingRemote.current = false;
        }

        const localData = parseLocalData();
        const { data: rows, error } = await supabase.from('user_data').select('key,value').eq('user_id', account.id);
        if (error) throw error;
        if (disposed || version !== hydrationVersion) return;

        const cloudData: Record<string, unknown> = {};
        for (const row of (rows ?? []) as Array<{ key: string; value: unknown }>) cloudData[row.key] = row.value;
        const merged: Record<string, unknown> = {};
        for (const key of SYNC_KEYS) {
          const value = mergeValue(cloudData[key], localData[key]);
          if (value !== undefined) merged[key] = value;
        }

        applyingRemote.current = true;
        for (const key of SYNC_KEYS) {
          if (merged[key] !== undefined) writeLocalValue(key, merged[key]);
          else if (cloudData[key] === undefined) writeLocalValue(key, defaultValue(key));
        }
        localStorage.setItem(SYNC_USER_KEY, account.id);
        applyingRemote.current = false;

        const rowsToSave = Object.entries(merged).map(([key, value]) => ({
          user_id: account.id, key, value, updated_at: new Date().toISOString(),
        }));
        if (rowsToSave.length) {
          const { error: saveError } = await supabase.from('user_data').upsert(rowsToSave, { onConflict: 'user_id,key' });
          if (saveError) throw saveError;
        }
        await syncBlobs(account.id, merged[FILES_KEY]);
        if (disposed || version !== hydrationVersion) return;
        currentUserId.current = account.id;
        loadingAccountId.current = null;
        readyRef.current = true;
        setStatus('ready');

        if (activeChannel.current) await supabase.removeChannel(activeChannel.current);
        activeChannel.current = supabase.channel(`notesnest-data-${account.id}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'user_data', filter: `user_id=eq.${account.id}` }, async (payload) => {
            if (disposed || currentUserId.current !== account.id) return;
            const oldRow = payload.old as Partial<CloudValue>;
            if (payload.eventType === 'DELETE' && typeof oldRow.key === 'string') {
              applyingRemote.current = true;
              writeLocalValue(oldRow.key, defaultValue(oldRow.key));
              applyingRemote.current = false;
              return;
            }
            const remoteRow = payload.new as CloudValue;
            if (!remoteRow.key || !SYNC_KEYS.includes(remoteRow.key as never)) return;
            const cachedValue = localStorage.getItem(remoteRow.key);
            if (cachedValue) {
              try {
                const parsed = readLocalValue(remoteRow.key, cachedValue);
                if (parsed !== undefined && JSON.stringify(parsed) === JSON.stringify(remoteRow.value)) return;
              } catch { /* Replace invalid cached data with the cloud value. */ }
            }
            applyingRemote.current = true;
            writeLocalValue(remoteRow.key, remoteRow.value);
            if (remoteRow.key === FILES_KEY) await syncBlobs(account.id, remoteRow.value);
            applyingRemote.current = false;
          })
          .subscribe();
      } catch (cause) {
        applyingRemote.current = false;
        if (disposed || version !== hydrationVersion) return;
        loadingAccountId.current = null;
        readyRef.current = false;
        setSyncError(cause instanceof Error ? cause.message : 'Could not load your synced study data.');
        setStatus('error');
      }
    };

    const handleSession = (nextUser: User | null) => {
      const nextId = nextUser?.id ?? null;
      if (currentUserId.current === nextId && (readyRef.current || (nextId !== null && loadingAccountId.current === nextId) || (nextId === null && sessionResolved))) return;
      currentUserId.current = nextId;
      sessionResolved = true;
      if (nextUser) void loadAccount(nextUser);
      else {
        hydrationVersion++;
        setUser(null);
        activeAccount.current = null;
        readyRef.current = false;
        loadingAccountId.current = null;
        setSyncError('');
        knownFileIds.current = [];
        setStatus('signed-out');
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => handleSession(session?.user ?? null));
    });
    void supabase.auth.getUser().then(({ data, error }) => {
      if (disposed) return;
      if (error) setSyncError(error.message);
      handleSession(data.user ?? null);
    }).catch((cause: unknown) => {
      if (!disposed) {
        setSyncError(cause instanceof Error ? cause.message : 'Could not check your sign-in session.');
        setStatus('error');
      }
    });

    const pushKey = async (account: User, key: string) => {
      if (currentUserId.current !== account.id || !readyRef.current) return;
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) {
          const { error } = await supabase.from('user_data').delete().eq('user_id', account.id).eq('key', key);
          if (error) throw error;
          if (key === FILES_KEY) {
            const removed = knownFileIds.current.map((id) => `${account.id}/${id}`);
            if (removed.length) await supabase.storage.from('study-files').remove(removed);
            knownFileIds.current = [];
          }
          return;
        }
        const value = readLocalValue(key, raw);
        if (value === undefined) return;
        const { error } = await supabase.from('user_data').upsert({ user_id: account.id, key, value, updated_at: new Date().toISOString() }, { onConflict: 'user_id,key' });
        if (error) throw error;
        if (key === FILES_KEY) {
          const nextIds = localFileIds(value);
          const removedIds = knownFileIds.current.filter((id) => !nextIds.includes(id));
          if (removedIds.length) await supabase.storage.from('study-files').remove(removedIds.map((id) => `${account.id}/${id}`));
          await syncBlobs(account.id, value);
        }
        setSyncError('');
      } catch (cause) {
        if (!disposed) setSyncError(cause instanceof Error ? cause.message : 'A change could not be synced yet.');
      }
    };

    const scheduleKeySync = (key: string) => {
      if (!SYNC_KEYS.includes(key as never) || applyingRemote.current) return;
      const account = activeAccount.current;
      const accountId = currentUserId.current;
      if (!account || !accountId || account.id !== accountId || !readyRef.current) return;
      const previous = syncTimers.current.get(key);
      if (previous) window.clearTimeout(previous);
      const timer = window.setTimeout(() => void pushKey(account, key), 350);
      syncTimers.current.set(key, timer);
    };

    const onLocalChange = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string }>).detail;
      if (detail?.key) scheduleKeySync(detail.key);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key) scheduleKeySync(event.key);
    };
    window.addEventListener('notesnest-storage-change', onLocalChange);
    window.addEventListener('storage', onStorage);

    return () => {
      disposed = true;
      authListener.subscription.unsubscribe();
      window.removeEventListener('notesnest-storage-change', onLocalChange);
      window.removeEventListener('storage', onStorage);
      for (const timer of syncTimers.current.values()) window.clearTimeout(timer);
      syncTimers.current.clear();
      if (activeChannel.current) void supabase.removeChannel(activeChannel.current);
    };
    // Auth state is handled by the subscription; refs keep async listeners current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured, retryToken]);

  const value = useMemo<AccountSyncContextValue>(() => ({
    configured, status, user, syncError,
    signOut: async () => {
      document.cookie = 'notesnest-local-mode=; Max-Age=0; Path=/; SameSite=Lax';
      if (configured) await createClient().auth.signOut();
    },
    retry: () => setRetryToken((token) => token + 1),
  }), [configured, status, user, syncError]);

  if (status === 'loading') return <main className="flex min-h-screen items-center justify-center px-4 text-center" style={{ color: 'var(--color-text-secondary)' }}>Loading your private study data…</main>;
  if (status === 'error' && configured) return <main className="flex min-h-screen items-center justify-center px-4"><section className="card w-full max-w-lg rounded-2xl p-6"><h1 className="text-xl font-semibold" style={{ color: 'var(--color-text)' }}>Couldn’t sync your study data</h1><p className="mt-2 text-sm" style={{ color: 'var(--color-text-secondary)' }}>{syncError}</p><div className="mt-4 flex gap-3"><button type="button" onClick={() => setRetryToken((token) => token + 1)} className="btn btn-primary rounded-lg px-4 py-2">Try again</button><button type="button" onClick={() => { void createClient().auth.signOut().then(() => window.location.assign('/login')); }} className="btn btn-ghost rounded-lg border px-4 py-2">Sign out</button></div></section></main>;

  return <AccountSyncContext.Provider value={value}>{children}</AccountSyncContext.Provider>;
}

export function useAccountSync() {
  const value = useContext(AccountSyncContext);
  if (!value) throw new Error('useAccountSync must be used within AccountSyncProvider.');
  return value;
}
