# Sito Associazione I CARE — progetto completo (Vercel)

```
index.html, newsletter.html, privacy.html, cookie.html, codice-etico.html,
amministrazione.html, cinque-per-mille.html, grazie-contatto.html
css/  js/  images/                    stile, script (pages.js, EmailJS per i moduli), immagini
blog-eventi/                          blog, eventi, articoli (pagine pubbliche) + data/ (i contenuti in JSON)
admin/login.html, login.js            pagina di accesso (pubblica)
admin/index.html, admin.js            pannello per gestire blog ed eventi (PROTETTO)
api/login.js, logout.js, _lib/        accesso e sessione (funzioni Vercel)
middleware.js                         il "guardiano": blocca /admin a chi non è autenticato
tools/genera-hash.js                  crea la password cifrata
vercel.json, package.json
```

## 1) Attivare il login (obbligatorio prima di usare /admin)
1. Dalla cartella del progetto: `node tools/genera-hash.js "una-password-lunga-di-almeno-12-caratteri"`
2. Su Vercel → Project → Settings → Environment Variables aggiungi i tre valori stampati:
   `ADMIN_USER`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` (per Production, Preview e Development). Poi ripubblica (Redeploy).
3. Apri `https://tuosito/admin/` → vieni portato a `/admin/login.html`. La sessione dura 8 ore; «Esci» la chiude subito.
- **Cambiare password:** rigenera l'hash e aggiorna `ADMIN_PASSWORD_HASH`: tutte le sessioni aperte decadono.
- **Se le variabili mancano o sono sbagliate l'accesso resta chiuso per tutti** (non si apre mai per errore).
- La password non è scritta in nessun file del sito: solo l'hash, nelle variabili di Vercel.

## 2) Come è protetto /admin
- `middleware.js` gira sui server di Vercel **prima** di servire qualsiasi file: senza cookie di sessione valido
  `/admin/*` non viene mai restituito (nemmeno `admin.js`). Non basta nascondere un link o una pagina.
- Il cookie è firmato (HMAC-SHA256), HttpOnly, SameSite=Strict e Secure; non si può inventare né modificare.
- Il percorso richiesto viene normalizzato (maiuscole, `//`, `..`, `%2e`, `%61dmin`, doppia codifica…) prima del controllo.
- La password è verificata sul server con scrypt; confronti a tempo costante; pausa dopo ogni errore;
  blocco di 15 minuti dopo 5 errori dallo stesso IP; il login accetta solo richieste dal sito stesso;
  il reindirizzamento dopo il login è limitato a `/admin/…`.
- Intestazioni di sicurezza su `/admin` (no cache, no indicizzazione, no iframe, CSP restrittiva).
- Ho verificato tutto questo con 73 controlli automatici (percorsi "creativi", cookie falsi/scaduti/manomessi,
  intestazioni contraffatte, password sbagliate, redirect malevoli, configurazione mancante). Non ho potuto provarlo su un
  deploy Vercel reale: dopo la pubblicazione ripeti a mano due prove — apri `/admin/` in una finestra anonima
  (deve portarti al login) e `/admin/admin.js` (deve rispondere «Non autorizzato»).

## 3) Limiti da conoscere
- Il blocco dopo 5 errori è «best effort» (è in memoria e vale per istanza): la vera difesa è una password lunga e casuale.
  In più puoi attivare le regole di rate limiting del Firewall di Vercel su `/api/login`.
- In locale (XAMPP, `npx serve`) non esistono middleware né funzioni: `/admin/` si apre senza password. Per provare il login in
  locale usa `vercel dev` con le tre variabili in `.env.local` (vedi `.env.example`).
- I contenuti del blog (`blog-eventi/data/*.json`) sono pubblici perché sono il sito stesso: il login protegge il pannello,
  non quei file. Il pannello salva sul tuo computer; per pubblicare serve comunque un deploy (push su GitHub o `vercel --prod`).

## 4) Pubblicare
Carica la cartella su GitHub e collegala a Vercel (framework «Other», nessun comando di build), oppure `vercel --prod`.

## 5) Moduli Contatti e Newsletter (EmailJS → info@associazioneicare.com)
Compila `js/email-config.js` con Public Key, Service ID e Template ID. Modello EmailJS: To `info@associazioneicare.com`,
Reply To `{{email}}`, Subject `{{subject}}`, corpo `<div style="white-space:pre-wrap">{{message}}</div>`.
In EmailJS → Security consenti il dominio del sito (e `localhost` per i test).

## 6) Gestire blog ed eventi
Dal pannello (`/admin/`): con Chrome/Edge «Collega la cartella del sito» e «Salva nella cartella del sito»; con altri browser
scarica i due JSON e sostituiscili in `blog-eventi/data/`. Testo: riga vuota = paragrafo, `## Titolo`, `**grassetto**`, `[testo](indirizzo)`.
