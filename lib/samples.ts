import { runMessageTechnicalChecks } from './analyzers';
import type { Investigation, SampleMessage } from './types';

export const SAMPLE_MESSAGES: SampleMessage[] = [
  {
    id: 'sample-bank-diversion',
    label: 'Vendor bank change & urgent wire',
    scenario: 'Supplier impersonation requesting updated bank routing for an overdue invoice.',
    expectedRisk: 'high',
    subject: 'URGENT: Updated Bank Details for Invoice #INV-88412 — Final Notice',
    senderEmail: 'billing@northstar-supp1ies.xyz',
    messageText: `Dear Accounts Payable,

Please be advised that our primary operating account is currently under routine audit and temporarily frozen. As a result, all wire transfers and ACH payments must be redirected immediately to our new beneficiary account below.

Outstanding Invoice: #INV-88412
Amount Due: $18,450.00
New Bank Name: Meridian Commercial Trust
Routing Number: 021000021
Account Number: 482910443819

Failure to settle this overdue balance within 24 hours will result in late penalties, shipment holds, and immediate referral to our legal collections department. Do not call our main office regarding this change while the audit is underway; simply reply to billing-desk.review@gmail.com with your wire confirmation screenshot.

You can also view the revised statement here: http://pay-northstar.billing-verify.xyz/invoice/88412?redirect=confirm

Thank you for your urgent cooperation,
Mark Dawson
Senior Finance Director`,
  },
  {
    id: 'sample-courier-fee',
    label: 'Unusual customs fee & shortened link',
    scenario: 'Small retail shop receiving a shipment clearance notice via a shortened link.',
    expectedRisk: 'medium',
    subject: 'Action Required: Customs Duty Balance for Parcel #FX-904182',
    senderEmail: 'dispatch.alerts@outlook.com',
    messageText: `Hello Shop Owner,

Your incoming wholesale shipment (#FX-904182) is being held at our regional clearing hub pending an unpaid customs handling fee of $142.80.

If payment is not cleared within 48 hours, the parcel will be returned to sender at your expense. Please review the itemized invoice breakdown using the tracking portal below:

https://bit.ly/3xInvHold904

Once processed, reply with your reference number so our team can release the delivery slot.

Regards,
Regional Freight Support Desk`,
  },
  {
    id: 'sample-legit-saas',
    label: 'Routine monthly receipt (no bank change)',
    scenario: 'Calm billing summary referencing an existing portal with no payment urgency.',
    expectedRisk: 'low',
    subject: 'Receipt for your monthly point-of-sale subscription — April',
    senderEmail: 'receipts@harborpos-example.com',
    messageText: `Hi Clara,

This is a confirmation receipt for your April subscription to HarborPOS Retail Standard.

Invoice Number: HP-2026-0419
Plan: Retail Standard (2 registers)
Amount Paid: $89.00 (charged automatically to your card ending in 4412)
Billing Period: April 1 – April 30, 2026

No action is required on your part. If you need a printable copy for your bookkeeper, sign in directly to your usual HarborPOS account dashboard or contact our support team at the phone number listed on the back of your terminal guide.

Thank you for being a HarborPOS customer.
HarborPOS Billing Team`,
  },
];

export function buildSeededInvestigations(): Investigation[] {
  const s1 = SAMPLE_MESSAGES[0];
  const s2 = SAMPLE_MESSAGES[1];
  const s3 = SAMPLE_MESSAGES[2];

  const t1 = runMessageTechnicalChecks(s1.messageText, s1.senderEmail, s1.subject);
  const t2 = runMessageTechnicalChecks(s2.messageText, s2.senderEmail, s2.subject);
  const t3 = runMessageTechnicalChecks(s3.messageText, s3.senderEmail, s3.subject);

  return [
    {
      id: 'demo-inv-101',
      createdAt: '2026-04-18T14:22:00.000Z',
      updatedAt: '2026-04-18T14:22:00.000Z',
      title: 'Northstar Supplies Bank Diversion Notice',
      senderEmail: s1.senderEmail,
      subject: s1.subject,
      messageText: s1.messageText,
      riskLevel: 'high',
      aiSummary:
        'This message shows classic indicators of business email compromise (BEC) and invoice payment diversion. It combines sudden bank-account changes, a 24-hour legal threat, instructions not to verify by phone, a mismatched reply-to Gmail address, and an insecure HTTP link using a lookalike domain.',
      aiConfidenceNote:
        'Sample pre-loaded case for demonstration. AI findings evaluate language and fraud patterns; run a fresh scan to analyze with live Gemini.',
      indicators: [
        {
          title: 'Unannounced bank account replacement',
          category: 'bank_change',
          severity: 'high',
          reasoning:
            'Requests moving an $18,450 wire to a new routing and account number under the pretext of a temporary bank audit.',
        },
        {
          title: 'Explicit instruction to bypass phone verification',
          category: 'threat',
          severity: 'high',
          reasoning:
            'Warns the recipient not to call the main office, a hallmark tactic designed to stop out-of-band confirmation.',
        },
        {
          title: 'Deadline pressure and legal escalation threat',
          category: 'urgency',
          severity: 'high',
          reasoning:
            'Threatens shipment holds and legal collections within 24 hours to force rushed approval.',
        },
        {
          title: 'Reply address and sender domain discrepancy',
          category: 'sender_mismatch',
          severity: 'high',
          reasoning:
            'Uses digit substitution ("supp1ies") on a ".xyz" domain and asks for wire proof to be sent to an unrelated free Gmail account.',
        },
      ],
      evidence: [
        {
          quote: 'all wire transfers and ACH payments must be redirected immediately to our new beneficiary account below.',
          category: 'bank_change',
          severity: 'high',
          explanation: 'Direct instruction to divert funds from established payment details.',
        },
        {
          quote: 'Do not call our main office regarding this change while the audit is underway',
          category: 'threat',
          severity: 'high',
          explanation: 'Actively discourages independent verbal verification.',
        },
        {
          quote: 'Failure to settle this overdue balance within 24 hours will result in late penalties, shipment holds, and immediate referral to our legal collections department.',
          category: 'urgency',
          severity: 'high',
          explanation: 'Combines extreme deadline pressure with business disruption threats.',
        },
        {
          quote: 'simply reply to billing-desk.review@gmail.com',
          category: 'sender_mismatch',
          severity: 'high',
          explanation: 'Redirects sensitive payment confirmation to a personal Gmail address.',
        },
      ],
      technicalChecks: t1.checks,
      unverifiedItems: [
        ...t1.unverifiedBaseline,
        'Whether invoice #INV-88412 matches a real purchase order in your accounting system.',
      ],
      safeNextSteps: [
        'Do not send payment to the new routing or account number listed in this message.',
        'Call your known Northstar contact using a phone number from your original vendor contract or past verified invoice — never use contact info from this email.',
        'Do not click or open the embedded HTTP link.',
        'If anyone in your team already wired funds, contact your bank fraud desk immediately to request a recall.',
        'Check your accounting software to confirm whether #INV-88412 exists and is actually unpaid.',
      ],
      extractedUrls: t1.extractedUrls,
      notes: 'Escalated in demo queue — classic supplier impersonation example.',
      isSample: true,
      analysisSource: 'sample_demo',
    },
    {
      id: 'demo-inv-102',
      createdAt: '2026-04-17T09:10:00.000Z',
      updatedAt: '2026-04-17T09:10:00.000Z',
      title: 'Parcel #FX-904182 Customs Fee Notice',
      senderEmail: s2.senderEmail,
      subject: s2.subject,
      messageText: s2.messageText,
      riskLevel: 'medium',
      aiSummary:
        'This notice warrants caution. It sends a commercial freight clearance demand from a free Outlook address, uses a shortened link that obscures the destination website, and sets a 48-hour return threat without naming the carrier or matching purchase order.',
      aiConfidenceNote:
        'Sample pre-loaded case for demonstration. Structural findings cannot confirm whether you actually have an incoming freight shipment.',
      indicators: [
        {
          title: 'Consumer email domain for commercial freight',
          category: 'sender_mismatch',
          severity: 'medium',
          reasoning:
            'Established logistics carriers generally notify from verified corporate domains rather than @outlook.com.',
        },
        {
          title: 'Concealed payment link via URL shortener',
          category: 'url',
          severity: 'medium',
          reasoning:
            'The bit.ly link prevents the recipient from verifying the destination domain before clicking.',
        },
        {
          title: 'Return-to-sender deadline pressure',
          category: 'urgency',
          severity: 'medium',
          reasoning:
            'A 48-hour window encourages paying before checking shipment records.',
        },
      ],
      evidence: [
        {
          quote: 'If payment is not cleared within 48 hours, the parcel will be returned to sender at your expense.',
          category: 'urgency',
          severity: 'medium',
          explanation: 'Creates fear of unexpected return costs and inventory delay.',
        },
        {
          quote: 'https://bit.ly/3xInvHold904',
          category: 'url',
          severity: 'medium',
          explanation: 'Shortened URL hides the true website domain.',
        },
      ],
      technicalChecks: t2.checks,
      unverifiedItems: [
        ...t2.unverifiedBaseline,
        'The final destination URL behind bit.ly was not expanded or visited.',
      ],
      safeNextSteps: [
        'Do not click the shortened link in this email.',
        'Check your existing supplier order confirmation to see which shipping carrier and tracking number were actually assigned.',
        'If expecting a parcel, navigate manually to the official carrier website and type the tracking number directly.',
        'Hold off on paying any customs duty until the carrier confirms the balance through an official portal.',
      ],
      extractedUrls: t2.extractedUrls,
      notes: 'Verify shipment tracking manually with supplier.',
      isSample: true,
      analysisSource: 'sample_demo',
    },
    {
      id: 'demo-inv-103',
      createdAt: '2026-04-15T17:45:00.000Z',
      updatedAt: '2026-04-15T17:45:00.000Z',
      title: 'HarborPOS April Subscription Receipt',
      senderEmail: s3.senderEmail,
      subject: s3.subject,
      messageText: s3.messageText,
      riskLevel: 'low',
      aiSummary:
        'The wording appears consistent with a routine subscription receipt. There are no urgent payment demands, no bank detail changes, no threats, and no embedded links trying to collect credentials or card details. However, pasted text alone cannot prove sender authenticity.',
      aiConfidenceNote:
        'Sample pre-loaded case for demonstration. Low concern means no strong fraud language was detected — not that the sender is cryptographically verified.',
      indicators: [
        {
          title: 'No payment change or urgent demand',
          category: 'other',
          severity: 'low',
          reasoning:
            'States that no action is needed and references a normal automatic card charge.',
        },
        {
          title: 'Directs user to existing trusted channel',
          category: 'other',
          severity: 'low',
          reasoning:
            'Avoids embedded login links and refers the reader to their usual dashboard or physical terminal guide.',
        },
      ],
      evidence: [
        {
          quote: 'No action is required on your part.',
          category: 'other',
          severity: 'low',
          explanation: 'Calm informational phrasing with no pressure to transfer funds.',
        },
        {
          quote: 'sign in directly to your usual HarborPOS account dashboard',
          category: 'other',
          severity: 'low',
          explanation: 'Does not supply an unverified phishing link.',
        },
      ],
      technicalChecks: t3.checks,
      unverifiedItems: [
        ...t3.unverifiedBaseline,
        'Whether $89.00 actually matches your contracted HarborPOS plan and bank statement.',
      ],
      safeNextSteps: [
        'Compare the $89.00 amount and invoice number against your next monthly bank or card statement.',
        'If downloading a PDF receipt for bookkeeping, open your usual bookmarked HarborPOS portal rather than replying to the email.',
        'If you do not recognize the subscription or card ending in 4412, contact your card issuer directly.',
      ],
      extractedUrls: t3.extractedUrls,
      notes: 'Baseline low-concern receipt sample.',
      isSample: true,
      analysisSource: 'sample_demo',
    },
  ];
}
