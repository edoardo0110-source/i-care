/* invia-email.js — invio email dal sito a un unico destinatario (info@associazioneicare.com)
   usando EmailJS, che spedisce tramite il server SMTP configurato nel tuo account EmailJS.
   Collega da solo i moduli di contatto e newsletter (riconosciuti da action="invio-contatti.php" /
   "invio-newsletter.php"), quindi l'HTML dei moduli non va modificato. */
(function () {
  'use strict';

  var CFG = window.EMAIL_CONFIG || {};
  var PAUSA_MS = 60 * 1000;          // pausa minima tra due invii dallo stesso browser
  var COMPILAZIONE_MIN_MS = 2000;    // i bot compilano e inviano in meno di 2 secondi
  var caricata = Date.now();

  /* ---------- utilità ---------- */
  function riga(s, max) { return String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').replace(/<[^>]*>/g, '').trim().slice(0, max || 200); }
  function testo(s, max) { return String(s == null ? '' : s).replace(/\r/g, '').replace(/<[^>]*>/g, '').trim().slice(0, max || 5000); }
  function emailOk(e) { return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }
  function ultimoInvio() { try { return Number(localStorage.getItem('icare_mail_last')) || 0; } catch (e) { return 0; } }
  function segnaInvio() { try { localStorage.setItem('icare_mail_last', String(Date.now())); } catch (e) {} }

  /* ---------- invio: params = { subject, nome, email, message } ---------- */
  function send(p) {
    if (typeof emailjs === 'undefined') return Promise.reject(new Error('Libreria EmailJS non caricata: controlla la connessione.'));
    if (!CFG.publicKey || /INSERISCI/.test(CFG.publicKey + CFG.serviceId + CFG.templateId)) {
      return Promise.reject(new Error('EmailJS non configurato in js/email-config.js'));
    }
    return emailjs.send(CFG.serviceId, CFG.templateId, {
      subject: riga(p.subject, 150),
      nome: riga(p.nome, 120),
      email: riga(p.email, 254),       // usato dal modello come «Rispondi a»
      message: testo(p.message)
    }, { publicKey: CFG.publicKey }).catch(function (err) {
      throw new Error((err && (err.text || err.message)) || 'Invio non riuscito');
    });
  }

  /* ---------- moduli del sito ---------- */
  function collega(form) {
    var azione = form.getAttribute('action') || '';
    var tipo = /invio-newsletter/.test(azione) ? 'newsletter' : 'contatti';

    var stato = document.createElement('p');
    stato.setAttribute('role', 'status');
    stato.setAttribute('aria-live', 'polite');
    stato.style.cssText = 'margin-top:1rem;font-size:15px;';
    form.appendChild(stato);

    var trappola = document.createElement('input');          // campo invisibile anti-bot
    trappola.type = 'text'; trappola.name = 'website'; trappola.tabIndex = -1; trappola.autocomplete = 'off';
    trappola.setAttribute('aria-hidden', 'true');
    trappola.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0;';
    form.appendChild(trappola);

    function messaggio(t, errore) { stato.textContent = t; stato.style.color = errore ? '#9B1F24' : '#1D6F3A'; }
    function vai() { window.IcareMail.goTo(form.getAttribute('data-thanks') || 'grazie-contatto.html'); }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var btn = form.querySelector('[type="submit"]');
      var d = new FormData(form);

      if (trappola.value || Date.now() - caricata < COMPILAZIONE_MIN_MS) return vai();   // bot: finge di aver inviato

      var nome = riga(d.get('nome'), 120);
      var email = riga(d.get('email'), 254).toLowerCase();
      var oggetto = riga(d.get('oggetto'), 150) || 'Contatto dal sito';
      var testoMsg = testo(d.get('messaggio'));

      if (!nome) return messaggio('Inserisci il tuo nome.', true);
      if (!emailOk(email)) return messaggio('Indirizzo e-mail non valido.', true);
      if (tipo === 'contatti' && !testoMsg) return messaggio('Scrivi il tuo messaggio.', true);

      var attesa = PAUSA_MS - (Date.now() - ultimoInvio());
      if (attesa > 0) return messaggio('Hai appena inviato un messaggio. Riprova tra ' + Math.ceil(attesa / 1000) + ' secondi.', true);

      var oggettoMail, corpo;
      if (tipo === 'newsletter') {
        oggettoMail = 'Nuova iscrizione newsletter - I CARE';
        corpo = 'Hai ricevuto una nuova iscrizione alla newsletter:\n\nNome: ' + nome + '\nEmail: ' + email + '\n';
      } else {
        oggettoMail = 'Nuovo messaggio da associazioneicare.com: ' + oggetto;
        corpo = 'Hai ricevuto un nuovo messaggio dal sito di icare:\n\nMittente: ' + nome + '\nEmail: ' + email +
                '\nOggetto: ' + oggetto + '\n\nMessaggio:\n' + testoMsg + '\n';
      }

      if (btn) btn.disabled = true;
      messaggio('Invio in corso…', false);
      send({ subject: oggettoMail, nome: nome, email: email, message: corpo }).then(function () {
        segnaInvio();
        messaggio('Messaggio inviato. Grazie!', false);
        vai();
      }).catch(function (err) {
        if (window.console) console.error('[invio email]', err);
        messaggio('Non è stato possibile inviare il messaggio. Riprova più tardi o scrivi a ' + (CFG.supportEmail || 'info@associazioneicare.com') + '.', true);
        if (btn) btn.disabled = false;
      });
    });
  }

  function avvia() {
    var forms = document.querySelectorAll('form[action$="invio-contatti.php"], form[action$="invio-newsletter.php"], form[data-smtp]');
    Array.prototype.forEach.call(forms, collega);
  }

  window.IcareMail = {
    send: send,
    collega: collega,
    goTo: function (url) { window.location.assign(url); }   // sostituibile nei test
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
})();
