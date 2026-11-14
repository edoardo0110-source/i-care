// Uso:  node tools/genera-hash.js "la-tua-password-di-almeno-12-caratteri"
// Stampa i valori da inserire nelle variabili d'ambiente di Vercel. La password non viene salvata da nessuna parte.
import { randomBytes, scryptSync } from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error('Uso: node tools/genera-hash.js "password-di-almeno-12-caratteri"');
  process.exit(1);
}
const N = 16384, r = 8, p = 1, salt = randomBytes(16);
const hash = scryptSync(password, salt, 64, { N, r, p });
console.log('\nImposta queste variabili in Vercel → Settings → Environment Variables:\n');
console.log('ADMIN_USER=scegli-un-nome-utente');
console.log('ADMIN_PASSWORD_HASH=' + ['scrypt', N, r, p, salt.toString('base64'), hash.toString('base64')].join(':'));
console.log('SESSION_SECRET=' + randomBytes(32).toString('hex') + '\n');
