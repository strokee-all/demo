import type { ParsedEmailHeaders } from './types';

function unfoldHeaders(headerBlock: string): string {
  return headerBlock.replace(/\r?\n[ \t]+/g, ' ');
}

function decodeMimeWord(value: string): string {
  return value.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_match, _charset, encoding: string, data: string) => {
    try {
      if (encoding.toUpperCase() === 'B') {
        const binary = atob(data);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      }
      const q = data
        .replace(/_/g, ' ')
        .replace(/=([0-9A-Fa-f]{2})/g, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)));
      return q;
    } catch {
      return data;
    }
  });
}

function decodeQuotedPrintable(input: string): string {
  const joined = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(joined.charCodeAt(i));
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
  } catch {
    return joined;
  }
}

function decodeBase64Body(input: string): string {
  const cleaned = input.replace(/\s+/g, '');
  try {
    const binary = atob(cleaned);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return input;
  }
}

/**
 * Safely extracts readable text from HTML email content WITHOUT using innerHTML
 * or executing any scripts/markup.
 */
function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => {
      const cleanLabel = label.replace(/<[^>]+>/g, '').trim();
      const safeHref = href.trim();
      if (/^https?:\/\//i.test(safeHref) && !cleanLabel.includes(safeHref)) {
        return `${cleanLabel} (${safeHref})`;
      }
      return cleanLabel;
    })
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractEmailAddress(headerValue: string): string {
  const angleMatch = /<([^>\s]+@[^>\s]+)>/.exec(headerValue);
  if (angleMatch) return angleMatch[1].trim().toLowerCase();
  const plainMatch = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/.exec(headerValue);
  return plainMatch ? plainMatch[1].trim().toLowerCase() : headerValue.trim();
}

function parseHeadersMap(rawHeaderBlock: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const lines = unfoldHeaders(rawHeaderBlock).split(/\r?\n/);
  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = decodeMimeWord(line.slice(colon + 1).trim());
    const existing = map.get(key) ?? [];
    existing.push(val);
    map.set(key, existing);
  }
  return map;
}

function extractAuthVerdict(authHeader: string, mechanism: 'spf' | 'dkim' | 'dmarc'): string | null {
  const regex = new RegExp(`\\b${mechanism}\\s*=\\s*([a-zA-Z_-]+)`, 'i');
  const match = regex.exec(authHeader);
  return match ? match[1].toLowerCase() : null;
}

function decodePartContent(body: string, transferEncoding: string): string {
  const enc = transferEncoding.trim().toLowerCase();
  if (enc === 'quoted-printable') return decodeQuotedPrintable(body);
  if (enc === 'base64') return decodeBase64Body(body);
  return body;
}

function extractBodyFromMimeEntity(headers: Map<string, string[]>, rawBody: string): { plain: string; html: string } {
  const contentType = (headers.get('content-type')?.[0] ?? 'text/plain').trim();
  const transferEncoding = headers.get('content-transfer-encoding')?.[0] ?? '';

  const boundaryMatch = /boundary=(?:"([^"]+)"|([^\s;]+))/i.exec(contentType);
  if (boundaryMatch) {
    const boundary = boundaryMatch[1] || boundaryMatch[2];
    const parts = rawBody.split(`--${boundary}`);
    let plain = '';
    let html = '';

    for (let i = 1; i < parts.length; i++) {
      const part = parts[i];
      if (part.startsWith('--')) break;
      const trimmedPart = part.replace(/^\r?\n/, '');
      const splitIdx = trimmedPart.search(/\r?\n\r?\n/);
      if (splitIdx === -1) continue;
      const sepLen = trimmedPart.slice(splitIdx).startsWith('\r\n\r\n') ? 4 : 2;
      const partHeaders = parseHeadersMap(trimmedPart.slice(0, splitIdx));
      const partBody = trimmedPart.slice(splitIdx + sepLen);
      const sub = extractBodyFromMimeEntity(partHeaders, partBody);
      if (sub.plain && !plain) plain = sub.plain;
      if (sub.html && !html) html = sub.html;
    }
    return { plain, html };
  }

  const decoded = decodePartContent(rawBody, transferEncoding);
  if (/text\/html/i.test(contentType)) {
    return { plain: '', html: decoded };
  }
  if (/text\/plain/i.test(contentType) || contentType === '') {
    return { plain: decoded, html: '' };
  }
  return { plain: '', html: '' };
}

export interface ParsedEmailResult {
  senderEmail: string;
  subject: string;
  messageText: string;
  emailHeaders?: ParsedEmailHeaders;
  wasEmlFormat: boolean;
}

/**
 * Parses a raw `.eml` or plain-text email file entirely in the browser.
 * Extracts real headers only when present and safely strips HTML to text.
 */
export function parseRawEmailContent(rawText: string): ParsedEmailResult {
  const normalized = rawText.replace(/^\uFEFF/, '');
  const splitIdx = normalized.search(/\r?\n\r?\n/);
  const looksLikeRfcHeaders =
    splitIdx > 0 && /^(from|to|subject|date|received|return-path|delivered-to|mime-version):/im.test(normalized.slice(0, splitIdx));

  if (!looksLikeRfcHeaders) {
    return {
      senderEmail: '',
      subject: '',
      messageText: normalized.trim(),
      wasEmlFormat: false,
    };
  }

  const sepLen = normalized.slice(splitIdx).startsWith('\r\n\r\n') ? 4 : 2;
  const headerBlock = normalized.slice(0, splitIdx);
  const rawBody = normalized.slice(splitIdx + sepLen);
  const headers = parseHeadersMap(headerBlock);

  const fromRaw = headers.get('from')?.[0] ?? '';
  const replyToRaw = headers.get('reply-to')?.[0] ?? '';
  const returnPathRaw = headers.get('return-path')?.[0] ?? '';
  const subject = headers.get('subject')?.[0] ?? '';
  const dateHeader = headers.get('date')?.[0] ?? '';
  const authResultsJoined = (headers.get('authentication-results') ?? []).join(' ; ');

  const senderEmail = fromRaw ? extractEmailAddress(fromRaw) : '';
  const replyTo = replyToRaw ? extractEmailAddress(replyToRaw) : '';
  const returnPath = returnPathRaw ? extractEmailAddress(returnPathRaw) : '';

  const spf = authResultsJoined ? extractAuthVerdict(authResultsJoined, 'spf') : null;
  const dkim = authResultsJoined ? extractAuthVerdict(authResultsJoined, 'dkim') : null;
  const dmarc = authResultsJoined ? extractAuthVerdict(authResultsJoined, 'dmarc') : null;

  const { plain, html } = extractBodyFromMimeEntity(headers, rawBody);
  const messageText = (plain.trim() || (html ? stripHtmlToPlainText(html) : rawBody.trim())).slice(0, 20000);

  const emailHeaders: ParsedEmailHeaders = {
    source: 'uploaded_header',
    ...(fromRaw ? { fromRaw } : {}),
    ...(replyTo ? { replyTo } : {}),
    ...(returnPath ? { returnPath } : {}),
    ...(dateHeader ? { dateHeader } : {}),
    ...(spf ? { spf } : {}),
    ...(dkim ? { dkim } : {}),
    ...(dmarc ? { dmarc } : {}),
    hasAuthResults: Boolean(spf || dkim || dmarc),
  };

  return {
    senderEmail,
    subject,
    messageText,
    emailHeaders,
    wasEmlFormat: true,
  };
}
