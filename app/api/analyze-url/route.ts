import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { analyzeUrlStructure } from '@/lib/analyzers';
import { extractGeminiErrorInfo, GEMINI_MODEL, getGeminiClient } from '@/lib/gemini';

const UrlRequestSchema = z.object({
  url: z
    .string()
    .trim()
    .min(4, 'Please enter a URL to inspect.')
    .max(2048, 'URL must be 2,048 characters or fewer.'),
  includeAi: z.boolean().optional().default(true),
});

const UrlAiSchema = z.object({
  summary: z.string().min(10),
  guidance: z.array(z.string()).min(1).max(5),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = UrlRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid URL input.' },
      { status: 400 },
    );
  }

  // Strictly static structural parsing — NEVER opens, resolves, or fetches the URL
  const finding = analyzeUrlStructure(parsed.data.url);

  if (!parsed.data.includeAi) {
    return NextResponse.json({ finding });
  }

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: [
        'You are InvoiceShield, a calm cybersecurity assistant explaining static URL structure checks to a small business owner.',
        'You have NOT visited or fetched this website. Never claim the site is safe, verified, or malicious with certainty based on live content.',
        'Explain only what the URL syntax and deterministic structural checks suggest, and list practical non-clicking next steps.',
      ].join('\n'),
      input: [
        `Defanged URL: ${finding.defangedUrl}`,
        `Parsed hostname: ${finding.hostname}`,
        `Protocol: ${finding.protocol}`,
        `Structural risk rating: ${finding.riskLevel}`,
        `Warnings: ${finding.warnings.length > 0 ? finding.warnings.join(' | ') : 'None triggered'}`,
        `Deterministic checks:`,
        ...finding.checks.map((c) => `- [${c.status.toUpperCase()}] ${c.label}: ${c.detail}`),
      ].join('\n'),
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
            summary: {
              type: 'string',
              description: '2-3 sentence plain-language interpretation of the static URL checks.',
            },
            guidance: {
              type: 'array',
              items: { type: 'string' },
              description: '2-4 safe verification steps that avoid clicking the suspicious link.',
            },
          },
          required: ['summary', 'guidance'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (raw) {
      const json = JSON.parse(raw);
      const validated = UrlAiSchema.safeParse(json);
      if (validated.success) {
        finding.aiSummary = validated.data.summary;
        finding.aiGuidance = validated.data.guidance;
        finding.aiSource = 'gemini';
      }
    }

    return NextResponse.json({ finding });
  } catch (err) {
    console.error('InvoiceShield /api/analyze-url error:', err);
    const { message } = extractGeminiErrorInfo(err);
    // Return deterministic finding cleanly while honestly reporting the AI error
    return NextResponse.json({ finding, aiError: message });
  }
}
