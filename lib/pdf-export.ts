import { formatDateTime, redactEmailForExport } from './analyzers';
import type { AppSettings, Investigation } from './types';

function riskColorTuple(risk: Investigation['riskLevel']): [number, number, number] {
  if (risk === 'high') return [220, 38, 38];
  if (risk === 'medium') return [217, 119, 6];
  return [22, 163, 74];
}

function riskLabelText(risk: Investigation['riskLevel']): string {
  if (risk === 'high') return 'HIGH CONCERN';
  if (risk === 'medium') return 'MEDIUM CONCERN (CAUTION)';
  return 'LOW CONCERN';
}

export async function downloadInvestigationPdf(
  investigation: Investigation,
  settings?: Partial<AppSettings>,
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 52) {
      doc.addPage();
      y = 52;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(text, margin, y);
    y += 6;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.7);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
  };

  const writeWrapped = (text: string, size = 9.5, color: [number, number, number] = [51, 65, 85], indent = 0) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth - indent) as string[];
    for (const line of lines) {
      ensureSpace(size + 5);
      doc.text(line, margin + indent, y);
      y += size + 4.5;
    }
  };

  // Header Banner
  doc.setFillColor(10, 18, 36);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(248, 250, 252);
  doc.text('InvoiceShield Security Report', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated: ${formatDateTime(new Date().toISOString())}   |   Source: ${
      investigation.analysisSource === 'gemini' ? 'Live Server-Side Gemini Analysis' : 'Pre-loaded Sample Case'
    }`,
    margin,
    58,
  );
  if (settings?.organizationName) {
    doc.text(`Workspace: ${settings.organizationName}`, margin, 72);
  }

  y = 114;

  // Risk & Case Title
  const [rr, rg, rb] = riskColorTuple(investigation.riskLevel);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(rr, rg, rb);
  doc.text(riskLabelText(investigation.riskLevel), margin, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(investigation.title, maxWidth) as string[];
  for (const line of titleLines) {
    doc.text(line, margin, y);
    y += 18;
  }
  y += 4;

  const senderOut = investigation.senderEmail
    ? settings?.redactEmailsInPdf
      ? redactEmailForExport(investigation.senderEmail)
      : investigation.senderEmail
    : 'Not provided';

  writeWrapped(`Investigated on: ${formatDateTime(investigation.createdAt)}`, 9, [71, 85, 105]);
  writeWrapped(`Submitted Sender: ${senderOut}`, 9, [71, 85, 105]);
  writeWrapped(`Subject Line: ${investigation.subject || 'Not provided'}`, 9, [71, 85, 105]);
  y += 10;

  // Section 1: AI Assessment
  writeHeading('1. AI Assessment (Model Opinion — Not Proof of Identity)');
  writeWrapped(investigation.aiSummary, 9.8, [30, 41, 59]);
  y += 4;
  writeWrapped(`Note: ${investigation.aiConfidenceNote}`, 8.5, [100, 116, 139]);
  y += 10;

  // Section 2: Evidence from Actual Submitted Message
  writeHeading('2. Evidence Quoted From Submitted Message');
  if (investigation.evidence.length === 0) {
    writeWrapped('No verbatim suspicious quotes were flagged from the submitted text.', 9.5, [71, 85, 105]);
  } else {
    investigation.evidence.forEach((ev, idx) => {
      ensureSpace(36);
      writeWrapped(`${idx + 1}. "${ev.quote}"`, 9.5, [15, 23, 42], 6);
      writeWrapped(`Assessment [${ev.severity.toUpperCase()}]: ${ev.explanation}`, 8.8, [71, 85, 105], 16);
      y += 4;
    });
  }
  y += 6;

  // Section 3: Deterministic Technical Checks
  writeHeading('3. Rule-Based Technical Checks (No External Network Calls)');
  investigation.technicalChecks.forEach((chk) => {
    ensureSpace(26);
    writeWrapped(`[${chk.status.toUpperCase()}] ${chk.label} — ${chk.detail}`, 9, [51, 65, 85], 4);
  });
  y += 8;

  // Section 4: Embedded URLs (Defanged)
  if (investigation.extractedUrls.length > 0) {
    writeHeading('4. Extracted URLs (Defanged — Never Opened Automatically)');
    investigation.extractedUrls.forEach((u, idx) => {
      ensureSpace(28);
      writeWrapped(`${idx + 1}. [${u.riskLevel.toUpperCase()}] ${u.defangedUrl}`, 9, [15, 23, 42], 4);
      if (u.warnings.length > 0) {
        writeWrapped(`Warnings: ${u.warnings.join(' ')}`, 8.5, [100, 116, 139], 14);
      }
    });
    y += 8;
  }

  // Section 5: What Could Not Be Verified
  if (settings?.includeUnverifiedSectionInPdf !== false) {
    writeHeading('What Could Not Be Verified');
    investigation.unverifiedItems.forEach((item) => {
      writeWrapped(`- ${item}`, 9, [71, 85, 105], 4);
    });
    y += 8;
  }

  // Section 6: Safe Next Steps
  writeHeading('Recommended Safe Next Steps');
  investigation.safeNextSteps.forEach((step, idx) => {
    writeWrapped(`${idx + 1}. ${step}`, 9.3, [30, 41, 59], 4);
  });

  if (investigation.notes.trim()) {
    y += 10;
    writeHeading('Analyst Notes');
    writeWrapped(investigation.notes, 9, [51, 65, 85]);
  }

  // Footer Disclaimer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `InvoiceShield advisory report — AI opinions are not legal or banking verification. Page ${p} of ${totalPages}`,
      margin,
      pageHeight - 24,
    );
  }

  const safeFile = investigation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'investigation';
  doc.save(`invoiceshield-${safeFile}.pdf`);
}

export async function downloadSummaryReportPdf(
  investigations: Investigation[],
  settings?: Partial<AppSettings>,
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;

  const highCount = investigations.filter((i) => i.riskLevel === 'high').length;
  const medCount = investigations.filter((i) => i.riskLevel === 'medium').length;
  const lowCount = investigations.filter((i) => i.riskLevel === 'low').length;
  const liveCount = investigations.filter((i) => i.analysisSource === 'gemini').length;

  doc.setFillColor(10, 18, 36);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(248, 250, 252);
  doc.text('InvoiceShield Portfolio Security Summary', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `${settings?.organizationName || 'InvoiceShield Workspace'}   |   Generated ${formatDateTime(new Date().toISOString())}`,
    margin,
    58,
  );

  let y = 122;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Overview Metrics', margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Total Saved Investigations: ${investigations.length}`, margin, y);
  doc.text(`Live Gemini Scans: ${liveCount}`, margin + 220, y);
  y += 18;
  doc.text(`High Concern: ${highCount}`, margin, y);
  doc.text(`Medium Concern: ${medCount}`, margin + 150, y);
  doc.text(`Low Concern: ${lowCount}`, margin + 310, y);
  y += 32;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Recorded Investigations', margin, y);
  y += 16;

  investigations.forEach((item, idx) => {
    if (y > pageHeight - 80) {
      doc.addPage();
      y = 52;
    }
    const [rr, rg, rb] = riskColorTuple(item.riskLevel);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const title = `${idx + 1}. ${item.title}`;
    doc.text(doc.splitTextToSize(title, maxWidth - 95) as string[], margin, y);
    doc.setTextColor(rr, rg, rb);
    doc.text(item.riskLevel.toUpperCase(), pageWidth - margin - 55, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const senderText = item.senderEmail
      ? settings?.redactEmailsInPdf
        ? redactEmailForExport(item.senderEmail)
        : item.senderEmail
      : 'No sender supplied';
    doc.text(
      `${formatDateTime(item.createdAt)}  |  ${senderText}  |  ${item.evidence.length} quoted evidence item(s)`,
      margin + 10,
      y,
    );
    y += 20;
  });

  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'InvoiceShield never claims sender authenticity without external verification of email headers and payment accounts.',
    margin,
    pageHeight - 24,
  );
  doc.save('invoiceshield-security-summary.pdf');
}
