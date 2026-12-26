'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, FileDown } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { categoryLabel, RiskIndicator } from '@/components/RiskIndicator';
import { useExtensionSync } from '@/hooks/useExtensionSync';
import { useHydrated } from '@/hooks/useHydrated';
import { formatRelativeDate } from '@/lib/analyzers';
import {
  downloadInvestigationPdf,
  downloadSummaryReportPdf,
} from '@/lib/pdf-export';
import { investigationRepo, loadSettings } from '@/lib/storage';
import type { Investigation } from '@/lib/types';

export default function ReportsPage() {
  const loaded = useHydrated();
  const [syncRevision, setSyncRevision] = useState(0);
  useExtensionSync(() => setSyncRevision((r) => r + 1));
  const [exportingSummary, setExportingSummary] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const items = useMemo(
    () => (loaded ? investigationRepo.list() : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, syncRevision],
  );

  const summary = useMemo(() => {
    const high = items.filter((i) => i.riskLevel === 'high').length;
    const medium = items.filter((i) => i.riskLevel === 'medium').length;
    const low = items.filter((i) => i.riskLevel === 'low').length;
    const liveAi = items.filter((i) => i.analysisSource === 'gemini').length;
    const totalEvidence = items.reduce((acc, i) => acc + i.evidence.length, 0);
    return { total: items.length, high, medium, low, liveAi, totalEvidence };
  }, [items]);

  const pieData = useMemo(
    () =>
      [
        { name: 'Low concern', value: summary.low, color: '#22C55E' },
        { name: 'Medium concern', value: summary.medium, color: '#F59E0B' },
        { name: 'High concern', value: summary.high, color: '#EF4444' },
      ].filter((d) => d.value > 0),
    [summary],
  );

  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inv of items) {
      for (const ind of inv.indicators) {
        counts.set(ind.category, (counts.get(ind.category) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([cat, count]) => ({ name: categoryLabel(cat), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [items]);

  const handleSummaryPdf = async () => {
    setExportingSummary(true);
    try {
      await downloadSummaryReportPdf(items, loadSettings());
    } finally {
      setExportingSummary(false);
    }
  };

  const handleSinglePdf = async (inv: Investigation) => {
    setExportingId(inv.id);
    try {
      await downloadInvestigationPdf(inv, loadSettings());
    } finally {
      setExportingId(null);
    }
  };

  return (
    <AppShell
      title="Security Reports"
      breadcrumb="InvoiceShield / Security Reports"
      actions={
        <button
          type="button"
          onClick={handleSummaryPdf}
          disabled={exportingSummary || items.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{exportingSummary ? 'Generating...' : 'Export Summary PDF'}</span>
        </button>
      }
    >
      {/* Top Metric Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">Total cases</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {loaded ? summary.total : '—'}
          </p>
        </div>
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">Live Gemini analyses</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-blue-400">
            {loaded ? summary.liveAi : '—'}
          </p>
        </div>
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">High concern cases</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-red-400">
            {loaded ? summary.high : '—'}
          </p>
        </div>
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">Verbatim evidence quotes</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {loaded ? summary.totalEvidence : '—'}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
          <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
            Risk tier share
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Distribution of recorded assessments
          </p>
          <div className="h-[230px] w-full mt-4">
            {loaded && pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    stroke="#0D1422"
                    strokeWidth={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A101D',
                      border: '1px solid #1E2B42',
                      borderRadius: '8px',
                      color: '#f1f5f9',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No chart data yet.
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-300 mt-2">
            <span>Low: {summary.low}</span>
            <span>Medium: {summary.medium}</span>
            <span>High: {summary.high}</span>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
          <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
            Fraud indicator categories
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Breakdown of signals flagged across investigations
          </p>
          <div className="h-[250px] w-full mt-4">
            {loaded && categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                >
                  <XAxis type="number" allowDecimals={false} stroke="#64748b" fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#94a3b8"
                    fontSize={12}
                    width={132}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(59,130,246,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0A101D',
                      border: '1px solid #1E2B42',
                      borderRadius: '8px',
                      color: '#f1f5f9',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#3B82F6" radius={[0, 6, 6, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                Scan messages to view category analytics.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Individual PDF Export Table */}
      <div className="mt-6 rounded-xl bg-[#0D1422] border border-[#1E2B42] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1A263C] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
            Individual case reports
          </h2>
          <Link href="/settings" className="text-xs text-blue-400 hover:text-blue-300">
            Configure PDF redaction options →
          </Link>
        </div>

        {loaded && items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No investigations available for export yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A263C] text-xs font-medium text-slate-400">
                  <th className="px-6 py-3">Case title</th>
                  <th className="px-4 py-3">Concern level</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-6 py-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] text-sm">
                {items.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#111A2C]/80 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-100 max-w-[300px] truncate">
                      <Link href={`/results/${inv.id}`} className="hover:text-blue-400 transition-colors">
                        {inv.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskIndicator level={inv.riskLevel} compact />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400">
                      {inv.analysisSource === 'gemini' ? 'Live Gemini AI' : 'Pre-loaded sample'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {formatRelativeDate(inv.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSinglePdf(inv)}
                        disabled={exportingId === inv.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#121C2E] hover:bg-[#19263D] border border-[#23324D] rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>{exportingId === inv.id ? 'Creating...' : 'Download PDF'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
