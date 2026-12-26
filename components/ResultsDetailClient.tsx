'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Info,
  Link2,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { AnnotatedEmailViewer } from './AnnotatedEmailViewer';
import { AppShell } from './AppShell';
import { ConfirmModal } from './ConfirmModal';
import { categoryLabel, CheckStatusText, RiskIndicator } from './RiskIndicator';
import { useExtensionSync } from '@/hooks/useExtensionSync';
import { useHydrated } from '@/hooks/useHydrated';
import { formatDateTime } from '@/lib/analyzers';
import { downloadInvestigationPdf } from '@/lib/pdf-export';
import { investigationRepo, loadSettings } from '@/lib/storage';
import type { Investigation } from '@/lib/types';

export function ResultsDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [revision, setRevision] = useState(0);
  useExtensionSync(() => setRevision((r) => r + 1));
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [exportingPdf, setExportingPdf] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const { investigation, isEphemeral } = useMemo(() => {
    if (!hydrated) return { investigation: null as Investigation | null, isEphemeral: false };
    let found = investigationRepo.getById(id);
    let temp = false;
    if (!found && typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(`invoiceshield_temp_${id}`);
        if (raw) {
          found = JSON.parse(raw) as Investigation;
          temp = true;
        }
      } catch {
        found = null;
      }
    }
    return { investigation: found, isEphemeral: temp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, id, revision]);

  const loading = !hydrated;
  const titleInput = titleDraft ?? investigation?.title ?? '';
  const notesInput = notesDraft ?? investigation?.notes ?? '';
  const setTitleInput = (v: string) => setTitleDraft(v);
  const setNotesInput = (v: string) => setNotesDraft(v);

  const riskMeta = useMemo(() => {
    if (!investigation) return null;
    if (investigation.riskLevel === 'high') {
      return {
        label: 'High concern — Hold payment and verify independently',
        bg: 'bg-red-500/10 border-red-500/30',
        text: 'text-red-300',
        icon: ShieldAlert,
      };
    }
    if (investigation.riskLevel === 'medium') {
      return {
        label: 'Medium concern — Exercise caution before replying or paying',
        bg: 'bg-amber-500/10 border-amber-500/30',
        text: 'text-amber-300',
        icon: AlertTriangle,
      };
    }
    return {
      label: 'Low concern — Few fraud cues found (still unverified externally)',
      bg: 'bg-emerald-500/10 border-emerald-500/30',
      text: 'text-emerald-300',
      icon: CheckCircle2,
    };
  }, [investigation]);

  const handleSaveChanges = () => {
    if (!investigation) return;
    const trimmedTitle = titleInput.trim() || investigation.title;
    if (isEphemeral) {
      investigationRepo.save({
        ...investigation,
        title: trimmedTitle,
        notes: notesInput,
        updatedAt: new Date().toISOString(),
      });
      setTitleDraft(null);
      setNotesDraft(null);
      setRevision((r) => r + 1);
      setSaveMessage('Saved to investigation history');
    } else {
      const updated = investigationRepo.update(investigation.id, {
        title: trimmedTitle,
        notes: notesInput,
      });
      if (updated) {
        setTitleDraft(null);
        setNotesDraft(null);
        setRevision((r) => r + 1);
        setSaveMessage('Changes saved');
      }
    }
    setTimeout(() => setSaveMessage(null), 2600);
  };

  const handleExportPdf = async () => {
    if (!investigation) return;
    setExportingPdf(true);
    try {
      const settings = loadSettings();
      await downloadInvestigationPdf(investigation, settings);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleCopySummary = async () => {
    if (!investigation) return;
    const text = [
      `InvoiceShield Report: ${investigation.title}`,
      `Risk Level: ${investigation.riskLevel.toUpperCase()}`,
      `Source: ${investigation.analysisSource === 'gemini' ? 'Live Gemini AI + Structural Checks' : 'Pre-loaded Sample Demo'}`,
      `Sender: ${investigation.senderEmail || 'Not provided'}`,
      `Summary (AI Opinion): ${investigation.aiSummary}`,
      `Next Steps:`,
      ...investigation.safeNextSteps.map((s, i) => `${i + 1}. ${s}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Clipboard may be restricted in some sandbox contexts
    }
  };

  const handleConfirmDelete = () => {
    if (!investigation) return;
    if (!isEphemeral) {
      investigationRepo.remove(investigation.id);
    } else if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(`invoiceshield_temp_${investigation.id}`);
    }
    setDeleteModalOpen(false);
    router.push('/history');
  };

  if (loading) {
    return (
      <AppShell title="Analysis Results" breadcrumb="InvoiceShield / Results">
        <div className="p-8 rounded-xl bg-[#0D1422] border border-[#1E2B42] text-sm text-slate-400">
          Loading investigation report...
        </div>
      </AppShell>
    );
  }

  if (!investigation || !riskMeta) {
    return (
      <AppShell title="Investigation Not Found" breadcrumb="InvoiceShield / Results">
        <div className="p-10 rounded-xl bg-[#0D1422] border border-[#1E2B42] text-center max-w-xl mx-auto">
          <p className="text-base font-semibold text-slate-100">We could not find that investigation</p>
          <p className="mt-2 text-sm text-slate-400">
            It may have been removed from your local history, or this link came from another browser.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/history"
              className="px-4 py-2 text-sm font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] rounded-lg transition-colors"
            >
              View History
            </Link>
            <Link
              href="/scan"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
            >
              Scan a Message
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const RiskBannerIcon = riskMeta.icon;

  return (
    <AppShell
      title="Analysis Results"
      breadcrumb={`InvoiceShield / Results / ${investigation.id.slice(0, 14)}`}
      actions={
        <>
          <button
            type="button"
            onClick={handleCopySummary}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 border border-[#23324D] hover:bg-[#121C2E] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSummary ? 'Copied' : 'Copy Summary'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingPdf ? 'Exporting...' : 'Export PDF'}</span>
          </button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/history"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Investigation History</span>
        </Link>
        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
          <span>
            {investigation.analysisSource === 'gemini'
              ? 'Live Gemini AI analysis'
              : 'Pre-loaded sample case'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatDateTime(investigation.createdAt)}</span>
          {isEphemeral && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400">Unsaved session</span>
            </>
          )}
        </div>
      </div>

      {/* Primary Risk Assessment Banner */}
      <div className={`rounded-xl border p-6 ${riskMeta.bg}`}>
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <RiskBannerIcon className={`w-6 h-6 shrink-0 mt-0.5 ${riskMeta.text}`} />
            <div>
              <p className={`text-sm font-semibold ${riskMeta.text}`}>{riskMeta.label}</p>
              <h2
                className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-50 tracking-tight"
                style={{ fontFamily: 'var(--font-plus-jakarta)' }}
              >
                {investigation.title}
              </h2>
              <p className="mt-2 text-xs text-slate-300 font-mono break-all">
                Sender: {investigation.senderEmail || 'Not provided'}
                {'   ·   '}
                Subject: {investigation.subject || 'Not provided'}
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <RiskIndicator level={investigation.riskLevel} />
          </div>
        </div>
      </div>

      {/* Prominent Inline Annotated Email View */}
      <div className="mt-6">
        <AnnotatedEmailViewer
          senderEmail={investigation.senderEmail}
          subject={investigation.subject}
          messageText={investigation.messageText}
          evidence={investigation.evidence}
          emailHeaders={investigation.emailHeaders}
          modeLabel="Where this email is suspected (direct inline highlights)"
        />
      </div>

      {/* Main Content Split */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Layer 2: AI Assessment */}
          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#1A263C]">
              <h3 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                AI assessment &amp; reasoning
              </h3>
              <span className="text-xs text-blue-400">
                AI opinion · Not cryptographic proof
              </span>
            </div>
            <p className="mt-4 text-sm sm:text-[15px] text-slate-200 leading-relaxed">
              {investigation.aiSummary}
            </p>
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              {investigation.aiConfidenceNote}
            </p>

            {investigation.indicators.length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#1A263C]">
                <h4 className="text-xs font-medium text-slate-400 mb-3">
                  Key indicators identified
                </h4>
                <div className="divide-y divide-[#162033]">
                  {investigation.indicators.map((ind, idx) => (
                    <div key={`${ind.title}-${idx}`} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-100">{ind.title}</span>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-slate-500">{categoryLabel(ind.category)}</span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <RiskIndicator level={ind.severity} compact />
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">{ind.reasoning}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Verbatim Evidence from Submitted Message */}
          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#1A263C]">
              <h3 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                Evidence from actual submitted message
              </h3>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {investigation.evidence.length} verbatim quote(s)
              </span>
            </div>

            {investigation.evidence.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">
                No verbatim suspicious excerpts were matched in the submitted message text.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {investigation.evidence.map((ev, idx) => (
                  <div
                    key={`${idx}-${ev.quote.slice(0, 12)}`}
                    className="rounded-lg bg-[#090F1B] border border-[#1A263C] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                      <span className="text-slate-400">{categoryLabel(ev.category)}</span>
                      <RiskIndicator level={ev.severity} compact />
                    </div>
                    <blockquote className="text-sm font-mono text-amber-200 leading-relaxed break-words">
                      &ldquo;{ev.quote}&rdquo;
                    </blockquote>
                    <p className="mt-2 text-xs text-slate-400 leading-relaxed">{ev.explanation}</p>
                  </div>
                ))}
              </div>
            )}

          </section>

          {/* Layer 1: Deterministic Technical Checks */}
          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#1A263C]">
              <h3 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                Technical checks
              </h3>
              <span className="text-xs text-emerald-400">
                Rule-based · Zero external requests
              </span>
            </div>

            <div className="mt-4 divide-y divide-[#162033]">
              {investigation.technicalChecks.map((chk) => (
                <div
                  key={chk.id}
                  className="py-3.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div className="min-w-0 pr-4">
                    <p className="text-sm font-medium text-slate-100">{chk.label}</p>
                    <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">{chk.detail}</p>
                  </div>
                  <div className="shrink-0">
                    <CheckStatusText status={chk.status} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Extracted URLs (Defanged, Never Clickable!) */}
          {investigation.extractedUrls.length > 0 && (
            <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#1A263C]">
                <h3 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                  Detected web links (defanged)
                </h3>
                <span className="text-xs text-slate-400">
                  Disabled to prevent accidental clicks
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {investigation.extractedUrls.map((u, idx) => (
                  <div
                    key={`${u.rawUrl}-${idx}`}
                    className="rounded-lg bg-[#090F1B] border border-[#1A263C] p-4 flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <RiskIndicator level={u.riskLevel} compact />
                      <Link
                        href={`/url-analysis?url=${encodeURIComponent(u.rawUrl)}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Inspect in URL Analyzer</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    <p className="font-mono text-xs text-slate-200 break-all select-all">
                      {u.defangedUrl}
                    </p>
                    {u.warnings.length > 0 && (
                      <ul className="mt-1 space-y-1 text-xs text-amber-300/90">
                        {u.warnings.map((w) => (
                          <li key={w}>· {w}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Side Column: Next Steps, Unverified Items, Notes */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <h3 className="text-sm font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
              Safe next steps
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Track your verification checklist before responding or sending funds.
            </p>
            <ul className="mt-4 space-y-3">
              {investigation.safeNextSteps.map((step, idx) => {
                const checked = Boolean(checkedSteps[idx]);
                return (
                  <li key={idx}>
                    <label className="flex items-start gap-2.5 text-xs leading-relaxed cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="mt-0.5 rounded border-[#2A3B58] bg-[#070B14] text-emerald-500 focus:ring-emerald-500 shrink-0"
                      />
                      <span className={checked ? 'line-through text-slate-500' : 'text-slate-200'}>
                        {step}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <div className="flex items-center gap-2 text-slate-300 mb-2">
              <Info className="w-4 h-4 text-slate-400 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-100">
                What could not be verified
              </h3>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-400 leading-relaxed">
              {investigation.unverifiedItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-slate-600 mt-0.5" aria-hidden="true">·</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
              Case record &amp; notes
            </h3>
            <div>
              <label htmlFor="case-title-edit" className="block text-xs text-slate-400 mb-1">
                Title
              </label>
              <input
                id="case-title-edit"
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label htmlFor="case-notes-edit" className="block text-xs text-slate-400 mb-1">
                Analyst notes
              </label>
              <textarea
                id="case-notes-edit"
                rows={4}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Record verification phone call outcomes, ticket numbers, or follow-ups..."
                className="w-full px-3 py-2 text-xs bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveChanges}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
              >
                {isEphemeral ? <Bookmark className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isEphemeral ? 'Save to History' : 'Save Notes'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
            {saveMessage && (
              <p className="text-xs text-emerald-400">{saveMessage}</p>
            )}
          </section>
        </div>
      </div>

      <ConfirmModal
        open={deleteModalOpen}
        title="Delete this investigation?"
        description="This will permanently remove the saved report and its notes from your local history."
        confirmLabel="Delete Report"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </AppShell>
  );
}
