import { createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { COOKIE, MAX_AGE, createToken } from './_lib/session.js';

const MAX_ERRORI = 5, FINESTRA_MS = 15 * 60 * 1000;
const errori = new Map();                              // ip -> { n, t }  (limite "best effort": vale per singola istanza)

const sha = (s) => createHash('sha256').update(String(s)).digest();
const uguali = (a, b) => timingSafeEqual(sha(a), sha(b));

// formato: scrypt:N:r:p:salt(base64):hash(base64)   — si genera con tools/genera-hash.js
function passwordOk(password, stored) {
  try {
    const [alg, N, r, p, salt, hash] = String(stored).split(':');
    if (alg !== 'scrypt') return false;
    const atteso = Buffer.from(hash, 'base64');
    const calcolato = scryptSync(password, Buffer.from(salt, 'base64'), atteso.length, { N: +N, r: +r, p: +p, maxmem: 256 * +N * +r });
    return timingSafeEqual(calcolato, atteso);
  } catch { return false; }
}

const paginaSicura = (n) => (typeof n === 'string' && /^\/admin(\/[A-Za-z0-9._~\-/]*)?$/.test(n) && !n.includes('..') && !n.includes('//')) ? n : '/admin/';
const vai = (res, url) => { res.statusCode = 303; res.setHeader('Location', url); res.setHeader('Cache-Control', 'no-store'); res.end(); };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).send('Metodo non consentito'); }

  const secret = process.env.SESSION_SECRET, hash = process.env.ADMIN_PASSWORD_HASH, user = process.env.ADMIN_USER;
  if (!secret || secret.length < 32 || !hash || !user) return res.status(500).send('Accesso non configurato: imposta ADMIN_USER, ADMIN_PASSWORD_HASH e SESSION_SECRET.');

  const origin = req.headers.origin;                    // il modulo deve arrivare dal sito stesso
  if (origin) { try { if (new URL(origin).host !== req.headers.host) return res.status(403).send('Richiesta non valida'); } catch { return res.status(403).send('Richiesta non valida'); } }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'ip').split(',')[0].trim();
  const now = Date.now();
  let rec = errori.get(ip);
  if (!rec || now - rec.t > FINESTRA_MS) rec = { n: 0, t: now };
  if (rec.n >= MAX_ERRORI) return vai(res, '/admin/login.html?e=2');

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const u = String(body.user ?? '').slice(0, 100), pw = String(body.password ?? '').slice(0, 200);
  const next = paginaSicura(body.next);

  const okPw = passwordOk(pw, hash);                    // calcolato sempre, per non rivelare se l'utente esiste
  const okUser = uguali(u, user);
  if (!(okPw && okUser)) {
    rec.n++; errori.set(ip, rec);
    await pausa(700);
    return vai(res, '/admin/login.html?e=1');
  }
  errori.delete(ip);

  const token = await createToken({ user, secret, hash });
  const https = String(req.headers['x-forwarded-proto'] || '').split(',')[0] === 'https';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`);
  return vai(res, next);
}
