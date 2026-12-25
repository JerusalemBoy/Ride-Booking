import type { RequestHandler } from 'express';

/** The page behind a shared trip link. It works in any browser, without the app. */
const SCRIPT = `
const text = { searching: 'Finding a new driver', driver_approaching: 'Driver on the way to the pickup', driver_assigned: 'Driver on the way to the pickup', driver_arrived: 'Driver at the pickup point',
  otp_verified: 'About to start', ride_started: 'On the way', in_progress: 'On the way', completed: 'Arrived', payment_pending: 'Arrived', payment_completed: 'Arrived', cancelled: 'Cancelled', disputed: 'Arrived', refunded: 'Arrived' };
const put = (id, value) => { document.getElementById(id).textContent = value; };
async function load() {
  try {
    const r = await fetch('/v1/shared-trips/' + location.pathname.split('/').pop());
    if (r.status === 404) { put('status', 'This link has ended'); put('who', 'Trip links stop working an hour after the trip.'); document.getElementById('body').hidden = true; clearInterval(timer); return; }
    if (!r.ok) throw new Error();
    const t = (await r.json()).data;
    put('status', text[t.status] || t.status);
    put('who', t.passenger_first_name + ' is sharing this trip with you.');
    put('from', t.pickup_address); put('to', t.dropoff_address);
    const d = t.driver;
    put('driver', d ? d.first_name + ', ' + d.vehicle.colour + ' ' + d.vehicle.make + ' ' + d.vehicle.model : 'Not assigned yet');
    put('plate', d ? d.vehicle.registration_no : '');
    const link = document.getElementById('map');
    link.hidden = !(d && d.location);
    if (d && d.location) link.href = 'https://www.openstreetmap.org/?mlat=' + d.location.lat + '&mlon=' + d.location.lng + '#map=16/' + d.location.lat + '/' + d.location.lng;
    document.getElementById('demo').hidden = !t.simulated;
    put('time', 'Updated ' + new Date().toLocaleTimeString());
    document.getElementById('body').hidden = false;
  } catch { put('time', 'No connection. Trying again.'); }
}
const timer = setInterval(load, 10000); load();`;
const STYLE = `:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;margin:0;background:light-dark(#f2f6f6,#0b1b1f);color:light-dark(#10262b,#e8f1f1)}main{max-width:26rem;margin:0 auto;padding:2rem 1.25rem}
h1{font-size:1.75rem;line-height:1.2;margin:.25rem 0}dl{margin:1.5rem 0}dt{font-size:.875rem;opacity:.75}dd{margin:0 0 1rem;font-weight:600}.b{font-weight:700;color:light-dark(#0b5563,#6fd0dc)}a{display:block;text-align:center;padding:.875rem;border-radius:.75rem;background:#0b5563;color:#fff;text-decoration:none;font-weight:600}a[hidden]{display:none}.d{background:#ffb02e;color:#10262b;padding:.5rem .75rem;border-radius:.5rem}#plate{letter-spacing:.06em}`;

export const sharePage: RequestHandler = (_req, res) => {
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'");
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (_req.params.token === 'app.js') { res.type('js').send(SCRIPT); return; }
  res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shared trip | Navuka</title><style>${STYLE}</style></head><body><main>
<p class="b">Navuka</p><p class="d" id="demo" hidden>Demonstration trip. The driver and position are simulated.</p><h1 id="status" aria-live="polite">Loading the trip</h1><p id="who"></p>
<div id="body" hidden><dl><dt>From</dt><dd id="from"></dd><dt>To</dt><dd id="to"></dd><dt>Driver</dt><dd><span id="driver"></span><br><span id="plate"></span></dd></dl><a id="map" rel="noreferrer" hidden>See the driver on a map</a></div><p id="time"></p>
<script src="/t/app.js"></script></main></body></html>`);
};
