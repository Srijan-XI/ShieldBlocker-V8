(function initBlockedPage() {
  const params = new URLSearchParams(location.search);
  const rawSite = params.get('site') || '';
  const site = ShieldDomains.normalizeHostname(rawSite);

  const siteEl = document.getElementById('blocked-site');
  const backBtn = document.getElementById('back-btn');
  const unblockBtn = document.getElementById('unblock-btn');
  const manageBtn = document.getElementById('manage-btn');
  const errorEl = document.getElementById('unblock-error');

  if (site) {
    siteEl.textContent = site;
    unblockBtn.hidden = false;
  }

  backBtn.addEventListener('click', () => {
    if (history.length > 1) {
      history.back();
    } else {
      window.close();
    }
  });

  unblockBtn.addEventListener('click', () => {
    if (!site) return;
    errorEl.hidden = true;
    unblockBtn.disabled = true;
    unblockBtn.textContent = 'Unblocking…';

    chrome.runtime.sendMessage({ type: 'REMOVE_BLOCKED_SITE', hostname: site }, (resp) => {
      if (chrome.runtime.lastError) {
        errorEl.textContent = chrome.runtime.lastError.message;
        errorEl.hidden = false;
        unblockBtn.disabled = false;
        unblockBtn.textContent = 'Unblock & continue';
        return;
      }
      if (!resp || resp.status === 'error') {
        errorEl.textContent = (resp && resp.error) || 'Could not unblock this site.';
        errorEl.hidden = false;
        unblockBtn.disabled = false;
        unblockBtn.textContent = 'Unblock & continue';
        return;
      }
      location.href = 'https://' + site;
    });
  });

  manageBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html') });
  });
})();
