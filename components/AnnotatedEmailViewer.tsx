'use client';

import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Mail, ShieldAlert } from 'lucide-react';
import { categoryLabel } from './RiskIndicator';
import type { EvidenceItem, ParsedEmailHeaders, RiskLevel } from '@/lib/types';

interface HighlightSegment {
  start: number;
  end: number;
  evidenceIndex: number;
  severity: RiskLevel;
}

function buildSegments(message: string, evidence: EvidenceItem[]): HighlightSegment[] {
  const lower = message.toLowerCase();
  const candidates: HighlightSegment[] = [];

  evidence.forEach((ev, evidenceIndex) => {
    const q = ev.quote.trim().toLowerCase();
    if (q.length < 4) return;
    const start = lower.indexOf(q);
    if (start === -1) return;
    candidates.push({
      start,
      end: start + q.length,
      evidenceIndex,
      severity: ev.severity,
    });
  });

  // Sort by earliest start, then longest match first
  candidates.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

  const nonOverlapping: HighlightSegment[] = [];
  for (const seg of candidates) {
    const last = nonOverlapping[nonOverlapping.length - 1];
    if (!last || seg.start >= last.end) {
      nonOverlapping.push(seg);
    }
  }
  return nonOverlapping;
}

function severityHighlightClass(severity: RiskLevel, active: boolean): string {
  if (severity === 'high') {
    return active
      ? 'bg-red-500/35 text-red-100 ring-2 ring-red-400/90 border-b-2 border-red-400'
      : 'bg-red-500/20 text-red-200 hover:bg-red-500/30 border-b-2 border-red-400/75';
  }
  if (severity === 'medium') {
    return active
      ? 'bg-amber-500/35 text-amber-100 ring-2 ring-amber-400/90 border-b-2 border-amber-400'
      : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 border-b-2 border-amber-400/75';
  }
  return active
    ? 'bg-emerald-500/30 text-emerald-100 ring-2 ring-emerald-400/90 border-b-2 border-emerald-400'
    : 'bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 border-b-2 border-emerald-400/70';
}

function severityLabel(severity: RiskLevel): string {
  if (severity === 'high') return 'High';
  if (severity === 'medium') return 'Medium';
  return 'Low';
}

export function AnnotatedEmailViewer({
  senderEmail,
  subject,
  messageText,
  evidence,
  emailHeaders,
  modeLabel = 'Highlighted email view',
}: {
  senderEmail?: string;
  subject?: string;
  messageText: string;
  evidence: EvidenceItem[];
  emailHeaders?: ParsedEmailHeaders;
  modeLabel?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(evidence.length > 0 ? 0 : null);
  const markRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const segments = useMemo(() => buildSegments(messageText, evidence), [messageText, evidence]);

  const replyToMismatch = useMemo(() => {
    const fromDom = senderEmail?.trim().toLowerCase().split('@')[1] ?? '';
    const replyDom = emailHeaders?.replyTo?.trim().toLowerCase().split('@')[1] ?? '';
    return Boolean(fromDom && replyDom && fromDom !== replyDom);
  }, [senderEmail, emailHeaders]);

  const focusEvidence = (idx: number) => {
    setActiveIndex(idx);
    const el = markRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const renderedBody = useMemo(() => {
    if (segments.length === 0) {
      return <span className="text-slate-300">{messageText}</span>;
    }
    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    segments.forEach((seg, sIdx) => {
      if (cursor < seg.start) {
        nodes.push(
          <span key={`plain-${sIdx}`} className="text-slate-300">
            {messageText.slice(cursor, seg.start)}
          </span>,
        );
      }
      const ev = evidence[seg.evidenceIndex];
      const isSelected = activeIndex === seg.evidenceIndex;
      nodes.push(
        <button
          key={`mark-${seg.evidenceIndex}-${sIdx}`}
          ref={(node) => {
            markRefs.current[seg.evidenceIndex] = node;
          }}
          type="button"
          onClick={() => setActiveIndex(seg.evidenceIndex)}
          title={`${severityLabel(ev.severity)} concern · ${categoryLabel(ev.category)}: ${ev.explanation}`}
          className={`inline text-left font-inherit rounded px-1 py-0.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${severityHighlightClass(
            seg.severity,
            isSelected,
          )}`}
        >
          <span>{messageText.slice(seg.start, seg.end)}</span>
          <span className="ml-1 inline-block text-[10px] font-mono align-super opacity-80">
            [{seg.evidenceIndex + 1}]
          </span>
        </button>,
      );
      cursor = seg.end;
    });

    if (cursor < messageText.length) {
      nodes.push(
        <span key="plain-tail" className="text-slate-300">
          {messageText.slice(cursor)}
        </span>,
      );
    }
    return nodes;
  }, [segments, messageText, evidence, activeIndex]);

  const highCount = evidence.filter((e) => e.severity === 'high').length;
  const medCount = evidence.filter((e) => e.severity === 'medium').length;
  const lowCount = evidence.filter((e) => e.severity === 'low').length;

  return (
    <div className="rounded-xl bg-[#0D1422] border border-[#1E2B42] overflow-hidden">
      {/* Header Legend Bar */}
      <div className="px-5 py-3.5 border-b border-[#1A263C] flex flex-wrap items-center justify-between gap-3 bg-[#0A101D]">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
          <Mail className="w-4 h-4 text-blue-400 shrink-0" />
          <span>{modeLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-red-300">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>High: {highCount}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Medium: {medCount}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Low: {lowCount}</span>
          </span>
        </div>
      </div>

      {/* Email Envelope + Annotated Body + Linked Explanation Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Email Document Pane */}
        <div className="xl:col-span-7 border-b xl:border-b-0 xl:border-r border-[#1A263C] min-w-0">
          <div className="px-5 py-4 border-b border-[#162033] space-y-2 text-xs bg-[#090F1B]">
            <div className="flex flex-wrap gap-x-2">
              <span className="text-slate-500 w-20 shrink-0">From:</span>
              <span className="font-mono text-slate-200 break-all">
                {emailHeaders?.fromRaw || senderEmail || 'Not provided'}
              </span>
            </div>
            {emailHeaders?.replyTo && (
              <div className="flex flex-wrap gap-x-2">
                <span className="text-slate-500 w-20 shrink-0">Reply-To:</span>
                <span
                  className={`font-mono break-all ${
                    replyToMismatch ? 'text-red-300 bg-red-500/15 px-1.5 py-0.5 rounded' : 'text-slate-300'
                  }`}
                >
                  {emailHeaders.replyTo}
                  {replyToMismatch ? '  (domain mismatch with From)' : ''}
                </span>
              </div>
            )}
            {emailHeaders?.returnPath && (
              <div className="flex flex-wrap gap-x-2">
                <span className="text-slate-500 w-20 shrink-0">Return-Path:</span>
                <span className="font-mono text-slate-400 break-all">{emailHeaders.returnPath}</span>
              </div>
            )}
            <div className="flex flex-wrap gap-x-2">
              <span className="text-slate-500 w-20 shrink-0">Subject:</span>
              <span className="text-slate-100 font-medium break-words">
                {subject || 'No subject provided'}
              </span>
            </div>
            {emailHeaders?.hasAuthResults && (
              <div className="flex flex-wrap gap-x-2 pt-1">
                <span className="text-slate-500 w-20 shrink-0">Headers:</span>
                <span className="font-mono text-slate-300">
                  {[
                    emailHeaders.spf ? `SPF ${emailHeaders.spf.toUpperCase()}` : null,
                    emailHeaders.dkim ? `DKIM ${emailHeaders.dkim.toUpperCase()}` : null,
                    emailHeaders.dmarc ? `DMARC ${emailHeaders.dmarc.toUpperCase()}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  <span className="text-slate-500 font-sans ml-2">(from uploaded file)</span>
                </span>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6 text-sm leading-7 whitespace-pre-wrap break-words max-h-[520px] overflow-y-auto bg-[#070B14]">
            {renderedBody}
          </div>
        </div>

        {/* Linked Flag Explanations Pane */}
        <div className="xl:col-span-5 flex flex-col max-h-[580px] overflow-y-auto bg-[#0B1220]">
          <div className="px-5 py-3 border-b border-[#162033] text-xs text-slate-400 sticky top-0 bg-[#0B1220] z-10">
            Click a highlighted phrase in the email or select a finding below
          </div>
          {evidence.length === 0 ? (
            <div className="p-6 text-sm text-slate-400">
              No specific suspicious excerpts were flagged inside the message body.
            </div>
          ) : (
            <div className="divide-y divide-[#162033]">
              {evidence.map((ev, idx) => {
                const isActive = activeIndex === idx;
                const dotTextColor =
                  ev.severity === 'high'
                    ? 'text-red-400'
                    : ev.severity === 'medium'
                    ? 'text-amber-400'
                    : 'text-emerald-400';
                return (
                  <button
                    key={`${idx}-${ev.quote.slice(0, 12)}`}
                    type="button"
                    onClick={() => focusEvidence(idx)}
                    className={`w-full text-left px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                      isActive ? 'bg-[#121D33]' : 'hover:bg-[#0F192B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-mono text-slate-400">
                        [{idx + 1}] {categoryLabel(ev.category)}
                      </span>
                      <span className={`font-medium ${dotTextColor}`}>
                        {severityLabel(ev.severity)} concern
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-200 line-clamp-2 break-words">
                      &ldquo;{ev.quote}&rdquo;
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                      {ev.explanation}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
