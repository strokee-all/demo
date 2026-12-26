'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  FileText,
  Link2,
  Lock,
  ScanSearch,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { SAMPLE_MESSAGES } from '@/lib/samples';
import { RiskIndicator } from './RiskIndicator';

export function LandingPageClient() {
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#070B14]/90 backdrop-blur-md border-b border-[#1A263C]">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between gap-8">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-plus-jakarta)' }}
          >
            InvoiceShield
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300" aria-label="Main navigation">
            <a href="#capabilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it Works
            </a>
            <a href="#sample-cases" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Sample Cases
            </a>
            <a href="#security" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              href="/dashboard"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#142033]">
          <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-stretch">
            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-xs font-medium tracking-wide text-blue-400 mb-4">
                Email and payment fraud inspection for small businesses
              </p>
              <h1
                className="text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-slate-50 max-w-xl"
                style={{ fontFamily: 'var(--font-plus-jakarta)', textWrap: 'balance' }}
              >
                Inspect suspicious invoices before a single dollar moves.
              </h1>
              <p className="mt-6 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Paste a questionable email, supplier notice, or payment link. InvoiceShield pairs
                server-side AI reasoning with transparent rule-based checks so you can see exact
                evidence, what could not be verified, and safe next steps.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/scan"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>Scan a Message</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
                <a
                  href="#sample-cases"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 hover:text-white border border-[#23324D] hover:bg-[#111A2C] rounded-lg transition-colors whitespace-nowrap"
                >
                  Try Sample Cases
                </a>
              </div>
              <p className="mt-6 text-xs text-slate-500">
                No automatic link opening · Server-side analysis · PDF audit export
              </p>
            </motion.div>

            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#1E2B42] bg-[#0D1422]"
            >
              <Image
                src="/images/hero_security_shield.jpg"
                alt="Architectural layered dark glass representing structured invoice verification"
                fill
                priority
                referrerPolicy="no-referrer"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/90 via-[#070B14]/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <p className="text-sm font-medium text-slate-100">
                  Built for owners, bookkeepers, and shop managers
                </p>
                <p className="mt-1 text-xs text-slate-300 max-w-md leading-relaxed">
                  Separates quoted message evidence and static link inspections from AI risk
                  explanations so every decision stays grounded in fact.
                </p>
              </div>
            </motion.div>
          </div>

          {/* Grounded 4-column summary row below hero split */}
          <div className="border-t border-[#142033] bg-[#0A101D]/60">
            <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              <div>
                <p className="text-sm font-semibold text-slate-100">Bank diversion checks</p>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Flags unexpected routing, IBAN, wire, and beneficiary changes.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">Quoted message proof</p>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Every highlighted phrase is verified verbatim against your submitted text.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">Defanged URL inspection</p>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Parses links statically without visiting or loading suspicious pages.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">Clear blind spots</p>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Explicitly documents what pasted text alone can never verify.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities Asymmetric Grid */}
        <section id="capabilities" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
          <div className="max-w-2xl">
            <h2
              className="text-2xl sm:text-3xl font-bold text-slate-50 tracking-tight"
              style={{ fontFamily: 'var(--font-plus-jakarta)', textWrap: 'balance' }}
            >
              Calm, evidence-first triage for billing threats
            </h2>
            <p className="mt-3 text-base text-slate-400 leading-relaxed">
              Fraudulent invoices succeed by creating urgency and bypassing normal habits. Each
              workspace tool slows the moment down and surfaces concrete evidence.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-[#0D1422] border border-[#1E2B42] p-8 flex flex-col justify-between">
              <div>
                <ScanSearch className="w-6 h-6 text-blue-400 mb-5" />
                <h3 className="text-xl font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                  01. Message &amp; invoice fraud scanner
                </h3>
                <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-xl">
                  Paste any email body or text message with an optional sender address and subject
                  line. Server-side Gemini AI reviews urgency cues, threats, sender discrepancies,
                  and payment redirection requests alongside local structural checks.
                </p>
              </div>
              <div className="mt-8 pt-6 border-t border-[#1A263C] flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
                <span>Low · Medium · High concern</span>
                <span aria-hidden="true">·</span>
                <span>Verbatim quote checking</span>
                <span aria-hidden="true">·</span>
                <span>Actionable next steps</span>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#0D1422] border border-[#1E2B42] p-8 flex flex-col justify-between">
              <div>
                <Link2 className="w-6 h-6 text-blue-400 mb-5" />
                <h3 className="text-xl font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                  02. Zero-click URL analysis
                </h3>
                <p className="mt-3 text-sm text-slate-400 leading-relaxed">
                  Inspect payment links without visiting them. Detects bare IP hosts, Punycode
                  encoding, shortened links, redirect parameters, and digit-substitution lookalikes
                  and always displays them defanged.
                </p>
              </div>
              <Link
                href="/url-analysis"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors"
              >
                <span>Open URL Analyzer</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#0D1422] border border-[#1E2B42] overflow-hidden flex flex-col">
              <div className="relative h-48 w-full bg-[#0A101D]">
                <Image
                  src="/images/invoice_analysis_workspace.jpg"
                  alt="Small business desk with dark notebook and laptop in evening light"
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1422] via-transparent to-transparent" />
              </div>
              <div className="p-8 pt-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                    03. Audit-ready PDF reporting
                  </h3>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                    Export single-case findings or portfolio summaries to clean PDFs for
                    bookkeepers, banks, or insurance documentation — with optional email redaction.
                  </p>
                </div>
                <Link
                  href="/reports"
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <span>View Reports</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-[#0D1422] border border-[#1E2B42] p-8 flex flex-col justify-between">
              <div>
                <FileText className="w-6 h-6 text-blue-400 mb-5" />
                <h3 className="text-xl font-semibold text-slate-100" style={{ fontFamily: 'var(--font-plus-jakarta)' }}>
                  04. Investigation history &amp; database-ready design
                </h3>
                <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-xl">
                  Keep searchable records of suspicious messages, analyst notes, and recurring
                  payment-fraud patterns. Export records to CSV or JSON anytime, backed by a clean
                  repository layer ready to connect to PostgreSQL or Firestore.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-6">
                <Link
                  href="/history"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <span>Browse History</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/settings"
                  className="text-sm text-slate-400 hover:text-slate-200 transition-colors"
                >
                  Inspect data settings
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* AI vs Deterministic Separation */}
        <section id="how-it-works" className="border-y border-[#142033] bg-[#0A101D]/60">
          <div className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
            <div className="max-w-2xl">
              <h2
                className="text-2xl sm:text-3xl font-bold text-slate-50 tracking-tight"
                style={{ fontFamily: 'var(--font-plus-jakarta)', textWrap: 'balance' }}
              >
                Why we separate AI opinions from technical checks
              </h2>
              <p className="mt-3 text-base text-slate-400 leading-relaxed">
                A security tool should never blur a language model&apos;s judgment with verified
                cryptographic facts. Every InvoiceShield report keeps them clearly labeled apart.
              </p>
            </div>

            <div className="mt-12 grid md:grid-cols-2 gap-8">
              <div className="rounded-2xl bg-[#0D1422] border border-[#1E2B42] p-8">
                <p className="text-xs font-medium text-slate-400">Layer 1 · Rule-based</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-100">
                  Deterministic technical checks
                </h3>
                <ul className="mt-5 space-y-3 text-sm text-slate-300">
                  {[
                    'Sender email syntax and free consumer provider detection',
                    'Exact URL parsing for IP hosts, Punycode, shorteners, and "@" tricks',
                    'Local keyword screening for bank-change and coercion phrases',
                    'Verbatim confirmation that quoted evidence exists in your message',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-[#0D1422] border border-[#1E2B42] p-8">
                <p className="text-xs font-medium text-blue-400">Layer 2 · Server-side model</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-100">
                  AI assessment &amp; guidance
                </h3>
                <ul className="mt-5 space-y-3 text-sm text-slate-300">
                  {[
                    'Interprets context, subtle pressure tactics, and impersonation cues',
                    'Explains why specific quotes merit Low, Medium, or High concern',
                    'Lists practical verification steps without relying on the email',
                    'Explicitly flags what could not be verified from pasted text alone',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Sample Cases */}
        <section id="sample-cases" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2
                className="text-2xl sm:text-3xl font-bold text-slate-50 tracking-tight"
                style={{ fontFamily: 'var(--font-plus-jakarta)' }}
              >
                Test with realistic sample messages
              </h2>
              <p className="mt-3 text-base text-slate-400">
                Try fictional scenarios designed for small business owners and evaluators — no real
                customer data needed.
              </p>
            </div>
            <Link
              href="/scan"
              className="text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap shrink-0"
            >
              Open blank scanner →
            </Link>
          </div>

          <div className="mt-10 divide-y divide-[#1A263C] border-y border-[#1A263C]">
            {SAMPLE_MESSAGES.map((sample) => (
              <div
                key={sample.id}
                className="py-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <RiskIndicator level={sample.expectedRisk} compact />
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-xs font-mono text-slate-400 truncate">
                      {sample.senderEmail}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-100">{sample.label}</h3>
                  <p className="mt-1 text-sm text-slate-400">{sample.scenario}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Link
                    href={`/scan?sample=${sample.id}`}
                    className="px-4 py-2 text-sm font-medium text-slate-100 bg-[#121C2E] hover:bg-[#1A2840] border border-[#23324D] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Load in Scanner
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Security Commitments */}
        <section id="security" className="border-t border-[#142033] bg-[#0A101D]/60">
          <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20 grid md:grid-cols-2 gap-10 items-start">
            <div>
              <div className="flex items-center gap-2.5 text-emerald-400 mb-3">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-xs font-medium">Built-in safety boundaries</span>
              </div>
              <h2
                className="text-2xl font-bold text-slate-50 tracking-tight"
                style={{ fontFamily: 'var(--font-plus-jakarta)' }}
              >
                Designed to inform safely, never act on your behalf
              </h2>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-lg">
                InvoiceShield keeps sensitive analysis strictly behind server-side boundaries and
                never interacts with untrusted destinations or banking accounts.
              </p>
            </div>
            <ul className="space-y-3.5 text-sm text-slate-300">
              <li className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                <span>API keys remain strictly on the server and are never exposed in browser code.</span>
              </li>
              <li className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                <span>Suspicious links are always defanged and never opened or fetched automatically.</span>
              </li>
              <li className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                <span>Never sends emails, initiates wire transfers, or claims unverified senders are safe.</span>
              </li>
              <li className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                <span>Pasted messages are processed statelessly (<code className="font-mono text-xs text-slate-200">store: false</code>) during AI analysis.</span>
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#142033] py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-500" />
            <span className="text-slate-300 font-medium">InvoiceShield</span>
            <span aria-hidden="true">·</span>
            <span>Advisory analysis only — verify payments independently.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="hover:text-slate-300 transition-colors">
              Dashboard
            </Link>
            <Link href="/scan" className="hover:text-slate-300 transition-colors">
              Scanner
            </Link>
            <Link href="/url-analysis" className="hover:text-slate-300 transition-colors">
              URL Analysis
            </Link>
            <Link href="/settings" className="hover:text-slate-300 transition-colors">
              Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
