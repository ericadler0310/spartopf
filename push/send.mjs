// Schickt die täglichen Push-Erinnerungen von Spartopf.
// Läuft per GitHub Actions (siehe .github/workflows/push.yml).
import webpush from 'web-push';
import fs from 'node:fs';

const cfg = JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url)));
const subs = JSON.parse(fs.readFileSync(new URL('./subs.json', import.meta.url)));
const PUB = 'BOcIz3JLa2tGKUjTPAlYMk2KOHazIfVVPccC-rpG9UeqKGNtq7MLveKLW5ZFuXJoFtMg-cR0kL_n09al8twi1VY';
const PRIV = process.env.VAPID_PRIVATE;
if (!PRIV) { console.log('Secret VAPID_PRIVATE fehlt'); process.exit(1); }
webpush.setVapidDetails('https://ericadler0310.github.io/spartopf/', PUB, PRIV);

const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: cfg.zeitzone, hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
  .formatToParts(new Date()).map(p => [p.type, p.value]));
const nowMin = (+parts.hour) * 60 + (+parts.minute);
const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const due = t => nowMin >= toMin(t) && nowMin < toMin(t) + 55;

const force = process.env.ART || '';
const doy = Math.floor(Date.now() / 864e5);
const pick = t => Array.isArray(t) ? t[doy % t.length] : t;
const msgs = [];
if (force === 'test') msgs.push({ title: 'Spartopf', body: 'Test: Push-Nachrichten funktionieren!', tag: 'test', url: './#training' });
if (force === 'morgen' || (!force && due(cfg.morgen.zeit))) msgs.push({ title: cfg.morgen.titel, body: cfg.morgen.text, tag: 'morgen', url: './#training' });
if (force === 'training' || (!force && due(cfg.training.zeit) && cfg.training.tage.includes(wd))) msgs.push({ title: cfg.training.titel, body: pick(cfg.training.text), tag: 'training', url: './#training' });

console.log(`Lokal ${parts.weekday} ${parts.hour}:${parts.minute}, ${msgs.length} Nachricht(en), ${subs.length} Gerät(e)`);
let fail = 0;
for (const m of msgs) for (const s of subs) {
  try { await webpush.sendNotification(s, JSON.stringify(m), { TTL: 3600, urgency: 'high' }); console.log('gesendet:', m.tag); }
  catch (e) { fail++; console.log('Fehler', e.statusCode, e.body); }
}
if (fail && fail === msgs.length * subs.length) process.exit(1);
