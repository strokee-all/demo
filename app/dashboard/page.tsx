'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  FileBarChart2,
  Link2,
  ScanSearch,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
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
import { investigationRepo, loadUrlHistory } from '@/lib/storage';

export default function DashboardPage() {
  const loaded = useHydrated();
  const [syncRevision, setSyncRevision] = useState(0);
  useExtensionSync(() => setSyncRevision((r) => r + 1));
  const investigations = useMemo(
    () => (loaded ? investigationRepo.list() : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, syncRevision],
  );
  const urlScanCount = useMemo(
    () => (loaded ? loadUrlHistory().length : 0),
    [loaded],
  );

  const stats = useMemo(() => {
    const high = investigations.filter((i) => i.riskLevel === 'high').length;
    const medium = investigations.filter((i) => i.riskLevel === 'medium').length;
    const low = investigations.filter((i) => i.riskLevel === 'low').length;
    const urlsFlagged = investigations.reduce((sum, i) => sum + i.extractedUrls.length, 0);
    return {
      total: investigations.length,
      high,
      medium,
      low,
      urlsFlagged: urlsFlagged + urlScanCount,
    };
  }, [investigations, urlScanCount]);

  const riskChartData = useMemo(
    () => [
      { name: 'Low concern', count: stats.low, color: '#22C55E' },
      { name: 'Medium concern', count: stats.medium, color: '#F59E0B' },
      { name: 'High concern', count: stats.high, color: '#EF4444' },
    ],
    [stats],
  );

  const indicatorBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of investigations) {
      for (const ind of inv.indicators) {
        map.set(ind.category, (map.get(ind.category) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([cat, count]) => ({ label: categoryLabel(cat), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [investigations]);

  const recent = investigations.slice(0, 5);

  return (
    <AppShell
      title="Dashboard"
      breadcrumb="InvoiceShield / Overview"
      actions={
        <Link
          href="/scan"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <ScanSearch className="w-4 h-4 shrink-0" />
          <span>Scan Message</span>
        </Link>
      }
    >
      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">Saved investigations</p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold text-slate-50 font-mono tabular-nums">
            {loaded ? stats.total : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">All recorded reviews</p>
        </div>
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">High concern</p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold text-red-400 font-mono tabular-nums">
            {loaded ? stats.high : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Hold payment &amp; verify</p>
        </div>
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">Medium concern</p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold text-amber-400 font-mono tabular-nums">
            {loaded ? stats.medium : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Requires caution</p>
        </div>
        <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5">
          <p className="text-xs text-slate-400">Links inspected</p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold text-blue-400 font-mono tabular-nums">
            {loaded ? stats.urlsFlagged : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Statically checked only</p>
        </div>
      </div>

      {/* Charts & Breakdown Row */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                Concern level distribution
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Grouped across all saved investigations in this workspace
              </p>
            </div>
            <Link
              href="/reports"
              className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
            >
              View full report →
            </Link>
          </div>
          <div className="h-[220px] w-full">
            {loaded && stats.total > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riskChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <XAxis
                    dataKey="name"
                    stroke="#64748b"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: '#1E2B42' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="#64748b"
                    fontSize={12}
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
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={64}>
                    {riskChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                {loaded ? 'No investigations saved yet.' : 'Loading workspace data...'}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
              Recurring indicator patterns
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Most frequent signals flagged across saved cases
            </p>
            {loaded && indicatorBreakdown.length > 0 ? (
              <ul className="mt-5 space-y-3.5">
                {indicatorBreakdown.map((item) => {
                  const maxCount = indicatorBreakdown[0]?.count || 1;
                  const pct = Math.max(8, Math.round((item.count / maxCount) * 100));
                  return (
                    <li key={item.label}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-300">{item.label}</span>
                        <span className="font-mono tabular-nums text-slate-400">{item.count}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#162033] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-8 text-sm text-slate-500">
                {loaded ? 'Scan messages to populate indicator patterns.' : 'Loading...'}
              </p>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-[#1A263C] grid grid-cols-2 gap-3">
            <Link
              href="/url-analysis"
              className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-200 bg-[#121C2E] hover:bg-[#19263D] border border-[#23324D] rounded-lg transition-colors whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>Check URL</span>
            </Link>
            <Link
              href="/reports"
              className="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-200 bg-[#121C2E] hover:bg-[#19263D] border border-[#23324D] rounded-lg transition-colors whitespace-nowrap"
            >
              <FileBarChart2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>Export PDF</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Investigations Table */}
      <div className="mt-6 rounded-xl bg-[#0D1422] border border-[#1E2B42] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1A263C] flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
            Recent investigations
          </h2>
          <Link
            href="/history"
            className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            View all history →
          </Link>
        </div>

        {loaded && recent.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-300 font-medium">No investigations recorded yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Submit a suspicious email or invoice message to inspect it with InvoiceShield.
            </p>
            <Link
              href="/scan"
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
            >
              Start first scan
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A263C] text-xs font-medium text-slate-400">
                  <th className="px-6 py-3">Case title</th>
                  <th className="px-4 py-3">Sender</th>
                  <th className="px-4 py-3">Assessment</th>
                  <th className="px-4 py-3 text-right">Evidence</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162033] text-sm">
                {recent.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#111A2C]/80 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-100 max-w-[280px] truncate">
                      <Link href={`/results/${inv.id}`} className="hover:text-blue-400 transition-colors">
                        {inv.title}
                      </Link>
                      <span className="block text-xs font-normal text-slate-500 mt-0.5">
                        {inv.analysisSource === 'gemini' ? 'Live AI analysis' : 'Sample demo case'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-400 max-w-[220px] truncate">
                      {inv.senderEmail || 'Not provided'}
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskIndicator level={inv.riskLevel} compact />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-slate-300">
                      {inv.evidence.length}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-400 whitespace-nowrap font-mono tabular-nums">
                      {formatRelativeDate(inv.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        href={`/results/${inv.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
                      >
                        <span>Review</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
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
