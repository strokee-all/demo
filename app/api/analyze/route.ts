import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  filterAuthenticQuotes,
  runMessageTechnicalChecks,
} from '@/lib/analyzers';
import {
  buildExtensionCorsHeaders,
  saveExtensionScan,
} from '@/lib/extension-store';
import { extractGeminiErrorInfo, GEMINI_MODEL, getGeminiClient } from '@/lib/gemini';
import type {
  EvidenceItem,
  FraudIndicator,
  IndicatorCategory,
  Investigation,
  RiskLevel,
} from '@/lib/types';

const EmailHeadersSchema = z
  .object({
    source: z.literal('uploaded_header'),
    fromRaw: z.string().max(400).optional(),
    replyTo: z.string().max(320).optional(),
    returnPath: z.string().max(320).optional(),
    dateHeader: z.string().max(160).optional(),
    spf: z.string().max(40).optional(),
    dkim: z.string().max(40).optional(),
    dmarc: z.string().max(40).optional(),
    hasAuthResults: z.boolean(),
  })
  .optional();

const AnalyzeRequestSchema = z.object({
  messageText: z
    .string()
    .trim()
    .min(10, 'Please paste at least 10 characters of the email or suspicious message.')
    .max(20000, 'Message text must be 20,000 characters or fewer.'),
  senderEmail: z.string().trim().max(320).optional().default(''),
  subject: z.string().trim().max(300).optional().default(''),
  emailHeaders: EmailHeadersSchema,
  saveToDashboard: z.boolean().optional().default(false),
});

const CATEGORY_VALUES: IndicatorCategory[] = [
  'urgency',
  'bank_change',
  'sender_mismatch',
  'suspicious_language',
  'threat',
  'url',
  'attachment',
  'other',
];

const RISK_VALUES: RiskLevel[] = ['low', 'medium', 'high'];

const AiAnalysisResponseSchema = z.object({
  title: z.string().min(3).max(120),
  riskLevel: z.enum(['low', 'medium', 'high']),
  aiSummary: z.string().min(10),
  aiConfidenceNote: z.string().min(5),
  indicators: z
    .array(
      z.object({
        title: z.string(),
        category: z.enum([
          'urgency',
          'bank_change',
          'sender_mismatch',
          'suspicious_language',
          'threat',
          'url',
          'attachment',
          'other',
        ]),
        severity: z.enum(['low', 'medium', 'high']),
        reasoning: z.string(),
      }),
    )
    .max(8),
  evidence: z
    .array(
      z.object({
        quote: z.string(),
        category: z.enum([
          'urgency',
          'bank_change',
          'sender_mismatch',
          'suspicious_language',
          'threat',
          'url',
          'attachment',
          'other',
        ]),
        severity: z.enum(['low', 'medium', 'high']),
        explanation: z.string(),
      }),
    )
    .max(8),
  additionalUnverifiedItems: z.array(z.string()).max(6),
  safeNextSteps: z.array(z.string()).min(1).max(7),
});

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildExtensionCorsHeaders(req.headers.get('origin')),
  });
}

export async function POST(req: NextRequest) {
  const corsHeaders = buildExtensionCorsHeaders(req.headers.get('origin'));
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: corsHeaders },
    );
  }

  const parsedInput = AnalyzeRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    const firstIssue = parsedInput.error.issues[0]?.message ?? 'Invalid input.';
    return NextResponse.json({ error: firstIssue }, { status: 400, headers: corsHeaders });
  }

  const { messageText, senderEmail, subject, emailHeaders, saveToDashboard } = parsedInput.data;

  // Step 1: Deterministic local structural checks (zero outbound requests)
  const { checks, extractedUrls, unverifiedBaseline } = runMessageTechnicalChecks(
    messageText,
    senderEmail,
    subject,
    emailHeaders,
  );

  const headerContext = emailHeaders
    ? [
        `Uploaded header From: ${emailHeaders.fromRaw || '(none)'}`,
        `Uploaded header Reply-To: ${emailHeaders.replyTo || '(none)'}`,
        `Uploaded header Return-Path: ${emailHeaders.returnPath || '(none)'}`,
        `Uploaded header Auth-Results: ${
          emailHeaders.hasAuthResults
            ? `SPF=${emailHeaders.spf ?? 'n/a'}, DKIM=${emailHeaders.dkim ?? 'n/a'}, DMARC=${emailHeaders.dmarc ?? 'n/a'}`
            : '(none present)'
        }`,
      ].join('\n')
    : 'Uploaded header file: (none)';

  const deterministicContext = [
    `Sender provided: ${senderEmail || '(none)'}`,
    `Subject provided: ${subject || '(none)'}`,
    headerContext,
    `Rule-based checks summary:`,
    ...checks.map((c) => `- [${c.status.toUpperCase()}] ${c.label}: ${c.detail}`),
    `Defanged URLs extracted (${extractedUrls.length}):`,
    ...extractedUrls.map((u) => `- ${u.defangedUrl} (structural risk: ${u.riskLevel})`),
  ].join('\n');

  const systemInstruction = [
    'You are InvoiceShield, a calm, objective cybersecurity analyst helping individuals, shop owners, and small businesses assess suspicious emails, fake invoices, and payment fraud attempts.',
    'STRICT RULES:',
    '1. Never claim that a sender, domain, invoice, or bank account is verified or guaranteed legitimate.',
    '2. Never invent facts, threat-intelligence hits, WHOIS records, SPF/DKIM/DMARC results, or unseen attachments.',
    '3. Every item in "evidence" MUST contain an EXACT verbatim substring copied directly from the submitted message body (do not paraphrase quotes).',
    '4. Clearly distinguish risk patterns ("high", "medium", "low" concern) based strictly on text evidence and the provided deterministic checks.',
    '5. Explicitly list what could NOT be verified in "additionalUnverifiedItems".',
    '6. Recommend calm, practical, safe next steps (e.g., verify via a previously known phone number, never use links or phone numbers from the email).',
    '7. Keep your tone plain-spoken, helpful, and free of alarmism or technical jargon.',
  ].join('\n');

  const prompt = [
    'Analyze the following submitted message for invoice fraud, payment diversion, phishing, urgent pressure, bank detail changes, suspicious language, and threats.',
    '',
    '=== DETERMINISTIC STRUCTURAL CHECKS ===',
    deterministicContext,
    '',
    '=== SUBMITTED MESSAGE BODY ===',
    messageText,
    '=== END OF MESSAGE ===',
  ].join('\n');

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Concise 4-8 word case title summarizing this message.',
            },
            riskLevel: {
              type: 'string',
              enum: RISK_VALUES,
              description: 'Overall fraud concern level based strictly on submitted evidence.',
            },
            aiSummary: {
              type: 'string',
              description: 'Clear 2-4 sentence plain-English assessment framed as AI analysis, not proof.',
            },
            aiConfidenceNote: {
              type: 'string',
              description: 'One short sentence explaining the limits of analyzing pasted text without headers or external verification.',
            },
            indicators: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  category: { type: 'string', enum: CATEGORY_VALUES },
                  severity: { type: 'string', enum: RISK_VALUES },
                  reasoning: { type: 'string' },
                },
                required: ['title', 'category', 'severity', 'reasoning'],
              },
            },
            evidence: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  quote: {
                    type: 'string',
                    description: 'Exact verbatim substring copied from the submitted message body.',
                  },
                  category: { type: 'string', enum: CATEGORY_VALUES },
                  severity: { type: 'string', enum: RISK_VALUES },
                  explanation: { type: 'string' },
                },
                required: ['quote', 'category', 'severity', 'explanation'],
              },
            },
            additionalUnverifiedItems: {
              type: 'array',
              items: { type: 'string' },
            },
            safeNextSteps: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'title',
            'riskLevel',
            'aiSummary',
            'aiConfidenceNote',
            'indicators',
            'evidence',
            'additionalUnverifiedItems',
            'safeNextSteps',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'AI returned an empty response. Please try scanning again.' },
        { status: 502 },
      );
    }

    let jsonData: unknown;
    try {
      jsonData = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: 'AI response could not be parsed reliably. Please try scanning again.' },
        { status: 502 },
      );
    }

    const validatedAi = AiAnalysisResponseSchema.safeParse(jsonData);
    if (!validatedAi.success) {
      return NextResponse.json(
        { error: 'AI response format was incomplete. Please try again.' },
        { status: 502 },
      );
    }

    const aiResult = validatedAi.data;
    // Guarantee every displayed evidence quote actually exists verbatim in messageText
    const authenticEvidence: EvidenceItem[] = filterAuthenticQuotes(
      aiResult.evidence,
      messageText,
    );

    const uniqueUnverified = Array.from(
      new Set([...unverifiedBaseline, ...aiResult.additionalUnverifiedItems.filter((s) => s.trim().length > 0)]),
    );

    const now = new Date().toISOString();
    const investigation: Investigation = {
      id: `inv-${crypto.randomUUID()}`,
      createdAt: now,
      updatedAt: now,
      title: aiResult.title,
      senderEmail,
      subject,
      messageText,
      riskLevel: aiResult.riskLevel,
      aiSummary: aiResult.aiSummary,
      aiConfidenceNote: aiResult.aiConfidenceNote,
      indicators: aiResult.indicators as FraudIndicator[],
      evidence: authenticEvidence,
      technicalChecks: checks,
      unverifiedItems: uniqueUnverified,
      safeNextSteps: aiResult.safeNextSteps,
      extractedUrls,
      ...(emailHeaders ? { emailHeaders } : {}),
      notes: saveToDashboard ? 'Scanned via Gmail browser extension' : '',
      isSample: false,
      analysisSource: 'gemini',
    };

    if (saveToDashboard) {
      saveExtensionScan(investigation);
    }

    return NextResponse.json({ investigation }, { headers: corsHeaders });
  } catch (err) {
    console.error('InvoiceShield /api/analyze error:', err);
    const { status, message } = extractGeminiErrorInfo(err);
    return NextResponse.json({ error: message }, { status, headers: corsHeaders });
  }
}
