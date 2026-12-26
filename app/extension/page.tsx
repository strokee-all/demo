'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Puzzle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RiskIndicator } from '@/components/RiskIndicator';
import { useExtensionSync } from '@/hooks/useExtensionSync';
import { useHydrated } from '@/hooks/useHydrated';
import { formatDateTime } from '@/lib/analyzers';

export default function ExtensionSetupPage() {
  const hydrated = useHydrated();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const { syncedScans, syncing, refreshNow } = useExtensionSync();

  const backendUrl = useMemo(() => {
    if (!hydrated || typeof window === 'undefined') {
      return 'https://ais-dev-vhxfuuqg5pzvi7ozmsb5lu-967825065377.asia-southeast1.run.app';
    }
    return window.location.origin;
  }, [hydrated]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(backendUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <AppShell
      title="Browser Extension"
      breadcrumb="InvoiceShield / Browser Extension"
      actions={
        <a
          href="/api/extension/download"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Extension (.zip)</span>
        </a>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 space-y-5">
            <div className="flex items-start gap-3">
              <Puzzle className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
              <div>
                <h2
                  className="text-base font-semibold text-slate-100"
                  style={{ fontFamily: 'var(--font-plus-jakarta)' }}
                >
                  Gmail Fraud Inspector (Developer Mode Prototype)
                </h2>
                <p className="mt-1 text-sm text-slate-400 leading-relaxed">
                  Scans opened emails right inside Gmail with zero Google sign-in or OAuth. Highlights
                  suspected words inline, shows a calm risk banner, and syncs AI scans straight to
                  your InvoiceShield dashboard.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#1A263C] space-y-4">
              <h3 className="text-xs font-medium text-slate-400">
                4-step setup in Chrome or Edge
              </h3>
              <ol className="space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-blue-400 mt-0.5">01.</span>
                  <span>
                    Click <strong className="text-slate-100">Download Extension (.zip)</strong> above and unzip the folder on your computer.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-blue-400 mt-0.5">02.</span>
                  <span>
                    Open <code className="font-mono text-xs text-slate-200 bg-[#070B14] px-1.5 py-0.5 rounded border border-[#1E2B42]">chrome://extensions</code> (or <code className="font-mono text-xs text-slate-200 bg-[#070B14] px-1.5 py-0.5 rounded border border-[#1E2B42]">edge://extensions</code>) and turn on <strong className="text-slate-100">Developer mode</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-blue-400 mt-0.5">03.</span>
                  <span>
                    Click <strong className="text-slate-100">Load unpacked</strong> and choose the unzipped <code className="font-mono text-xs text-slate-200">invoiceshield-extension</code> folder containing <code className="font-mono text-xs text-slate-200">manifest.json</code>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-blue-400 mt-0.5">04.</span>
                  <span>
                    Open or reload Gmail, then open any email to see instant inline highlights and the InvoiceShield banner.
                  </span>
                </li>
              </ol>
            </div>

            <div className="pt-4 border-t border-[#1A263C]">
              <label htmlFor="ext-backend-url" className="block text-xs font-medium text-slate-300 mb-1.5">
                Dashboard backend URL (paste into the extension popup if needed)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="ext-backend-url"
                  type="text"
                  readOnly
                  value={backendUrl}
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#070B14] border border-[#23324D] rounded-lg text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] rounded-lg transition-colors whitespace-nowrap"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <div className="flex items-center gap-2 text-emerald-400 mb-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-100">How this prototype keeps you in control</h3>
            </div>
            <ul className="space-y-2 text-xs text-slate-400 leading-relaxed">
              <li>· Runs fast rule-based checks locally inside Gmail first — zero API cost on ordinary newsletters.</li>
              <li>· Sends email text to <code className="font-mono text-slate-300">/api/analyze</code> only when you click &ldquo;Run AI Deep Scan&rdquo; or enable auto-AI on flagged emails.</li>
              <li>· Never sends emails, modifies messages, opens suspicious links, or requests your Gmail password.</li>
              <li>· Raw SPF/DKIM/DMARC headers are not visible in Gmail&apos;s webpage view and remain marked unverified.</li>
            </ul>
          </section>
        </div>

        {/* Right Rail: Synced Scans Feed */}
        <section className="lg:col-span-5 rounded-xl bg-[#0D1422] border border-[#1E2B42] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1A263C] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                Scans synced from extension
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatically added to Dashboard &amp; History
              </p>
            </div>
            <button
              type="button"
              onClick={refreshNow}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] rounded-md transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {syncedScans.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-200">No extension scans yet</p>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Load the extension in Chrome Developer Mode, open an email in Gmail, and click{' '}
                <strong className="text-slate-300">Run AI Deep Scan</strong> to watch it appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#162033]">
              {syncedScans.map((scan) => (
                <Link
                  key={scan.id}
                  href={`/results/${scan.id}`}
                  className="block px-5 py-4 hover:bg-[#111A2C] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <RiskIndicator level={scan.riskLevel} compact />
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {formatDateTime(scan.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-100 truncate">
                    {scan.title}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="font-mono truncate">{scan.senderEmail || 'No sender'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
