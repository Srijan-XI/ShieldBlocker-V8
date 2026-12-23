const els = {
  globalStatus: document.getElementById('global-status'),
  globalStatusText: document.getElementById('global-status-text'),
  globalToggle: document.getElementById('global-toggle'),
  siteHostname: document.getElementById('site-hostname'),
  siteStatus: document.getElementById('site-status'),
  siteToggle: document.getElementById('site-toggle'),
  allowlist: document.getElementById('allowlist'),
  allowedCount: document.getElementById('allowed-count'),
  blockedSites: document.getElementById('blocked-sites'),
  blockedCount: document.getElementById('blocked-count'),
  blockForm: document.getElementById('block-form'),
  blockInput: document.getElementById('block-input'),
  blockError: document.getElementById('block-error'),
  blockCurrent: document.getElementById('block-current'),
  errorBanner: document.getElementById('error-banner'),
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function showError(msg) {
  if (!els.errorBanner) return;
  els.errorBanner.textContent = msg;
  els.errorBanner.hidden = false;
}

function hideError() {
  if (!els.errorBanner) return;
  els.errorBanner.hidden = true;
  els.errorBanner.textContent = '';
}

function showBlockError(msg) {
  els.blockError.textContent = msg;
  els.blockError.hidden = false;
  els.blockInput.setAttribute('aria-invalid', 'true');
}

function clearBlockError() {
  els.blockError.hidden = true;
  els.blockError.textContent = '';
  els.blockInput.removeAttribute('aria-invalid');
}

function setBadge(el, state) {
  el.classList.remove('off', 'paused');
  switch (state) {
    case 'on':     el.textContent = 'ACTIVE'; break;
    case 'off':    el.textContent = 'OFF';    el.classList.add('off'); break;
    case 'paused': el.textContent = 'PAUSED'; el.classList.add('paused'); break;
    default: el.textContent = state;
  }
}

/** Send a single message to the background service worker; rejects on error. */
function sendMsg(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(msg, (resp) => {
      if (chrome.runtime.lastError) {
        return reject(new Error(chrome.runtime.lastError.message));
      }
      if (!resp || resp.status === 'error') {
        return reject(new Error((resp && resp.error) || 'Unknown background error'));
      }
      resolve(resp);
    });
  });
}

const fetchState   = ()          => sendMsg({ type: 'GET_STATE' });
const toggleSite   = (hostname)  => sendMsg({ type: 'TOGGLE_SITE', hostname });
const toggleGlobal = ()          => sendMsg({ type: 'TOGGLE_GLOBAL' });
const addBlocked   = (hostname)  => sendMsg({ type: 'ADD_BLOCKED_SITE', hostname });
const removeBlocked = (hostname) => sendMsg({ type: 'REMOVE_BLOCKED_SITE', hostname });

// ---------------------------------------------------------------------------
// Render helpers
// ---------------------------------------------------------------------------

function renderList(container, items, emptyText, onRemove) {
  container.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = emptyText;
    container.appendChild(empty);
    return;
  }
  items.forEach((host) => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.className = 'host';
    span.textContent = host;
    span.title = host;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Remove';
    btn.setAttribute('aria-label', `Remove ${host}`);
    btn.addEventListener('click', () => onRemove(host));
    li.appendChild(span);
    li.appendChild(btn);
    container.appendChild(li);
  });
}

/**
 * Render the full popup state from a single `state` object.
 * All UI updates go through here so there is one source of truth.
 */
function renderState() {
  const { allowlist, globalEnabled, blockedSites } = state;
  const hasSite = Boolean(_hostname);
  const siteAllowed = hasSite && allowlist.includes(_hostname);
  const siteBlocked = hasSite && ShieldDomains.isSiteBlocked(_hostname, blockedSites);

  setBadge(els.globalStatus, globalEnabled ? 'on' : 'paused');
  els.globalToggle.checked = globalEnabled;
  els.globalStatusText.textContent = globalEnabled
    ? 'Blocking ads and trackers on every site.'
    : 'All ad blocking is paused. Turn it on to resume.';

  els.siteHostname.textContent = hasSite ? _hostname : 'Unavailable';
  let statusText;
  if (!hasSite) {
    statusText = 'Not available on this page.';
  } else if (siteBlocked) {
    statusText = `This site is fully blocked by Site Blocker.`;
  } else if (!globalEnabled) {
    statusText = 'Ad blocking is paused globally.';
  } else if (siteAllowed) {
    statusText = `Ads are allowed on ${_hostname}.`;
  } else {
    statusText = `Ads are blocked on ${_hostname}.`;
  }
  els.siteStatus.textContent = statusText;

  els.siteToggle.disabled = !hasSite || siteBlocked;
  els.siteToggle.textContent = siteAllowed ? 'Enable Ad Blocking Here' : 'Allow Ads on This Site';
  els.siteToggle.setAttribute('aria-pressed', String(siteAllowed));

  els.blockCurrent.hidden = !hasSite || siteBlocked;
  els.blockCurrent.disabled = !hasSite || siteBlocked;

  els.blockedCount.textContent = String(blockedSites.length);
  els.allowedCount.textContent = String(allowlist.length);

  renderList(els.allowlist, allowlist, 'No allowed sites yet', handleRemoveAllowed);
  renderList(els.blockedSites, blockedSites, 'No blocked sites yet', handleRemoveBlocked);
}

// ---------------------------------------------------------------------------
// Event handlers
// ---------------------------------------------------------------------------

let _hostname = '';
const state = { allowlist: [], globalEnabled: true, blockedSites: [] };

async function handleToggleGlobal() {
  try {
    hideError();
    const resp = await toggleGlobal();
    state.globalEnabled = resp.globalEnabled;
    renderState();
  } catch (e) {
    showError('Failed to toggle global blocking: ' + e.message);
    renderState();
  }
}

async function handleToggleSite() {
  if (!_hostname) return;
  try {
    hideError();
    const resp = await toggleSite(_hostname);
    state.allowlist = resp.allowlist || [];
    renderState();
  } catch (e) {
    showError('Failed to toggle site blocking: ' + e.message);
  }
}

async function handleRemoveAllowed(host) {
  try {
    hideError();
    const resp = await toggleSite(host);
    state.allowlist = resp.allowlist || [];
    renderState();
  } catch (e) {
    showError('Failed to remove site: ' + e.message);
  }
}

async function handleAddBlocked(rawInput) {
  const hostname = ShieldDomains.normalizeHostname(rawInput);
  if (!hostname) {
    showBlockError('Enter a valid domain like example.com');
    return;
  }
  try {
    hideError();
    clearBlockError();
    const resp = await addBlocked(hostname);
    state.blockedSites = resp.blockedSites || [];
    if (Array.isArray(resp.allowlist)) state.allowlist = resp.allowlist;
    els.blockInput.value = '';
    renderState();
  } catch (e) {
    showBlockError(e.message);
  }
}

async function handleRemoveBlocked(host) {
  try {
    hideError();
    const resp = await removeBlocked(host);
    state.blockedSites = resp.blockedSites || [];
    renderState();
  } catch (e) {
    showError('Failed to remove blocked site: ' + e.message);
  }
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

els.globalToggle.addEventListener('change', handleToggleGlobal);
els.siteToggle.addEventListener('click', handleToggleSite);
els.blockCurrent.addEventListener('click', () => handleAddBlocked(_hostname));
els.blockForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleAddBlocked(els.blockInput.value);
});
els.blockInput.addEventListener('input', clearBlockError);

// ---------------------------------------------------------------------------
// Initialisation
// ---------------------------------------------------------------------------

async function init() {
  try {
    const [tab] = await new Promise(resolve =>
      chrome.tabs.query({ active: true, currentWindow: true }, resolve)
    );

    // Disable site-specific controls on pages where content scripts cannot run.
    const url = tab && tab.url ? tab.url : '';
    const restricted = !url ||
      url.startsWith('chrome://') ||
      url.startsWith('chrome-extension://') ||
      url.startsWith('edge://') ||
      url.startsWith('about:') ||
      url.startsWith('moz-extension://');

    if (!restricted) {
      try {
        _hostname = new URL(url).hostname;
      } catch {
        _hostname = '';
      }
    }

    const resp = await fetchState();
    state.allowlist    = resp.allowlist    || [];
    state.globalEnabled = resp.globalEnabled ?? true;
    state.blockedSites = resp.blockedSites || [];

    renderState();
  } catch (e) {
    showError('Could not connect to the extension. Try refreshing the page.');
    console.error('[ShieldBlocker] init error:', e);
    renderState();
  }
}

init();
