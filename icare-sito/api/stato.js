// FILE DI DIAGNOSI TEMPORANEO: elimina api/stato.js appena hai risolto.
// Mostra solo se le variabili sono presenti e ben formate (mai i valori).
export default function handler(req, res) {
  const u = process.env.ADMIN_USER || '', h = process.env.ADMIN_PASSWORD_HASH || '', s = process.env.SESSION_SECRET || '';
  const parti = h.split(':');
  const b64 = (x) => /^[A-Za-z0-9+/]+=*$/.test(x || '');
  const formatoOk = parti.length === 6 && parti[0] === 'scrypt' && parti[1] === '16384' && parti[2] === '8' && parti[3] === '1' && b64(parti[4]) && b64(parti[5]);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).send(JSON.stringify({
    ambiente: process.env.VERCEL_ENV || 'locale',
    ADMIN_USER: { impostata: !!u, lunghezza: u.length, spazi_ai_bordi: u !== u.trim(), uguale_al_segnaposto: u === 'scegli-un-nome-utente' },
    ADMIN_PASSWORD_HASH: { impostata: !!h, lunghezza: h.length, lunghezza_attesa: 130, formato_valido: formatoOk, spazi_ai_bordi: h !== h.trim(), contiene_nome_variabile: h.includes('ADMIN_PASSWORD_HASH'), contiene_virgolette: /["']/.test(h) },
    SESSION_SECRET: { impostata: !!s, lunghezza: s.length, sufficiente: s.length >= 32, spazi_ai_bordi: s !== s.trim() },
    pronto_per_il_login: !!u && u === u.trim() && formatoOk && h === h.trim() && s.length >= 32 && u !== 'scegli-un-nome-utente',
  }, null, 2));
}
