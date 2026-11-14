import { COOKIE } from './_lib/session.js';

export default function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).send('Metodo non consentito'); }
  const https = String(req.headers['x-forwarded-proto'] || '').split(',')[0] === 'https';
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`);
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 303; res.setHeader('Location', '/admin/login.html'); res.end();
}
