// tos-news: keyless public news aggregator (RSS / Atom / JSON) + economic calendar.
// Public read-only. No secrets. Results cached in memory ~4 min and by CDN headers.
const FEEDS: { id: string; name: string; cat: string; url: string }[] = [
  // Crypto
  { id: 'coindesk', name: 'CoinDesk', cat: 'crypto', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/' },
  { id: 'cointelegraph', name: 'Cointelegraph', cat: 'crypto', url: 'https://cointelegraph.com/rss' },
  { id: 'decrypt', name: 'Decrypt', cat: 'crypto', url: 'https://decrypt.co/feed' },
  { id: 'btcmag', name: 'Bitcoin Magazine', cat: 'crypto', url: 'https://bitcoinmagazine.com/.rss/full/' },
  { id: 'cryptoslate', name: 'CryptoSlate', cat: 'crypto', url: 'https://cryptoslate.com/feed/' },
  // Forex & macro
  { id: 'fxstreet', name: 'FXStreet', cat: 'forex', url: 'https://www.fxstreet.com/rss/news' },
  { id: 'forexlive', name: 'ForexLive', cat: 'forex', url: 'https://www.forexlive.com/feed/news' },
  { id: 'investing-fx', name: 'Investing.com Forex', cat: 'forex', url: 'https://www.investing.com/rss/news_1.rss' },
  // US & global markets
  { id: 'cnbc', name: 'CNBC Markets', cat: 'global', url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=15839069' },
  { id: 'mw', name: 'MarketWatch', cat: 'global', url: 'https://feeds.content.dowjones.io/public/rss/mw_marketpulse' },
  { id: 'yahoo', name: 'Yahoo Finance', cat: 'global', url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC,%5EIXIC,GC=F,CL=F&region=US&lang=en-US' },
  { id: 'bbc', name: 'BBC Business', cat: 'global', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
  { id: 'guardian', name: 'The Guardian Business', cat: 'global', url: 'https://www.theguardian.com/business/rss' },
  { id: 'oilprice', name: 'OilPrice', cat: 'commodities', url: 'https://oilprice.com/rss/main' },
  // India
  { id: 'et-mkts', name: 'Economic Times Markets', cat: 'india', url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms' },
  { id: 'et-stocks', name: 'ET Stocks', cat: 'india', url: 'https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms' },
  { id: 'mc-top', name: 'Moneycontrol', cat: 'india', url: 'https://www.moneycontrol.com/rss/MCtopnews.xml' },
  { id: 'mc-mkt', name: 'Moneycontrol Markets', cat: 'india', url: 'https://www.moneycontrol.com/rss/marketreports.xml' },
  { id: 'mint', name: 'Mint Markets', cat: 'india', url: 'https://www.livemint.com/rss/markets' },
  { id: 'bs', name: 'Business Standard', cat: 'india', url: 'https://www.business-standard.com/rss/markets-106.rss' },
  { id: 'bl', name: 'BusinessLine Markets', cat: 'india', url: 'https://www.thehindubusinessline.com/markets/feeder/default.rss' },
  // Community

  { id: 'gn-crypto', name: 'Google News · Crypto', cat: 'crypto', url: 'https://news.google.com/rss/search?q=bitcoin+OR+ethereum+OR+crypto+when:2d&hl=en-US&gl=US&ceid=US:en' },
  { id: 'gn-fx', name: 'Google News · Forex', cat: 'forex', url: 'https://news.google.com/rss/search?q=forex+OR+dollar+OR+%22central+bank%22+OR+yen+OR+euro+when:2d&hl=en-US&gl=US&ceid=US:en' },
  { id: 'gn-in', name: 'Google News · India Markets', cat: 'india', url: 'https://news.google.com/rss/search?q=nifty+OR+sensex+OR+RBI+OR+%22stock+market%22+India+when:2d&hl=en-IN&gl=IN&ceid=IN:en' },
  { id: 'gn-us', name: 'Google News · Wall Street', cat: 'global', url: 'https://news.google.com/rss/search?q=%22Wall+Street%22+OR+Nasdaq+OR+%22S%26P+500%22+OR+Fed+when:2d&hl=en-US&gl=US&ceid=US:en' },
  { id: 'gn-cmd', name: 'Google News · Gold & Oil', cat: 'commodities', url: 'https://news.google.com/rss/search?q=gold+price+OR+crude+oil+OR+OPEC+when:2d&hl=en-US&gl=US&ceid=US:en' },
];
const CAL_URLS = ['https://nfs.faireconomy.media/ff_calendar_thisweek.json', 'https://nfs.faireconomy.media/ff_calendar_nextweek.json'];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,OPTIONS' };

const ent: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#8217': '’', '#8216': '‘', '#8220': '“', '#8221': '”', '#8211': '–', '#8212': '—', '#038': '&' };
const dec = (s: string) => s.replace(/&(#?\w+);/g, (m, k) => ent[k] ?? (k[0] === '#' ? String.fromCharCode(parseInt(k[1] === 'x' ? '0' + k.slice(1) : k.slice(1), k[1] === 'x' ? 16 : 10)) : m));
const clean = (s: string) => dec(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ').replace(/&(#?\w+);/g, (m, k) => ent[k] ?? m).replace(/\s+/g, ' ').trim();
const tag = (b: string, t: string) => { const m = b.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>', 'i')); return m ? m[1] : ''; };

type Item = { id: string; title: string; sum: string; url: string; src: string; sid: string; cat: string; ts: number; img?: string };

function parseXml(xml: string, f: typeof FEEDS[0]): Item[] {
  const out: Item[] = [];
  const isAtom = /<feed[\s>]/i.test(xml.slice(0, 600)) && !/<rss/i.test(xml.slice(0, 600));
  const blocks = xml.match(isAtom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const b of blocks.slice(0, 30)) {
    const title = clean(tag(b, 'title'));
    let url = '';
    if (isAtom) { const m = b.match(/<link[^>]*href="([^"]+)"/i); url = m ? dec(m[1]) : ''; } else { url = clean(tag(b, 'link')) || (b.match(/<guid[^>]*>(https?:[^<]+)</i) || [])[1] || ''; }
    const d = tag(b, 'pubDate') || tag(b, 'updated') || tag(b, 'published') || tag(b, 'dc:date');
    const ts = Date.parse(clean(d)) || 0;
    let sum = clean(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content') || tag(b, 'content:encoded'));
    if (sum.length > 260) sum = sum.slice(0, 257).replace(/\s+\S*$/, '') + '…';
    if (sum.toLowerCase() === title.toLowerCase()) sum = '';
    const im = b.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url="([^"]+)"/i);
    const so = f.id.startsWith('gn-') ? clean(tag(b, 'source')) : '';
    const tt = so && title.endsWith(' - ' + so) ? title.slice(0, -(so.length + 3)) : title;
    if (so) sum = '';
    if (tt && url) out.push({ id: f.id + ':' + url, title: tt, sum, url, src: so || f.name, sid: f.id, cat: f.cat, ts: ts || Date.now(), img: im ? dec(im[1]) : undefined });
  }
  return out;
}

async function pull(f: typeof FEEDS[0]): Promise<{ ok: boolean; items: Item[]; err?: string }> {
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
    let r = await fetch(f.url, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, */*' }, signal: ctl.signal, redirect: 'follow' });
    if (r.status === 429) { await new Promise((z) => setTimeout(z, 1200)); r = await fetch(f.url, { headers: { 'user-agent': UA }, signal: ctl.signal, redirect: 'follow' }); }
    clearTimeout(to);
    if (!r.ok) return { ok: false, items: [], err: 'HTTP ' + r.status };
        const items = parseXml(await r.text(), f);
    return { ok: items.length > 0, items, err: items.length ? undefined : 'empty' };
  } catch (e) { return { ok: false, items: [], err: String((e as Error).message || e).slice(0, 60) }; }
}

async function calendar() {
  const out: any[] = [];
  for (const u of CAL_URLS) {
    try { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) continue; const j = await r.json(); if (Array.isArray(j)) for (const e of j) { const ts = Date.parse(e.date); if (ts) out.push({ ts, cur: e.country, title: e.title, imp: String(e.impact || '').toLowerCase(), fc: e.forecast || '', pv: e.previous || '', ac: e.actual || '' }); } } catch (_) { /* ignore */ }
  }
  return out.sort((a, b) => a.ts - b.ts);
}

let CACHE: { at: number; body: string } | null = null;
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const now = Date.now();
  const force = new URL(req.url).searchParams.get('force') === '1';
  if (CACHE && now - CACHE.at < 240000 && !force) return new Response(CACHE.body, { headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'public, max-age=120', 'x-cache': 'hit' } });
  const [res, cal] = await Promise.all([Promise.all(FEEDS.map(pull)), calendar()]);
  const seen = new Set<string>(); const items: Item[] = []; const status: Record<string, string> = {};
  FEEDS.forEach((f, i) => { status[f.id] = res[i].ok ? 'ok' : (res[i].err || 'fail'); });
  for (const r of res) for (const it of r.items) { const k = it.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').slice(0, 90); if (seen.has(k)) continue; seen.add(k); items.push(it); }
  items.sort((a, b) => b.ts - a.ts);
  const body = JSON.stringify({ at: now, feeds: FEEDS.map((f) => ({ id: f.id, name: f.name, cat: f.cat })), status, items: items.slice(0, 700), cal });
  if (items.length) CACHE = { at: now, body };
  return new Response(body, { headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'public, max-age=120', 'x-cache': 'miss' } });
});
