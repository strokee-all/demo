import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { RiskLevel, TechnicalCheck } from '@/lib/types';

export function RiskIndicator({
  level,
  compact = false,
}: {
  level: RiskLevel;
  compact?: boolean;
}) {
  if (level === 'high') {
    return (
      <span className="inline-flex items-center gap-1.5 text-red-400 font-medium whitespace-nowrap">
        <ShieldAlert className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} aria-hidden="true" />
        <span className={compact ? 'text-xs' : 'text-sm'}>High concern</span>
      </span>
    );
  }
  if (level === 'medium') {
    return (
      <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium whitespace-nowrap">
        <AlertTriangle className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} aria-hidden="true" />
        <span className={compact ? 'text-xs' : 'text-sm'}>Medium concern</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium whitespace-nowrap">
      <CheckCircle2 className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} aria-hidden="true" />
      <span className={compact ? 'text-xs' : 'text-sm'}>Low concern</span>
    </span>
  );
}

export function CheckStatusText({ status }: { status: TechnicalCheck['status'] }) {
  switch (status) {
    case 'pass':
      return <span className="text-xs font-medium text-emerald-400 whitespace-nowrap">No flag</span>;
    case 'warning':
      return <span className="text-xs font-medium text-amber-400 whitespace-nowrap">Caution</span>;
    case 'alert':
      return <span className="text-xs font-medium text-red-400 whitespace-nowrap">Alert</span>;
    case 'unverifiable':
      return <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Not verifiable</span>;
  }
}

export function categoryLabel(category: string): string {
  const map: Record<string, string> = {
    urgency: 'Urgency & pressure',
    bank_change: 'Bank detail change',
    sender_mismatch: 'Sender mismatch',
    suspicious_language: 'Suspicious phrasing',
    threat: 'Threat or coercion',
    url: 'Suspicious URL',
    attachment: 'Attachment concern',
    other: 'General observation',
  };
  return map[category] ?? 'Observation';
}
