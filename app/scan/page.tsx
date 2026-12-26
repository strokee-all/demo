'use client';

import { Suspense, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  FileUp,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnnotatedEmailViewer } from '@/components/AnnotatedEmailViewer';
import { AppShell } from '@/components/AppShell';
import { RiskIndicator } from '@/components/RiskIndicator';
import { useHydrated } from '@/hooks/useHydrated';
import {
  detectLocalInlineHighlights,
  extractUrlsFromText,
} from '@/lib/analyzers';
import { parseRawEmailContent } from '@/lib/eml-parser';
import { SAMPLE_MESSAGES } from '@/lib/samples';
import { investigationRepo, loadSettings } from '@/lib/storage';
import type {
  AnalyzeApiResponse,
  Investigation,
  ParsedEmailHeaders,
} from '@/lib/types';

function ScanMessageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sampleParam = searchParams.get('sample');
  const hydrated = useHydrated();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initialSample = useMemo(
    () => (sampleParam ? SAMPLE_MESSAGES.find((s) => s.id === sampleParam) ?? null : null),
    [sampleParam],
  );

  const [senderEmail, setSenderEmail] = useState(initialSample?.senderEmail ?? '');
  const [subject, setSubject] = useState(initialSample?.subject ?? '');
  const [messageText, setMessageText] = useState(initialSample?.messageText ?? '');
  const [emailHeaders, setEmailHeaders] = useState<ParsedEmailHeaders | undefined>(undefined);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(true);

  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [autoSaveOverride, setAutoSaveOverride] = useState<boolean | null>(null);

  const defaultAutoSave = useMemo(
    () => (hydrated ? loadSettings().autoSaveScans : true),
    [hydrated],
  );
  const autoSave = autoSaveOverride ?? defaultAutoSave;
  const setAutoSave = (val: boolean) => setAutoSaveOverride(val);

  const detectedUrlCount = useMemo(
    () => extractUrlsFromText(messageText).length,
    [messageText],
  );

  const instantHighlights = useMemo(
    () =>
      messageText.trim().length >= 10
        ? detectLocalInlineHighlights(messageText, senderEmail)
        : [],
    [messageText, senderEmail],
  );

  const handleLoadSample = (sampleId: string) => {
    const found = SAMPLE_MESSAGES.find((s) => s.id === sampleId);
    if (!found) return;
    setSenderEmail(found.senderEmail);
    setSubject(found.subject);
    setMessageText(found.messageText);
    setEmailHeaders(undefined);
    setUploadedFileName(null);
    setError(null);
    setNotice(null);
  };

  const handleClear = () => {
    setSenderEmail('');
    setSubject('');
    setMessageText('');
    setEmailHeaders(undefined);
    setUploadedFileName(null);
    setError(null);
    setNotice(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processUploadedFile = async (file: File) => {
    setError(null);
    setNotice(null);
    if (file.size > 5 * 1024 * 1024) {
      setError('Email file is too large. Please upload a .eml or .txt file under 5 MB.');
      return;
    }
    try {
      const rawText = await file.text();
      const parsed = parseRawEmailContent(rawText);
      if (parsed.senderEmail) setSenderEmail(parsed.senderEmail);
      if (parsed.subject) setSubject(parsed.subject);
      setMessageText(parsed.messageText);
      setEmailHeaders(parsed.emailHeaders);
      setUploadedFileName(file.name);
      setShowLivePreview(true);
      setNotice(
        parsed.wasEmlFormat
          ? `Parsed email headers and body from "${file.name}" locally in your browser.`
          : `Loaded message text from "${file.name}".`,
      );
    } catch {
      setError('Could not read the uploaded file. Please try a standard .eml or .txt email file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
  };

  const looksLikeRawHeaders = useMemo(
    () =>
      !emailHeaders &&
      /^(from|return-path|delivered-to|received|authentication-results):/im.test(
        messageText.slice(0, 600),
      ),
    [emailHeaders, messageText],
  );

  const handleExtractPastedHeaders = () => {
    const parsed = parseRawEmailContent(messageText);
    if (parsed.wasEmlFormat) {
      if (parsed.senderEmail) setSenderEmail(parsed.senderEmail);
      if (parsed.subject) setSubject(parsed.subject);
      setMessageText(parsed.messageText);
      setEmailHeaders(parsed.emailHeaders);
      setNotice('Extracted sender, subject, and headers from the pasted raw email.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedMsg = messageText.trim();
    if (trimmedMsg.length < 10) {
      setError('Please paste at least 10 characters or upload an email file (.eml / .txt).');
      return;
    }

    setIsScanning(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderEmail: senderEmail.trim(),
          subject: subject.trim(),
          messageText: trimmedMsg,
          ...(emailHeaders ? { emailHeaders } : {}),
        }),
      });

      const data = (await response.json()) as Partial<AnalyzeApiResponse> & { error?: string };

      if (!response.ok || !data.investigation) {
        setError(data.error ?? 'Unable to complete analysis. Please try again.');
        return;
      }

      const inv: Investigation = data.investigation;
      if (autoSave) {
        investigationRepo.save(inv);
      } else {
        try {
          window.sessionStorage.setItem(`invoiceshield_temp_${inv.id}`, JSON.stringify(inv));
        } catch {
          investigationRepo.save(inv);
        }
      }

      router.push(`/results/${inv.id}`);
    } catch {
      setError('Network error while contacting the InvoiceShield analysis server. Please retry.');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <AppShell
      title="Scan Suspicious Message"
      breadcrumb="InvoiceShield / Message Scanner"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Submission Form */}
        <div className="lg:col-span-8 space-y-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6 sm:p-7 space-y-5"
          >
            <div>
              <h2
                className="text-base font-semibold text-slate-100"
                style={{ fontFamily: 'var(--font-plus-jakarta)' }}
              >
                Upload an email file or paste the message
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                No inbox connection required. Upload a downloaded <code className="font-mono text-xs text-slate-300">.eml</code> file or paste text below to immediately see where the email looks suspected.
              </p>
            </div>

            {/* Drag & Drop .eml / .txt Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-xl border border-dashed p-4 sm:p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                dragActive
                  ? 'border-blue-400 bg-blue-500/10'
                  : 'border-[#263855] bg-[#080D18] hover:border-[#364F77]'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <FileUp className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100">
                    {uploadedFileName ? uploadedFileName : 'Upload .eml or .txt email file'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    In Gmail: open email, click the 3-dot menu, then choose Download message (.eml). Parsed locally in your browser.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {uploadedFileName && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedFileName(null);
                      setEmailHeaders(undefined);
                      setNotice(null);
                    }}
                    aria-label="Remove uploaded file metadata"
                    className="p-2 text-slate-400 hover:text-slate-100 rounded-lg border border-[#23324D] hover:bg-[#121C2E]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isScanning}
                  className="px-3.5 py-2 text-xs font-medium text-slate-100 bg-[#121C2E] hover:bg-[#1A2840] border border-[#2A3C5C] rounded-lg transition-colors whitespace-nowrap"
                >
                  Choose file
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".eml,.txt,message/rfc822,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>

            {notice && (
              <p className="text-xs text-emerald-400">
                {notice}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sender-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Sender email address (optional)
                </label>
                <input
                  id="sender-email"
                  type="text"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="e.g. billing@supplier-example.com"
                  disabled={isScanning}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/70 focus:border-blue-500"
                />
              </div>
              <div>
                <label htmlFor="subject-line" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Subject line (optional)
                </label>
                <input
                  id="subject-line"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Urgent: Updated bank details"
                  disabled={isScanning}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/70 focus:border-blue-500"
                />
              </div>
            </div>

            {emailHeaders && (
              <div className="rounded-lg bg-[#080F1D] border border-[#1E2B42] px-4 py-3 text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-medium text-blue-400">Parsed headers attached</span>
                {emailHeaders.replyTo && (
                  <span className="font-mono text-slate-300">Reply-To: {emailHeaders.replyTo}</span>
                )}
                {emailHeaders.hasAuthResults && (
                  <span className="font-mono text-slate-300">
                    {[
                      emailHeaders.spf ? `SPF=${emailHeaders.spf}` : null,
                      emailHeaders.dkim ? `DKIM=${emailHeaders.dkim}` : null,
                      emailHeaders.dmarc ? `DMARC=${emailHeaders.dmarc}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="message-text" className="text-xs font-medium text-slate-300">
                  Email or message body <span className="text-red-400">*</span>
                </label>
                <div className="flex items-center gap-3">
                  {looksLikeRawHeaders && (
                    <button
                      type="button"
                      onClick={handleExtractPastedHeaders}
                      className="text-xs font-medium text-blue-400 hover:text-blue-300"
                    >
                      Extract email headers
                    </button>
                  )}
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {messageText.length.toLocaleString()} / 20,000 chars
                    {detectedUrlCount > 0 ? ` · ${detectedUrlCount} link(s)` : ''}
                  </span>
                </div>
              </div>
              <textarea
                id="message-text"
                rows={9}
                value={messageText}
                onChange={(e) => {
                  setMessageText(e.target.value);
                  if (error) setError(null);
                }}
                disabled={isScanning}
                placeholder="Paste the email text (or raw email source) here..."
                className="w-full px-4 py-3 text-sm leading-relaxed bg-[#070B14] border border-[#23324D] rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/70 focus:border-blue-500 resize-y"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#1A263C]">
              <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoSave}
                  onChange={(e) => setAutoSave(e.target.checked)}
                  className="rounded border-[#2A3B58] bg-[#070B14] text-blue-600 focus:ring-blue-500"
                />
                <span>Save result to Investigation History</span>
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white border border-[#23324D] hover:bg-[#121C2E] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Clear</span>
                </button>
                <button
                  type="submit"
                  disabled={isScanning}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/60 rounded-lg transition-colors whitespace-nowrap"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analyzing...</span>
                    </>
                  ) : (
                    <>
                      <ScanSearch className="w-4 h-4" />
                      <span>Run Full AI Analysis</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Instant Inline Highlight Preview directly inside the email */}
          {messageText.trim().length >= 10 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  Instant preview — highlights suspected words, links, and mismatched addresses locally before full AI analysis.
                </p>
                <button
                  type="button"
                  onClick={() => setShowLivePreview((v) => !v)}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
                >
                  {showLivePreview ? 'Hide preview' : 'Show preview'}
                </button>
              </div>
              {showLivePreview && (
                <AnnotatedEmailViewer
                  senderEmail={senderEmail}
                  subject={subject}
                  messageText={messageText}
                  evidence={instantHighlights}
                  emailHeaders={emailHeaders}
                  modeLabel="Instant rule-based preview (click Run Full AI Analysis for deeper review)"
                />
              )}
            </div>
          )}
        </div>

        {/* Side Column: Demo Samples & Safety Reminders */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <h3 className="text-sm font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
              Fictional sample messages
            </h3>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Click any scenario below to see inline suspected highlights right inside the email and test full AI analysis.
            </p>
            <div className="mt-4 divide-y divide-[#1A263C]">
              {SAMPLE_MESSAGES.map((sample) => (
                <div key={sample.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <RiskIndicator level={sample.expectedRisk} compact />
                    <button
                      type="button"
                      onClick={() => handleLoadSample(sample.id)}
                      disabled={isScanning}
                      className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      Load sample
                    </button>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-200">{sample.label}</p>
                  <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">{sample.scenario}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] p-6">
            <div className="flex items-center gap-2 text-emerald-400 mb-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-100">Private by design</h3>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-400 leading-relaxed">
              <li>1. No inbox sign-in required — upload a <code className="font-mono text-slate-300">.eml</code> file or paste text directly.</li>
              <li>2. Uploaded email files are parsed locally inside your browser before sending only text &amp; header fields for AI review.</li>
              <li>3. Suspected phrases, links, and mismatched addresses are highlighted directly inside the email preview.</li>
              <li>4. Links are never opened, and uploaded headers are clearly distinguished from independently verified checks.</li>
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function ScanPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Scan Suspicious Message" breadcrumb="InvoiceShield / Message Scanner">
          <div className="p-8 rounded-xl bg-[#0D1422] border border-[#1E2B42] text-sm text-slate-400">
            Loading scanner...
          </div>
        </AppShell>
      }
    >
      <ScanMessageInner />
    </Suspense>
  );
}
