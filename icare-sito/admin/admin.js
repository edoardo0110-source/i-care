/* admin.js — gestione di articoli ed eventi senza server.
   Modifica i due file data/articoli.json e data/eventi.json:
   - con Chrome/Edge puoi "collegare la cartella del sito": il pannello legge e scrive direttamente i file
     (e salva le immagini in images/blog/);
   - senza collegarla, scarichi i due file JSON e li sostituisci a mano nel progetto. */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var S = { art: [], ev: [], root: null, dirty: false, vista: 'lista', tab: 'articoli', cur: null, msg: null };
  var FSA = typeof window.showDirectoryPicker === 'function';
  var DRAFT = 'icare_admin_bozza';

  /* ---------- utilità ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function oggi() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }); }
  function dataIt(d) { return window.BlogEventi.dataIt(d); }
  function validDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00')); }
  function slugify(s) {
    s = String(s || '').toLowerCase().replace(/[’']/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'senza-titolo';
  }
  function id8() { var a = new Uint8Array(4); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function slugUnico(lista, slug, id) {
    var base = slug, n = 2;
    while (lista.some(function (x) { return x.slug === slug && x.id !== id; })) slug = base + '-' + n++;
    return slug;
  }
  function prossima(ev) { var o = oggi(); var d = (ev.date || []).map(function (x) { return x.data; }).sort().filter(function (x) { return x >= o; })[0]; return d || null; }
  function dateTesto(ev) { return (ev.date || []).slice().sort(function (a, b) { return a.data.localeCompare(b.data); }).map(function (x) { return dataIt(x.data); }).join(' / '); }
  function bozza() { try { localStorage.setItem(DRAFT, JSON.stringify({ art: S.art, ev: S.ev, t: Date.now() })); } catch (e) {} }
  function pulisciBozza() { try { localStorage.removeItem(DRAFT); } catch (e) {} }
  function segna() { S.dirty = true; bozza(); }

  /* ---------- lettura / scrittura dati ---------- */
  function leggiRete(nome) {
    return fetch('../blog-eventi/data/' + nome + '.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(nome + '.json non trovato'); return r.json(); });
  }
  async function dirData(create) {
    var be = await S.root.getDirectoryHandle('blog-eventi');
    return be.getDirectoryHandle('data', { create: !!create });
  }
  async function leggiCartella(nome) {
    try {
      var f = await (await dirData()).getFileHandle(nome + '.json');
      return JSON.parse(await (await f.getFile()).text());
    } catch (e) { return []; }
  }
  async function scriviFile(dir, nome, contenuto) {
    var fh = await dir.getFileHandle(nome, { create: true });
    var w = await fh.createWritable(); await w.write(contenuto); await w.close();
  }
  var json = function (d) { return JSON.stringify(d, null, 2) + '\n'; };

  async function salvaCartella() {
    var d = await dirData(true);
    await scriviFile(d, 'articoli.json', json(S.art));
    await scriviFile(d, 'eventi.json', json(S.ev));
    S.dirty = false; pulisciBozza();
  }
  function scarica(nome, dati) {
    var u = URL.createObjectURL(new Blob([json(dati)], { type: 'application/json' }));
    var a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 500);
  }

  /* ---------- immagini ---------- */
  var MAX_IMG = 4 * 1024 * 1024;
  function nomeImg(file, slug, i) {
    var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
    if (!ext) throw new Error('Formato non valido (' + file.name + '): usa JPG, PNG o WebP.');
    if (file.size > MAX_IMG) throw new Error('L\'immagine ' + file.name + ' supera i 4 MB.');
    return slugify(slug || 'img') + '-' + Date.now().toString(36) + (i != null ? '-' + (i + 1) : '') + '.' + ext;
  }
  /* con cartella collegata salva il file in images/blog/; altrimenti restituisce solo il percorso da usare */
  async function gestisciImg(file, slug, i) {
    var nome = nomeImg(file, slug, i);
    if (S.root) {
      var im = await S.root.getDirectoryHandle('images', { create: true });
      var bl = await im.getDirectoryHandle('blog', { create: true });
      await scriviFile(bl, nome, file);
    } else { S.daCopiare = (S.daCopiare || []).concat([{ nome: nome, file: file }]); }
    return 'images/blog/' + nome;
  }

  /* ---------- viste ---------- */
  function messaggio() {
    if (!S.msg) return '';
    var m = '<div class="msg ' + S.msg[0] + '">' + esc(S.msg[1]) + '</div>'; S.msg = null; return m;
  }

  function vistaLista() {
    var h = messaggio();
    if (S.dirty) {
      h += '<div class="msg warn"><strong>Modifiche non ancora salvate sul sito.</strong> ' +
        (S.root ? 'Premi «Salva nella cartella del sito».' : 'Scarica i due file e sostituiscili in <code>blog-eventi/data/</code>.') + '</div>';
    }
    h += '<div class="box" style="display:flex;gap:.6rem;flex-wrap:wrap;align-items:center">' +
      (S.root ? '<button id="b-salva"' + (S.dirty ? '' : ' disabled') + '>Salva nella cartella del sito</button>'
              : '<button id="b-dl-art">Scarica articoli.json</button><button id="b-dl-ev">Scarica eventi.json</button>') +
      '<span class="hint">' + (S.root ? 'Cartella collegata: i file vengono scritti direttamente.' : 'Cartella non collegata.') + '</span></div>';
    h += '<div class="tabs"><button class="' + (S.tab === 'articoli' ? '' : 'sec') + '" data-tab="articoli">Articoli (' + S.art.length + ')</button>' +
         '<button class="' + (S.tab === 'eventi' ? '' : 'sec') + '" data-tab="eventi">Eventi (' + S.ev.length + ')</button>' +
         '<span class="sp"></span><button data-nuovo="' + S.tab + '">+ Nuovo ' + (S.tab === 'articoli' ? 'articolo' : 'evento') + '</button></div>';
    h += '<div class="box">';
    if (S.tab === 'articoli') {
      var a = S.art.slice().sort(function (x, y) { return y.data.localeCompare(x.data); });
      if (!a.length) h += '<p>Nessun articolo.</p>';
      a.forEach(function (x) {
        h += '<div class="row"><div><div class="t">' + esc(x.titolo) + '<span class="badge ' + (x.pubblicato ? 'on' : 'off') + '">' + (x.pubblicato ? 'Pubblicato' : 'Bozza') + '</span>' +
          (x.pubblicato && x.data > oggi() ? '<span class="badge off">Programmato</span>' : '') + '</div>' +
          '<div class="m">' + esc(dataIt(x.data)) + ' · ' + esc(x.categoria) + '</div></div>' +
          '<div class="act"><button class="sec" data-mod="' + x.id + '">Modifica</button><button class="del" data-del="' + x.id + '">Elimina</button></div></div>';
      });
    } else {
      if (!S.ev.length) h += '<p>Nessun evento.</p>';
      S.ev.forEach(function (x) {
        var p = prossima(x);
        h += '<div class="row"><div><div class="t">' + esc(x.titolo) + '<span class="badge ' + (x.pubblicato ? 'on' : 'off') + '">' + (x.pubblicato ? 'Pubblicato' : 'Bozza') + '</span>' +
          '<span class="badge ' + (p ? 'on' : 'off') + '">' + (p ? 'In arrivo' : 'Passato') + '</span></div><div class="m">' + esc(dateTesto(x)) + '</div></div>' +
          '<div class="act"><button class="sec" data-mod="' + x.id + '">Modifica</button><button class="del" data-del="' + x.id + '">Elimina</button></div></div>';
      });
    }
    app.innerHTML = '<h1>Contenuti</h1>' + h + '</div>';
  }

  var GAL_HELP = 'Un percorso per riga: puoi riordinarli o cancellarli qui.';
  var FMT_HELP = 'Riga vuota = nuovo paragrafo · <code>## Titolo</code> = sottotitolo · <code>**grassetto**</code> · <code>[testo](https://…)</code> = link.';
  function f(id, label, val, extra) { return '<label for="' + id + '">' + label + '</label><input type="text" id="' + id + '" name="' + id + '" value="' + esc(val) + '"' + (extra || '') + '>'; }
  function ta(id, label, val, cls, help) { return '<label for="' + id + '">' + label + '</label><textarea id="' + id + '" name="' + id + '" class="' + (cls || '') + '">' + esc(val) + '</textarea>' + (help ? '<div class="hint">' + help + '</div>' : ''); }
  function imgFields(o) {
    return '<div class="grid2"><div>' + f('immagine', 'Immagine (percorso nel sito)', o.immagine, ' placeholder="images/pazienti.jpg"') + '</div>' +
      '<div><label for="immagine_file">…oppure scegli un file</label><input type="file" id="immagine_file" accept="image/jpeg,image/png,image/webp">' +
      '<div class="hint">' + (S.root ? 'Verrà copiato in images/blog/.' : 'Dopo averlo scelto, copia il file in images/blog/ del progetto con il nome indicato.') + '</div></div></div>' +
      ta('galleria', 'Altre immagini (galleria)', (o.galleria || []).join('\n'), '', GAL_HELP) +
      '<label for="galleria_file">Aggiungi altre immagini</label><input type="file" id="galleria_file" multiple accept="image/jpeg,image/png,image/webp">';
  }
  function rigaData(d) {
    return '<div class="dt"><div class="grid2"><div><label>Data</label><input type="date" data-k="data" value="' + esc(d.data) + '"></div>' +
      '<div><label>Città / località</label><input type="text" data-k="luogo" value="' + esc(d.luogo) + '" placeholder="Busnago"></div></div>' +
      '<label>Sede e indirizzo</label><input type="text" data-k="sede" value="' + esc(d.sede) + '">' +
      '<div class="grid2"><div><label>Orario</label><input type="text" data-k="orario" value="' + esc(d.orario) + '"></div>' +
      '<div><label>Quota di partecipazione</label><input type="text" data-k="quota" value="' + esc(d.quota) + '" placeholder="facoltativa"></div></div>' +
      '<label>Dettaglio</label><textarea data-k="dettaglio" style="min-height:70px">' + esc(d.dettaglio) + '</textarea>' +
      '<p style="margin:.75rem 0 0"><button type="button" class="del" data-rimuovi>Rimuovi questa data</button></p></div>';
  }
  var VUOTA = { data: '', luogo: '', sede: '', orario: '', quota: '', dettaglio: '' };

  function vistaForm() {
    var isArt = S.tab === 'articoli', o = S.cur, h = '';
    if (isArt) {
      var cats = Array.from(new Set(['I nostri passi avanti', 'Donazioni', '5 x 1000'].concat(S.art.map(function (x) { return x.categoria; }))));
      h = f('titolo', 'Titolo', o.titolo, ' required') +
        '<div class="grid2"><div>' + f('categoria', 'Categoria', o.categoria, ' list="cats"') + '<datalist id="cats">' + cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></div>' +
        '<div><label for="data">Data di pubblicazione</label><input type="date" id="data" name="data" value="' + esc(o.data) + '"><div class="hint">Con una data futura l\'articolo compare da quel giorno.</div></div></div>' +
        ta('riassunto', 'Riassunto (anteprima)', o.riassunto) + imgFields(o) +
        '<label class="chk"><input type="checkbox" name="mostra_img"' + (o.mostra_img ? ' checked' : '') + '> Mostra l\'immagine anche in cima alla pagina dell\'articolo (altrimenti solo nell\'elenco)</label>' +
        ta('corpo', 'Testo dell\'articolo', o.corpo, 'big', FMT_HELP) +
        f('link', 'Link a pagina esistente (facoltativo)', o.link, ' placeholder="cinque-per-mille.html"') + '<div class="hint">Se compilato, la scheda rimanda a quella pagina invece di aprire un articolo.</div>' +
        '<h2>Testi facoltativi</h2><div class="hint">Se vuoti si usano titolo, categoria e riassunto.</div>' +
        f('titolo_breve', 'Titolo breve (solo nell\'elenco)', o.titolo_breve) + f('tag', 'Etichetta in testata della pagina', o.tag) +
        f('lead', 'Sottotitolo in testata (dopo la data)', o.lead) + f('descrizione', 'Descrizione per i motori di ricerca', o.descrizione) +
        ta('aside', 'Riquadro «Per informazioni» (vuoto = testo standard)', o.aside, '');
    } else {
      h = f('titolo', 'Titolo', o.titolo, ' required') +
        '<div class="grid2"><div>' + f('categoria', 'Categoria', o.categoria) + '</div><div></div></div>' +
        ta('riassunto', 'Riassunto (anteprima)', o.riassunto) + imgFields(o) +
        ta('introduzione', 'Testo introduttivo', o.introduzione) +
        '<h2>Date e luoghi</h2><div class="hint">Lo stato «Passato» / «In arrivo prossimamente» di ogni data si aggiorna da solo.</div>' +
        '<div id="date-wrap">' + (o.date.length ? o.date : [VUOTA]).map(rigaData).join('') + '</div>' +
        '<p><button type="button" class="sec" id="b-add-data">+ Aggiungi una data</button></p>' +
        ta('dopo', 'Testo finale (partecipazione, info e prenotazioni…)', o.dopo, '', FMT_HELP) +
        '<h2>Testi facoltativi</h2>' +
        ta('riassunto_eventi', 'Riassunto alternativo per la pagina «Eventi»', o.riassunto_eventi) +
        f('lead', 'Sottotitolo in testata della pagina', o.lead) + f('descrizione', 'Descrizione per i motori di ricerca', o.descrizione) +
        ta('aside', 'Riquadro finale (prima riga = titolo, riga vuota, poi il testo)', o.aside);
    }
    h += f('slug', 'Indirizzo (slug, facoltativo)', o.slug, ' placeholder="generato dal titolo"') +
      '<label class="chk"><input type="checkbox" name="pubblicato"' + (o.pubblicato ? ' checked' : '') + '> Pubblicato (deseleziona per salvare come bozza)</label>' +
      '<p style="margin-top:1.5rem"><button type="submit">Conferma</button> <button type="button" class="sec" id="b-annulla">Annulla</button></p>';
    app.innerHTML = '<h1>' + (o._nuovo ? 'Nuovo ' : 'Modifica ') + (isArt ? 'articolo' : 'evento') + '</h1><div id="errori"></div>' +
      '<form class="box" id="form" novalidate>' + h + '</form>';
  }

  function render() { (S.vista === 'lista' ? vistaLista : vistaForm)(); aggiornaTesta(); }
  function aggiornaTesta() {
    document.getElementById('stato-cartella').textContent = S.root ? '✔ cartella collegata' : '';
    document.getElementById('btn-collega').hidden = !FSA || !!S.root;
  }

  /* ---------- salvataggio di un elemento ---------- */
  async function conferma(form) {
    var isArt = S.tab === 'articoli', o = Object.assign({}, S.cur), errs = [];
    var v = function (n) { var e = form.elements[n]; return e ? String(e.value).replace(/\r/g, '').trim() : ''; };
    var lista = isArt ? S.art : S.ev;
    delete o._nuovo;
    ['titolo', 'categoria', 'riassunto', 'immagine', 'lead', 'descrizione', 'aside'].forEach(function (k) { o[k] = v(k); });
    o.pubblicato = form.elements.pubblicato.checked;
    o.galleria = v('galleria').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    var slugIn = v('slug');

    if (isArt) {
      ['data', 'corpo', 'link', 'titolo_breve', 'tag'].forEach(function (k) { o[k] = v(k); });
      o.mostra_img = form.elements.mostra_img.checked;
      if (!validDate(o.data)) errs.push('Data non valida.');
      if (!o.categoria) errs.push('La categoria è obbligatoria.');
      if (!o.link && !o.corpo) errs.push('Scrivi il testo dell\'articolo oppure indica un link a una pagina esistente.');
      if (/^[a-z][a-z0-9+.-]*:/i.test(o.link) && !/^https?:\/\//i.test(o.link)) errs.push('Il link deve iniziare con http(s):// oppure essere una pagina del sito.');
    } else {
      ['introduzione', 'dopo', 'riassunto_eventi'].forEach(function (k) { o[k] = v(k); });
      o.categoria = o.categoria || 'Evento';
      o.date = Array.prototype.map.call(form.querySelectorAll('.dt'), function (b) {
        var r = {}; Array.prototype.forEach.call(b.querySelectorAll('[data-k]'), function (e) { r[e.getAttribute('data-k')] = e.value.trim(); }); return r;
      }).filter(function (r) { return r.data; });
      if (!o.date.length) errs.push('Inserisci almeno una data.');
      if (o.date.some(function (r) { return !validDate(r.data); })) errs.push('Una delle date non è valida.');
    }
    if (!o.titolo) errs.push('Il titolo è obbligatorio.');
    if (!o.riassunto) errs.push('Il riassunto è obbligatorio (compare nelle anteprime).');
    if (!o.id) o.id = id8();
    o.slug = slugUnico(lista, slugify(slugIn || o.titolo), o.id);

    if (!errs.length) {
      try {
        var fi = form.elements.immagine_file.files[0];
        if (fi) o.immagine = await gestisciImg(fi, o.slug);
        var gf = Array.prototype.slice.call(form.elements.galleria_file.files);
        for (var i = 0; i < gf.length; i++) o.galleria.push(await gestisciImg(gf[i], o.slug, i));
      } catch (e) { errs.push(e.message); }
    }
    if (errs.length) {
      document.getElementById('errori').innerHTML = errs.map(function (m) { return '<div class="msg err">' + esc(m) + '</div>'; }).join('');
      window.scrollTo(0, 0); return;
    }
    var i2 = lista.findIndex(function (x) { return x.id === o.id; });
    if (i2 >= 0) lista[i2] = o; else lista.push(o);
    segna();
    S.vista = 'lista';
    S.msg = ['ok', 'Contenuto aggiornato. Ricordati di salvare sul sito.' + (!S.root && S.daCopiare && S.daCopiare.length ? ' File immagine da copiare in images/blog/: ' + S.daCopiare.map(function (x) { return x.nome; }).join(', ') + '.' : '')];
    render();
  }

  function nuovo() {
    return S.tab === 'articoli'
      ? { _nuovo: 1, id: '', slug: '', titolo: '', categoria: 'I nostri passi avanti', data: oggi(), riassunto: '', immagine: '', galleria: [], mostra_img: true, link: '', corpo: '', titolo_breve: '', tag: '', lead: '', descrizione: '', aside: '', pubblicato: true }
      : { _nuovo: 1, id: '', slug: '', titolo: '', categoria: 'Evento', riassunto: '', immagine: '', galleria: [], introduzione: '', dopo: '', date: [Object.assign({}, VUOTA)], lead: '', descrizione: '', riassunto_eventi: '', aside: '', pubblicato: true };
  }

  /* ---------- eventi dell'interfaccia ---------- */
  app.addEventListener('click', async function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var lista = S.tab === 'articoli' ? S.art : S.ev;
    if (t.dataset.tab) { S.tab = t.dataset.tab; return render(); }
    if (t.hasAttribute('data-nuovo')) { S.cur = nuovo(); S.vista = 'form'; return render(); }
    if (t.dataset.mod) {
      S.cur = JSON.parse(JSON.stringify(lista.filter(function (x) { return x.id === t.dataset.mod; })[0]));
      ['galleria'].forEach(function (k) { S.cur[k] = S.cur[k] || []; });
      if (S.tab === 'articoli') { ['titolo_breve', 'tag', 'lead', 'descrizione', 'aside', 'link'].forEach(function (k) { S.cur[k] = S.cur[k] || ''; }); if (S.cur.mostra_img === undefined) S.cur.mostra_img = true; }
      else ['lead', 'descrizione', 'riassunto_eventi', 'aside', 'introduzione', 'dopo'].forEach(function (k) { S.cur[k] = S.cur[k] || ''; });
      S.vista = 'form'; return render();
    }
    if (t.dataset.del) {
      var x = lista.filter(function (y) { return y.id === t.dataset.del; })[0];
      if (confirm('Eliminare definitivamente «' + x.titolo + '»?')) { lista.splice(lista.indexOf(x), 1); segna(); S.msg = ['ok', 'Eliminato. Ricordati di salvare sul sito.']; render(); }
      return;
    }
    if (t.id === 'b-annulla') { S.vista = 'lista'; return render(); }
    if (t.id === 'b-add-data') { document.getElementById('date-wrap').insertAdjacentHTML('beforeend', rigaData(VUOTA)); return; }
    if (t.hasAttribute('data-rimuovi')) { t.closest('.dt').remove(); return; }
    if (t.id === 'b-dl-art') { scarica('articoli.json', S.art); S.dirty = false; return; }
    if (t.id === 'b-dl-ev') { scarica('eventi.json', S.ev); return; }
    if (t.id === 'b-salva') {
      try { await salvaCartella(); S.msg = ['ok', 'Salvato nella cartella del sito. Ora pubblica le modifiche (commit e push, oppure «vercel --prod»).']; }
      catch (err) { S.msg = ['err', 'Salvataggio non riuscito: ' + err.message]; }
      render();
    }
  });
  app.addEventListener('submit', function (e) { e.preventDefault(); conferma(e.target); });

  document.getElementById('btn-collega').addEventListener('click', async function () {
    try {
      var h = await window.showDirectoryPicker({ mode: 'readwrite' });
      S.root = h; await dirData();                                  // verifica che sia la cartella giusta
      S.art = await leggiCartella('articoli'); S.ev = await leggiCartella('eventi'); S.dirty = false; pulisciBozza();
      S.msg = ['ok', 'Cartella collegata: contenuti caricati dai file del sito.'];
    } catch (err) {
      S.root = null;
      if (err && err.name !== 'AbortError') S.msg = ['err', 'Seleziona la cartella principale del sito (quella che contiene «blog-eventi» e «images»).'];
    }
    render();
  });
  window.addEventListener('beforeunload', function (e) { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- avvio ---------- */
  Promise.all([leggiRete('articoli'), leggiRete('eventi')]).then(function (d) {
    S.art = d[0]; S.ev = d[1];
  }).catch(function () {
    S.msg = ['err', 'Impossibile leggere i file dal sito. Collega la cartella del sito oppure apri questa pagina da un server (anche locale).'];
  }).then(function () {
    try {
      var b = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (b && confirm('Ci sono modifiche non salvate di una sessione precedente (' + new Date(b.t).toLocaleString('it-IT') + '). Vuoi ripristinarle?')) { S.art = b.art; S.ev = b.ev; S.dirty = true; }
      else if (b) pulisciBozza();
    } catch (e) {}
    render();
  });
})();
