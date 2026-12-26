'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Download,
  FileDown,
  ScanSearch,
  Search,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RiskIndicator } from '@/components/RiskIndicator';
import { useExtensionSync } from '@/hooks/useExtensionSync';
import { useHydrated } from '@/hooks/useHydrated';
import { formatRelativeDate } from '@/lib/analyzers';
import { downloadInvestigationPdf } from '@/lib/pdf-export';
import {
  exportInvestigationsCsv,
  investigationRepo,
  loadSettings,
} from '@/lib/storage';
import type { Investigation, RiskLevel } from '@/lib/types';

type RiskFilter = 'all' | RiskLevel;
type SortMode = 'newest' | 'oldest' | 'risk_desc';

const RISK_RANK: Record<RiskLevel, number> = { high: 3, medium: 2, low: 1 };

export default function HistoryPage() {
  const loaded = useHydrated();
  const [revision, setRevision] = useState(0);
  useExtensionSync(() => setRevision((r) => r + 1));
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilterOverride, setRiskFilterOverride] = useState<RiskFilter | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const items = useMemo(
    () => (loaded ? investigationRepo.list() : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, revision],
  );
  const defaultFilter = useMemo<RiskFilter>(
    () => (loaded ? loadSettings().defaultRiskFilter : 'all'),
    [loaded],
  );
  const riskFilter: RiskFilter = riskFilterOverride ?? defaultFilter;
  const setRiskFilter = (val: RiskFilter) => setRiskFilterOverride(val);
  const refreshItems = () => setRevision((r) => r + 1);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => (riskFilter === 'all' ? true : item.riskLevel === riskFilter))
      .filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.senderEmail.toLowerCase().includes(q) ||
          item.subject.toLowerCase().includes(q) ||
          item.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortMode === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortMode === 'risk_desc') {
          return (
            RISK_RANK[b.riskLevel] - RISK_RANK[a.riskLevel] ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [items, searchQuery, riskFilter, sortMode]);

  const handleExportCsv = () => {
    const csv = exportInvestigationsCsv(filteredItems);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'invoiceshield-history.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePdfDownload = async (inv: Investigation) => {
    setExportingId(inv.id);
    try {
      await downloadInvestigationPdf(inv, loadSettings());
    } finally {
      setExportingId(null);
    }
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteId) return;
    investigationRepo.remove(pendingDeleteId);
    refreshItems();
    setPendingDeleteId(null);
  };

  const handleRestoreSamples = () => {
    investigationRepo.resetToSamples();
    refreshItems();
    setRiskFilter('all');
    setSearchQuery('');
  };

  return (
    <AppShell
      title="Investigation History"
      breadcrumb="InvoiceShield / History"
      actions={
        <>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredItems.length === 0}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <Link
            href="/scan"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ScanSearch className="w-3.5 h-3.5" />
            <span>New Scan</span>
          </Link>
        </>
      }
    >
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, sender, subject, or notes..."
            aria-label="Search investigations"
            className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#0D1422] border border-[#1E2B42] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/70"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-1 p-1 rounded-lg bg-[#0D1422] border border-[#1E2B42]"
            role="group"
            aria-label="Filter by concern level"
          >
            {(
              [
                ['all', 'All'],
                ['high', 'High'],
                ['medium', 'Medium'],
                ['low', 'Low'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRiskFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  riskFilter === val
                    ? 'bg-blue-600/20 text-blue-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="Sort investigations"
            className="px-3 py-2 text-xs bg-[#0D1422] border border-[#1E2B42] rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="risk_desc">Highest concern first</option>
          </select>
        </div>
      </div>

      {/* Results Table */}
      <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] overflow-hidden">
        {loaded && filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-200">
              {items.length === 0 ? 'No saved investigations yet' : 'No matching investigations'}
            </p>
            <p className="mt-1.5 text-xs text-slate-400 max-w-md mx-auto">
              {items.length === 0
                ? 'Run a scan on a suspicious message or restore the fictional sample cases to explore.'
                : 'Try adjusting your search keywords or switching the risk filter back to All.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {items.length === 0 ? (
                <>
                  <button
                    type="button"
                    onClick={handleRestoreSamples}
                    className="px-4 py-2 text-xs font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] rounded-lg transition-colors"
                  >
                    Restore Sample Cases
                  </button>
                  <Link
                    href="/scan"
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                  >
                    Scan a Message
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRiskFilter('all');
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] rounded-lg transition-colors"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A263C] text-xs font-medium text-slate-400">
                  <th className="px-6 py-3.5">Investigation</th>
                  <th className="px-4 py-3.5">Sender</th>
                  <th className="px-4 py-3.5">Concern</th>
                  <th className="px-4 py-3.5 text-right">Evidence</th>
                  <th className="px-4 py-3.5 text-right">Links</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] text-sm">
                {filteredItems.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#111A2C]/80 transition-colors">
                    <td className="px-6 py-3.5 max-w-[300px]">
                      <Link
                        href={`/results/${inv.id}`}
                        className="font-medium text-slate-100 hover:text-blue-400 transition-colors block truncate"
                      >
                        {inv.title}
                      </Link>
                      <span className="text-xs text-slate-500 block mt-0.5 truncate">
                        {inv.analysisSource === 'gemini' ? 'Live Gemini AI' : 'Pre-loaded sample'}
                        {inv.notes ? ` · ${inv.notes}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-400 max-w-[200px] truncate">
                      {inv.senderEmail || 'Not provided'}
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskIndicator level={inv.riskLevel} compact />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-slate-300">
                      {inv.evidence.length}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-slate-300">
                      {inv.extractedUrls.length}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
                      {formatRelativeDate(inv.createdAt)}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/results/${inv.id}`}
                          className="p-1.5 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-md transition-colors"
                          aria-label={`Open ${inv.title}`}
                          title="Open report"
                        >
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handlePdfDownload(inv)}
                          disabled={exportingId === inv.id}
                          className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-[#19253B] rounded-md transition-colors disabled:opacity-40"
                          aria-label={`Export PDF for ${inv.title}`}
                          title="Download PDF"
                        >
                          <FileDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(inv.id)}
                          className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
                          aria-label={`Delete ${inv.title}`}
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Showing {filteredItems.length} of {items.length} saved investigation(s).
      </p>

      <ConfirmModal
        open={pendingDeleteId !== null}
        title="Delete investigation record?"
        description="This permanently removes the selected investigation from your browser's local history."
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDeleteId(null)}
      />
    </AppShell>
  );
}
