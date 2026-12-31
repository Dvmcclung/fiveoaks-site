// Receives the message form at /api/hello and passes each message to Dale.
// Needs at least one of these on the Pages project:
//   secrets TELEGRAM_TOKEN and TELEGRAM_CHAT   sends it straight to Dale on Telegram
//   KV namespace MESSAGES                      keeps it in private storage for a year
// There is deliberately no way to read messages over the web.
const reply = (status, ok) => Response.json({ ok }, { status, headers: { 'Cache-Control': 'no-store' } });
const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

async function telegram(m, env) {
 // Plain text, with link previews off, so nothing a stranger writes is formatted or opened.
 const lines = ['New message from fiveoaks.solutions', `Name: ${m.name}`, `Email: ${m.email}`, `ZIP code: ${m.zip || 'not given'}`,
  `Info calls: ${m.calls.join(', ') || 'none chosen'}`, '', m.message || '(no message)'];
 const r = await fetch(`${env.TELEGRAM_API || 'https://api.telegram.org'}/bot${env.TELEGRAM_TOKEN}/sendMessage`, { method: 'POST',
  headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, text: lines.join('\n'), link_preview_options: { is_disabled: true } }) });
 if (!r.ok) throw new Error('Telegram answered ' + r.status);
}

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

 // At most 5 messages an hour from one internet address. Only a scrambled form of it is kept, for an hour.
 const now = new Date().toISOString();
 const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(now.slice(0, 13) + request.headers.get('CF-Connecting-IP')));
 const who = new URL('/limit/' + [...new Uint8Array(hash)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''), request.url).href;
 const seen = await caches.default.match(who), sent = seen ? +(await seen.text()) : 0;
 if (sent >= 5) return reply(429, false);

 const jobs = [];
 if (env.TELEGRAM_TOKEN && env.TELEGRAM_CHAT) jobs.push(telegram(m, env));
 if (env.MESSAGES) jobs.push(env.MESSAGES.put(`msg:${now}:${crypto.randomUUID().slice(0, 8)}`, JSON.stringify({ at: now, ...m }), { expirationTtl: 31536000 }));
 const done = await Promise.allSettled(jobs);
 done.filter(d => d.reason).forEach(d => console.error(d.reason.message));
 if (!done.some(d => d.status === 'fulfilled')) return reply(502, false);   // the visitor keeps their text and can try again

 await caches.default.put(who, new Response(String(sent + 1), { headers: { 'Cache-Control': 'max-age=3600' } })).catch(() => {});
 return reply(200, true);
}

export default {
 async fetch(request, env) {
  if (new URL(request.url).pathname !== '/api/hello') return env.ASSETS.fetch(request);
  try { return await hello(request, env) } catch (e) { console.error(e); return reply(500, false) }
 }
};
