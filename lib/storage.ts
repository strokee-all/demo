import { buildSeededInvestigations } from './samples';
import type { AppSettings, Investigation, RiskLevel } from './types';

const INVESTIGATIONS_KEY = 'invoiceshield_investigations_v1';
const SETTINGS_KEY = 'invoiceshield_settings_v1';
const URL_HISTORY_KEY = 'invoiceshield_url_history_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  organizationName: 'Harborview Small Business Group',
  analystName: 'Owner / Finance Desk',
  defaultRiskFilter: 'all',
  autoSaveScans: true,
  showDefangedUrlsOnly: true,
  redactEmailsInPdf: false,
  includeUnverifiedSectionInPdf: true,
  retentionDays: 90,
};

/**
 * Database-ready repository contract.
 * Replace this localStorage adapter with a Firestore or PostgreSQL API client
 * without changing any page or component code.
 */
export interface InvestigationRepository {
  list(): Investigation[];
  getById(id: string): Investigation | null;
  save(investigation: Investigation): Investigation;
  update(id: string, patch: Partial<Pick<Investigation, 'title' | 'notes'>>): Investigation | null;
  remove(id: string): boolean;
  replaceAll(items: Investigation[]): void;
  resetToSamples(): Investigation[];
}

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function readStoredInvestigations(): Investigation[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(INVESTIGATIONS_KEY);
    if (!raw) {
      const seeded = buildSeededInvestigations();
      window.localStorage.setItem(INVESTIGATIONS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Investigation[];
  } catch {
    return [];
  }
}

function writeStoredInvestigations(items: Investigation[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(INVESTIGATIONS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues safely
  }
}

export const investigationRepo: InvestigationRepository = {
  list(): Investigation[] {
    const items = readStoredInvestigations();
    return [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getById(id: string): Investigation | null {
    const items = readStoredInvestigations();
    return items.find((item) => item.id === id) ?? null;
  },

  save(investigation: Investigation): Investigation {
    const items = readStoredInvestigations();
    const filtered = items.filter((item) => item.id !== investigation.id);
    const updated = [investigation, ...filtered];
    writeStoredInvestigations(updated);
    return investigation;
  },

  update(id: string, patch: Partial<Pick<Investigation, 'title' | 'notes'>>): Investigation | null {
    const items = readStoredInvestigations();
    const idx = items.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    const nextItem: Investigation = {
      ...items[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const next = [...items];
    next[idx] = nextItem;
    writeStoredInvestigations(next);
    return nextItem;
  },

  remove(id: string): boolean {
    const items = readStoredInvestigations();
    const next = items.filter((item) => item.id !== id);
    if (next.length === items.length) return false;
    writeStoredInvestigations(next);
    return true;
  },

  replaceAll(items: Investigation[]): void {
    writeStoredInvestigations(items);
  },

  resetToSamples(): Investigation[] {
    const seeded = buildSeededInvestigations();
    writeStoredInvestigations(seeded);
    return seeded;
  },
};

export function loadSettings(): AppSettings {
  if (!isBrowser()) return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage write issues
  }
}

export interface UrlCheckHistoryEntry {
  id: string;
  rawUrl: string;
  defangedUrl: string;
  hostname: string;
  riskLevel: RiskLevel;
  warningCount: number;
  analyzedAt: string;
  aiSummary?: string;
}

export function loadUrlHistory(): UrlCheckHistoryEntry[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(URL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UrlCheckHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveUrlHistoryEntry(entry: UrlCheckHistoryEntry): UrlCheckHistoryEntry[] {
  const existing = loadUrlHistory().filter((item) => item.id !== entry.id);
  const next = [entry, ...existing].slice(0, 30);
  if (isBrowser()) {
    try {
      window.localStorage.setItem(URL_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  return next;
}

export function clearUrlHistory(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(URL_HISTORY_KEY);
}

export function exportInvestigationsCsv(items: Investigation[]): string {
  const headers = ['ID', 'Date', 'Title', 'Risk Level', 'Sender Email', 'Subject', 'Analysis Source', 'Evidence Count', 'URLs Found'];
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = items.map((item) => [
    escapeCsv(item.id),
    escapeCsv(item.createdAt),
    escapeCsv(item.title),
    escapeCsv(item.riskLevel.toUpperCase()),
    escapeCsv(item.senderEmail || 'Not provided'),
    escapeCsv(item.subject || 'Not provided'),
    escapeCsv(item.analysisSource === 'gemini' ? 'Live Gemini AI' : 'Pre-loaded Sample'),
    escapeCsv(item.evidence.length),
    escapeCsv(item.extractedUrls.length),
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function getDatabaseReadySchemaBlueprint() {
  return {
    schemaVersion: '1.0',
    engineCompatibility: ['PostgreSQL / Cloud SQL', 'Firebase Firestore'],
    tables: [
      {
        name: 'investigations',
        columns: [
          'id (uuid PK)',
          'organization_id (uuid FK)',
          'created_at (timestamptz)',
          'updated_at (timestamptz)',
          'title (text)',
          'sender_email (text nullable)',
          'subject (text nullable)',
          'message_text (text)',
          'risk_level (enum: low | medium | high)',
          'ai_summary (text)',
          'ai_confidence_note (text)',
          'indicators_json (jsonb)',
          'evidence_json (jsonb)',
          'technical_checks_json (jsonb)',
          'unverified_items_json (jsonb)',
          'safe_next_steps_json (jsonb)',
          'extracted_urls_json (jsonb)',
          'notes (text)',
          'analysis_source (text)',
        ],
      },
      {
        name: 'url_scans',
        columns: [
          'id (uuid PK)',
          'organization_id (uuid FK)',
          'raw_url (text)',
          'defanged_url (text)',
          'hostname (text)',
          'risk_level (enum: low | medium | high)',
          'checks_json (jsonb)',
          'ai_summary (text nullable)',
          'analyzed_at (timestamptz)',
        ],
      },
    ],
  };
}
