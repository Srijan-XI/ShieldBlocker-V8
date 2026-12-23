/*
 * Shared domain helpers used by the popup, content script, service worker,
 * and Jest tests. Loaded as a plain script in browser contexts and via
 * require() in Node.
 */
(function attachDomains(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ShieldDomains = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function createDomains() {
  function normalizeHostname(input) {
    if (typeof input !== 'string') return '';
    let raw = input.trim().toLowerCase();
    if (!raw) return '';

    // Reject explicit non-web schemes like ftp:// or javascript:
    if (/^[a-z][a-z0-9+.-]*:/.test(raw) && !/^https?:\/\//.test(raw)) {
      return '';
    }
    if (!/^https?:\/\//.test(raw)) {
      raw = 'https://' + raw;
    }

    try {
      const url = new URL(raw);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';

      let host = url.hostname.toLowerCase().replace(/\.$/, '');
      host = host.replace(/^www\./, '');
      if (!host || host.length > 253 || !host.includes('.')) return '';

      const label = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
      const hostnamePattern = new RegExp('^(?=.{1,253}$)(?:' + label + '\\.)+' + label + '$');
      if (!hostnamePattern.test(host)) return '';
      return host;
    } catch {
      return '';
    }
  }

  function findBlockedSite(hostname, blockedSites) {
    if (!hostname || !Array.isArray(blockedSites)) return null;
    const host = String(hostname).toLowerCase().replace(/\.$/, '');
    for (const site of blockedSites) {
      if (!site) continue;
      const normalized = String(site).toLowerCase().replace(/^www\./, '');
      if (host === normalized || host.endsWith('.' + normalized)) {
        return site;
      }
    }
    return null;
  }

  function isSiteBlocked(hostname, blockedSites) {
    return findBlockedSite(hostname, blockedSites) !== null;
  }

  return { normalizeHostname, findBlockedSite, isSiteBlocked };
});
