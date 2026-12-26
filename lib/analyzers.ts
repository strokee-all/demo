import type { EvidenceItem, ParsedEmailHeaders, RiskLevel, TechnicalCheck, UrlFinding } from './types';

const FREE_EMAIL_PROVIDERS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'mail.com',
  'zoho.com',
  'yandex.com',
  'gmx.com',
]);

const SUSPICIOUS_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'gq',
  'tk',
  'ml',
  'cf',
  'ga',
  'buzz',
  'work',
  'support',
  'info',
  'loan',
  'zip',
  'mov',
  'shop',
  'icu',
  'cyou',
  'sbs',
  'rest',
]);

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'rebrand.ly',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
]);

const PAYMENT_KEYWORDS = [
  'wire transfer',
  'bank details',
  'new bank account',
  'updated account',
  'routing number',
  'iban',
  'swift',
  'ach',
  'sort code',
  'beneficiary',
  'remittance',
  'gift card',
  'cryptocurrency',
  'bitcoin',
  'usdt',
  'zelle',
  'venmo',
  'overdue invoice',
  'final notice',
  'account suspended',
  'legal action',
  'immediately',
  'urgent',
  'within 24 hours',
  'same day',
];

const LOOKALIKE_BRAND_TOKENS = [
  'paypal',
  'stripe',
  'quickbooks',
  'xero',
  'microsoft',
  'office365',
  'docusign',
  'adobe',
  'fedex',
  'ups',
  'dhl',
  'amazon',
  'apple',
  'chase',
  'wellsfargo',
  'bankofamerica',
  'citibank',
  'shopify',
  'square',
  'invoice',
  'billing',
  'payment',
  'secure-login',
];

export function defangUrl(rawUrl: string): string {
  return rawUrl
    .replace(/^https:\/\//i, 'hxxps://')
    .replace(/^http:\/\//i, 'hxxp://')
    .replace(/\./g, '[.]');
}

export function extractUrlsFromText(text: string): string[] {
  const regex = /\bhttps?:\/\/[^\s<>"')\]}]+/gi;
  const matches = text.match(regex) ?? [];
  const cleaned = new Set<string>();
  for (const match of matches) {
    const trimmed = match.replace(/[.,;:!?]+$/, '');
    if (trimmed.length >= 10) {
      cleaned.add(trimmed);
    }
  }
  return Array.from(cleaned).slice(0, 15);
}

function isIpv4Host(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
}

function isIpv6Host(hostname: string): boolean {
  return hostname.startsWith('[') && hostname.endsWith(']');
}

function hasSuspiciousDigitSubstitution(domainLabel: string): boolean {
  // Detects patterns like paypa1, inv0ice, micr0soft, str1pe
  return (
    /[a-z][01345][a-z]/.test(domainLabel) ||
    domainLabel.includes('rn') && (domainLabel.includes('pay') || domainLabel.includes('arnazon'))
  );
}

export function analyzeUrlStructure(rawInput: string): UrlFinding {
  const trimmed = rawInput.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  const analyzedAt = new Date().toISOString();

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      rawUrl: trimmed,
      defangedUrl: defangUrl(trimmed),
      hostname: 'invalid-url',
      protocol: 'unknown',
      port: null,
      pathname: '',
      queryParamCount: 0,
      riskLevel: 'medium',
      checks: [
        {
          id: 'url-parse',
          label: 'URL syntax validation',
          status: 'alert',
          detail: 'The submitted text could not be parsed as a standard HTTP/HTTPS web address.',
          source: 'deterministic',
        },
      ],
      warnings: ['Malformed URL syntax detected. Do not attempt to open this link.'],
      unverifiable: [
        'Destination server content, TLS certificate, and domain registration were not contacted.',
      ],
      analyzedAt,
    };
  }

  const checks: TechnicalCheck[] = [];
  const warnings: string[] = [];
  let riskScore = 0;

  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();
  const domainParts = hostname.split('.').filter(Boolean);
  const tld = domainParts.length > 0 ? domainParts[domainParts.length - 1] : '';
  const queryParamCount = Array.from(parsed.searchParams.keys()).length;

  // 1. Protocol check
  if (protocol === 'https:') {
    checks.push({
      id: 'url-protocol',
      label: 'Transport scheme',
      status: 'pass',
      detail: 'Uses HTTPS scheme string. Note: HTTPS does not prove a website is legitimate or safe.',
      source: 'deterministic',
    });
  } else if (protocol === 'http:') {
    riskScore += 2;
    warnings.push('Unencrypted HTTP link. Payment or login pages normally require HTTPS.');
    checks.push({
      id: 'url-protocol',
      label: 'Transport scheme',
      status: 'alert',
      detail: 'Uses unencrypted HTTP scheme.',
      source: 'deterministic',
    });
  } else {
    riskScore += 3;
    warnings.push(`Non-standard URL scheme (${protocol}).`);
    checks.push({
      id: 'url-protocol',
      label: 'Transport scheme',
      status: 'alert',
      detail: `Unexpected URL scheme "${protocol}" detected.`,
      source: 'deterministic',
    });
  }

  // 2. Credential / @ symbol trick
  if (parsed.username || parsed.password || trimmed.includes('@')) {
    riskScore += 3;
    warnings.push('Contains "@" userinfo syntax, commonly used to disguise the true destination host.');
    checks.push({
      id: 'url-userinfo',
      label: 'Userinfo obfuscation (@)',
      status: 'alert',
      detail: `Actual destination host after "@" is "${hostname}".`,
      source: 'deterministic',
    });
  } else {
    checks.push({
      id: 'url-userinfo',
      label: 'Userinfo obfuscation (@)',
      status: 'pass',
      detail: 'No "@" host-obfuscation syntax detected.',
      source: 'deterministic',
    });
  }

  // 3. Direct IP host
  if (isIpv4Host(hostname) || isIpv6Host(hostname)) {
    riskScore += 3;
    warnings.push('Points directly to a numeric IP address instead of a registered domain name.');
    checks.push({
      id: 'url-ip-host',
      label: 'Host format',
      status: 'alert',
      detail: `Numeric IP host detected (${hostname}). Legitimate invoice portals rarely use bare IP addresses.`,
      source: 'deterministic',
    });
  } else {
    checks.push({
      id: 'url-ip-host',
      label: 'Host format',
      status: 'pass',
      detail: `Uses a domain name host (${hostname}).`,
      source: 'deterministic',
    });
  }

  // 4. Punycode / IDN homograph check
  if (hostname.includes('xn--')) {
    riskScore += 3;
    warnings.push('Contains Punycode ("xn--"), which can disguise lookalike non-ASCII characters.');
    checks.push({
      id: 'url-punycode',
      label: 'Internationalized domain (Punycode)',
      status: 'alert',
      detail: 'Hostname contains encoded international characters ("xn--"). Visually inspect closely.',
      source: 'deterministic',
    });
  } else {
    checks.push({
      id: 'url-punycode',
      label: 'Internationalized domain (Punycode)',
      status: 'pass',
      detail: 'No Punycode ("xn--") homograph encoding detected in hostname.',
      source: 'deterministic',
    });
  }

  // 5. Subdomain depth
  if (domainParts.length >= 5) {
    riskScore += 2;
    warnings.push('Unusually deep subdomain chain, often used to push real domain names out of view.');
    checks.push({
      id: 'url-subdomains',
      label: 'Subdomain depth',
      status: 'warning',
      detail: `${domainParts.length} domain labels detected. Registrable domain appears to be near the right end.`,
      source: 'deterministic',
    });
  } else {
    checks.push({
      id: 'url-subdomains',
      label: 'Subdomain depth',
      status: 'pass',
      detail: `${domainParts.length} domain labels detected (standard depth).`,
      source: 'deterministic',
    });
  }

  // 6. URL Shortener
  if (URL_SHORTENERS.has(hostname)) {
    riskScore += 2;
    warnings.push('Uses a URL shortening service that conceals the final destination website.');
    checks.push({
      id: 'url-shortener',
      label: 'URL shortener check',
      status: 'warning',
      detail: `"${hostname}" is a known link shortener. The true destination cannot be seen without resolving it.`,
      source: 'deterministic',
    });
  } else {
    checks.push({
      id: 'url-shortener',
      label: 'URL shortener check',
      status: 'pass',
      detail: 'Not a recognized public URL shortening domain.',
      source: 'deterministic',
    });
  }

  // 7. Suspicious TLD
  if (SUSPICIOUS_TLDS.has(tld)) {
    riskScore += 2;
    warnings.push(`Uses top-level domain ".${tld}", which frequently appears in low-cost phishing campaigns.`);
    checks.push({
      id: 'url-tld',
      label: 'Top-level domain (TLD)',
      status: 'warning',
      detail: `TLD ".${tld}" is flagged for elevated abuse frequency in billing lures.`,
      source: 'deterministic',
    });
  } else if (tld) {
    checks.push({
      id: 'url-tld',
      label: 'Top-level domain (TLD)',
      status: 'pass',
      detail: `TLD ".${tld}" is not on the local elevated-abuse TLD list.`,
      source: 'deterministic',
    });
  }

  // 8. Non-standard port
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    riskScore += 2;
    warnings.push(`Specifies non-standard port :${parsed.port}.`);
    checks.push({
      id: 'url-port',
      label: 'Network port',
      status: 'warning',
      detail: `Non-standard port "${parsed.port}" specified in URL.`,
      source: 'deterministic',
    });
  }

  // 9. Keyword & hyphenated spoofing patterns in host/path
  const lowerHostNoTld = domainParts.slice(0, -1).join('.');
  const matchedBrandTokens = LOOKALIKE_BRAND_TOKENS.filter((tok) => lowerHostNoTld.includes(tok));
  const hyphenCount = (lowerHostNoTld.match(/-/g) ?? []).length;
  const digitSubst = domainParts.slice(0, -1).some(hasSuspiciousDigitSubstitution);

  if (digitSubst) {
    riskScore += 3;
    warnings.push('Hostname appears to substitute digits for letters (e.g., "0" for "o" or "1" for "l").');
    checks.push({
      id: 'url-lookalike-digits',
      label: 'Character substitution check',
      status: 'alert',
      detail: 'Detected alphanumeric substitution pattern commonly used in typosquatting domains.',
      source: 'deterministic',
    });
  }

  if (hyphenCount >= 2 || (matchedBrandTokens.length > 0 && domainParts.length >= 3)) {
    riskScore += 1;
    warnings.push('Hostname combines hyphens or billing/brand keywords with multiple domain segments.');
    checks.push({
      id: 'url-brand-keyword',
      label: 'Host keyword pattern',
      status: 'warning',
      detail:
        matchedBrandTokens.length > 0
          ? `Contains keywords (${matchedBrandTokens.slice(0, 3).join(', ')}) inside a multi-part hostname.`
          : `Contains ${hyphenCount} hyphens in the hostname.`,
      source: 'deterministic',
    });
  }

  // 10. Redirect / token query parameters
  const redirectKeys = ['redirect', 'next', 'url', 'goto', 'return', 'target', 'dest'];
  const foundRedirectKeys = Array.from(parsed.searchParams.keys()).filter((k) =>
    redirectKeys.includes(k.toLowerCase()),
  );
  if (foundRedirectKeys.length > 0) {
    riskScore += 1;
    warnings.push(`Query string includes redirect-like parameter(s): ${foundRedirectKeys.join(', ')}.`);
    checks.push({
      id: 'url-redirect-param',
      label: 'Redirect query parameters',
      status: 'warning',
      detail: `Found redirect parameter(s) (${foundRedirectKeys.join(', ')}) that may forward visitors elsewhere.`,
      source: 'deterministic',
    });
  }

  // Unverifiable technical disclosures
  const unverifiable = [
    'Live destination page contents were NOT fetched or opened (safe static inspection only).',
    'Domain registration age, WHOIS owner identity, and hosting reputation were not queried.',
    'TLS certificate issuer, validity, and redirect chains were not inspected.',
    'External threat-intelligence blocklist status was not queried.',
  ];

  checks.push({
    id: 'url-live-fetch',
    label: 'Live site inspection',
    status: 'unverifiable',
    detail: 'Skipped by design. InvoiceShield never automatically opens or fetches suspicious URLs.',
    source: 'deterministic',
  });

  const riskLevel: RiskLevel = riskScore >= 4 ? 'high' : riskScore >= 2 ? 'medium' : 'low';

  return {
    rawUrl: parsed.toString(),
    defangedUrl: defangUrl(parsed.toString()),
    hostname,
    protocol,
    port: parsed.port || null,
    pathname: parsed.pathname || '/',
    queryParamCount,
    riskLevel,
    checks,
    warnings,
    unverifiable,
    analyzedAt,
  };
}

export function runMessageTechnicalChecks(
  messageText: string,
  senderEmail: string,
  subject: string,
  emailHeaders?: ParsedEmailHeaders,
): { checks: TechnicalCheck[]; extractedUrls: UrlFinding[]; unverifiedBaseline: string[] } {
  const checks: TechnicalCheck[] = [];
  const cleanSender = senderEmail.trim().toLowerCase();
  const combinedLower = `${subject}\n${messageText}`.toLowerCase();

  // 1. Sender email format & domain type
  if (!cleanSender) {
    checks.push({
      id: 'sender-provided',
      label: 'Sender email address',
      status: 'unverifiable',
      detail: 'No sender address was supplied. Domain-level sender checks could not be performed.',
      source: 'deterministic',
    });
  } else {
    const emailMatch = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(cleanSender);
    if (!emailMatch) {
      checks.push({
        id: 'sender-syntax',
        label: 'Sender email syntax',
        status: 'alert',
        detail: `Submitted sender "${cleanSender}" does not match standard email syntax.`,
        source: 'deterministic',
      });
    } else {
      const domain = emailMatch[1];
      if (FREE_EMAIL_PROVIDERS.has(domain)) {
        checks.push({
          id: 'sender-provider',
          label: 'Sender domain type',
          status: 'warning',
          detail: `Uses a free consumer email provider (@${domain}). Commercial invoices rarely originate from free accounts unless from sole proprietors.`,
          source: 'deterministic',
        });
      } else if (domain.includes('xn--')) {
        checks.push({
          id: 'sender-punycode',
          label: 'Sender domain encoding',
          status: 'alert',
          detail: `Sender domain "@${domain}" uses Punycode encoding ("xn--"), which may imitate a known vendor.`,
          source: 'deterministic',
        });
      } else {
        const domainBase = domain.split('.').slice(0, -1).join('.');
        if (hasSuspiciousDigitSubstitution(domainBase)) {
          checks.push({
            id: 'sender-lookalike',
            label: 'Sender domain pattern',
            status: 'alert',
            detail: `Sender domain "@${domain}" contains digit-for-letter substitutions common in lookalike domains.`,
            source: 'deterministic',
          });
        } else {
          checks.push({
            id: 'sender-syntax',
            label: 'Sender domain syntax',
            status: 'pass',
            detail: `Standard custom domain format (@${domain}). Ownership and authentication are NOT verified.`,
            source: 'deterministic',
          });
        }
      }
    }
  }

  // 1b. Optional uploaded Reply-To / Return-Path header mismatches
  if (emailHeaders?.replyTo && cleanSender) {
    const senderDom = cleanSender.split('@')[1]?.toLowerCase();
    const replyDom = emailHeaders.replyTo.split('@')[1]?.toLowerCase();
    if (senderDom && replyDom && senderDom !== replyDom) {
      checks.push({
        id: 'header-reply-to',
        label: 'Reply-To header match',
        status: 'alert',
        detail: `Header Reply-To (${emailHeaders.replyTo}) uses a different domain than From (${cleanSender}).`,
        source: 'deterministic',
      });
    } else if (senderDom && replyDom) {
      checks.push({
        id: 'header-reply-to',
        label: 'Reply-To header match',
        status: 'pass',
        detail: `Header Reply-To domain (@${replyDom}) matches the From domain.`,
        source: 'deterministic',
      });
    }
  }

  if (emailHeaders?.returnPath && cleanSender) {
    const senderDom = cleanSender.split('@')[1]?.toLowerCase();
    const rpDom = emailHeaders.returnPath.split('@')[1]?.toLowerCase();
    if (senderDom && rpDom && !rpDom.endsWith(senderDom) && !senderDom.endsWith(rpDom)) {
      checks.push({
        id: 'header-return-path',
        label: 'Return-Path domain match',
        status: 'warning',
        detail: `Header Return-Path (${emailHeaders.returnPath}) differs from the visible From domain (@${senderDom}).`,
        source: 'deterministic',
      });
    }
  }

  // 2. Payment / urgency keyword scan
  const matchedKeywords = PAYMENT_KEYWORDS.filter((kw) => combinedLower.includes(kw));
  if (matchedKeywords.length >= 3) {
    checks.push({
      id: 'keyword-pressure',
      label: 'Payment & urgency phrasing',
      status: 'alert',
      detail: `Matched ${matchedKeywords.length} high-risk payment/urgency phrases: ${matchedKeywords.slice(0, 5).join(', ')}.`,
      source: 'deterministic',
    });
  } else if (matchedKeywords.length >= 1) {
    checks.push({
      id: 'keyword-pressure',
      label: 'Payment & urgency phrasing',
      status: 'warning',
      detail: `Matched ${matchedKeywords.length} notable payment/urgency phrase(s): ${matchedKeywords.join(', ')}.`,
      source: 'deterministic',
    });
  } else {
    checks.push({
      id: 'keyword-pressure',
      label: 'Payment & urgency phrasing',
      status: 'pass',
      detail: 'No common bank-change, wire-urgency, or threat keywords matched locally.',
      source: 'deterministic',
    });
  }

  // 3. Extract URLs & check structure (never fetches!)
  const rawUrls = extractUrlsFromText(messageText);
  const extractedUrls = rawUrls.map((u) => analyzeUrlStructure(u));
  if (extractedUrls.length === 0) {
    checks.push({
      id: 'msg-urls',
      label: 'Embedded web links',
      status: 'pass',
      detail: 'No explicit http/https URLs were detected in the submitted text.',
      source: 'deterministic',
    });
  } else {
    const highRiskUrls = extractedUrls.filter((u) => u.riskLevel === 'high').length;
    const medRiskUrls = extractedUrls.filter((u) => u.riskLevel === 'medium').length;
    checks.push({
      id: 'msg-urls',
      label: 'Embedded web links',
      status: highRiskUrls > 0 ? 'alert' : medRiskUrls > 0 ? 'warning' : 'warning',
      detail: `Found ${extractedUrls.length} link(s) (${highRiskUrls} high, ${medRiskUrls} medium structural concern). Displayed defanged only; never opened automatically.`,
      source: 'deterministic',
    });
  }

  // 4. Reply-to / sender header mismatch hint in body
  const mentionedEmails = Array.from(
    new Set((messageText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? []).map((e) => e.toLowerCase())),
  );
  if (cleanSender && mentionedEmails.length > 0) {
    const senderDomain = cleanSender.split('@')[1];
    const mismatched = mentionedEmails.filter((e) => senderDomain && e.split('@')[1] !== senderDomain);
    if (mismatched.length > 0) {
      checks.push({
        id: 'email-mismatch',
        label: 'In-body contact domain match',
        status: 'warning',
        detail: `Message body references ${mismatched.slice(0, 2).join(', ')}, which differs from the submitted sender domain.`,
        source: 'deterministic',
      });
    }
  }

  // 5. Email authentication headers (real uploaded header values vs unavailable)
  if (emailHeaders?.hasAuthResults) {
    const summaryParts = [
      emailHeaders.spf ? `SPF=${emailHeaders.spf}` : null,
      emailHeaders.dkim ? `DKIM=${emailHeaders.dkim}` : null,
      emailHeaders.dmarc ? `DMARC=${emailHeaders.dmarc}` : null,
    ].filter(Boolean) as string[];
    const anyFail = [emailHeaders.spf, emailHeaders.dkim, emailHeaders.dmarc].some(
      (v) => v && ['fail', 'softfail', 'permerror', 'temperror'].includes(v.toLowerCase()),
    );
    const allPass =
      summaryParts.length > 0 &&
      [emailHeaders.spf, emailHeaders.dkim, emailHeaders.dmarc]
        .filter(Boolean)
        .every((v) => v?.toLowerCase() === 'pass');

    checks.push({
      id: 'email-auth-headers',
      label: 'Email authentication (from uploaded headers)',
      status: anyFail ? 'alert' : allPass ? 'pass' : 'warning',
      detail: `Reported inside uploaded header file: ${summaryParts.join(', ')}. Note: Uploaded header files are self-supplied and not independently re-verified by InvoiceShield.`,
      source: 'deterministic',
    });
  } else {
    checks.push({
      id: 'email-auth-headers',
      label: 'Email authentication (SPF / DKIM / DMARC)',
      status: 'unverifiable',
      detail: 'Cannot be verified from pasted message text. Upload a downloaded .eml file with full headers to inspect reported results.',
      source: 'deterministic',
    });
  }

  const unverifiedBaseline = [
    emailHeaders?.hasAuthResults
      ? 'Uploaded email headers (SPF/DKIM/DMARC) were read locally from your file and were not independently re-queried against mail servers.'
      : 'Sender identity and email authentication headers (SPF, DKIM, DMARC) cannot be verified from pasted text.',
    'Whether the sender actually has an active business relationship or open purchase order with you.',
    'Real bank account ownership or beneficiary name matching outside your independent vendor records.',
    'Live destination status or safety of any embedded URLs (links are never visited automatically).',
  ];

  return { checks, extractedUrls, unverifiedBaseline };
}

/**
 * Generates instant rule-based inline highlights directly inside the pasted
 * or uploaded email body BEFORE calling Gemini AI.
 */
export function detectLocalInlineHighlights(
  messageText: string,
  senderEmail = '',
): EvidenceItem[] {
  const results: EvidenceItem[] = [];
  const seenQuotes = new Set<string>();
  const addMatch = (quote: string, category: EvidenceItem['category'], severity: RiskLevel, explanation: string) => {
    const trimmed = quote.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length < 4 || seenQuotes.has(key)) return;
    seenQuotes.add(key);
    results.push({ quote: trimmed, category, severity, explanation });
  };

  // 1. Flag embedded URLs using exact static parser
  for (const rawUrl of extractUrlsFromText(messageText)) {
    const analysis = analyzeUrlStructure(rawUrl);
    if (analysis.riskLevel === 'high' || analysis.riskLevel === 'medium') {
      addMatch(
        rawUrl,
        'url',
        analysis.riskLevel,
        analysis.warnings[0] ?? 'External web link detected; verify the destination before visiting.',
      );
    }
  }

  // 2. Flag mismatched email addresses mentioned inside body
  const cleanSenderDomain = senderEmail.trim().toLowerCase().split('@')[1] ?? '';
  if (cleanSenderDomain) {
    const emailMatches = messageText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
    for (const em of emailMatches) {
      const dom = em.toLowerCase().split('@')[1] ?? '';
      if (dom && dom !== cleanSenderDomain) {
        addMatch(
          em,
          'sender_mismatch',
          'medium',
          `References an email domain (@${dom}) that differs from the submitted sender (@${cleanSenderDomain}).`,
        );
      }
    }
  }

  // 3. Flag exact rule-based phrases (bank change, urgency, threats)
  const rules: Array<{ phrase: string; category: EvidenceItem['category']; severity: RiskLevel; reason: string }> = [
    { phrase: 'new bank account', category: 'bank_change', severity: 'high', reason: 'Requests switching to a new bank account.' },
    { phrase: 'updated bank details', category: 'bank_change', severity: 'high', reason: 'Claims bank details have changed.' },
    { phrase: 'bank details', category: 'bank_change', severity: 'medium', reason: 'References bank payment details.' },
    { phrase: 'routing number', category: 'bank_change', severity: 'medium', reason: 'Contains bank routing information.' },
    { phrase: 'new beneficiary', category: 'bank_change', severity: 'high', reason: 'Introduces a new payment beneficiary.' },
    { phrase: 'wire transfer', category: 'bank_change', severity: 'medium', reason: 'Requests a wire transfer, which is difficult to reverse.' },
    { phrase: 'iban', category: 'bank_change', severity: 'medium', reason: 'References an international bank account number.' },
    { phrase: 'gift card', category: 'bank_change', severity: 'high', reason: 'Unusual payment method frequently tied to fraud.' },
    { phrase: 'bitcoin', category: 'bank_change', severity: 'high', reason: 'Cryptocurrency payments are irreversible.' },
    { phrase: 'do not call', category: 'threat', severity: 'high', reason: 'Discourages independent phone verification.' },
    { phrase: 'legal action', category: 'threat', severity: 'high', reason: 'Uses legal threat to pressure quick action.' },
    { phrase: 'account suspended', category: 'threat', severity: 'high', reason: 'Threatens service interruption to trigger panic.' },
    { phrase: 'shipment hold', category: 'threat', severity: 'medium', reason: 'Threatens business disruption.' },
    { phrase: 'final notice', category: 'urgency', severity: 'high', reason: 'Creates urgent deadline pressure.' },
    { phrase: 'within 24 hours', category: 'urgency', severity: 'high', reason: 'Short deadline limits normal verification checks.' },
    { phrase: 'within 48 hours', category: 'urgency', severity: 'medium', reason: 'Deadline pressure encourages hasty payment.' },
    { phrase: 'overdue invoice', category: 'urgency', severity: 'medium', reason: 'Urgent overdue payment claim.' },
    { phrase: 'immediately', category: 'urgency', severity: 'medium', reason: 'Pushes for immediate unverified action.' },
    { phrase: 'urgent', category: 'urgency', severity: 'medium', reason: 'Uses urgency phrasing.' },
  ];

  const lower = messageText.toLowerCase();
  for (const rule of rules) {
    const idx = lower.indexOf(rule.phrase);
    if (idx !== -1) {
      addMatch(messageText.slice(idx, idx + rule.phrase.length), rule.category, rule.severity, rule.reason);
    }
  }

  return results;
}

/**
 * Ensures an evidence quote actually appears (case-insensitive trimmed check)
 * inside the submitted message text so the UI never displays fabricated quotes.
 */
export function filterAuthenticQuotes<T extends { quote: string }>(
  items: T[],
  messageText: string,
): T[] {
  const normalizedSource = messageText.replace(/\s+/g, ' ').toLowerCase();
  return items.filter((item) => {
    const q = item.quote.trim().replace(/\s+/g, ' ').toLowerCase();
    return q.length >= 4 && normalizedSource.includes(q);
  });
}

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function redactEmailForExport(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '[redacted]';
  const local = parts[0];
  const visible = local.slice(0, 2);
  return `${visible}***@${parts[1]}`;
}
