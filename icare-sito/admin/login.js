// Mostra l'eventuale errore e ricorda la pagina richiesta. I controlli veri sono sul server (api/login.js).
(function () {
  var q = new URLSearchParams(window.location.search);
  var msg = { '1': 'Nome utente o password non corretti.', '2': 'Troppi tentativi. Riprova tra 15 minuti.' }[q.get('e')];
  if (msg) { var e = document.getElementById('errore'); e.textContent = msg; e.className = 'err on'; }
  var n = q.get('next') || '';
  if (/^\/admin(\/[A-Za-z0-9._~\-\/]*)?$/.test(n) && n.indexOf('..') < 0 && n.indexOf('//') < 0) document.getElementById('next').value = n;

  // Mostra / nascondi la password mentre la scrivi
  var campo = document.getElementById('password'), tasto = document.getElementById('mostra');
  if (campo && tasto) {
    tasto.addEventListener('click', function () {
      var visibile = campo.type === 'password';
      campo.type = visibile ? 'text' : 'password';
      tasto.textContent = visibile ? 'Nascondi' : 'Mostra';
      tasto.setAttribute('aria-pressed', String(visibile));
      campo.focus();
    });
  }
})();
