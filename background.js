// Promisified storage helpers (Chrome 88+ supports storage.local as a promise API,
// but we wrap callbacks for maximum compatibility and to add error logging).
importScripts('utils/domains.js');

const store = {
  get: (keys) => new Promise((resolve, reject) => {
    chrome.storage.local.get(keys, (data) => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      resolve(data);
    });
  }),
  set: (items) => new Promise((resolve, reject) => {
    chrome.storage.local.set(items, () => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      resolve();
    });
  }),
};

chrome.runtime.onInstalled.addListener(async () => {
  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets({ enableRulesetIds: ['ruleset_1'] });
    const data = await store.get(['globalEnabled']);
    if (typeof data.globalEnabled !== 'boolean') {
      await store.set({ globalEnabled: true });
    }
    await syncBlockedSiteRules();
  } catch (e) {
    console.error('[ShieldBlocker] onInstalled error:', e);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    await syncBlockedSiteRules();
  } catch (e) {
    console.error('[ShieldBlocker] onStartup error:', e);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return; // ignore malformed messages

  switch (msg.type) {
    case 'TOGGLE_SITE': {
      (async () => {
        try {
          const data = await store.get(['allowlist']);
          const allowlist = data.allowlist || [];
          const index = allowlist.indexOf(msg.hostname);
          const wasAllowed = index > -1;
          if (wasAllowed) {
            allowlist.splice(index, 1);
          } else {
            allowlist.push(msg.hostname);
          }
          await store.set({ allowlist });
          // Sync network-level allow rule — now actually invoked.
          await refreshDomainRules(msg.hostname, !wasAllowed);
          sendResponse({ status: 'ok', allowlist });
        } catch (e) {
          console.error('[ShieldBlocker] TOGGLE_SITE error:', e);
          sendResponse({ status: 'error', error: e.message });
        }
      })();
      return true;
    }
    case 'TOGGLE_GLOBAL': {
      (async () => {
        try {
          const data = await store.get(['globalEnabled']);
          const current = typeof data.globalEnabled === 'boolean' ? data.globalEnabled : true;
          const next = !current;
          await store.set({ globalEnabled: next });
          sendResponse({ status: 'ok', globalEnabled: next });
        } catch (e) {
          console.error('[ShieldBlocker] TOGGLE_GLOBAL error:', e);
          sendResponse({ status: 'error', error: e.message });
        }
      })();
      return true;
    }
    case 'GET_STATE': {
      (async () => {
        try {
          const data = await store.get(['allowlist', 'globalEnabled', 'blockedSites']);
          sendResponse({
            status: 'ok',
            allowlist: data.allowlist || [],
            globalEnabled: typeof data.globalEnabled === 'boolean' ? data.globalEnabled : true,
            blockedSites: Array.isArray(data.blockedSites) ? data.blockedSites : [],
          });
        } catch (e) {
          console.error('[ShieldBlocker] GET_STATE error:', e);
          sendResponse({ status: 'error', allowlist: [], globalEnabled: true, blockedSites: [] });
        }
      })();
      return true;
    }
    case 'ADD_BLOCKED_SITE': {
      (async () => {
        try {
          const hostname = ShieldDomains.normalizeHostname(msg.hostname);
          if (!hostname) {
            sendResponse({
              status: 'error',
              error: 'Enter a valid website domain, for example example.com',
            });
            return;
          }
          const data = await store.get(['blockedSites', 'allowlist']);
          const blockedSites = Array.isArray(data.blockedSites) ? data.blockedSites : [];
          const allowlist = Array.isArray(data.allowlist) ? data.allowlist : [];
          const isNew = !blockedSites.includes(hostname);
          if (isNew) {
            blockedSites.push(hostname);
          }
          // A fully blocked site should not also be listed as allowed.
          const nextAllowlist = allowlist.filter(
            (site) => !ShieldDomains.isSiteBlocked(site, [hostname])
          );
          const removedFromAllowlist = allowlist.filter((site) => !nextAllowlist.includes(site));
          if (isNew || removedFromAllowlist.length) {
            await store.set({ blockedSites, allowlist: nextAllowlist });
          }
          if (isNew) {
            await refreshBlockedSiteRule(hostname, true);
          }
          for (const site of removedFromAllowlist) {
            await refreshDomainRules(site, false);
          }
          sendResponse({ status: 'ok', blockedSites, allowlist: nextAllowlist, site: hostname });
        } catch (e) {
          console.error('[ShieldBlocker] ADD_BLOCKED_SITE error:', e);
          sendResponse({ status: 'error', error: e.message });
        }
      })();
      return true;
    }
    case 'REMOVE_BLOCKED_SITE': {
      (async () => {
        try {
          const normalized = ShieldDomains.normalizeHostname(msg.hostname) ||
            String(msg.hostname || '').toLowerCase();
          const data = await store.get(['blockedSites']);
          const blockedSites = Array.isArray(data.blockedSites) ? data.blockedSites : [];
          const matched = ShieldDomains.findBlockedSite(normalized, blockedSites);
          if (!matched) {
            sendResponse({ status: 'ok', blockedSites });
            return;
          }
          const next = blockedSites.filter((site) => site !== matched);
          await store.set({ blockedSites: next });
          await refreshBlockedSiteRule(matched, false);
          sendResponse({ status: 'ok', blockedSites: next });
        } catch (e) {
          console.error('[ShieldBlocker] REMOVE_BLOCKED_SITE error:', e);
          sendResponse({ status: 'error', error: e.message });
        }
      })();
      return true;
    }
    default:
      break;
  }
});

/**
 * Returns a stable, persistent numeric rule ID for a given hostname.
 * Stores a hostname→id mapping in local storage to avoid collisions
 * between hostnames that happen to share the same string length.
 */
async function getOrCreateRuleId(hostname) {
  const data = await store.get(['hostnameRuleIds']);
  const map = data.hostnameRuleIds || {};
  if (map[hostname]) return map[hostname];
  // Assign the next available ID above the static ruleset range.
  const existing = Object.values(map);
  const nextId = existing.length ? Math.max(...existing) + 1 : 9000;
  map[hostname] = nextId;
  await store.set({ hostnameRuleIds: map });
  return nextId;
}

/**
 * Adds or removes a dynamic declarativeNetRequest allow rule for a hostname.
 * Called every time the allowlist is toggled so network-level bypassing is live.
 */
async function refreshDomainRules(hostname, shouldAllow) {
  try {
    const ruleId = await getOrCreateRuleId(hostname);
    const toAdd = [];
    if (shouldAllow) {
      toAdd.push({
        id: ruleId,
        priority: 2, // higher than static block rules (priority 1)
        action: { type: 'allow' },
        condition: {
          requestDomains: [hostname],
          resourceTypes: ['script', 'image', 'xmlhttprequest', 'sub_frame', 'stylesheet', 'font', 'media', 'other'],
        },
      });
    }
    // Always remove the old rule first so we never leave a stale entry.
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [ruleId],
      addRules: toAdd,
    });
  } catch (e) {
    console.error('[ShieldBlocker] refreshDomainRules error:', e);
  }
}

/**
 * Returns a stable dynamic rule ID for a site-blocker entry (separate range
 * from ad-block allow rules to avoid collisions).
 */
async function getOrCreateBlockedRuleId(hostname) {
  const data = await store.get(['blockedSiteRuleIds']);
  const map = data.blockedSiteRuleIds || {};
  if (map[hostname]) return map[hostname];
  const existing = Object.values(map);
  const nextId = existing.length ? Math.max(...existing) + 1 : 10000;
  map[hostname] = nextId;
  await store.set({ blockedSiteRuleIds: map });
  return nextId;
}

/**
 * Redirects top-level navigation to a blocked domain to the extension's
 * blocked page. Lower-priority ad rules are unaffected.
 */
async function refreshBlockedSiteRule(hostname, shouldBlock) {
  try {
    const ruleId = await getOrCreateBlockedRuleId(hostname);
    const addRules = shouldBlock ? [{
      id: ruleId,
      priority: 3, // site blocker wins over ad allow/block rules
      action: {
        type: 'redirect',
        redirect: {
          // Capture the visited host so the blocked page can offer "Unblock & continue".
          regexSubstitution: chrome.runtime.getURL('blocked/blocked.html') + '?site=\\1',
        },
      },
      condition: {
        regexFilter: '^https?://([^/:?#]+).*$',
        requestDomains: [hostname],
        resourceTypes: ['main_frame'],
      },
    }] : [];
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [ruleId],
      addRules,
    });
  } catch (e) {
    console.error('[ShieldBlocker] refreshBlockedSiteRule error:', e);
  }
}

/** Re-applies persisted site-blocker rules (used on install/startup). */
async function syncBlockedSiteRules() {
  const data = await store.get(['blockedSites']);
  const sites = Array.isArray(data.blockedSites) ? data.blockedSites : [];
  for (const site of sites) {
    await refreshBlockedSiteRule(site, true);
  }
}
