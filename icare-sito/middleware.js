// Protegge /admin lato server (prima della cache e dei file statici): senza sessione valida non viene mai servito nulla.
import { next } from '@vercel/functions';
import { COOKIE, getCookie, isProtected, verifyToken } from './api/_lib/session.js';

export const config = { matcher: '/(.*)' };            // controlla ogni richiesta e decide dopo aver normalizzato il percorso

const NO_STORE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export default async function middleware(request) {
  const url = new URL(request.url);
  if (!isProtected(url.pathname)) return next();

  const ok = await verifyToken(getCookie(request.headers.get('cookie'), COOKIE), {
    secret: process.env.SESSION_SECRET,
    hash: process.env.ADMIN_PASSWORD_HASH,
    user: process.env.ADMIN_USER,
  });
  if (ok) return next();

  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Non autorizzato', { status: 401, headers: NO_STORE });
  if (/\.(js|json|css|map|png|jpe?g|svg)$/i.test(url.pathname)) return new Response('Non autorizzato', { status: 401, headers: NO_STORE });

  const login = new URL('/admin/login.html', url);
  login.searchParams.set('next', '/admin/');
  return new Response(null, { status: 302, headers: { ...NO_STORE, Location: login.toString() } });
}
