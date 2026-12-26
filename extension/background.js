const DEFAULT_CONFIG = {
  enabled: true,
  autoAiOnFlagged: false,
  backendUrl: 'https://ais-dev-vhxfuuqg5pzvi7ozmsb5lu-967825065377.asia-southeast1.run.app',
  recentScans: [],
};

async function getConfig() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_CONFIG));
  return { ...DEFAULT_CONFIG, ...stored };
}

function normalizeBaseUrl(url) {
  return String(url || DEFAULT_CONFIG.backendUrl)
    .trim()
    .replace(/\/+$/, '');
}

async function saveRecentScan(scanSummary) {
  const cfg = await getConfig();
  const next = [
    scanSummary,
    ...(cfg.recentScans || []).filter((item) => item.id !== scanSummary.id),
  ].slice(0, 20);
  await chrome.storage.local.set({ recentScans: next });
  return next;
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(['enabled', 'autoAiOnFlagged', 'backendUrl']);
  await chrome.storage.local.set({
    enabled: existing.enabled ?? DEFAULT_CONFIG.enabled,
    autoAiOnFlagged: existing.autoAiOnFlagged ?? DEFAULT_CONFIG.autoAiOnFlagged,
    backendUrl: existing.backendUrl ?? DEFAULT_CONFIG.backendUrl,
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'GET_CONFIG') {
    getConfig().then((cfg) => sendResponse({ ok: true, config: cfg }));
    return true;
  }

  if (message.type === 'ANALYZE_EMAIL') {
    (async () => {
      try {
        const cfg = await getConfig();
        const baseUrl = normalizeBaseUrl(cfg.backendUrl);
        const cacheKey = `cache_${message.emailHash}`;
        if (!message.forceFresh) {
          const cached = await chrome.storage.local.get([cacheKey]);
          if (cached[cacheKey]) {
            sendResponse({ ok: true, investigation: cached[cacheKey], fromCache: true });
            return;
          }
        }

        const response = await fetch(`${baseUrl}/api/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderEmail: message.senderEmail || '',
            subject: message.subject || '',
            messageText: message.messageText || '',
            saveToDashboard: true,
          }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.investigation) {
          sendResponse({
            ok: false,
            error: data.error || `Server returned status ${response.status}.`,
          });
          return;
        }

        const inv = data.investigation;
        await chrome.storage.local.set({ [cacheKey]: inv });
        await saveRecentScan({
          id: inv.id,
          title: inv.title,
          senderEmail: inv.senderEmail,
          riskLevel: inv.riskLevel,
          scannedAt: inv.createdAt,
          evidenceCount: Array.isArray(inv.evidence) ? inv.evidence.length : 0,
        });

        sendResponse({ ok: true, investigation: inv, fromCache: false });
      } catch (err) {
        sendResponse({
          ok: false,
          error:
            err instanceof Error
              ? `Could not reach InvoiceShield backend: ${err.message}`
              : 'Network error while contacting InvoiceShield backend.',
        });
      }
    })();
    return true;
  }

  if (message.type === 'RECORD_LOCAL_FLAG') {
    (async () => {
      await saveRecentScan({
        id: message.id,
        title: message.title,
        senderEmail: message.senderEmail,
        riskLevel: message.riskLevel,
        scannedAt: new Date().toISOString(),
        evidenceCount: message.evidenceCount || 0,
        localOnly: true,
      });
      sendResponse({ ok: true });
    })();
    return true;
  }

  return false;
});
