// tos-social: public, keyless aggregator of public statements/posts by named people.
// Sources per person (only fixed hosts, all inputs validated => no SSRF):
//  - Google News RSS (statements/quotes coverage)      -> kind "news"
//  - Bluesky public API   (b:handle)                    -> kind "bsky"
//  - Mastodon RSS         (m:user@host, host allow-list)-> kind "masto"
//  - YouTube channel RSS  (y:UCxxxxxxxx)                -> kind "yt"
//  - Telegram public page (t:channel) incl. view counts -> kind "tg"
//  - Truth Social mirror  (truth)                       -> kind "truth"
// X/Twitter has no free timeline source (Nitter dead, API paid) => not fetched here.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' };
const MASTO_HOSTS = ['mastodon.social', 'mastodon.online', 'mstdn.social', 'fosstodon.org', 'techhub.social', 'infosec.exchange'];
const cache = new Map<string, { t: number; v: any[] }>();
const TTL = 150000;

async function get(url: string, ms = 8000): Promise<string> {
  const c = new AbortController(); const to = setTimeout(() => c.abort(), ms);
  try {
    let r = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, signal: c.signal });
    if (r.status === 429) { await new Promise(s => setTimeout(s, 700)); r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal }); }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(to); }
}
const dec = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (s: string) => dec(dec(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (b: string, t: string) => { const m = b.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>', 'i')); return m ? m[1] : ''; };
function items(xml: string, n = 20) {
  const out: any[] = []; const re = /<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi; let m;
  while ((m = re.exec(xml)) && out.length < n) {
    const b = m[0];
    const lk = tag(b, 'link') || (b.match(/<link[^>]+href="([^"]+)"/i) || [])[1] || '';
    out.push({
      title: strip(tag(b, 'title')), link: dec(lk).trim(),
      desc: strip(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content')),
      date: tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated'),
      src: strip(tag(b, 'source')),
    });
  }
  return out;
}
const ts = (d: string) => { const t = Date.parse(d); return isNaN(t) ? 0 : t; };

async function news(p: any) {
  const q = encodeURIComponent('"' + p.name + '" when:2d');
  const xml = await get(`https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`);
  const last = p.name.split(' ').slice(-1)[0].toLowerCase();
  return items(xml, 30).filter(i => i.title.toLowerCase().includes(last)).slice(0, 8).map(i => {
    const src = i.src || (i.title.match(/ - ([^-]+)$/) || [])[1] || 'News';
    return { kind: 'news', text: i.title.replace(/ - [^-]+$/, ''), url: i.link, ts: ts(i.date), by: src.trim() };
  });
}
async function bsky(p: any, h: string) {
  const j = JSON.parse(await get(`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${h}&limit=12&filter=posts_no_replies`));
  return (j.feed || []).filter((f: any) => !f.reason).map((f: any) => {
    const pt = f.post, id = (pt.uri || '').split('/').pop();
    return { kind: 'bsky', text: pt.record?.text || '', url: `https://bsky.app/profile/${h}/post/${id}`, ts: ts(pt.record?.createdAt || pt.indexedAt), by: 'Bluesky',
      likes: pt.likeCount || 0, reposts: pt.repostCount || 0, replies: pt.replyCount || 0 };
  });
}
async function masto(p: any, h: string) {
  const [u, host] = h.split('@');
  const xml = await get(`https://${host}/@${u}.rss`);
  return items(xml, 12).map(i => ({ kind: 'masto', text: i.desc || i.title, url: i.link, ts: ts(i.date), by: 'Mastodon' }));
}
async function yt(p: any, id: string) {
  const xml = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
  return items(xml, 6).map(i => ({ kind: 'yt', text: i.title, url: i.link, ts: ts(i.date), by: 'YouTube' }));
}
async function tg(p: any, ch: string) {
  const html = await get(`https://t.me/s/${ch}`);
  const out: any[] = []; const parts = html.split('tgme_widget_message_wrap').slice(1);
  for (const b of parts) {
    const tx = (b.match(/tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/) || [])[1]; if (!tx) continue;
    const post = (b.match(/data-post="([^"]+)"/) || [])[1];
    const dt = (b.match(/<time[^>]+datetime="([^"]+)"/) || [])[1] || '';
    const vw = (b.match(/tgme_widget_message_views">([^<]+)</) || [])[1] || '';
    const mult = /K/i.test(vw) ? 1e3 : /M/i.test(vw) ? 1e6 : 1;
    out.push({ kind: 'tg', text: strip(tx), url: post ? 'https://t.me/' + post : `https://t.me/${ch}`, ts: ts(dt), by: 'Telegram', views: Math.round(parseFloat(vw) * mult) || 0 });
  }
  return out.slice(-10);
}
async function truth() {
  const xml = await get('https://trumpstruth.org/feed');
  return items(xml, 12).map(i => ({ kind: 'truth', text: i.desc || i.title, url: i.link, ts: ts(i.date), by: 'Truth Social' })).filter(i => i.text && i.text.length > 3);
}

async function one(p: any) {
  const key = p.id + '|' + p.x.join('+');
  const c = cache.get(key); if (c && Date.now() - c.t < TTL) return { id: p.id, ok: true, posts: c.v, cached: true };
  const jobs: Promise<any[]>[] = [news(p)];
  for (const x of p.x) {
    if (x.startsWith('b:')) jobs.push(bsky(p, x.slice(2)));
    else if (x.startsWith('m:')) jobs.push(masto(p, x.slice(2)));
    else if (x.startsWith('y:')) jobs.push(yt(p, x.slice(2)));
    else if (x.startsWith('t:')) jobs.push(tg(p, x.slice(2)));
    else if (x === 'truth') jobs.push(truth());
  }
  const rs = await Promise.allSettled(jobs);
  const posts: any[] = []; const errs: string[] = [];
  rs.forEach(r => r.status === 'fulfilled' ? posts.push(...r.value) : errs.push(String(r.reason).slice(0, 60)));
  const now = Date.now();
  const good = posts.filter(x => x.ts && x.ts <= now + 3600e3 && x.text).sort((a, b) => b.ts - a.ts).slice(0, 25);
  cache.set(key, { t: now, v: good });
  return { id: p.id, ok: good.length > 0, posts: good, errs };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const u = new URL(req.url);
  const raw = (u.searchParams.get('p') || '').split(',').filter(Boolean).slice(0, 40);
  const people: any[] = [];
  for (const e of raw) {
    const [id, name, ex = ''] = e.split('!');
    if (!/^[a-z0-9_-]{1,30}$/i.test(id || '')) continue;
    if (!/^[\p{L}0-9 .'’\-]{2,40}$/u.test(name || '')) continue;
    const x: string[] = [];
    for (const s of ex.split('+').filter(Boolean)) {
      if (/^b:[a-z0-9.-]{3,60}$/i.test(s)) x.push(s);
      else if (/^m:[a-z0-9_]{1,30}@[a-z0-9.-]{3,40}$/i.test(s) && MASTO_HOSTS.includes(s.split('@')[1].toLowerCase())) x.push(s);
      else if (/^y:UC[A-Za-z0-9_-]{22}$/.test(s)) x.push(s);
      else if (/^t:[A-Za-z0-9_]{4,32}$/.test(s)) x.push(s);
      else if (s === 'truth') x.push(s);
    }
    people.push({ id, name, x });
  }
  const res = await Promise.all(people.map(p => one(p).catch(e => ({ id: p.id, ok: false, posts: [], errs: [String(e).slice(0, 60)] }))));
  return new Response(JSON.stringify({ t: Date.now(), results: res }), { headers: CORS });
});
