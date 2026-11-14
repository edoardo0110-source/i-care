// Sessione firmata (HMAC-SHA256) — usa solo Web Crypto, quindi funziona sia nel middleware che nelle funzioni.
const enc = new TextEncoder();
const dec = new TextDecoder();

export const COOKIE = 'icare_admin';
export const MAX_AGE = 8 * 60 * 60;                    // la sessione dura 8 ore

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hmacKey = (secret) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
// impronta della password: se la password cambia, tutte le sessioni esistenti smettono di valere
const impronta = async (hash) => b64u(await crypto.subtle.digest('SHA-256', enc.encode(hash))).slice(0, 12);

export async function createToken({ user, secret, hash, now = Date.now() }) {
  const payload = b64u(enc.encode(JSON.stringify({ u: user, e: now + MAX_AGE * 1000, f: await impronta(hash) })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return payload + '.' + b64u(sig);
}

export async function verifyToken(token, { secret, hash, user, now = Date.now() }) {
  if (!token || !secret || secret.length < 32 || !hash || !user) return false;   // senza configurazione: tutto negato
  const parts = String(token).split('.');
  if (parts.length !== 2) return false;
  try {
    const valido = await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64u(parts[1]), enc.encode(parts[0]));
    if (!valido) return false;
    const p = JSON.parse(dec.decode(unb64u(parts[0])));
    return p.e > now && p.u === user && p.f === (await impronta(hash));
  } catch { return false; }
}

export function getCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

/* ---------- quali percorsi sono protetti ----------
   Il percorso viene normalizzato (decodifica, maiuscole, "//", "." e "..") prima del confronto,
   così le varianti "creative" non aggirano il controllo. Nel dubbio si nega. */
export const PUBBLICI = ['/admin/login.html', '/admin/login', '/admin/login.js'];

export function normalizza(pathname) {
  let p = String(pathname || '');
  for (let i = 0; i < 4; i++) {                     // anche codifiche doppie (%252e)
    if (!/%/.test(p)) break;
    p = decodeURIComponent(p);
  }
  if (/[%\0]/.test(p)) throw new Error('percorso sospetto');
  p = p.replace(/\\/g, '/').toLowerCase();
  const out = [];
  for (const seg of p.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') out.pop(); else out.push(seg);
  }
  return '/' + out.join('/');
}

export function isProtected(pathname) {
  let p;
  try { p = normalizza(pathname); } catch { return true; }
  if (PUBBLICI.includes(p)) return false;
  return /^\/admin(?![a-z0-9_-])/.test(p);                 // /admin, /admin/…, ma anche /admin;x, /admin.x ecc.
}
