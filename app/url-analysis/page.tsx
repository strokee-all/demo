'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Info,
  Link2,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { CheckStatusText, RiskIndicator } from '@/components/RiskIndicator';
import { useHydrated } from '@/hooks/useHydrated';
import { formatDateTime } from '@/lib/analyzers';
import {
  clearUrlHistory,
  loadUrlHistory,
  saveUrlHistoryEntry,
  type UrlCheckHistoryEntry,
} from '@/lib/storage';
import type { UrlAnalyzeApiResponse, UrlFinding } from '@/lib/types';

const SAMPLE_URLS = [
  {
    label: 'Lookalike invoice link (HTTP)',
    url: 'http://pay-northstar.billing-verify.xyz/invoice/88412?redirect=confirm',
  },
  {
    label: 'Shortened courier payment link',
    url: 'https://bit.ly/3xInvHold904',
  },
  {
    label: 'Numeric IP login portal',
    url: 'http://198.51.100.42:8080/secure-login@trusted-bank.com',
  },
  {
    label: 'Standard HTTPS portal example',
    url: 'https://invoices.harborpos-example.com/receipts/2026-04',
  },
];

function UrlAnalysisInner() {
  const searchParams = useSearchParams();
  const initialUrl = searchParams.get('url') ?? '';
  const hydrated = useHydrated();

  const [urlInput, setUrlInput] = useState(initialUrl);
  const [includeAi, setIncludeAi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [finding, setFinding] = useState<UrlFinding | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);

  const history = useMemo<UrlCheckHistoryEntry[]>(
    () => (hydrated ? loadUrlHistory() : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hydrated, historyRevision],
  );
  const setHistory = () => setHistoryRevision((r) => r + 1);

  const runAnalysis = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (trimmed.length < 4) {
      setError('Please enter a web address to inspect.');
      return;
    }

    setError(null);
    setAiWarning(null);
    setLoading(true);
    try {
      const response = await fetch('/api/analyze-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed, includeAi }),
      });
      const data = (await response.json()) as Partial<UrlAnalyzeApiResponse> & { error?: string };
      if (!response.ok || !data.finding) {
        setError(data.error ?? 'Failed to inspect URL.');
        return;
      }
      setFinding(data.finding);
      if (data.aiError) {
        setAiWarning(data.aiError);
      }

      saveUrlHistoryEntry({
        id: `url-${crypto.randomUUID()}`,
        rawUrl: data.finding.rawUrl,
        defangedUrl: data.finding.defangedUrl,
        hostname: data.finding.hostname,
        riskLevel: data.finding.riskLevel,
        warningCount: data.finding.warnings.length,
        analyzedAt: data.finding.analyzedAt,
        aiSummary: data.finding.aiSummary,
      });
      setHistory();
    } catch {
      setError('Network error while running static URL analysis.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis(urlInput);
  };

  const handleClearHistory = () => {
    clearUrlHistory();
    setHistory();
  };

  return (
    <AppShell title="URL Analysis" breadcrumb="InvoiceShield / URL Analysis">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                Static link inspection (never opened)
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Paste a suspicious payment link below. InvoiceShield parses its structure offline
                on the server without visiting, resolving, or loading the website.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Paste URL here (e.g. hxxp:// or https://...)"
                aria-label="Suspicious URL to inspect"
                disabled={loading}
                className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/70"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Inspecting...</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    <span>Inspect URL</span>
                  </>
                )}
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeAi}
                onChange={(e) => setIncludeAi(e.target.checked)}
                className="rounded border-[#2A3B58] bg-[#070B14] text-blue-600 focus:ring-blue-500"
              />
              <span>Include plain-English AI interpretation (server-side Gemini, link string only)</span>
            </label>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{error}</span>
              </div>
            )}
          </form>

          {/* Inspection Results */}
          {finding && (
            <div className="space-y-6">
              <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1A263C]">
                  <div>
                    <p className="text-xs text-slate-400">Defanged display (non-clickable)</p>
                    <p className="mt-1 font-mono text-sm text-slate-100 break-all select-all">
                      {finding.defangedUrl}
                    </p>
                  </div>
                  <RiskIndicator level={finding.riskLevel} />
                </div>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500">Parsed host</p>
                    <p className="mt-1 font-mono text-slate-200 break-all">{finding.hostname}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Protocol</p>
                    <p className="mt-1 font-mono text-slate-200">{finding.protocol}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Port</p>
                    <p className="mt-1 font-mono text-slate-200">{finding.port ?? 'Default'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Query params</p>
                    <p className="mt-1 font-mono tabular-nums text-slate-200">
                      {finding.queryParamCount}
                    </p>
                  </div>
                </div>

                {finding.warnings.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#1A263C]">
                    <p className="text-xs font-medium text-amber-400 mb-2">Structural warnings</p>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {finding.warnings.map((w) => (
                        <li key={w}>· {w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* AI Explanation */}
              {(finding.aiSummary || aiWarning) && (
                <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#1A263C]">
                    <h3 className="text-sm font-semibold text-slate-100">
                      AI interpretation
                    </h3>
                    <span className="text-xs text-blue-400">
                      AI opinion · Site was not visited
                    </span>
                  </div>
                  {aiWarning ? (
                    <p className="mt-3 text-xs text-amber-300 leading-relaxed">{aiWarning}</p>
                  ) : (
                    <>
                      <p className="mt-3 text-sm text-slate-200 leading-relaxed">
                        {finding.aiSummary}
                      </p>
                      {finding.aiGuidance && finding.aiGuidance.length > 0 && (
                        <ul className="mt-4 space-y-2 text-xs text-slate-300">
                          {finding.aiGuidance.map((step, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-blue-400 font-mono">{i + 1}.</span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Deterministic Checks */}
              <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#1A263C]">
                  <h3 className="text-sm font-semibold text-slate-100">
                    Rule-based structural checks
                  </h3>
                  <span className="text-xs text-emerald-400">
                    Local syntax parser · Zero outbound fetches
                  </span>
                </div>
                <div className="mt-3 divide-y divide-[#162033]">
                  {finding.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                    >
                      <div className="pr-4">
                        <p className="text-sm font-medium text-slate-100">{chk.label}</p>
                        <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">{chk.detail}</p>
                      </div>
                      <div className="shrink-0">
                        <CheckStatusText status={chk.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Unverifiable Disclosure */}
              <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
                <div className="flex items-center gap-2 mb-2.5">
                  <Info className="w-4 h-4 text-slate-400" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    What could not be verified
                  </h3>
                </div>
                <ul className="space-y-2 text-xs text-slate-400 leading-relaxed">
                  {finding.unverifiable.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Right Rail: Sample URLs + Recent URL Checks */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <h3 className="text-sm font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
              Sample URLs to test
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Load fictional example links safely without opening them.
            </p>
            <div className="mt-4 divide-y divide-[#1A263C]">
              {SAMPLE_URLS.map((item) => (
                <div key={item.label} className="py-3 first:pt-1 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-200">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => setUrlInput(item.url)}
                      className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap"
                    >
                      Use URL
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] font-mono text-slate-500 break-all">
                    {item.url.replace(/^https:\/\//, 'hxxps://').replace(/^http:\/\//, 'hxxp://')}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-slate-100">Recent URL checks</h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">No URL checks saved yet.</p>
            ) : (
              <div className="divide-y divide-[#162033]">
                {history.slice(0, 6).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setUrlInput(entry.rawUrl)}
                    className="w-full text-left py-2.5 first:pt-0 last:pb-0 hover:bg-[#111A2C] -mx-2 px-2 rounded transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-slate-200 truncate">
                        {entry.hostname}
                      </span>
                      <RiskIndicator level={entry.riskLevel} compact />
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                      {formatDateTime(entry.analyzedAt)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-5 flex items-start gap-2.5 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Even a &ldquo;Low concern&rdquo; structural check does not prove a website is
              legitimate. Always navigate manually to known official portals.
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function UrlAnalysisPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="URL Analysis" breadcrumb="InvoiceShield / URL Analysis">
          <div className="p-8 rounded-xl bg-[#0D1422] border border-[#1E2B42] text-sm text-slate-400">
            Loading URL analyzer...
          </div>
        </AppShell>
      }
    >
      <UrlAnalysisInner />
    </Suspense>
  );
}
