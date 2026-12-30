// shortcut: UA sniffing only catches honest bots, upgrade to a bot-detection service if spoofed UAs dominate.
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|node-fetch|axios|go-http|java\/|okhttp|monitor|uptime|scan|phantom/i

type Visit = { ua: string; country: string | null; referrer: string | null; path: string }

export function isBot({ ua, country, referrer, path }: Visit): boolean {
  if (!ua || BOT_RE.test(ua)) return true
  // Catalogue scraper seen from 27 Dec 2026: normal-looking Windows Chrome, Singapore IPs, straight to /fragrances.
  return country === 'SG' && !referrer && path === '/fragrances' && /Windows NT.*Chrome\//.test(ua)
}
