'use strict';

const domains = require('../utils/domains');

describe('domains.normalizeHostname', () => {
  test('normalizes plain domains and subdomains', () => {
    expect(domains.normalizeHostname('Example.COM')).toBe('example.com');
    expect(domains.normalizeHostname('www.example.com')).toBe('example.com');
    expect(domains.normalizeHostname('sub.example.com')).toBe('sub.example.com');
  });

  test('extracts hostname from full URLs', () => {
    expect(domains.normalizeHostname('https://www.example.com/path?q=1')).toBe('example.com');
    expect(domains.normalizeHostname('http://news.example.org:8080/story')).toBe('news.example.org');
  });

  test('trims whitespace and trailing dot', () => {
    expect(domains.normalizeHostname('  example.com.  ')).toBe('example.com');
  });

  test('rejects invalid or non-web inputs', () => {
    expect(domains.normalizeHostname('')).toBe('');
    expect(domains.normalizeHostname('not a domain')).toBe('');
    expect(domains.normalizeHostname('localhost')).toBe('');
    expect(domains.normalizeHostname('ftp://example.com/file')).toBe('');
    expect(domains.normalizeHostname('javascript:alert(1)')).toBe('');
    expect(domains.normalizeHostname(null)).toBe('');
  });
});

describe('domains.isSiteBlocked', () => {
  test('matches exact domains and subdomains', () => {
    const list = ['example.com', 'news.site.org'];
    expect(domains.isSiteBlocked('example.com', list)).toBe(true);
    expect(domains.isSiteBlocked('www.example.com', list)).toBe(true);
    expect(domains.isSiteBlocked('ads.example.com', list)).toBe(true);
    expect(domains.isSiteBlocked('news.site.org', list)).toBe(true);
  });

  test('does not match unrelated or suffix-lookalike domains', () => {
    const list = ['example.com'];
    expect(domains.isSiteBlocked('notexample.com', list)).toBe(false);
    expect(domains.isSiteBlocked('example.com.evil.net', list)).toBe(false);
    expect(domains.isSiteBlocked('other.org', list)).toBe(false);
  });

  test('handles empty or invalid inputs safely', () => {
    expect(domains.isSiteBlocked('', ['example.com'])).toBe(false);
    expect(domains.isSiteBlocked('example.com', null)).toBe(false);
    expect(domains.isSiteBlocked('example.com', [])).toBe(false);
  });
});

describe('domains.findBlockedSite', () => {
  test('returns the stored entry that matches a host or subdomain', () => {
    const list = ['example.com', 'news.site.org'];
    expect(domains.findBlockedSite('www.example.com', list)).toBe('example.com');
    expect(domains.findBlockedSite('news.site.org', list)).toBe('news.site.org');
    expect(domains.findBlockedSite('other.org', list)).toBe(null);
  });
});
