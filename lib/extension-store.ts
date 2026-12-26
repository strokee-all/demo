import fs from 'node:fs';
import path from 'node:path';
import type { Investigation } from './types';

const STORE_FILE = path.join('/tmp', 'invoiceshield-extension-scans.json');
const MAX_STORED_SCANS = 200;

let memoryCache: Investigation[] | null = null;

function readStore(): Investigation[] {
  if (memoryCache !== null) return memoryCache;
  try {
    if (!fs.existsSync(STORE_FILE)) {
      memoryCache = [];
      return memoryCache;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    memoryCache = Array.isArray(parsed) ? (parsed as Investigation[]) : [];
    return memoryCache;
  } catch {
    memoryCache = [];
    return memoryCache;
  }
}

function writeStore(items: Investigation[]): void {
  const trimmed = items.slice(0, MAX_STORED_SCANS);
  memoryCache = trimmed;
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(trimmed), 'utf-8');
  } catch {
    // Keep memory cache working even if filesystem is read-only
  }
}

export function listExtensionScans(): Investigation[] {
  return [...readStore()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getExtensionScanById(id: string): Investigation | null {
  return readStore().find((item) => item.id === id) ?? null;
}

export function saveExtensionScan(investigation: Investigation): Investigation {
  const existing = readStore().filter((item) => item.id !== investigation.id);
  writeStore([investigation, ...existing]);
  return investigation;
}

export function removeExtensionScan(id: string): boolean {
  const existing = readStore();
  const next = existing.filter((item) => item.id !== id);
  if (next.length === existing.length) return false;
  writeStore(next);
  return true;
}

export function clearExtensionScans(): void {
  writeStore([]);
}

/**
 * Returns CORS headers allowing Chrome/Edge extensions and same-origin
 * dashboard requests to communicate with prototype API endpoints.
 */
export function buildExtensionCorsHeaders(originHeader: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };

  if (
    originHeader &&
    (originHeader.startsWith('chrome-extension://') ||
      originHeader.startsWith('moz-extension://') ||
      originHeader === 'https://mail.google.com' ||
      originHeader === 'http://localhost:3000' ||
      originHeader.startsWith('https://ais-dev-') ||
      originHeader.startsWith('https://ais-pre-'))
  ) {
    headers['Access-Control-Allow-Origin'] = originHeader;
  }

  return headers;
}
