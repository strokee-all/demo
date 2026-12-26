const DEFAULT_BACKEND =
  'https://ais-dev-vhxfuuqg5pzvi7ozmsb5lu-967825065377.asia-southeast1.run.app';

const enabledToggle = document.getElementById('enabledToggle');
const autoAiToggle = document.getElementById('autoAiToggle');
const backendUrlInput = document.getElementById('backendUrl');
const saveBtn = document.getElementById('saveBtn');
const scanNowBtn = document.getElementById('scanNowBtn');
const statusText = document.getElementById('statusText');
const openDashboard = document.getElementById('openDashboard');
const recentList = document.getElementById('recentList');

function showStatus(text, isError = false) {
  statusText.textContent = text;
  statusText.style.color = isError ? '#f87171' : '#4ade80';
  if (text) {
    setTimeout(() => {
      if (statusText.textContent === text) statusText.textContent = '';
    }, 2800);
  }
}

function renderRecent(items) {
  recentList.replaceChildren();
  if (!Array.isArray(items) || items.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'recent-meta';
    empty.textContent = 'No emails scanned yet. Open a message in Gmail.';
    recentList.appendChild(empty);
    return;
  }

  for (const item of items.slice(0, 6)) {
    const li = document.createElement('li');
    li.className = 'recent-item';

    const top = document.createElement('div');
    top.className = 'recent-top';

    const title = document.createElement('span');
    title.className = 'recent-title';
    title.textContent = item.title || 'Untitled email';

    const risk = document.createElement('span');
    const level = item.riskLevel === 'high' ? 'high' : item.riskLevel === 'medium' ? 'medium' : 'low';
    risk.className = `risk-${level}`;
    risk.textContent = level === 'high' ? 'High' : level === 'medium' ? 'Medium' : 'Low';

    top.appendChild(title);
    top.appendChild(risk);

    const meta = document.createElement('span');
    meta.className = 'recent-meta';
    meta.textContent = `${item.senderEmail || 'Unknown sender'}${item.localOnly ? ' · Local flag' : ' · Synced'}`;

    li.appendChild(top);
    li.appendChild(meta);
    recentList.appendChild(li);
  }
}

async function initPopup() {
  const cfg = await chrome.storage.local.get([
    'enabled',
    'autoAiOnFlagged',
    'backendUrl',
    'recentScans',
  ]);
  const backend = (cfg.backendUrl || DEFAULT_BACKEND).replace(/\/+$/, '');
  enabledToggle.checked = cfg.enabled !== false;
  autoAiToggle.checked = Boolean(cfg.autoAiOnFlagged);
  backendUrlInput.value = backend;
  openDashboard.href = `${backend}/dashboard`;
  renderRecent(cfg.recentScans || []);
}

async function saveConfig() {
  const cleanedUrl = (backendUrlInput.value.trim() || DEFAULT_BACKEND).replace(/\/+$/, '');
  const next = {
    enabled: enabledToggle.checked,
    autoAiOnFlagged: autoAiToggle.checked,
    backendUrl: cleanedUrl,
  };
  await chrome.storage.local.set(next);
  openDashboard.href = `${cleanedUrl}/dashboard`;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id && tab.url && tab.url.startsWith('https://mail.google.com/')) {
    chrome.tabs.sendMessage(tab.id, { type: 'CONFIG_UPDATED', config: next }).catch(() => {});
  }
  showStatus('Settings saved.');
}

saveBtn.addEventListener('click', () => {
  void saveConfig();
});

scanNowBtn.addEventListener('click', async () => {
  await saveConfig();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url || !tab.url.startsWith('https://mail.google.com/')) {
    showStatus('Open Gmail in the active tab first.', true);
    return;
  }
  chrome.tabs.sendMessage(tab.id, { type: 'MANUAL_SCAN_OPEN_EMAIL' }, () => {
    if (chrome.runtime.lastError) {
      showStatus('Reload your Gmail tab once after installing.', true);
      return;
    }
    showStatus('Scanning open email...');
  });
});

void initPopup();
