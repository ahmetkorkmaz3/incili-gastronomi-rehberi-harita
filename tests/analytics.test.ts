import { describe, it, expect, beforeEach } from 'vitest';
import { loadCloudflare } from '../src/analytics';

beforeEach(() => {
  document.head.querySelectorAll('script').forEach((s) => s.remove());
});

describe('loadCloudflare', () => {
  it('adds the beacon script with the token', () => {
    loadCloudflare('TEST');
    const s = document.head.querySelector('script')!;
    expect(s.src).toBe('https://static.cloudflareinsights.com/beacon.min.js');
    expect(s.getAttribute('data-cf-beacon')).toBe('{"token":"TEST"}');
  });
});
