import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildExtensionCorsHeaders,
  clearExtensionScans,
  listExtensionScans,
  removeExtensionScan,
  saveExtensionScan,
} from '@/lib/extension-store';
import type { Investigation } from '@/lib/types';

const ScanPushSchema = z.object({
  investigation: z.object({
    id: z.string().min(3).max(120),
    createdAt: z.string(),
    updatedAt: z.string(),
    title: z.string().min(1).max(200),
    senderEmail: z.string().max(320),
    subject: z.string().max(300),
    messageText: z.string().max(25000),
    riskLevel: z.enum(['low', 'medium', 'high']),
    aiSummary: z.string(),
    aiConfidenceNote: z.string(),
    indicators: z.array(z.any()),
    evidence: z.array(z.any()),
    technicalChecks: z.array(z.any()),
    unverifiedItems: z.array(z.string()),
    safeNextSteps: z.array(z.string()),
    extractedUrls: z.array(z.any()),
    notes: z.string(),
    isSample: z.boolean(),
    analysisSource: z.enum(['gemini', 'sample_demo']),
  }),
});

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildExtensionCorsHeaders(req.headers.get('origin')),
  });
}

export async function GET(req: NextRequest) {
  const headers = buildExtensionCorsHeaders(req.headers.get('origin'));
  const scans = listExtensionScans();
  return NextResponse.json({ scans }, { headers });
}

export async function POST(req: NextRequest) {
  const headers = buildExtensionCorsHeaders(req.headers.get('origin'));
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400, headers });
  }

  const parsed = ScanPushSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid investigation payload.' },
      { status: 400, headers },
    );
  }

  const saved = saveExtensionScan(parsed.data.investigation as Investigation);
  return NextResponse.json({ scan: saved }, { status: 201, headers });
}

export async function DELETE(req: NextRequest) {
  const headers = buildExtensionCorsHeaders(req.headers.get('origin'));
  const id = req.nextUrl.searchParams.get('id');
  if (id) {
    removeExtensionScan(id);
    return NextResponse.json({ ok: true }, { headers });
  }
  clearExtensionScans();
  return NextResponse.json({ ok: true }, { headers });
}
