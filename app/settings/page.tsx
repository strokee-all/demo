'use client';

import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useHydrated } from '@/hooks/useHydrated';
import {
  DEFAULT_SETTINGS,
  getDatabaseReadySchemaBlueprint,
  investigationRepo,
  loadSettings,
  saveSettings,
} from '@/lib/storage';
import type { AppSettings, Investigation } from '@/lib/types';

export default function SettingsPage() {
  const hydrated = useHydrated();
  const [revision, setRevision] = useState(0);
  const [settingsDraft, setSettingsDraft] = useState<AppSettings | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const persistedSettings = useMemo(
    () => (hydrated ? loadSettings() : DEFAULT_SETTINGS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hydrated, revision],
  );
  const settings = settingsDraft ?? persistedSettings;
  const setSettings = (next: AppSettings) => setSettingsDraft(next);
  const recordCount = useMemo(
    () => (hydrated ? investigationRepo.list().length : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hydrated, revision],
  );
  const setRecordCount = () => setRevision((r) => r + 1);

  const flash = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setStatusMessage({ text, tone });
    setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettings(settings);
    setSettingsDraft(null);
    setRecordCount();
    flash('Workspace preferences saved locally.');
  };

  const handleExportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: '1.0',
      settings,
      investigations: investigationRepo.list(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'invoiceshield-backup.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    flash('Exported backup JSON file.');
  };

  const handleDownloadSchema = () => {
    const schema = getDatabaseReadySchemaBlueprint();
    const blob = new Blob([JSON.stringify(schema, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'invoiceshield-db-schema.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    flash('Downloaded database-ready schema blueprint.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        investigations?: Investigation[];
        settings?: Partial<AppSettings>;
      };
      if (!Array.isArray(parsed.investigations)) {
        flash('Invalid backup file format (missing investigations array).', 'err');
        return;
      }
      investigationRepo.replaceAll(parsed.investigations);
      if (parsed.settings) {
        const merged = { ...DEFAULT_SETTINGS, ...parsed.settings };
        saveSettings(merged);
        setSettingsDraft(null);
      }
      setRecordCount();
      flash(`Imported ${parsed.investigations.length} investigation(s).`);
    } catch {
      flash('Could not parse the selected JSON backup file.', 'err');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClearAll = () => {
    investigationRepo.replaceAll([]);
    setRecordCount();
    setConfirmClearOpen(false);
    flash('All saved investigations have been cleared.');
  };

  const handleResetSamples = () => {
    investigationRepo.resetToSamples();
    setRecordCount();
    setConfirmResetOpen(false);
    flash('Sample demo cases restored.');
  };

  return (
    <AppShell title="Settings" breadcrumb="InvoiceShield / Settings">
      {statusMessage && (
        <div
          role="status"
          className={`mb-6 flex items-center gap-2 px-4 py-3 rounded-lg border text-sm ${
            statusMessage.tone === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Preferences Form */}
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-7 rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
              Workspace &amp; reporting preferences
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              These options customize your dashboard defaults and exported PDF reports.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="org-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Business / organization name
              </label>
              <input
                id="org-name"
                type="text"
                value={settings.organizationName}
                onChange={(e) => setSettings({ ...settings, organizationName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label htmlFor="analyst-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Reviewer display name
              </label>
              <input
                id="analyst-name"
                type="text"
                value={settings.analystName}
                onChange={(e) => setSettings({ ...settings, analystName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="default-filter" className="block text-xs font-medium text-slate-300 mb-1.5">
                Default history filter
              </label>
              <select
                id="default-filter"
                value={settings.defaultRiskFilter}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultRiskFilter: e.target.value as AppSettings['defaultRiskFilter'],
                  })
                }
                className="w-full px-3 py-2.5 text-sm bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All concern levels</option>
                <option value="high">High concern only</option>
                <option value="medium">Medium concern only</option>
                <option value="low">Low concern only</option>
              </select>
            </div>
            <div>
              <label htmlFor="retention" className="block text-xs font-medium text-slate-300 mb-1.5">
                Target retention policy (note)
              </label>
              <select
                id="retention"
                value={settings.retentionDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    retentionDays: Number(e.target.value) as AppSettings['retentionDays'],
                  })
                }
                className="w-full px-3 py-2.5 text-sm bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
                <option value={365}>365 days</option>
                <option value={0}>Keep until manually deleted</option>
              </select>
            </div>
          </div>

          <div className="pt-2 space-y-3 border-t border-[#1A263C]">
            <label className="flex items-start gap-2.5 text-sm text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoSaveScans}
                onChange={(e) => setSettings({ ...settings, autoSaveScans: e.target.checked })}
                className="mt-1 rounded border-[#2A3B58] bg-[#070B14] text-blue-600 focus:ring-blue-500"
              />
              <span>
                Automatically save completed scans to Investigation History
                <span className="block text-xs text-slate-400">
                  When unchecked, scans open in a temporary session until you click Save.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.redactEmailsInPdf}
                onChange={(e) => setSettings({ ...settings, redactEmailsInPdf: e.target.checked })}
                className="mt-1 rounded border-[#2A3B58] bg-[#070B14] text-blue-600 focus:ring-blue-500"
              />
              <span>
                Mask sender email local-part in exported PDFs
                <span className="block text-xs text-slate-400">
                  Shows e.g. <code className="font-mono">bi***@domain.com</code> when sharing reports externally.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeUnverifiedSectionInPdf}
                onChange={(e) =>
                  setSettings({ ...settings, includeUnverifiedSectionInPdf: e.target.checked })
                }
                className="mt-1 rounded border-[#2A3B58] bg-[#070B14] text-blue-600 focus:ring-blue-500"
              />
              <span>
                Include &ldquo;What could not be verified&rdquo; section in PDF exports
                <span className="block text-xs text-slate-400">
                  Recommended so bookkeepers and auditors see verification limits clearly.
                </span>
              </span>
            </label>
          </div>

          <div className="pt-3 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>Save Preferences</span>
            </button>
          </div>
        </form>

        {/* Data Management & Database-Ready Adapter */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 space-y-4">
            <div className="flex items-center gap-2 text-blue-400">
              <Database className="w-4 h-4" />
              <h2 className="text-sm font-semibold text-slate-100">
                Data storage &amp; portability
              </h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              This demo runs with a local browser repository ({recordCount} investigation record(s)
              currently saved) behind a clean <code className="font-mono text-slate-300">InvestigationRepository</code>{' '}
              interface ready for PostgreSQL or Firestore migration.
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleExportBackupJson}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-200 bg-[#121C2E] hover:bg-[#19263D] border border-[#23324D] rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Full Backup (JSON)</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-200 bg-[#121C2E] hover:bg-[#19263D] border border-[#23324D] rounded-lg transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Backup (JSON)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={handleDownloadSchema}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-blue-300 bg-blue-600/10 hover:bg-blue-600/20 border border-blue-500/25 rounded-lg transition-colors"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Download DB Schema Blueprint</span>
              </button>
            </div>
          </section>

          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100">Reset &amp; cleanup</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Restore the three fictional sample cases for evaluation, or remove all locally saved
              records.
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Sample Demo Cases</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-red-400 border border-red-500/30 hover:bg-red-500/10 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All Saved Investigations</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={confirmResetOpen}
        title="Restore sample demo cases?"
        description="This replaces your current local history with the three fictional InvoiceShield evaluation cases."
        confirmLabel="Restore Samples"
        onConfirm={handleResetSamples}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear all investigations?"
        description="This removes all saved investigations from this browser. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear All"
        destructive
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </AppShell>
  );
}
