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


/* ---------- profile stats (real sources only; anything unknown stays null) ---------- */
const pcache = new Map<string, { t: number; v: any }>();
const num = (x: any) => { const n = Number(x); return isFinite(n) && n >= 0 ? Math.round(n) : null; };
async function wdX(handle: string) {
  // Wikidata keeps dated follower snapshots for X accounts (qualifier P6552 = X user id). Often outdated, so the date is always returned.
  if (!/^[A-Za-z0-9_]{1,30}$/.test(handle)) return null;
  const q = `SELECT ?f ?d WHERE{?i wdt:P2002 "${handle}". ?i p:P8687 ?s. ?s ps:P8687 ?f. ?s pq:P6552 ?u. ?s pq:P585 ?d.} ORDER BY DESC(?d) LIMIT 1`;
  const j = JSON.parse(await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), 10000));
  const b = j.results?.bindings?.[0]; if (!b) return null;
  return { n: num(b.f.value), asOf: String(b.d.value).slice(0, 10), src: 'Wikidata snapshot of X' };
}
async function profile(p: any) {
  const key = p.id + '|' + p.x.join('+') + '|' + (p.h || ''); const c = pcache.get(key);
  if (c && Date.now() - c.t < 6 * 3600e3) return c.v;
  const out: any = { id: p.id, followers: null, following: null, bio: '', joined: '' };
  const jobs: Promise<void>[] = [];
  for (const x of p.x) {
    if (x.startsWith('b:')) jobs.push((async () => {
      const j = JSON.parse(await get('https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=' + x.slice(2)));
      if (num(j.followersCount) != null) out.bsky = { followers: num(j.followersCount), following: num(j.followsCount), posts: num(j.postsCount), handle: x.slice(2) };
      if (j.description) out.bio = out.bio || String(j.description).slice(0, 200);
      if (j.createdAt) out.joined = out.joined || String(j.createdAt).slice(0, 10);
    })());
    else if (x.startsWith('m:')) jobs.push((async () => {
      const [u, host] = x.slice(2).split('@');
      const j = JSON.parse(await get(`https://${host}/api/v1/accounts/lookup?acct=${u}`));
      out.masto = { followers: num(j.followers_count), following: num(j.following_count), handle: x.slice(2) };
      if (j.created_at) out.joined = out.joined || String(j.created_at).slice(0, 10);
    })());
    else if (x.startsWith('t:')) jobs.push((async () => {
      const html = await get('https://t.me/' + x.slice(2));
      const m = html.match(/tgme_page_extra">\s*([\d\s.,KkMm]+)\s*(?:subscribers|members)/i);
      if (m) { const raw = m[1].trim(); const mult = /k/i.test(raw) ? 1e3 : /m/i.test(raw) ? 1e6 : 1; const v = /[kKmM]/.test(raw) ? parseFloat(raw.replace(/[^\d.]/g, '')) * mult : parseInt(raw.replace(/\D/g, ''), 10); if (v) out.tg = { followers: Math.round(v), handle: x.slice(2) }; }
    })());
  }
  if (p.h) jobs.push((async () => { out.wd = await wdX(p.h); })());
  await Promise.allSettled(jobs);
  // best live number first (Bluesky / Mastodon / Telegram are live), else the dated X snapshot
  if (out.bsky) { out.followers = { n: out.bsky.followers, src: 'Bluesky (live)' }; out.following = { n: out.bsky.following, src: 'Bluesky (live)' }; }
  else if (out.masto && out.masto.followers != null) { out.followers = { n: out.masto.followers, src: 'Mastodon (live)' }; out.following = { n: out.masto.following, src: 'Mastodon (live)' }; }
  else if (out.tg) out.followers = { n: out.tg.followers, src: 'Telegram subscribers (live)' };
  if (out.wd && out.wd.n != null) out.xfollowers = { n: out.wd.n, asOf: out.wd.asOf, src: out.wd.src };
  pcache.set(key, { t: Date.now(), v: out });
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const u = new URL(req.url);
  if (u.searchParams.get('profile')) {
    const [id, name, ex = '', h = ''] = (u.searchParams.get('profile') || '').split('!');
    if (!/^[a-z0-9_-]{1,30}$/i.test(id || '')) return new Response(JSON.stringify({ error: 'bad id' }), { status: 400, headers: CORS });
    const x: string[] = [];
    for (const s of ex.split('+').filter(Boolean)) {
      if (/^b:[a-z0-9.-]{3,60}$/i.test(s)) x.push(s);
      else if (/^m:[a-z0-9_]{1,30}@[a-z0-9.-]{3,40}$/i.test(s) && MASTO_HOSTS.includes(s.split('@')[1].toLowerCase())) x.push(s);
      else if (/^t:[A-Za-z0-9_]{4,32}$/.test(s)) x.push(s);
    }
    try { return new Response(JSON.stringify(await profile({ id, name, x, h: /^[A-Za-z0-9_]{1,30}$/.test(h) ? h : '' })), { headers: CORS }); }
    catch (e) { return new Response(JSON.stringify({ id, followers: null, following: null, error: String(e).slice(0, 80) }), { headers: CORS }); }
  }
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
