'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, ScanSearch } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RiskIndicator } from '@/components/RiskIndicator';
import { useHydrated } from '@/hooks/useHydrated';
import { formatDateTime } from '@/lib/analyzers';
import { investigationRepo } from '@/lib/storage';

export default function ResultsIndexPage() {
  const loaded = useHydrated();
  const items = useMemo(
    () => (loaded ? investigationRepo.list() : []),
    [loaded],
  );

  const latest = items[0] ?? null;

  return (
    <AppShell
      title="Analysis Results"
      breadcrumb="InvoiceShield / Results"
      actions={
        <Link
          href="/scan"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <ScanSearch className="w-4 h-4" />
          <span>New Scan</span>
        </Link>
      }
    >
      {loaded && !latest ? (
        <div className="p-10 rounded-xl bg-[#0D1422] border border-[#1E2B42] text-center max-w-xl mx-auto">
          <p className="text-base font-semibold text-slate-100">No analysis results yet</p>
          <p className="mt-2 text-sm text-slate-400">
            Scan a suspicious email or invoice message to view its detailed evidence breakdown here.
          </p>
          <Link
            href="/scan"
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
          >
            Scan a Message
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {latest && (
            <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
              <p className="text-xs text-blue-400 font-medium">Most recent investigation</p>
              <div className="mt-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                    {latest.title}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <RiskIndicator level={latest.riskLevel} compact />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{latest.senderEmail || 'No sender supplied'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateTime(latest.createdAt)}</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-3xl">
                    {latest.aiSummary}
                  </p>
                </div>
                <Link
                  href={`/results/${latest.id}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open Full Report</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <h3 className="text-sm font-semibold text-slate-100 mb-4" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
              Select an investigation to review
            </h3>
            <div className="divide-y divide-[#162033]">
              {items.map((item) => (
                <Link
                  key={item.id}
                  href={`/results/${item.id}`}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#111A2C] -mx-3 px-3 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 font-mono truncate mt-0.5">
                      {item.senderEmail || 'No sender'} · {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <RiskIndicator level={item.riskLevel} compact />
                    <ArrowRight className="w-4 h-4 text-slate-500" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
