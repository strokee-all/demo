(() => {
  'use strict';

  const FREE_PROVIDERS = new Set([
    'gmail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'icloud.com',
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
    'icu',
    'cyou',
    'sbs',
  ]);

  const SHORTENERS = new Set([
    'bit.ly',
    'tinyurl.com',
    't.co',
    'goo.gl',
    'ow.ly',
    'is.gd',
    'rb.gy',
    'shorturl.at',
  ]);

  const LOCAL_RULES = [
    { phrase: 'new bank account', severity: 'high', reason: 'Requests switching to a new bank account.' },
    { phrase: 'updated bank details', severity: 'high', reason: 'Claims bank details have changed.' },
    { phrase: 'new beneficiary', severity: 'high', reason: 'Introduces a new payment beneficiary.' },
    { phrase: 'do not call', severity: 'high', reason: 'Discourages independent phone verification.' },
    { phrase: 'legal action', severity: 'high', reason: 'Uses legal threat to pressure action.' },
    { phrase: 'final notice', severity: 'high', reason: 'High-pressure final notice language.' },
    { phrase: 'within 24 hours', severity: 'high', reason: 'Tight deadline discourages verification.' },
    { phrase: 'account suspended', severity: 'high', reason: 'Threatens account suspension.' },
    { phrase: 'gift card', severity: 'high', reason: 'Unusual payment method linked to scams.' },
    { phrase: 'bitcoin', severity: 'high', reason: 'Irreversible cryptocurrency request.' },
    { phrase: 'bank details', severity: 'medium', reason: 'References bank payment details.' },
    { phrase: 'wire transfer', severity: 'medium', reason: 'Wire transfers are difficult to reverse.' },
    { phrase: 'routing number', severity: 'medium', reason: 'Contains routing number phrasing.' },
    { phrase: 'overdue invoice', severity: 'medium', reason: 'Claims an invoice is overdue.' },
    { phrase: 'within 48 hours', severity: 'medium', reason: 'Short payment deadline.' },
    { phrase: 'urgent', severity: 'medium', reason: 'Urgency wording detected.' },
    { phrase: 'immediately', severity: 'medium', reason: 'Pressures immediate action.' },
  ];

  let observerTimer = null;
  let extensionConfig = {
    enabled: true,
    autoAiOnFlagged: false,
    backendUrl: 'https://ais-dev-vhxfuuqg5pzvi7ozmsb5lu-967825065377.asia-southeast1.run.app',
  };

  function hashString(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 33) ^ str.charCodeAt(i);
    }
    return (hash >>> 0).toString(36);
  }

  function runLocalChecks(bodyText, senderEmail, anchorHrefs) {
    const lower = bodyText.toLowerCase();
    const findings = [];
    const seen = new Set();

    const addFinding = (quote, severity, reason) => {
      const clean = quote.trim();
      const key = clean.toLowerCase();
      if (clean.length < 4 || seen.has(key)) return;
      seen.add(key);
      findings.push({ quote: clean, severity, explanation: reason });
    };

    for (const rule of LOCAL_RULES) {
      const idx = lower.indexOf(rule.phrase);
      if (idx !== -1) {
        addFinding(bodyText.slice(idx, idx + rule.phrase.length), rule.severity, rule.reason);
      }
    }

    // Check sender free domain & digit substitution
    const cleanSender = (senderEmail || '').trim().toLowerCase();
    const senderDomain = cleanSender.includes('@') ? cleanSender.split('@')[1] : '';
    const extraWarnings = [];
    if (senderDomain) {
      if (FREE_PROVIDERS.has(senderDomain)) {
        extraWarnings.push(`Sender uses a free email provider (@${senderDomain}).`);
      }
      if (/[a-z][01345][a-z]/.test(senderDomain.split('.')[0] || '')) {
        extraWarnings.push(`Sender domain (@${senderDomain}) contains digit substitution.`);
      }
    }

    // Inspect link hrefs statically (never fetches!)
    for (const href of anchorHrefs.slice(0, 15)) {
      try {
        const parsed = new URL(href);
        const host = parsed.hostname.toLowerCase();
        const tld = host.split('.').pop() || '';
        if (parsed.protocol === 'http:') {
          extraWarnings.push(`Unencrypted HTTP link to ${host}.`);
        }
        if (host.includes('xn--')) {
          extraWarnings.push(`Punycode lookalike link host detected: ${host}.`);
        }
        if (SHORTENERS.has(host)) {
          extraWarnings.push(`Shortened URL (${host}) conceals destination.`);
        }
        if (SUSPICIOUS_TLDS.has(tld)) {
          extraWarnings.push(`Elevated-abuse TLD (.${tld}) on link to ${host}.`);
        }
      } catch {
        // Ignore non-URL hrefs
      }
    }

    const hasHigh =
      findings.some((f) => f.severity === 'high') ||
      extraWarnings.some((w) => w.includes('digit substitution') || w.includes('Punycode'));
    const hasMedium = findings.length > 0 || extraWarnings.length > 0;
    const riskLevel = hasHigh ? 'high' : hasMedium ? 'medium' : 'low';

    return { riskLevel, findings, extraWarnings };
  }

  function clearExistingHighlights(bodyEl) {
    const marks = bodyEl.querySelectorAll('mark.invoiceshield-mark');
    marks.forEach((mark) => {
      const parent = mark.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
      parent.normalize();
    });
  }

  function applyInlineHighlights(bodyEl, items) {
    clearExistingHighlights(bodyEl);
    if (!Array.isArray(items) || items.length === 0) return;

    const normalized = items
      .map((item) => ({
        needle: String(item.quote || '').trim(),
        needleLower: String(item.quote || '').trim().toLowerCase(),
        severity: item.severity === 'high' ? 'high' : item.severity === 'medium' ? 'medium' : 'low',
        explanation: String(item.explanation || ''),
      }))
      .filter((x) => x.needle.length >= 4)
      .sort((a, b) => b.needle.length - a.needle.length);

    if (normalized.length === 0) return;

    const walker = document.createTreeWalker(bodyEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('.invoiceshield-banner, mark.invoiceshield-mark, script, style')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const textNodes = [];
    let current;
    while ((current = walker.nextNode())) {
      textNodes.push(current);
    }

    const usedNeedles = new Set();

    for (const node of textNodes) {
      const original = node.nodeValue || '';
      const lower = original.toLowerCase();
      let matched = null;
      let matchIdx = -1;

      for (const candidate of normalized) {
        if (usedNeedles.has(candidate.needleLower)) continue;
        const idx = lower.indexOf(candidate.needleLower);
        if (idx !== -1) {
          matched = candidate;
          matchIdx = idx;
          break;
        }
      }

      if (!matched || matchIdx === -1) continue;
      usedNeedles.add(matched.needleLower);

      const before = original.slice(0, matchIdx);
      const hit = original.slice(matchIdx, matchIdx + matched.needle.length);
      const after = original.slice(matchIdx + matched.needle.length);

      const frag = document.createDocumentFragment();
      if (before) frag.appendChild(document.createTextNode(before));

      const mark = document.createElement('mark');
      mark.className = `invoiceshield-mark is-${matched.severity}`;
      mark.title = `InvoiceShield (${matched.severity}): ${matched.explanation}`;
      mark.textContent = hit;
      frag.appendChild(mark);

      if (after) frag.appendChild(document.createTextNode(after));
      if (node.parentNode) {
        node.parentNode.replaceChild(frag, node);
      }
    }
  }

  function riskLabel(level) {
    if (level === 'high') return 'High concern';
    if (level === 'medium') return 'Medium concern';
    return 'Low concern';
  }

  function buildBanner(container, bodyEl, payload, state) {
    let banner = container.querySelector('.invoiceshield-banner');
    if (!banner) {
      banner = document.createElement('div');
      container.insertBefore(banner, bodyEl);
    }

    banner.className = `invoiceshield-banner is-${state.riskLevel}`;
    banner.replaceChildren();

    const topRow = document.createElement('div');
    topRow.className = 'invoiceshield-row';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'invoiceshield-title-group';

    const brand = document.createElement('span');
    brand.className = 'invoiceshield-brand';
    brand.textContent = 'InvoiceShield';
    titleGroup.appendChild(brand);

    const sep = document.createElement('span');
    sep.className = 'invoiceshield-sep';
    sep.textContent = '·';
    titleGroup.appendChild(sep);

    const risk = document.createElement('span');
    risk.className = `invoiceshield-risk is-${state.riskLevel}`;
    risk.textContent = riskLabel(state.riskLevel);
    titleGroup.appendChild(risk);

    const meta = document.createElement('span');
    meta.className = 'invoiceshield-meta';
    meta.textContent = state.sourceLabel;
    titleGroup.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'invoiceshield-actions';

    const aiBtn = document.createElement('button');
    aiBtn.type = 'button';
    aiBtn.className = 'invoiceshield-btn invoiceshield-btn-primary';
    aiBtn.textContent = state.loading
      ? 'Analyzing...'
      : state.aiCompleted
      ? 'Re-run AI Scan'
      : 'Run AI Deep Scan';
    aiBtn.disabled = Boolean(state.loading);
    aiBtn.addEventListener('click', () => {
      triggerAiScan(container, bodyEl, payload, true);
    });
    actions.appendChild(aiBtn);

    const dashUrl = state.investigationId
      ? `${extensionConfig.backendUrl.replace(/\/+$/, '')}/results/${encodeURIComponent(state.investigationId)}`
      : `${extensionConfig.backendUrl.replace(/\/+$/, '')}/dashboard`;

    const dashLink = document.createElement('a');
    dashLink.className = 'invoiceshield-btn';
    dashLink.href = dashUrl;
    dashLink.target = '_blank';
    dashLink.rel = 'noopener noreferrer';
    dashLink.textContent = state.investigationId ? 'Open Full Report' : 'Open Dashboard';
    actions.appendChild(dashLink);

    topRow.appendChild(titleGroup);
    topRow.appendChild(actions);
    banner.appendChild(topRow);

    if (state.summary) {
      const summaryP = document.createElement('p');
      summaryP.className = 'invoiceshield-summary';
      summaryP.textContent = state.summary;
      banner.appendChild(summaryP);
    }

    if (state.extraWarnings && state.extraWarnings.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'invoiceshield-findings';
      for (const w of state.extraWarnings.slice(0, 4)) {
        const li = document.createElement('li');
        li.textContent = w;
        ul.appendChild(li);
      }
      banner.appendChild(ul);
    }

    if (state.error) {
      const errP = document.createElement('p');
      errP.className = 'invoiceshield-error';
      errP.textContent = state.error;
      banner.appendChild(errP);
    }
  }

  function triggerAiScan(container, bodyEl, payload, forceFresh) {
    const localResult = payload.localResult;
    buildBanner(container, bodyEl, payload, {
      riskLevel: localResult.riskLevel,
      sourceLabel: 'Contacting InvoiceShield server...',
      summary: 'Sending email text for server-side Gemini fraud analysis.',
      extraWarnings: localResult.extraWarnings,
      loading: true,
      aiCompleted: false,
    });

    chrome.runtime.sendMessage(
      {
        type: 'ANALYZE_EMAIL',
        emailHash: payload.emailHash,
        senderEmail: payload.senderEmail,
        subject: payload.subject,
        messageText: payload.messageText,
        forceFresh: Boolean(forceFresh),
      },
      (response) => {
        if (chrome.runtime.lastError || !response || !response.ok) {
          buildBanner(container, bodyEl, payload, {
            riskLevel: localResult.riskLevel,
            sourceLabel: 'Local rule check (AI unavailable)',
            summary: 'Inline highlights reflect local rule-based checks only.',
            extraWarnings: localResult.extraWarnings,
            loading: false,
            aiCompleted: false,
            error:
              (response && response.error) ||
              (chrome.runtime.lastError && chrome.runtime.lastError.message) ||
              'Unable to reach InvoiceShield server.',
          });
          return;
        }

        const inv = response.investigation;
        applyInlineHighlights(bodyEl, inv.evidence || localResult.findings);
        buildBanner(container, bodyEl, payload, {
          riskLevel: inv.riskLevel,
          sourceLabel: response.fromCache ? 'AI result (cached · synced)' : 'AI result (synced to dashboard)',
          summary: inv.aiSummary,
          extraWarnings: (inv.unverifiedItems || []).slice(0, 1).map((u) => `Note: ${u}`),
          loading: false,
          aiCompleted: true,
          investigationId: inv.id,
        });
      },
    );
  }

  function scanVisibleEmails() {
    if (!extensionConfig.enabled) return;

    const subjectEl = document.querySelector('h2.hP');
    const subject = subjectEl ? (subjectEl.textContent || '').trim() : '';

    const bodyNodes = document.querySelectorAll('.a3s.aiL, [role="listitem"] .a3s');
    bodyNodes.forEach((bodyEl) => {
      if (bodyEl.dataset.invoiceshieldScanned === '1') return;

      const bodyText = (bodyEl.innerText || bodyEl.textContent || '').trim();
      if (bodyText.length < 20) return;

      const messageContainer = bodyEl.closest('[role="listitem"]') || bodyEl.parentElement;
      if (!messageContainer) return;

      const senderNode = messageContainer.querySelector('.gD[email]');
      const senderEmail = senderNode ? senderNode.getAttribute('email') || '' : '';

      const anchorHrefs = Array.from(bodyEl.querySelectorAll('a[href]')).map(
        (a) => a.getAttribute('href') || '',
      );

      const emailHash = hashString(`${senderEmail}|${subject}|${bodyText.slice(0, 500)}`);
      bodyEl.dataset.invoiceshieldScanned = '1';

      const localResult = runLocalChecks(bodyText, senderEmail, anchorHrefs);
      const payload = {
        emailHash,
        senderEmail,
        subject,
        messageText: bodyText.slice(0, 18000),
        localResult,
      };

      applyInlineHighlights(bodyEl, localResult.findings);

      const localSummary =
        localResult.findings.length > 0
          ? `Highlighted ${localResult.findings.length} suspected phrase(s) directly in this email. Run AI Deep Scan for full context and dashboard sync.`
          : 'No obvious rule-based red flags spotted. SPF/DKIM headers are not visible in the web view.';

      buildBanner(messageContainer, bodyEl, payload, {
        riskLevel: localResult.riskLevel,
        sourceLabel: 'Instant local check',
        summary: localSummary,
        extraWarnings: localResult.extraWarnings,
        loading: false,
        aiCompleted: false,
      });

      if (localResult.riskLevel !== 'low') {
        chrome.runtime.sendMessage({
          type: 'RECORD_LOCAL_FLAG',
          id: `local-${emailHash}`,
          title: subject || 'Flagged Gmail message',
          senderEmail,
          riskLevel: localResult.riskLevel,
          evidenceCount: localResult.findings.length,
        });
      }

      if (extensionConfig.autoAiOnFlagged && localResult.riskLevel !== 'low') {
        triggerAiScan(messageContainer, bodyEl, payload, false);
      }
    });
  }

  function init() {
    chrome.runtime.sendMessage({ type: 'GET_CONFIG' }, (res) => {
      if (res && res.ok && res.config) {
        extensionConfig = res.config;
      }
      scanVisibleEmails();
    });

    const observer = new MutationObserver(() => {
      if (observerTimer) clearTimeout(observerTimer);
      observerTimer = setTimeout(scanVisibleEmails, 450);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.type === 'MANUAL_SCAN_OPEN_EMAIL') {
        document.querySelectorAll('.a3s.aiL, [role="listitem"] .a3s').forEach((el) => {
          delete el.dataset.invoiceshieldScanned;
        });
        scanVisibleEmails();
        sendResponse({ ok: true });
      }
      if (msg && msg.type === 'CONFIG_UPDATED' && msg.config) {
        extensionConfig = msg.config;
        sendResponse({ ok: true });
      }
    });
  }

  init();
})();
