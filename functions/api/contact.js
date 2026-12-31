// Five Oaks message form relay (Thea, 2026-12-31).
// The site posts here; we forward to FormSubmit server-side so Dale's address
// never appears in the public site. CONTACT_TO is a Pages secret env var.
const clip = (s, n) => String(s ?? '').slice(0, n);
export async function onRequestPost({ request, env }) {
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: 'bad request' }, 400); }
  if (d._gotcha) return json({ ok: true });
  const email = clip(d.email, 200).trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: 'bad email' }, 400);
  const body = {
    _subject: clip(d._subject, 150) || 'Message from the Five Oaks website',
    _template: 'table', _captcha: 'false', _replyto: email,
    name: clip(d.name, 200), email,
    'ZIP code': clip(d['ZIP code'], 10), 'Info calls': clip(d['Info calls'], 300),
    message: clip(d.message, 3000),
  };
  if (!env.CONTACT_TO) return json({ ok: false, error: 'not configured' }, 500);
  const r = await fetch('https://formsubmit.co/ajax/' + env.CONTACT_TO, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: 'https://fiveoaks.solutions', Referer: 'https://fiveoaks.solutions/call' },
    body: JSON.stringify(body),
  });
  const raw = await r.text(); let detail = ''; let ok = r.ok;
  try { const j = JSON.parse(raw); detail = j.message || ''; if (j.success === 'false' || j.success === false) ok = false; } catch { detail = 'status ' + r.status + ': ' + raw.slice(0, 160); }
  return json({ ok, detail }, ok ? 200 : 502);
}
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
