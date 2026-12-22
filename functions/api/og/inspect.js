/**
 * Cloudflare Pages Function — POST /api/og/inspect
 * Safely fetches public webpage HTML metadata (title, description, canonical, og:*, twitter:*)
 * with strict SSRF protection, private-network blocking, rate limiting, and size caps.
 */

const rateBuckets = new Map();

function isPrivateOrBlockedHost(hostname) {
  const h = (hostname || '').toLowerCase().trim();
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '[::1]' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.localhost')
  ) {
    return true;
  }

  // Block raw IPv4 private / loopback / link-local / CGNAT ranges
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }

  // Block IPv6 literals
  if (h.includes(':')) return true;
  return false;
}

function checkRate(request) {
  const ip = request.headers.get('cf-connecting-ip') || 'anon';
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || { count: 0, resetAt: now + 60000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60000;
  }
  bucket.count++;
  rateBuckets.set(ip, bucket);
  return bucket.count <= 20;
}

function decodeEntities(str) {
  return (str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractMeta(html, baseUrl) {
  const getAttr = (tag, attr) => {
    const re = new RegExp(`${attr}\\s*=\\s*["']([^"']*)["']`, 'i');
    const m = tag.match(re);
    return m ? decodeEntities(m[1]) : '';
  };

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ')) : '';

  const metaTags = html.match(/<meta\s+[^>]*>/gi) || [];
  const meta = {};
  for (const tag of metaTags) {
    const key = (getAttr(tag, 'property') || getAttr(tag, 'name')).toLowerCase();
    const content = getAttr(tag, 'content');
    if (key && content && !meta[key]) {
      meta[key] = content;
    }
  }

  let canonical = '';
  const linkTags = html.match(/<link\s+[^>]*>/gi) || [];
  for (const tag of linkTags) {
    if (/rel\s*=\s*["']canonical["']/i.test(tag)) {
      canonical = getAttr(tag, 'href');
      break;
    }
  }

  const resolveUrl = (u) => {
    if (!u) return '';
    try {
      return new URL(u, baseUrl).toString();
    } catch {
      return u;
    }
  };

  return {
    title: meta['og:title'] || meta['twitter:title'] || pageTitle,
    pageTitle,
    description: meta['og:description'] || meta['twitter:description'] || meta['description'] || '',
    image: resolveUrl(meta['og:image'] || meta['twitter:image'] || ''),
    siteName: meta['og:site_name'] || new URL(baseUrl).hostname,
    canonical: resolveUrl(canonical),
    twitterCard: meta['twitter:card'] || 'summary_large_image',
    ogType: meta['og:type'] || 'website'
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export async function onRequestPost({ request }) {
  if (!checkRate(request)) {
    return json({ ok: false, message: 'Rate limit exceeded. Please wait a minute and try again.' }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, message: 'Invalid JSON request.' }, 400);
  }

  let parsed;
  try {
    const raw = String(body?.url || '').trim();
    if (!raw) return json({ ok: false, message: 'Please enter a valid URL.' }, 400);
    parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return json({ ok: false, message: 'Invalid URL format.' }, 400);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return json({ ok: false, message: 'Only HTTP and HTTPS URLs are supported.' }, 400);
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return json({ ok: false, message: 'Localhost and private network addresses are blocked for security.' }, 403);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'PostNexaOGInspector/1.0 (+https://postnexa.world/tools/open-graph-preview/)',
        Accept: 'text/html,application/xhtml+xml'
      }
    });

    if (!res.ok) {
      return json({
        ok: false,
        status: res.status,
        message: `Target site returned HTTP ${res.status}. Some sites block automated crawlers or require login.`
      }, 422);
    }

    const finalHost = new URL(res.url).hostname;
    if (isPrivateOrBlockedHost(finalHost)) {
      return json({ ok: false, message: 'Redirect to a restricted network address was blocked.' }, 403);
    }

    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) {
      return json({ ok: false, message: 'Target URL did not return an HTML webpage.' }, 422);
    }

    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    const MAX_BYTES = 512 * 1024;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
      if (total >= MAX_BYTES) {
        await reader.cancel();
        break;
      }
    }

    const decoder = new TextDecoder('utf-8', { fatal: false });
    const html = decoder.decode(Buffer.concat ? Buffer.concat(chunks) : mergeUint8(chunks));
    const meta = extractMeta(html, res.url);

    return json({ ok: true, finalUrl: res.url, meta });
  } catch (err) {
    const msg = err.name === 'AbortError'
      ? 'Request timed out after 8 seconds.'
      : 'Could not reach target URL. The site may block external fetch requests.';
    return json({ ok: false, message: msg }, 502);
  } finally {
    clearTimeout(timer);
  }
}

function mergeUint8(arrays) {
  const total = arrays.reduce((sum, a) => sum + a.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.byteLength;
  }
  return out;
}
