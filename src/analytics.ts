/** Cloudflare Web Analytics. It uses no cookies, so the site needs no cookie banner.
    The token is public: it is in the page source of every site that uses the script. */
export const CF_TOKEN = '5034787199f647ffb95fca7c502d3ffb';

export function loadCloudflare(token = CF_TOKEN, doc: Document = document): void {
  const s = doc.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.dataset.cfBeacon = JSON.stringify({ token });
  doc.head.append(s);
}
