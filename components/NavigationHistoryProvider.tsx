'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';

interface NavHistoryState {
  entries: string[];
  index: number;
}

const STORAGE_KEY = 'invoiceshield_nav_history_v1';
const MAX_ENTRIES = 50;
const EMPTY_SNAPSHOT: NavHistoryState = { entries: [], index: -1 };

let state: NavHistoryState = EMPTY_SNAPSHOT;
let loadedFromStorage = false;
let pendingJumpIndex: number | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function persistState(next: NavHistoryState) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function ensureLoaded() {
  if (loadedFromStorage || typeof window === 'undefined') return;
  loadedFromStorage = true;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<NavHistoryState>;
    if (
      Array.isArray(parsed.entries) &&
      parsed.entries.every((e) => typeof e === 'string') &&
      typeof parsed.index === 'number' &&
      parsed.index >= 0 &&
      parsed.index < parsed.entries.length
    ) {
      state = {
        entries: parsed.entries.slice(-MAX_ENTRIES),
        index: Math.min(parsed.index, Math.min(parsed.entries.length, MAX_ENTRIES) - 1),
      };
    }
  } catch {
    state = EMPTY_SNAPSHOT;
  }
}

function recordPath(pathname: string) {
  if (!pathname) return;
  ensureLoaded();

  // If this navigation came from our Undo/Redo buttons, confirm the index without truncating
  if (pendingJumpIndex !== null && state.entries[pendingJumpIndex] === pathname) {
    const next: NavHistoryState = { entries: state.entries, index: pendingJumpIndex };
    pendingJumpIndex = null;
    if (next.index !== state.index) {
      state = next;
      persistState(state);
      emit();
    }
    return;
  }
  pendingJumpIndex = null;

  if (state.index === -1 || state.entries.length === 0) {
    state = { entries: [pathname], index: 0 };
    persistState(state);
    emit();
    return;
  }

  if (state.entries[state.index] === pathname) {
    return;
  }

  // Handle browser native back/forward matching adjacent stack entries
  if (state.index > 0 && state.entries[state.index - 1] === pathname) {
    state = { entries: state.entries, index: state.index - 1 };
    persistState(state);
    emit();
    return;
  }

  if (state.index < state.entries.length - 1 && state.entries[state.index + 1] === pathname) {
    state = { entries: state.entries, index: state.index + 1 };
    persistState(state);
    emit();
    return;
  }

  // Standard forward navigation: truncate redo branch and append the new path
  const truncated = state.entries.slice(0, state.index + 1);
  const appended = [...truncated, pathname];
  const trimmed =
    appended.length > MAX_ENTRIES ? appended.slice(appended.length - MAX_ENTRIES) : appended;
  state = {
    entries: trimmed,
    index: trimmed.length - 1,
  };
  persistState(state);
  emit();
}

function stepTo(targetIndex: number): string | null {
  ensureLoaded();
  if (targetIndex < 0 || targetIndex >= state.entries.length) return null;
  const targetPath = state.entries[targetIndex];
  pendingJumpIndex = targetIndex;
  state = { entries: state.entries, index: targetIndex };
  persistState(state);
  emit();
  return targetPath;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): NavHistoryState {
  ensureLoaded();
  return state;
}

function getServerSnapshot(): NavHistoryState {
  return EMPTY_SNAPSHOT;
}

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Overview',
  '/dashboard': 'Dashboard',
  '/scan': 'Scan Message',
  '/results': 'Analysis Results',
  '/history': 'History',
  '/url-analysis': 'URL Analysis',
  '/extension': 'Browser Extension',
  '/reports': 'Security Reports',
  '/settings': 'Settings',
};

export function formatRouteLabel(path: string | null): string {
  if (!path) return '';
  if (ROUTE_LABELS[path]) return ROUTE_LABELS[path];
  if (path.startsWith('/results/')) return 'Case Results';
  return path.replace(/^\//, '').replace(/-/g, ' ');
}

export function NavigationHistoryProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) {
      recordPath(pathname);
    }
  }, [pathname]);

  return <>{children}</>;
}

export function useNavigationHistory() {
  const router = useRouter();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const canUndo = snapshot.index > 0;
  const canRedo = snapshot.index >= 0 && snapshot.index < snapshot.entries.length - 1;
  const undoTarget = canUndo ? snapshot.entries[snapshot.index - 1] : null;
  const redoTarget = canRedo ? snapshot.entries[snapshot.index + 1] : null;

  const undo = () => {
    if (!canUndo) return;
    const target = stepTo(snapshot.index - 1);
    if (target) {
      router.push(target);
    }
  };

  const redo = () => {
    if (!canRedo) return;
    const target = stepTo(snapshot.index + 1);
    if (target) {
      router.push(target);
    }
  };

  return {
    canUndo,
    canRedo,
    undoTarget,
    redoTarget,
    undoLabel: undoTarget ? formatRouteLabel(undoTarget) : '',
    redoLabel: redoTarget ? formatRouteLabel(redoTarget) : '',
    undo,
    redo,
  };
}
