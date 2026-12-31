{
 const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

 // Calls that are over disappear by themselves.
 $$('[data-ends]').forEach(li => { li.hidden = new Date(li.dataset.ends) < new Date() });

 // The message form. FormSubmit emails each message to the address on Dale's account there.
 // Its address is set in build.py. Dale's email address must never appear on the site.
 const form = $('#hello');
 if (form) {
  const note = $('#note'), send = form.querySelector('button');
  if (!form.querySelector('[data-ends]:not([hidden])')) form.querySelector('fieldset').hidden = true;
  form.addEventListener('submit', async e => {
   e.preventDefault();
   const d = new FormData(form), calls = d.getAll('calls'), text = d.get('message').trim();
   if (!calls.length && !text) { note.textContent = 'Please pick a call or write a message.'; return }
   send.disabled = true; note.textContent = 'Sending...';
   try {
    const r = await fetch(form.dataset.to, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
     body: JSON.stringify({ _subject: calls.length ? `Info call: ${calls.join(' and ')}` : 'Message from the Five Oaks website',
      name: d.get('name'), email: d.get('email'), 'ZIP code': d.get('zip') || 'not given', 'Info calls': calls.join(', ') || 'none chosen', message: text || '(no message)' }) });
    if (!r.ok) throw new Error(r.status);
    form.reset();
    note.textContent = calls.length ? `Thank you, we've got you down for ${calls.join(' and ')}. If you haven't yet, add it to your calendar above.` : "Thank you, your message is on its way. We'll reply by email.";
   } catch { note.textContent = "Sorry, that didn't send. What you wrote is still here, so please try again in a minute." }
   send.disabled = false;
  });
 }

 // Preview only: all pages in one file, chosen by the part after #.
 const views = $$('[data-view]');
 if (views.length) {
  const go = () => {
   const v = views.find(x => x.dataset.view === location.hash.slice(1)) || views[0];
   views.forEach(x => x.hidden = x !== v); document.title = v.dataset.title; scrollTo(0, 0);
  };
  addEventListener('hashchange', go); go();
  $$('a[href$=".ics"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); a.textContent = 'Works on the real site' }));
 }

 // Eight lights that nudge each other's timing until they flash together.
 const ring = $('#ring');
 if (ring) {
  const N = 8, NS = 'http://www.w3.org/2000/svg', say = $('#say'), again = $('#again');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const add = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e };
  const glow = add('radialGradient', { id: 'g' }, add('defs', {}, ring));
  for (const [o, s] of [[0, .75], [.35, .28], [1, 0]]) add('stop', { offset: o, 'stop-color': '#f5a81c', 'stop-opacity': s }, glow);
  const lights = Array.from({ length: N }, (_, i) => {
   const a = i / N * 2 * Math.PI - Math.PI / 2, cx = 230 + 160 * Math.cos(a), cy = 230 + 160 * Math.sin(a);
   const halo = add('circle', { cx, cy, r: 68, fill: 'url(#g)' }, ring);
   add('circle', { cx, cy, r: 20, fill: '#0e2128', stroke: '#f6ecd8', 'stroke-width': 2 }, ring);
   return { halo, lit: add('circle', { cx, cy, r: 13, class: 'lit' }, ring), speed: 1 + (i % 2 ? 1 : -1) * .012 * (i + 1) / 2, phase: 0 };
  });
  let since = 0, done = false, last = 0;
  const scatter = () => { lights.forEach((l, i) => l.phase = (i * .382 + Math.random() * .12) % 1 * 2 * Math.PI); since = 0; done = false; say.textContent = 'Eight lights, each on its own time.' };
  const paint = () => { for (const l of lights) { const b = calm ? 1 : Math.pow((1 + Math.cos(l.phase)) / 2, 5); l.halo.style.opacity = b; l.lit.style.opacity = .16 + .84 * b } };
  const tick = t => {
   const dt = Math.min((t - last) / 1000, .05); last = t; since += dt;
   let x = 0, y = 0; for (const l of lights) { x += Math.cos(l.phase) / N; y += Math.sin(l.phase) / N }
   const r = Math.hypot(x, y), m = Math.atan2(y, x), pull = since < 2.5 ? 0 : .9;
   for (const l of lights) l.phase += dt * (l.speed * 4.2 + pull * Math.max(r, .12) * Math.sin(m - l.phase));
   if (!done && r > .985) { done = true; say.textContent = 'Now they flash together.' }
   paint(); requestAnimationFrame(tick);
  };
  scatter(); paint();
  if (calm) { again.hidden = true; say.textContent = 'All eight lights, in step.' }
  else { requestAnimationFrame(tick); again.addEventListener('click', scatter) }
 }
}
