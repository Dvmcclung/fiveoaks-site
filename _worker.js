// Receives the message form at /api/hello and stores each message in private Cloudflare storage.
// Needs a KV namespace bound to this Pages project as MESSAGES. There is deliberately no way to read messages over the web.
const reply = (status, ok) => Response.json({ ok }, { status, headers: { 'Cache-Control': 'no-store' } });
const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

async function hello(request, env) {
 if (request.method !== 'POST') return reply(405, false);
 if (request.headers.get('Origin') !== new URL(request.url).origin) return reply(403, false);
 const raw = await request.text();
 if (raw.length > 8000) return reply(413, false);
 let d; try { d = JSON.parse(raw) } catch { return reply(400, false) }
 if (!d || typeof d !== 'object') return reply(400, false);
 if (d.website) return reply(200, true);   // only bots fill in the hidden field

 const m = { name: text(d.name, 100), email: text(d.email, 200), zip: text(d.zip, 5), message: text(d.message, 3000),
  calls: Array.isArray(d.calls) ? d.calls.slice(0, 5).map(c => text(c, 40)).filter(Boolean) : [] };
 if (!m.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email) || (m.zip && !/^\d{5}$/.test(m.zip)) || (!m.message && !m.calls.length)) return reply(400, false);

 // At most 5 messages an hour from one address. Only a scrambled form of it is kept, for an hour.
 const now = new Date().toISOString();
 const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(now.slice(0, 13) + request.headers.get('CF-Connecting-IP')));
 const who = 'limit:' + [...new Uint8Array(hash)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
 const sent = +(await env.MESSAGES.get(who)) || 0;
 if (sent >= 5) return reply(429, false);

 await env.MESSAGES.put(`msg:${now}:${crypto.randomUUID().slice(0, 8)}`, JSON.stringify({ at: now, ...m }), { expirationTtl: 31536000 });
 await env.MESSAGES.put(who, String(sent + 1), { expirationTtl: 3600 }).catch(() => {});
 return reply(200, true);
}

export default {
 async fetch(request, env) {
  if (new URL(request.url).pathname !== '/api/hello') return env.ASSETS.fetch(request);
  try { return await hello(request, env) } catch (e) { console.error(e); return reply(500, false) }
 }
};
